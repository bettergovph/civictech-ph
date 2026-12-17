import { verifyApiOrClerkRequest } from '../_lib/clerkAuth';

/**
 * Inline review comments on articles (Google Docs style).
 *
 * Reviewers, editors and admins highlight text in an unpublished article and leave a
 * comment. The article's writer sees the highlights, replies, and resolves them.
 * A comment anchors to the quoted text plus a short prefix before it; if the writer
 * later rewrites that passage the comment stays listed but is shown as outdated.
 */

interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  all<T = unknown>(): Promise<{ results: T[] }>;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(query: string): D1PreparedStatement;
}

export interface ArticleCommentsEnv {
  DB?: D1Database;
  CLERK_ISSUER?: string;
  CLERK_SECRET_KEY?: string;
  CLERK_AUTHORIZED_PARTIES?: string;
}

type VerifiedUser = NonNullable<Awaited<ReturnType<typeof verifyApiOrClerkRequest>>>;

interface CommentRow {
  id: string;
  article_slug: string;
  parent_id: string;
  quote: string;
  quote_prefix: string;
  body: string;
  author_id: string;
  author_name: string;
  author_role: string;
  status: string;
  resolved_by: string;
  resolved_at: string;
  created_at: string;
}

interface ArticleRow {
  slug: string;
  status: string;
  author_email: string;
  body_en: string;
}

export const COMMENT_LIMITS = { comment: 2000, quote: 500, prefix: 40, perArticle: 200 };

const REVIEW_ROLES = new Set(['reviewer', 'editor', 'admin']);
const WRITE_ROLES = new Set(['writer', 'editor', 'admin']);

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

