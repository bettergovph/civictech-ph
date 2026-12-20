import { verifyApiOrClerkRequest } from '../_lib/clerkAuth';
import { ensureStoryIdeasTable } from '../_lib/storyIdeas';
import { ensureReviewColumns, findUniqueSlug, slugify } from './articles';

/**
 * Newsroom story board.
 *
 * Staff pitch a story; an editor approves or declines it. Approved stories are open for a
 * writer to claim, or go straight to the pitcher if they asked to write it. The writer then
 * starts a draft, and the card follows that article until it is published.
 *
 * Stored status: pitched -> open -> claimed, or pitched -> declined. Once a draft exists the
 * rest of the progress (draft, in review, ready, published) is read from the article itself.
 */

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = unknown>(): Promise<{ results: T[] }>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface StoryIdeasEnv {
  DB?: D1Database;
  CLERK_ISSUER?: string;
  CLERK_SECRET_KEY?: string;
  CLERK_AUTHORIZED_PARTIES?: string;
}

type VerifiedUser = NonNullable<Awaited<ReturnType<typeof verifyApiOrClerkRequest>>>;

interface StoryRow {
  id: string;
  title: string;
  angle: string;
  category: string;
  format: string;
  sources: string;
  status: string;
  wants_to_write: number;
  pitched_by_id: string;
  pitched_by_name: string;
  claimed_by_id: string;
  claimed_by_name: string;
  claimed_at: string;
  reviewed_by: string;
  review_note: string;
  article_slug: string;
  article_status?: string | null;
  created_at: string;
}

export const STORY_LIMITS = { title: 160, angle: 600, format: 60, sources: 600, note: 500, perImport: 50 };

const WRITE_ROLES = new Set(['writer', 'editor', 'admin']);
const EDIT_ROLES = new Set(['editor', 'admin']);
const STAFF_ROLES = new Set(['writer', 'reviewer', 'editor', 'admin']);

const SELECT_STORY = `SELECT s.*, a.status AS article_status
  FROM story_ideas s LEFT JOIN articles a ON s.article_slug != '' AND a.slug = s.article_slug`;

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const fail = (error: string, status: number) => json({ ok: false, error }, status);
const notFound = () => fail('Story not found.', 404);
/** Never falls back to the email address: this name is shown to all staff. */
const displayName = (user: VerifiedUser) => user.name?.trim() || 'Newsroom member';

function serialize(row: StoryRow) {
  return {
    id: row.id,
    title: row.title,
    angle: row.angle,
    category: row.category,
    format: row.format,
    sources: row.sources,
    status: row.status,
    wantsToWrite: Boolean(row.wants_to_write),
    pitchedById: row.pitched_by_id,
    pitchedByName: row.pitched_by_name,
    claimedById: row.claimed_by_id,
    claimedByName: row.claimed_by_name,
    claimedAt: row.claimed_at,
    reviewedBy: row.reviewed_by,
    reviewNote: row.review_note,
    articleSlug: row.article_slug,
    articleStatus: row.article_status || '',
    createdAt: row.created_at,
  };
}

/** Declined pitches stay between the pitcher and the editors. */
function canSee(row: StoryRow, user: VerifiedUser): boolean {
  return row.status !== 'declined' || EDIT_ROLES.has(user.role) || row.pitched_by_id === user.userId;
}

interface StoryFields {
  title: string;
  angle: string;
  category: string;
  format: string;
  sources: string;
}

const LABELS: Record<keyof StoryFields, string> = {
  title: 'Title',
  angle: 'Angle',
  category: 'Category',
  format: 'Format',
  sources: 'Sources',
};

function readFields(input: Record<string, unknown>): StoryFields | string {
  const fields = {} as StoryFields;
  for (const key of Object.keys(LABELS) as (keyof StoryFields)[]) {
    const value = input[key];
    if (value !== undefined && typeof value !== 'string') return `Invalid ${key}.`;
    fields[key] = (value || '').trim();
  }
  fields.title = fields.title.replace(/\s+/g, ' ');
  if (!fields.title) return 'Give the story a working title.';
  for (const key of ['title', 'angle', 'format', 'sources'] as const) {
    if (fields[key].length > STORY_LIMITS[key]) return `${LABELS[key]} is limited to ${STORY_LIMITS[key]} characters.`;
  }
  if (!/^[a-z0-9-]{0,40}$/.test(fields.category)) return 'Invalid category.';
  return fields;
}

