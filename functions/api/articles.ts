import { lookupAuthorAvatar, resolveAuthorAvatarMap } from '../_lib/authorAvatars';
import { postArticleToBuffer, type BufferEnv } from '../_lib/bufferPost';
import { getClerkUser, verifyApiOrClerkRequest } from '../_lib/clerkAuth';
import { recordSlugRename, resolveRedirectSlug, type RedirectD1Database } from '../_lib/articleRedirects';
import { parsePublishAt } from '../_lib/scheduledPublishing';
import { reassignStoryArticle, unlinkStoryArticle } from '../_lib/storyIdeas';
import { countOpenComments, deleteArticleComments, ensureArticleCommentsTable } from './article-comments';

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = unknown>(): Promise<{ results: T[] }>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
}

interface SeedArticleInput {
  slug: string;
  category: string;
  kicker_en: string;
  kicker_fil: string;
  title_en: string;
  title_fil: string;
  deck_en: string;
  deck_fil: string;
  body_en: string;
  body_fil: string;
  author_name: string;
  photo_url: string;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch?(statements: D1PreparedStatement[]): Promise<unknown[]>;
}

interface Env extends BufferEnv {
  DB?: D1Database;
  CLERK_ISSUER?: string;
  CLERK_SECRET_KEY?: string;
  CLERK_AUTHORIZED_PARTIES?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

export function slugify(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export async function findUniqueSlug(db: D1Database, baseSlug: string): Promise<string> {
  try {
    const existing = await db
      .prepare('SELECT slug FROM articles WHERE slug = ?')
      .bind(baseSlug)
      .first<{ slug: string }>();
    if (!existing) return baseSlug;

    const { results } = await db
      .prepare('SELECT slug FROM articles WHERE slug LIKE ?')
      .bind(`${baseSlug}-%`)
      .all<{ slug: string }>();

    const taken = new Set((results ?? []).map((r) => r.slug));
    let suffix = 2;
    while (taken.has(`${baseSlug}-${suffix}`)) {
      suffix += 1;
    }
    return `${baseSlug}-${suffix}`;
  } catch {
    return `${baseSlug}-${Date.now().toString(36)}`;
  }
}

function canWrite(role: string): boolean {
  return role === 'admin' || role === 'editor' || role === 'writer';
}

function canEditAny(role: string): boolean {
  return role === 'admin' || role === 'editor';
}

function canReviewQueue(role: string): boolean {
  return role === 'admin' || role === 'editor' || role === 'reviewer';
}

type ArticleStatus = 'draft' | 'pending_review' | 'ready_to_publish' | 'published';

const ensuredReviewColsDbs = new WeakSet<D1Database>();
export async function ensureReviewColumns(db: D1Database) {
  if (ensuredReviewColsDbs.has(db)) return;
  for (const sql of [
    "ALTER TABLE articles ADD COLUMN review_note TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN reviewed_by TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN reviewed_at TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN photo_caption TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN video_aspect TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN video_poster TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN video_duration TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN video_type TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN translations_json TEXT NOT NULL DEFAULT ''",
    // no migration for publish_at, it would fail as a duplicate since merging deploys first
    "ALTER TABLE articles ADD COLUMN publish_at TEXT NOT NULL DEFAULT ''",
    "ALTER TABLE articles ADD COLUMN social_posted_at TEXT NOT NULL DEFAULT ''",
  ]) {
    try {
      await db.prepare(sql).run();
    } catch {
      // Column already exists
    }
  }
  ensuredReviewColsDbs.add(db);
}

export async function triggerSocialAutopostIfNeeded(
  db: D1Database,
  env: Env,
  slug: string,
  title?: string,
  deck?: string
) {
  const row = await db
    .prepare(
      'SELECT title_en, deck_en, photo_url, video_poster, category, social_posted_at FROM articles WHERE slug = ?'
    )
    .bind(slug)
    .first<{
      title_en?: string;
      deck_en?: string;
      photo_url?: string;
      video_poster?: string;
      category?: string;
      social_posted_at?: string;
    }>();
  if (!row || (row.social_posted_at || '').trim()) return null;

  const result = await postArticleToBuffer(env, {
    slug,
    title: title || row.title_en || slug,
    deck: deck ?? row.deck_en ?? '',
    photoUrl: row.photo_url,
    videoPoster: row.video_poster,
    category: row.category,
  });
  if (result.postedCount > 0) {
    await db
      .prepare("UPDATE articles SET social_posted_at = datetime('now') WHERE slug = ?")
      .bind(slug)
      .run();
  }
  return result;
}

const TRANSLATION_LANGS = ['fil', 'ceb', 'ilo'] as const;
type TranslationFields = { kicker?: string; title?: string; deck?: string; body?: string };

function normalizeTranslationsPayload(
  raw: unknown,
  fallbackFil: { kicker: string; title: string; deck: string; body: string }
): {
  kickerFil: string;
  titleFil: string;
  deckFil: string;
  bodyFil: string;
  translationsJson: string;
} {
  const input = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const filObj = input.fil && typeof input.fil === 'object' ? (input.fil as Record<string, unknown>) : {};
  const kickerFil = typeof filObj.kicker === 'string' && filObj.kicker.trim() ? filObj.kicker.trim() : fallbackFil.kicker;
  const titleFil = typeof filObj.title === 'string' && filObj.title.trim() ? filObj.title.trim() : fallbackFil.title;
  const deckFil = typeof filObj.deck === 'string' && filObj.deck.trim() ? filObj.deck.trim() : fallbackFil.deck;
  const bodyFil = typeof filObj.body === 'string' && filObj.body.trim() ? filObj.body.trim() : fallbackFil.body;

  const extra: Record<string, TranslationFields> = {};
  for (const lang of TRANSLATION_LANGS) {
    if (lang === 'fil') continue;
    const langObj = input[lang] && typeof input[lang] === 'object' ? (input[lang] as Record<string, unknown>) : null;
    if (!langObj) continue;
    const entry: TranslationFields = {};
    if (typeof langObj.kicker === 'string' && langObj.kicker.trim()) entry.kicker = langObj.kicker.trim();
    if (typeof langObj.title === 'string' && langObj.title.trim()) entry.title = langObj.title.trim();
    if (typeof langObj.deck === 'string' && langObj.deck.trim()) entry.deck = langObj.deck.trim();
    if (typeof langObj.body === 'string' && langObj.body.trim()) entry.body = langObj.body.trim();
    if (Object.keys(entry).length > 0) {
      extra[lang] = entry;
    }
  }

  return {
    kickerFil,
    titleFil,
    deckFil,
    bodyFil,
    translationsJson: Object.keys(extra).length > 0 ? JSON.stringify(extra) : '',
  };
}

function resolveWritableStatus(
  rawStatus: unknown,
  role: string,
  rawPublishAt: unknown
): { ok: true; status: ArticleStatus; publishAt: string } | { ok: false; error: string; code: 400 | 403 } {
  const canPublish = canEditAny(role);
  if (canPublish && rawStatus === 'ready_to_publish' && rawPublishAt) {
    const schedule = parsePublishAt(rawPublishAt);
    return schedule.ok
      ? { ok: true, status: 'ready_to_publish', publishAt: schedule.publishAt }
      : { ok: false, error: schedule.error, code: 400 };
  }
  if (rawStatus === 'draft') return { ok: true, status: 'draft', publishAt: '' };
  if (rawStatus === 'pending_review') return { ok: true, status: 'pending_review', publishAt: '' };
  if (rawStatus === 'published') {
    if (!canPublish) {
      return {
        ok: false,
        error: 'Writers cannot publish directly. Save as draft or submit for editorial review.',
        code: 403,
      };
    }
    return { ok: true, status: 'published', publishAt: '' };
  }
  return { ok: true, status: canPublish ? 'published' : 'pending_review', publishAt: '' };
}

/**
 * Only one article is the homepage lead, and one the long read. A scheduled article takes the
 * spot when it goes live (publishDueArticles), so until then the current one stays.
 */
async function releaseHomepageSpots(
  db: D1Database,
  next: { isFeatured: boolean; isLongRead: boolean; publishAt: string },
  keepSlug = ''
) {
  if (next.publishAt) return;
  for (const [taken, column] of [[next.isFeatured, 'is_featured'], [next.isLongRead, 'is_long_read']] as const) {
    if (!taken) continue;
    await db
      .prepare(`UPDATE articles SET ${column} = 0 WHERE ${column} = 1 AND publish_at = '' AND slug != ?`)
      .bind(keepSlug)
      .run();
  }
}

/**
 * Category pages, search and author pages filter this list in the browser, so an article
 * left out of it can't be found there. Keep this well above the number of articles.
 */
const ARTICLE_LIST_LIMIT = 500;

export async function onRequestGet({ request, env }: PagesContext) {
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const url = new URL(request.url);
  const category = (url.searchParams.get('category') || '').trim();
  const slug = (url.searchParams.get('slug') || '').trim();
  const includeDrafts = url.searchParams.get('all') === '1';

  if (slug) {
    await ensureReviewColumns(env.DB);
    const selectSingleSql = `SELECT author_email, slug, category, kicker_en, kicker_fil, title_en, title_fil, deck_en, deck_fil,
              body_en, body_fil, translations_json, author_name, author_bio, photo_url, photo_caption, video_aspect, video_poster, video_duration, video_type, status, is_featured, is_long_read,
              event_date, event_location, event_url, review_note, reviewed_by, reviewed_at, publish_at, created_at, updated_at
       FROM articles
       WHERE slug = ?`;
    let row = await env.DB.prepare(selectSingleSql).bind(slug).first<Record<string, unknown>>();
    if (!row) {
      const redirectedSlug = await resolveRedirectSlug(env.DB as unknown as RedirectD1Database, slug);
      if (redirectedSlug) {
        row = await env.DB.prepare(selectSingleSql).bind(redirectedSlug).first<Record<string, unknown>>();
      }
    }
    if (!row) return json({ ok: false, error: 'Article not found.' }, 404);
    const user = await verifyApiOrClerkRequest(request, env);
    const owner = String(row.author_email || '').trim().toLowerCase();
    const own = Boolean(user && owner && owner === (user.email || user.userId).trim().toLowerCase());
    const isStaffViewer = Boolean(
      user && ((canEditAny(user.role) || canReviewQueue(user.role)) || (canWrite(user.role) && own))
    );
    if (row.status !== 'published' && !isStaffViewer) {
      return json({ ok: false, error: 'Article not found.' }, 404);
    }
    const avatarMap = await resolveAuthorAvatarMap(env);
    const {
      author_email: authorEmail,
      review_note: reviewNote,
      reviewed_at: reviewedAt,
      publish_at: publishAt,
      ...publicFields
    } = row;
    const authorAvatar = lookupAuthorAvatar(avatarMap, authorEmail, row.author_name);
    return json({
      ok: true,
      article: isStaffViewer
        ? { ...publicFields, author_avatar: authorAvatar, review_note: reviewNote, reviewed_at: reviewedAt, publish_at: publishAt }
        : { ...publicFields, author_avatar: authorAvatar },
    });
  }

  if (includeDrafts) {
    await ensureReviewColumns(env.DB);
    await ensureArticleCommentsTable(env.DB);
    const user = await verifyApiOrClerkRequest(request, env);
    if (!user || (!canWrite(user.role) && !canReviewQueue(user.role))) {
      return json({ ok: false, error: 'Writer, reviewer, editor, or admin role required.' }, 403);
    }
    const stmt = canReviewQueue(user.role)
      ? env.DB.prepare(
          `SELECT author_email, slug, category, kicker_en, kicker_fil, title_en, title_fil, deck_en, deck_fil,
                  body_en, body_fil, translations_json, author_name, author_bio, photo_url, photo_caption, video_aspect, video_poster, video_duration, video_type, status, is_featured, is_long_read,
                  event_date, event_location, event_url, review_note, reviewed_by, reviewed_at, publish_at, created_at, updated_at,
                  (SELECT COUNT(*) FROM article_comments c
                   WHERE c.article_slug = articles.slug AND c.parent_id = '' AND c.status = 'open') AS open_comments
           FROM articles
           ORDER BY CASE status WHEN 'ready_to_publish' THEN 0 WHEN 'pending_review' THEN 1 WHEN 'draft' THEN 2 ELSE 3 END,
                    is_featured DESC, created_at DESC
           LIMIT ${ARTICLE_LIST_LIMIT}`
        )
      : env.DB.prepare(
          `SELECT author_email, slug, category, kicker_en, kicker_fil, title_en, title_fil, deck_en, deck_fil,
                  body_en, body_fil, translations_json, author_name, author_bio, photo_url, photo_caption, video_aspect, video_poster, video_duration, video_type, status, is_featured, is_long_read,
                  event_date, event_location, event_url, review_note, reviewed_by, reviewed_at, publish_at, created_at, updated_at,
                  (SELECT COUNT(*) FROM article_comments c
                   WHERE c.article_slug = articles.slug AND c.parent_id = '' AND c.status = 'open') AS open_comments
           FROM articles
           WHERE LOWER(author_email) = LOWER(?)
           ORDER BY CASE status WHEN 'draft' THEN 0 WHEN 'pending_review' THEN 1 WHEN 'ready_to_publish' THEN 2 ELSE 3 END,
                    is_featured DESC, created_at DESC
           LIMIT ${ARTICLE_LIST_LIMIT}`
        ).bind(user.email || user.userId);
    const [{ results }, avatarMap] = await Promise.all([
      stmt.all<Record<string, unknown>>(),
      resolveAuthorAvatarMap(env),
    ]);
    const articles = results.map(({ author_email: authorEmail, ...rest }) => ({
      ...rest,
      author_avatar: lookupAuthorAvatar(avatarMap, authorEmail, rest.author_name),
    }));
    return json({ ok: true, articles });
  }

  await ensureReviewColumns(env.DB);
  const stmt = category
    ? env.DB.prepare(
        `SELECT author_email, slug, category, kicker_en, kicker_fil, title_en, title_fil, deck_en, deck_fil,
                body_en, body_fil, translations_json, author_name, author_bio, photo_url, photo_caption, video_aspect, video_poster, video_duration, video_type, status, is_featured, is_long_read,
                event_date, event_location, event_url, created_at
         FROM articles
         WHERE status = 'published' AND category = ?
         ORDER BY is_featured DESC, created_at DESC
         LIMIT ${ARTICLE_LIST_LIMIT}`
      ).bind(category)
    : env.DB.prepare(
        `SELECT author_email, slug, category, kicker_en, kicker_fil, title_en, title_fil, deck_en, deck_fil,
                body_en, body_fil, translations_json, author_name, author_bio, photo_url, photo_caption, video_aspect, video_poster, video_duration, video_type, status, is_featured, is_long_read,
                event_date, event_location, event_url, created_at
         FROM articles
         WHERE status = 'published'
         ORDER BY is_featured DESC, created_at DESC
         LIMIT ${ARTICLE_LIST_LIMIT}`
      );

  const [{ results }, avatarMap] = await Promise.all([
    stmt.all<Record<string, unknown>>(),
    resolveAuthorAvatarMap(env),
  ]);
  const articles = results.map(({ author_email: authorEmail, ...rest }) => ({
    ...rest,
    author_avatar: lookupAuthorAvatar(avatarMap, authorEmail, rest.author_name),
  }));
  return json({ ok: true, articles });
}

export async function onRequestPost({ request, env }: PagesContext) {
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const user = await verifyApiOrClerkRequest(request, env);
  if (!user) {
    return json({ ok: false, error: 'Authentication required.' }, 401);
  }
  if (!canWrite(user.role)) {
    return json(
      { ok: false, error: 'Only admin, editor, or writer accounts can publish articles.' },
      403
    );
  }

  let body: {
    seedArticles?: SeedArticleInput[];
    slug?: string;
    title?: string;
    deck?: string;
    category?: string;
    kicker?: string;
    content?: string;
    authorName?: string;
    photoUrl?: string;
    photoCaption?: string;
    videoAspect?: string;
    videoPoster?: string;
    videoDuration?: string;
    videoType?: string;
    status?: ArticleStatus;
    publishAt?: string;
    shareToSocials?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  if (Array.isArray(body.seedArticles)) {
    if (user.role !== 'admin') {
      return json({ ok: false, error: 'Only admin accounts can import starter articles.' }, 403);
    }
    const stmts = body.seedArticles.map((a) =>
      env.DB!.prepare(
        `INSERT OR IGNORE INTO articles (
           slug, category, kicker_en, kicker_fil, title_en, title_fil,
           deck_en, deck_fil, body_en, body_fil, author_name, author_email, photo_url, status
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published')`
      ).bind(
        a.slug,
        a.category,
        a.kicker_en,
        a.kicker_fil,
        a.title_en,
        a.title_fil,
        a.deck_en,
        a.deck_fil,
        a.body_en,
        a.body_fil,
        a.author_name,
        user.email || user.userId,
        a.photo_url
      )
    );
    if (env.DB.batch && stmts.length > 0) {
      await env.DB.batch(stmts);
    } else {
      for (const s of stmts) await s.run();
    }
    return json({ ok: true, imported: stmts.length }, 201);
  }

  const title = (body.title || '').trim();
  const deck = (body.deck || '').trim();
  const category = (body.category || 'open-data').trim();
  const content = (body.content || '').trim();
  const authorName = (body.authorName || user.name || 'CivicTech Journal Newsroom').trim();
  const authorBio = String((body as { authorBio?: string }).authorBio || '').trim();
  const photoUrl = (body.photoUrl || '/images/congress-session.jpg').trim();
  const photoCaption = String(body.photoCaption || '').trim().slice(0, 300);
  const videoAspect = body.videoAspect === '9:16' || body.videoAspect === '16:9' ? body.videoAspect : '';
  const videoPoster = String(body.videoPoster || '').trim().slice(0, 500);
  const videoDuration = String(body.videoDuration || '').trim().slice(0, 32);
  const videoType = body.videoType === 'explainer' ? 'explainer' : category === 'videos' ? 'featured' : '';
  const statusCheck = resolveWritableStatus(body.status, user.role, body.publishAt);
  if (!statusCheck.ok) {
    return json({ ok: false, error: statusCheck.error }, statusCheck.code);
  }
  const { status, publishAt } = statusCheck;
  const isFeatured = Boolean((body as { isFeatured?: boolean }).isFeatured);
  const isLongRead = Boolean((body as { isLongRead?: boolean }).isLongRead);
  if (!canEditAny(user.role) && (isFeatured || isLongRead)) {
    return json({ ok: false, error: 'Only editors or admins can set homepage placement.' }, 403);
  }
  const eventDate = String((body as { eventDate?: string }).eventDate || '').trim();
  const eventLocation = String((body as { eventLocation?: string }).eventLocation || '').trim();
  const eventUrl = String((body as { eventUrl?: string }).eventUrl || '').trim();
  if (eventUrl && !/^https?:\/\//i.test(eventUrl)) {
    return json({ ok: false, error: 'Event URL must start with http:// or https://.' }, 400);
  }

  if (!title || !deck || (category !== 'videos' && !content)) {
    return json({ ok: false, error: category === 'videos' ? 'Title and deck are required.' : 'Title, deck, and article body are required.' }, 400);
  }

  try {
    await ensureReviewColumns(env.DB);
    await releaseHomepageSpots(env.DB, { isFeatured, isLongRead, publishAt });

    const requestedSlug = slugify(body.slug || '');
    const baseSlug = requestedSlug || slugify(title) || 'story';
    const slug = await findUniqueSlug(env.DB, baseSlug);
    const kicker = (body.kicker || category.replace(/-/g, ' ')).trim();
    const translated = normalizeTranslationsPayload((body as { translations?: unknown }).translations, {
      kicker,
      title,
      deck,
      body: content,
    });

    await env.DB.prepare(
      `INSERT INTO articles (
         slug, category, kicker_en, kicker_fil, title_en, title_fil,
         deck_en, deck_fil, body_en, body_fil, translations_json, author_name, author_email, author_bio, photo_url, photo_caption, video_aspect, video_poster, video_duration, video_type, status,
         is_featured, is_long_read, event_date, event_location, event_url, publish_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        slug,
        category,
        kicker,
        translated.kickerFil,
        title,
        translated.titleFil,
        deck,
        translated.deckFil,
        content,
        translated.bodyFil,
        translated.translationsJson,
        authorName,
        user.email || user.userId,
        authorBio,
        photoUrl,
        photoCaption,
        videoAspect,
        videoPoster,
        videoDuration,
        videoType,
        status,
        isFeatured ? 1 : 0,
        isLongRead ? 1 : 0,
        eventDate,
        eventLocation,
        eventUrl,
        publishAt
      )
      .run();

    if (status === 'published' && body.shareToSocials !== false) {
      await triggerSocialAutopostIfNeeded(env.DB, env, slug, title, deck);
    }

    return json({ ok: true, slug, status, publishAt }, 201);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to save article.';
    return json({ ok: false, error: message }, 500);
  }
}

export async function onRequestPatch({ request, env }: PagesContext) {
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const user = await verifyApiOrClerkRequest(request, env);
  if (!user) {
    return json({ ok: false, error: 'Authentication required.' }, 401);
  }
  if (!canWrite(user.role) && !canReviewQueue(user.role)) {
    return json({ ok: false, error: 'Only admin, editor, reviewer, or writer accounts can update articles.' }, 403);
  }

  let body: {
    slug?: string;
    newSlug?: string;
    title?: string;
    deck?: string;
    category?: string;
    kicker?: string;
    content?: string;
    photoUrl?: string;
    photoCaption?: string;
    videoAspect?: string;
    videoPoster?: string;
    videoDuration?: string;
    videoType?: string;
    status?: ArticleStatus;
    /** ISO time with an offset. Used with status "ready_to_publish" or reviewAction "schedule". */
    publishAt?: string;
    reviewAction?: 'approve' | 'schedule' | 'unschedule' | 'mark_ready' | 'request_changes';
    reviewNote?: string;
    acknowledgeOpenComments?: boolean;
    isFeatured?: boolean;
    isLongRead?: boolean;
    shareToSocials?: boolean;
    updateAuthor?: boolean;
    authorName?: string;
    authorBio?: string;
    syncAuthorBio?: string;
    transferToUserId?: string;
    eventDate?: string;
    eventLocation?: string;
    eventUrl?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return json({ ok: false, error: 'Invalid JSON body.' }, 400);
  }


  if (body.transferToUserId !== undefined) {
    if (user.role !== 'admin') return json({ ok: false, error: 'Only admins can transfer articles.' }, 403);
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    const targetId = typeof body.transferToUserId === 'string' ? body.transferToUserId.trim() : '';
    if (!slug || !targetId || body.updateAuthor || body.syncAuthorBio !== undefined) {
      return json({ ok: false, error: 'Article slug and target author are required. Transfer authors separately from other author changes.' }, 400);
    }
    const target = await getClerkUser(targetId, env);
    if (!target || !canWrite(target.role) || !target.email) {
      return json({ ok: false, error: 'Choose an active writer, editor, or admin with a verified primary email.' }, 400);
    }
    // Only identity fields change: drafts stay private and unsaved content is untouched.
    // Resolve attribution from Clerk rather than trusting client-supplied names/emails.
    const authorName = target.name || 'CivicTech Journal Newsroom';
    const updated = await env.DB.prepare(
      `UPDATE articles SET author_name = ?, author_email = ?, author_bio = ?, updated_at = datetime('now')
       WHERE slug = ? RETURNING slug`
    ).bind(authorName, target.email, target.bio || '', slug).first<{ slug: string }>();
    if (!updated) return json({ ok: false, error: 'Article not found.' }, 404);
    await reassignStoryArticle(env.DB, slug, { userId: target.userId, name: authorName });
    return json({ ok: true, slug, authorName });
  }

  if (typeof body.syncAuthorBio === 'string') {
    const authorIdentifier = user.email || user.userId;
    await env.DB.prepare('UPDATE articles SET author_bio = ? WHERE author_email = ?')
      .bind(body.syncAuthorBio.trim(), authorIdentifier)
      .run();
    return json({ ok: true, synced: true });
  }

  await ensureReviewColumns(env.DB);

  if (body.reviewAction !== undefined) {
    if (!canReviewQueue(user.role)) {
      return json({ ok: false, error: 'Only reviewers, editors, or admins can review articles.' }, 403);
    }
    const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
    if (
      !slug ||
      !['approve', 'schedule', 'unschedule', 'mark_ready', 'request_changes'].includes(body.reviewAction)
    ) {
      return json(
        { ok: false, error: 'Valid slug and reviewAction ("approve", "schedule", "unschedule", "mark_ready", or "request_changes") are required.' },
        400
      );
    }
    if (['approve', 'schedule', 'unschedule'].includes(body.reviewAction) && !canEditAny(user.role)) {
      return json(
        { ok: false, error: 'Reviewers cannot publish or schedule articles. Tag as ready to publish or request changes instead.' },
        403
      );
    }
    if (body.reviewAction === 'unschedule') {
      const cancelled = await env.DB.prepare(
        `UPDATE articles SET publish_at = '', updated_at = datetime('now')
         WHERE slug = ? AND status = 'ready_to_publish' AND publish_at != '' RETURNING slug`
      )
        .bind(slug)
        .first<{ slug: string }>();
      if (!cancelled) return json({ ok: false, error: 'This article is no longer scheduled.' }, 409);
      return json({ ok: true, slug, status: 'ready_to_publish', publishAt: '' });
    }
    let publishAt = '';
    if (body.reviewAction === 'schedule') {
      const schedule = parsePublishAt(body.publishAt);
      if (!schedule.ok) return json({ ok: false, error: schedule.error }, 400);
      publishAt = schedule.publishAt;
    }
    if (body.reviewAction !== 'request_changes') {
      // Drafts started from the story board begin without a body.
      const current = await env.DB.prepare('SELECT category, body_en FROM articles WHERE slug = ?')
        .bind(slug)
        .first<{ category: string; body_en: string }>();
      if (current && current.category !== 'videos' && !current.body_en.trim()) {
        return json({ ok: false, error: 'This draft has no article body yet.' }, 400);
      }
    }
    const openComments = await countOpenComments(env.DB, slug);
    if (body.reviewAction !== 'request_changes' && openComments > 0 && body.acknowledgeOpenComments !== true) {
      return json(
        {
          ok: false,
          error: `This article still has ${openComments} unresolved review comment${openComments === 1 ? '' : 's'}. Resolve them first, or confirm to continue anyway.`,
          openComments,
        },
        409
      );
    }
    const nextStatus: ArticleStatus =
      body.reviewAction === 'approve'
        ? 'published'
        : body.reviewAction === 'mark_ready' || body.reviewAction === 'schedule'
          ? 'ready_to_publish'
          : 'draft';
    const nextNote =
      body.reviewAction === 'approve' || body.reviewAction === 'schedule'
        ? ''
        : typeof body.reviewNote === 'string'
          ? body.reviewNote.trim().slice(0, 1000)
          : '';
    const reviewer = (user.name || user.email || user.userId).trim();
    const updated = await env.DB.prepare(
      `UPDATE articles
       SET status = ?, publish_at = ?, review_note = ?, reviewed_by = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
       WHERE slug = ? AND (? = '' OR status != 'published')
       RETURNING slug, is_featured, is_long_read, title_en, deck_en`
    )
      .bind(nextStatus, publishAt, nextNote, reviewer, slug, publishAt)
      .first<{ slug: string; is_featured: number; is_long_read: number; title_en?: string; deck_en?: string }>();
    if (!updated && publishAt && (await env.DB.prepare('SELECT slug FROM articles WHERE slug = ?').bind(slug).first())) {
      return json({ ok: false, error: 'This article is already published.' }, 409);
    }
    if (updated && nextStatus === 'published') {
      // It may have been scheduled as the lead or long read, which leaves the current one in place until now.
      await releaseHomepageSpots(
        env.DB,
        { isFeatured: Boolean(updated.is_featured), isLongRead: Boolean(updated.is_long_read), publishAt: '' },
        slug
      );
      await triggerSocialAutopostIfNeeded(
        env.DB,
        env,
        slug,
        updated.title_en || slug,
        updated.deck_en || ''
      );
    }
    if (!updated) return json({ ok: false, error: 'Article not found.' }, 404);
    return json({ ok: true, slug, status: nextStatus, publishAt, reviewNote: nextNote, reviewedBy: reviewer, openComments });
  }

  if (!canWrite(user.role)) {
    return json({ ok: false, error: 'Reviewers cannot edit article content.' }, 403);
  }

  const slug = (body.slug || '').trim();
  const title = (body.title || '').trim();
  const deck = (body.deck || '').trim();
  const category = (body.category || 'open-data').trim();
  const content = (body.content || '').trim();
  const photoUrl = (body.photoUrl || '/images/congress-session.jpg').trim();
  const photoCaption = String(body.photoCaption || '').trim().slice(0, 300);
  const videoAspect = body.videoAspect === '9:16' || body.videoAspect === '16:9' ? body.videoAspect : '';
  const videoPoster = String(body.videoPoster || '').trim().slice(0, 500);
  const videoDuration = String(body.videoDuration || '').trim().slice(0, 32);
  const videoType = body.videoType === 'explainer' ? 'explainer' : category === 'videos' ? 'featured' : '';
  const statusCheck = resolveWritableStatus(body.status, user.role, body.publishAt);
  if (!statusCheck.ok) {
    return json({ ok: false, error: statusCheck.error }, statusCheck.code);
  }
  const { status, publishAt } = statusCheck;
  const isFeatured = Boolean(body.isFeatured);
  const isLongRead = Boolean(body.isLongRead);
  if (!canEditAny(user.role) && (isFeatured || isLongRead)) {
    return json({ ok: false, error: 'Only editors or admins can set homepage placement.' }, 403);
  }
  const shouldUpdateAuthor = Boolean(body.updateAuthor);
  const authorName =
    shouldUpdateAuthor && typeof body.authorName === 'string' && body.authorName.trim()
      ? body.authorName.trim()
      : null;
  const authorEmail = shouldUpdateAuthor ? user.email || user.userId : null;
  const authorBio =
    shouldUpdateAuthor && typeof body.authorBio === 'string' ? body.authorBio.trim() : null;
  const eventDate = typeof body.eventDate === 'string' ? body.eventDate.trim() : '';
  const eventLocation = typeof body.eventLocation === 'string' ? body.eventLocation.trim() : '';
  const eventUrl = typeof body.eventUrl === 'string' ? body.eventUrl.trim() : '';
  const kicker = (body.kicker || category.replace(/-/g, ' ')).trim();

  if (!slug || !title || !deck || (category !== 'videos' && !content)) {
    return json({ ok: false, error: category === 'videos' ? 'Slug, title, and deck are required.' : 'Slug, title, deck, and body are required.' }, 400);
  }

  if (eventUrl && !/^https?:\/\//i.test(eventUrl)) {
    return json({ ok: false, error: 'Event URL must start with http:// or https://.' }, 400);
  }

  let targetSlug = slug;
  if (typeof body.newSlug === 'string') {
    const normalized = slugify(body.newSlug);
    if (!normalized) {
      return json({ ok: false, error: 'Please provide a valid URL slug.' }, 400);
    }
    targetSlug = normalized;
  }

  const existing = await env.DB.prepare('SELECT author_email, status FROM articles WHERE slug = ?')
    .bind(slug)
    .first<{ author_email?: string; status: string }>();
  if (!existing) {
    return json({ ok: false, error: 'Article not found.' }, 404);
  }
  // Scheduling a live article would take it offline until then.
  if (publishAt && existing.status === 'published') {
    return json({ ok: false, error: 'This article is already published.' }, 409);
  }

  if (!canEditAny(user.role)) {
    const owner = (existing.author_email || '').trim().toLowerCase();
    const callerEmail = (user.email || user.userId).trim().toLowerCase();
    if (!owner || owner !== callerEmail) {
      return json({ ok: false, error: 'Writers can only edit their own articles.' }, 403);
    }
  }

  if (targetSlug !== slug) {
    const collision = await env.DB.prepare('SELECT slug FROM articles WHERE slug = ?')
      .bind(targetSlug)
      .first<{ slug: string }>();
    if (collision) {
      return json({ ok: false, error: 'That URL slug is already in use by another article.' }, 409);
    }
  }

  await releaseHomepageSpots(env.DB, { isFeatured, isLongRead, publishAt });

  const reviewer = canEditAny(user.role) ? (user.name || user.email || user.userId).trim() : null;
  const nextReviewNote =
    status === 'published' || status === 'pending_review' || publishAt
      ? ''
      : canEditAny(user.role) && typeof body.reviewNote === 'string'
        ? body.reviewNote.trim().slice(0, 1000)
        : null;

  const translated = normalizeTranslationsPayload((body as { translations?: unknown }).translations, {
    kicker,
    title,
    deck,
    body: content,
  });

  await env.DB.prepare(
    `UPDATE articles
     SET slug = ?, category = ?, kicker_en = ?, kicker_fil = ?, title_en = ?, title_fil = ?,
         deck_en = ?, deck_fil = ?, body_en = ?, body_fil = ?, translations_json = ?, photo_url = ?, photo_caption = ?,
         video_aspect = ?, video_poster = ?, video_duration = ?, video_type = ?,
         status = ?, is_featured = ?, is_long_read = ?,
         event_date = ?, event_location = ?, event_url = ?, publish_at = ?,
         review_note = COALESCE(?, review_note),
         reviewed_by = COALESCE(?, reviewed_by),
         reviewed_at = CASE WHEN ? IS NOT NULL THEN datetime('now') ELSE reviewed_at END,
         author_name = COALESCE(?, author_name),
         author_email = COALESCE(?, author_email),
         author_bio = COALESCE(?, author_bio), updated_at = datetime('now')
     WHERE slug = ?`
  )
    .bind(
      targetSlug,
      category,
      kicker,
      translated.kickerFil,
      title,
      translated.titleFil,
      deck,
      translated.deckFil,
      content,
      translated.bodyFil,
      translated.translationsJson,
      photoUrl,
      photoCaption,
      videoAspect,
      videoPoster,
      videoDuration,
      videoType,
      status,
      isFeatured ? 1 : 0,
      isLongRead ? 1 : 0,
      eventDate,
      eventLocation,
      eventUrl,
      publishAt,
      nextReviewNote,
      reviewer,
      reviewer,
      authorName,
      authorEmail,
      authorBio,
      slug
    )
    .run();

  if (targetSlug !== slug) {
    await recordSlugRename(env.DB as unknown as RedirectD1Database, slug, targetSlug);
  }

  if (status === 'published' && body.shareToSocials !== false) {
    await triggerSocialAutopostIfNeeded(env.DB, env, targetSlug, title, deck);
  }

  return json({ ok: true, slug: targetSlug, status, publishAt });
}

export async function onRequestDelete({ request, env }: PagesContext) {
  if (!env.DB) {
    return json({ ok: false, error: 'D1 database binding (DB) is not configured.' }, 503);
  }

  const user = await verifyApiOrClerkRequest(request, env);
  if (!user) {
    return json({ ok: false, error: 'Authentication required.' }, 401);
  }
  if (user.role !== 'admin') {
    return json({ ok: false, error: 'Only admin accounts can delete articles.' }, 403);
  }

  const url = new URL(request.url);
  const slug = (url.searchParams.get('slug') || '').trim();
  if (!slug) {
    return json({ ok: false, error: 'Missing slug parameter.' }, 400);
  }

  await env.DB.prepare('DELETE FROM articles WHERE slug = ?').bind(slug).run();
  await deleteArticleComments(env.DB, slug);
  await unlinkStoryArticle(env.DB, slug);
  return json({ ok: true, deleted: slug });
}