const ensuredDbs = new WeakSet<object>();
export async function ensureArticleCommentsTable(db: D1Database) {
  if (ensuredDbs.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS article_comments (
        id TEXT PRIMARY KEY,
        article_slug TEXT NOT NULL,
        parent_id TEXT NOT NULL DEFAULT '',
        quote TEXT NOT NULL DEFAULT '',
        quote_prefix TEXT NOT NULL DEFAULT '',
        body TEXT NOT NULL,
        author_id TEXT NOT NULL,
        author_name TEXT NOT NULL DEFAULT '',
        author_role TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'open',
        resolved_by TEXT NOT NULL DEFAULT '',
        resolved_at TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();
  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_article_comments_slug_created
       ON article_comments (article_slug, created_at)`
    )
    .run();
  ensuredDbs.add(db);
}

/** Unresolved top-level comments on an article. */
export async function countOpenComments(db: D1Database, slug: string): Promise<number> {
  await ensureArticleCommentsTable(db);
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM article_comments
       WHERE article_slug = ? AND parent_id = '' AND status = 'open'`
    )
    .bind(slug)
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

export async function deleteArticleComments(db: D1Database, slug: string) {
  await ensureArticleCommentsTable(db);
  await db.prepare('DELETE FROM article_comments WHERE article_slug = ?').bind(slug).run();
}

function isOwner(article: ArticleRow, user: VerifiedUser): boolean {
  const owner = (article.author_email || '').trim().toLowerCase();
  return Boolean(owner) && owner === (user.email || user.userId).trim().toLowerCase();
}

/** Reviewers, editors and admins see every article's comments; writers only their own. */
function canAccess(article: ArticleRow, user: VerifiedUser): boolean {
  if (REVIEW_ROLES.has(user.role)) return true;
  return WRITE_ROLES.has(user.role) && isOwner(article, user);
}

function serialize(row: CommentRow) {
  return {
    id: row.id,
    parentId: row.parent_id || null,
    quote: row.quote,
    quotePrefix: row.quote_prefix,
    body: row.body,
    authorId: row.author_id,
    authorName: row.author_name,
    authorRole: row.author_role,
    status: row.status === 'resolved' ? 'resolved' : 'open',
    resolvedBy: row.resolved_by,
    resolvedAt: row.resolved_at,
    createdAt: row.created_at,
  };
}

async function authenticate(
  request: Request,
  env: ArticleCommentsEnv,
  verifyUser: typeof verifyApiOrClerkRequest
): Promise<{ ok: true; user: VerifiedUser; db: D1Database } | { ok: false; error: Response }> {
  if (!env.DB) return { ok: false, error: json({ ok: false, error: 'Database is not configured.' }, 503) };
  const user = await verifyUser(request, env);
  if (!user) return { ok: false, error: json({ ok: false, error: 'Authentication required.' }, 401) };
  if (!REVIEW_ROLES.has(user.role) && !WRITE_ROLES.has(user.role)) {
    return { ok: false, error: json({ ok: false, error: 'Writer, reviewer, editor, or admin role required.' }, 403) };
  }
  await ensureArticleCommentsTable(env.DB);
  return { ok: true, user, db: env.DB };
}

async function loadArticle(db: D1Database, slug: string): Promise<ArticleRow | null> {
  if (!slug) return null;
  return db
    .prepare('SELECT slug, status, author_email, body_en FROM articles WHERE slug = ?')
    .bind(slug)
    .first<ArticleRow>();
}

const notFound = () => json({ ok: false, error: 'Article not found.' }, 404);

async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

const text = (value: unknown) => (typeof value === 'string' ? value : '');

export async function handleCommentsGet(
  request: Request,
  env: ArticleCommentsEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const auth = await authenticate(request, env, verifyUser);
  if (!auth.ok) return auth.error;
  const slug = (new URL(request.url).searchParams.get('slug') || '').trim();
  const article = await loadArticle(auth.db, slug);
  // Same 404 for missing and forbidden, so writers can't probe other drafts.
  if (!article || !canAccess(article, auth.user)) return notFound();
  const { results } = await auth.db
    .prepare(
      `SELECT * FROM article_comments WHERE article_slug = ?
       ORDER BY created_at ASC, rowid ASC`
    )
    .bind(slug)
    .all<CommentRow>();
  const comments = (results ?? []).map(serialize);
  return json({
    ok: true,
    comments,
    openCount: comments.filter((c) => !c.parentId && c.status === 'open').length,
  });
}

export async function handleCommentsPost(
  request: Request,
  env: ArticleCommentsEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const auth = await authenticate(request, env, verifyUser);
  if (!auth.ok) return auth.error;
  const body = await readBody(request);
  if (!body) return json({ ok: false, error: 'Invalid JSON body.' }, 400);

  const comment = text(body.comment).trim();
  if (!comment) return json({ ok: false, error: 'Write a comment first.' }, 400);
  if (comment.length > COMMENT_LIMITS.comment) {
    return json({ ok: false, error: `Comments are limited to ${COMMENT_LIMITS.comment} characters.` }, 400);
  }

  const parentId = text(body.parentId).trim();
  let slug: string;
  let quote = '';
  let quotePrefix = '';

  if (parentId) {
    // Reply: anyone who can see the thread (reviewers, or the article's writer).
    const parent = await auth.db
      .prepare('SELECT id, article_slug, parent_id FROM article_comments WHERE id = ?')
      .bind(parentId)
      .first<{ id: string; article_slug: string; parent_id: string }>();
    if (!parent) return json({ ok: false, error: 'Comment not found.' }, 404);
    if (parent.parent_id) return json({ ok: false, error: 'Reply to the original comment instead.' }, 400);
    const article = await loadArticle(auth.db, parent.article_slug);
    if (!article || !canAccess(article, auth.user)) return json({ ok: false, error: 'Comment not found.' }, 404);
    slug = article.slug;
  } else {
    // New highlight comment: reviewers, editors and admins only, on unpublished articles.
    const article = await loadArticle(auth.db, text(body.slug).trim());
    if (!article || !canAccess(article, auth.user)) return notFound();
    if (!REVIEW_ROLES.has(auth.user.role)) {
      return json({ ok: false, error: 'Only reviewers, editors, or admins can add review comments.' }, 403);
    }
    if (article.status === 'published') {
      return json({ ok: false, error: 'Review comments can only be added before an article is published.' }, 400);
    }
    quote = text(body.quote);
    quotePrefix = text(body.quotePrefix).slice(-COMMENT_LIMITS.prefix);
    if (!quote.trim()) return json({ ok: false, error: 'Highlight the text you want to comment on.' }, 400);
    if (quote.length > COMMENT_LIMITS.quote) {
      return json({ ok: false, error: `Highlight at most ${COMMENT_LIMITS.quote} characters.` }, 400);
    }
    if (!article.body_en.includes(quote)) {
      return json({ ok: false, error: 'The highlighted text is no longer in the article. Reload and try again.' }, 409);
    }
    slug = article.slug;
  }

  const count = await auth.db
    .prepare('SELECT COUNT(*) AS n FROM article_comments WHERE article_slug = ?')
    .bind(slug)
    .first<{ n: number }>();
  if (Number(count?.n ?? 0) >= COMMENT_LIMITS.perArticle) {
    return json({ ok: false, error: 'This article has reached the comment limit. Resolve or delete old comments first.' }, 400);
  }

  const id = crypto.randomUUID();
  const authorName = (auth.user.name || auth.user.email || 'Staff').trim();
  const row = await auth.db
    .prepare(
      `INSERT INTO article_comments
         (id, article_slug, parent_id, quote, quote_prefix, body, author_id, author_name, author_role)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       RETURNING *`
    )
    .bind(id, slug, parentId, quote, quotePrefix, comment, auth.user.userId, authorName, auth.user.role)
    .first<CommentRow>();
  return json({ ok: true, comment: row ? serialize(row) : null }, 201);
}

export async function handleCommentsPatch(
  request: Request,
  env: ArticleCommentsEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const auth = await authenticate(request, env, verifyUser);
  if (!auth.ok) return auth.error;
  const body = await readBody(request);
  if (!body) return json({ ok: false, error: 'Invalid JSON body.' }, 400);
  const commentId = text(body.commentId).trim();
  if (!commentId || typeof body.resolved !== 'boolean') {
    return json({ ok: false, error: 'commentId and resolved (true or false) are required.' }, 400);
  }
  const existing = await auth.db
    .prepare('SELECT * FROM article_comments WHERE id = ?')
    .bind(commentId)
    .first<CommentRow>();
  if (!existing) return json({ ok: false, error: 'Comment not found.' }, 404);
  if (existing.parent_id) return json({ ok: false, error: 'Resolve the original comment instead of a reply.' }, 400);
  const article = await loadArticle(auth.db, existing.article_slug);
  if (!article || !canAccess(article, auth.user)) return json({ ok: false, error: 'Comment not found.' }, 404);

  const resolvedBy = body.resolved ? (auth.user.name || auth.user.email || 'Staff').trim() : '';
  const row = await auth.db
    .prepare(
      `UPDATE article_comments
       SET status = ?, resolved_by = ?, resolved_at = CASE WHEN ? = 'resolved' THEN datetime('now') ELSE '' END
       WHERE id = ?
       RETURNING *`
    )
    .bind(body.resolved ? 'resolved' : 'open', resolvedBy, body.resolved ? 'resolved' : 'open', commentId)
    .first<CommentRow>();
  return json({ ok: true, comment: row ? serialize(row) : null });
}

export async function handleCommentsDelete(
  request: Request,
  env: ArticleCommentsEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const auth = await authenticate(request, env, verifyUser);
  if (!auth.ok) return auth.error;
  const id = (new URL(request.url).searchParams.get('id') || '').trim();
  if (!id) return json({ ok: false, error: 'id query parameter is required.' }, 400);
  const existing = await auth.db
    .prepare('SELECT * FROM article_comments WHERE id = ?')
    .bind(id)
    .first<CommentRow>();
  if (!existing) return json({ ok: false, error: 'Comment not found.' }, 404);
  const article = await loadArticle(auth.db, existing.article_slug);
  if (!article || !canAccess(article, auth.user)) return json({ ok: false, error: 'Comment not found.' }, 404);
  if (existing.author_id !== auth.user.userId && auth.user.role !== 'admin') {
    return json({ ok: false, error: 'You can only delete your own comments.' }, 403);
  }
  // Deleting a comment also removes its replies.
  await auth.db.prepare('DELETE FROM article_comments WHERE id = ? OR parent_id = ?').bind(id, id).run();
  return json({ ok: true, deleted: id });
}

export const onRequestGet = ({ request, env }: { request: Request; env: ArticleCommentsEnv }) =>
  handleCommentsGet(request, env);
export const onRequestPost = ({ request, env }: { request: Request; env: ArticleCommentsEnv }) =>
  handleCommentsPost(request, env);
export const onRequestPatch = ({ request, env }: { request: Request; env: ArticleCommentsEnv }) =>
  handleCommentsPatch(request, env);
export const onRequestDelete = ({ request, env }: { request: Request; env: ArticleCommentsEnv }) =>
  handleCommentsDelete(request, env);