async function authenticate(
  request: Request,
  env: StoryIdeasEnv
): Promise<{ ok: true; user: VerifiedUser; db: D1Database } | { ok: false; error: Response }> {
  if (!env.DB) return { ok: false, error: fail('Database is not configured.', 503) };
  const user = await verifyApiOrClerkRequest(request, env);
  if (!user) return { ok: false, error: fail('Authentication required.', 401) };
  if (!STAFF_ROLES.has(user.role)) {
    return { ok: false, error: fail('Writer, reviewer, editor, or admin role required.', 403) };
  }
  await ensureStoryIdeasTable(env.DB);
  return { ok: true, user, db: env.DB };
}

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

async function loadStory(db: D1Database, id: string): Promise<StoryRow | null> {
  return id ? db.prepare(`${SELECT_STORY} WHERE s.id = ?`).bind(id).first<StoryRow>() : null;
}

async function insertStory(
  db: D1Database,
  user: VerifiedUser,
  fields: StoryFields,
  status: 'pitched' | 'open' | 'claimed',
  wantsToWrite: boolean
): Promise<string> {
  const id = crypto.randomUUID();
  const name = displayName(user);
  const claimed = status === 'claimed';
  await db
    .prepare(
      `INSERT INTO story_ideas
         (id, title, angle, category, format, sources, status, wants_to_write, pitched_by_id, pitched_by_name,
          claimed_by_id, claimed_by_name, claimed_at, reviewed_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CASE WHEN ? THEN datetime('now') ELSE '' END, ?)`
    )
    .bind(
      id,
      fields.title,
      fields.angle,
      fields.category,
      fields.format,
      fields.sources,
      status,
      wantsToWrite ? 1 : 0,
      user.userId,
      name,
      claimed ? user.userId : '',
      claimed ? name : '',
      claimed ? 1 : 0,
      status === 'pitched' ? '' : name
    )
    .run();
  return id;
}

export async function onRequestGet({ request, env }: { request: Request; env: StoryIdeasEnv }): Promise<Response> {
  const auth = await authenticate(request, env);
  if (!auth.ok) return auth.error;
  const { results } = await auth.db
    .prepare(`${SELECT_STORY} ORDER BY s.created_at ASC, s.rowid ASC`)
    .all<StoryRow>();
  return json({ ok: true, stories: (results ?? []).filter((row) => canSee(row, auth.user)).map(serialize) });
}

export async function onRequestPost({ request, env }: { request: Request; env: StoryIdeasEnv }): Promise<Response> {
  const auth = await authenticate(request, env);
  if (!auth.ok) return auth.error;
  const { user, db } = auth;
  const body = await readBody(request);
  if (!body) return fail('Invalid JSON body.', 400);

  if (body.ideas !== undefined) {
    if (!EDIT_ROLES.has(user.role)) return fail('Only editors or admins can import a story list.', 403);
    if (!Array.isArray(body.ideas) || body.ideas.length === 0) return fail('No stories to import.', 400);
    if (body.ideas.length > STORY_LIMITS.perImport) {
      return fail(`Import at most ${STORY_LIMITS.perImport} stories at a time.`, 400);
    }
    // Check every row before saving any, so a bad row cannot leave half a list behind.
    const rows: StoryFields[] = [];
    for (const [index, idea] of body.ideas.entries()) {
      const fields = idea && typeof idea === 'object' ? readFields(idea as Record<string, unknown>) : 'Invalid story.';
      if (typeof fields === 'string') return fail(`Story ${index + 1}: ${fields}`, 400);
      rows.push(fields);
    }
    const { results } = await db.prepare('SELECT title FROM story_ideas').all<{ title: string }>();
    const known = new Set((results ?? []).map((row) => row.title.toLowerCase()));
    let added = 0;
    for (const fields of rows) {
      const key = fields.title.toLowerCase();
      if (known.has(key)) continue;
      known.add(key);
      await insertStory(db, user, fields, 'open', false);
      added += 1;
    }
    return json({ ok: true, added, skipped: rows.length - added }, 201);
  }

  const fields = readFields(body);
  if (typeof fields === 'string') return fail(fields, 400);
  if (!fields.angle) return fail('Say in a sentence or two what the story is about.', 400);
  const wantsToWrite = body.wantsToWrite === true && WRITE_ROLES.has(user.role);
  // Editors approve pitches, so their own ideas skip the queue.
  const status = !EDIT_ROLES.has(user.role) ? 'pitched' : wantsToWrite ? 'claimed' : 'open';
  const row = await loadStory(db, await insertStory(db, user, fields, status, wantsToWrite));
  return json({ ok: true, story: row ? serialize(row) : null }, 201);
}

async function startDraft(db: D1Database, user: VerifiedUser, story: StoryRow): Promise<Response> {
  if (story.claimed_by_id !== user.userId) return fail('Only the writer who claimed this story can start the draft.', 403);
  if (story.article_slug) return fail('This story already has a draft.', 409);
  await ensureReviewColumns(db);
  const slug = await findUniqueSlug(db, slugify(story.title) || 'story');
  // Reserve the link first: a double click, or a release in another tab, then cannot leave two drafts.
  const reserved = await db
    .prepare(
      `UPDATE story_ideas SET article_slug = ?, updated_at = datetime('now')
       WHERE id = ? AND status = 'claimed' AND claimed_by_id = ? AND article_slug = '' RETURNING id`
    )
    .bind(slug, story.id, user.userId)
    .first();
  if (!reserved) return fail('This story changed in the meantime. Refresh the board and try again.', 409);

  const category = story.category || 'open-data';
  const kicker = category.replace(/-/g, ' ');
  try {
    await db
      .prepare(
        `INSERT INTO articles (slug, category, kicker_en, kicker_fil, title_en, title_fil, deck_en, deck_fil, body_en, body_fil,
           author_name, author_email, author_bio, photo_url, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, ?, ?, '/images/congress-session.jpg', 'draft')`
      )
      .bind(
        slug, category, kicker, kicker, story.title, story.title, story.angle, story.angle,
        // Public byline, with the same fallback the articles API uses.
        user.name?.trim() || 'CivicTech Journal Newsroom', user.email || user.userId, user.bio || ''
      )
      .run();
  } catch {
    await db.prepare("UPDATE story_ideas SET article_slug = '' WHERE id = ? AND article_slug = ?").bind(story.id, slug).run();
    return fail('Could not create the draft. Please try again.', 500);
  }
  const row = await loadStory(db, story.id);
  return json({ ok: true, slug, story: row ? serialize(row) : null }, 201);
}

export async function onRequestPatch({ request, env }: { request: Request; env: StoryIdeasEnv }): Promise<Response> {
  const auth = await authenticate(request, env);
  if (!auth.ok) return auth.error;
  const { user, db } = auth;
  const body = await readBody(request);
  if (!body) return fail('Invalid JSON body.', 400);
  const story = await loadStory(db, typeof body.id === 'string' ? body.id.trim() : '');
  if (!story || !canSee(story, user)) return notFound();
  const isEditor = EDIT_ROLES.has(user.role);
  const name = displayName(user);

  // Every update repeats the expected state in its WHERE clause, so two people acting on
  // the same card at once cannot overwrite each other: the second one gets a 409.
  let updated: { id: string } | null = null;
  switch (body.action) {
    case 'approve':
      if (!isEditor) return fail('Only editors or admins can approve pitches.', 403);
      updated = await db
        .prepare(
          `UPDATE story_ideas
           SET status = CASE WHEN wants_to_write = 1 THEN 'claimed' ELSE 'open' END,
               claimed_by_id = CASE WHEN wants_to_write = 1 THEN pitched_by_id ELSE '' END,
               claimed_by_name = CASE WHEN wants_to_write = 1 THEN pitched_by_name ELSE '' END,
               claimed_at = CASE WHEN wants_to_write = 1 THEN datetime('now') ELSE '' END,
               reviewed_by = ?, review_note = '', updated_at = datetime('now')
           WHERE id = ? AND status IN ('pitched', 'declined') RETURNING id`
        )
        .bind(name, story.id)
        .first<{ id: string }>();
      break;
    case 'decline': {
      if (!isEditor) return fail('Only editors or admins can decline pitches.', 403);
      const note = typeof body.note === 'string' ? body.note.trim() : '';
      if (note.length > STORY_LIMITS.note) return fail(`Notes are limited to ${STORY_LIMITS.note} characters.`, 400);
      updated = await db
        .prepare(
          `UPDATE story_ideas SET status = 'declined', reviewed_by = ?, review_note = ?, updated_at = datetime('now')
           WHERE id = ? AND status = 'pitched' RETURNING id`
        )
        .bind(name, note, story.id)
        .first<{ id: string }>();
      break;
    }
    case 'claim':
      if (!WRITE_ROLES.has(user.role)) return fail('Only writers, editors, or admins can claim stories.', 403);
      updated = await db
        .prepare(
          `UPDATE story_ideas
           SET status = 'claimed', claimed_by_id = ?, claimed_by_name = ?, claimed_at = datetime('now'), updated_at = datetime('now')
           WHERE id = ? AND status = 'open' RETURNING id`
        )
        .bind(user.userId, name, story.id)
        .first<{ id: string }>();
      if (!updated && (story.status === 'open' || story.status === 'claimed')) {
        return fail('This story has already been claimed.', 409);
      }
      break;
    case 'release':
      if (!isEditor && story.claimed_by_id !== user.userId) return fail('Only the writer or an editor can release this story.', 403);
      if (story.article_status === 'published') return fail('This story is already published.', 409);
      // Any draft stays in its writer's archive; only the link to the board is dropped.
      updated = await db
        .prepare(
          `UPDATE story_ideas
           SET status = 'open', claimed_by_id = '', claimed_by_name = '', claimed_at = '', wants_to_write = 0,
               article_slug = '', updated_at = datetime('now')
           WHERE id = ? AND status = 'claimed' AND claimed_by_id = ? RETURNING id`
        )
        .bind(story.id, story.claimed_by_id)
        .first<{ id: string }>();
      break;
    case 'start_draft':
      return startDraft(db, user, story);
    case 'edit': {
      if (!isEditor && !(story.pitched_by_id === user.userId && story.status === 'pitched')) {
        return fail('You can only edit your own pitch before it is reviewed.', 403);
      }
      const fields = readFields(body);
      if (typeof fields === 'string') return fail(fields, 400);
      updated = await db
        .prepare(
          `UPDATE story_ideas SET title = ?, angle = ?, category = ?, format = ?, sources = ?, updated_at = datetime('now')
           WHERE id = ? AND status = ? RETURNING id`
        )
        .bind(fields.title, fields.angle, fields.category, fields.format, fields.sources, story.id, story.status)
        .first<{ id: string }>();
      break;
    }
    default:
      return fail('Valid actions: approve, decline, claim, release, start_draft, edit.', 400);
  }

  if (!updated) return fail('This story changed in the meantime. Refresh the board and try again.', 409);
  const row = await loadStory(db, story.id);
  return json({ ok: true, story: row ? serialize(row) : null });
}

export async function onRequestDelete({ request, env }: { request: Request; env: StoryIdeasEnv }): Promise<Response> {
  const auth = await authenticate(request, env);
  if (!auth.ok) return auth.error;
  const { user, db } = auth;
  const story = await loadStory(db, (new URL(request.url).searchParams.get('id') || '').trim());
  if (!story || !canSee(story, user)) return notFound();
  const ownPitch = story.pitched_by_id === user.userId && (story.status === 'pitched' || story.status === 'declined');
  if (!ownPitch && !EDIT_ROLES.has(user.role)) return fail('You can only withdraw your own pitch before it is approved.', 403);
  // Repeat the status, so a pitch approved or claimed a moment ago is not deleted by mistake.
  const deleted = await db
    .prepare('DELETE FROM story_ideas WHERE id = ? AND status = ? RETURNING id')
    .bind(story.id, story.status)
    .first();
  if (!deleted) return fail('This story changed in the meantime. Refresh the board and try again.', 409);
  return json({ ok: true, deleted: story.id });
}
