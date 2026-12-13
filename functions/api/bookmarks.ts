import type { D1Database } from '../_lib/apiKeys';
import { verifyApiOrClerkRequest } from '../_lib/clerkAuth';

export interface BookmarksEnv {
  DB?: D1Database;
  CLERK_ISSUER?: string;
  CLERK_SECRET_KEY?: string;
  CLERK_AUTHORIZED_PARTIES?: string;
}

interface BookmarkRow {
  story_id: string;
  headline: string;
  category: string;
  outlets_json: string;
  outlet_count: number;
  last_seen_at: string;
  reasons_json: string;
  bookmarked_by_id: string;
  bookmarked_by_name: string;
  created_at: string;
}

const ALLOWED_ROLES = new Set(['writer', 'reviewer', 'editor', 'admin']);

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

let ensuredBookmarksTable = false;
export async function ensureBookmarksTable(db: D1Database) {
  if (ensuredBookmarksTable) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS topic_bookmarks (
        story_id TEXT PRIMARY KEY,
        headline TEXT NOT NULL,
        category TEXT NOT NULL DEFAULT '',
        outlets_json TEXT NOT NULL DEFAULT '[]',
        outlet_count INTEGER NOT NULL DEFAULT 0,
        last_seen_at TEXT NOT NULL DEFAULT '',
        reasons_json TEXT NOT NULL DEFAULT '[]',
        bookmarked_by_id TEXT NOT NULL,
        bookmarked_by_name TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();
  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_topic_bookmarks_created_at
       ON topic_bookmarks (created_at DESC)`
    )
    .run();
  ensuredBookmarksTable = true;
}

function safeJsonArray(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function serializeBookmark(row: BookmarkRow) {
  return {
    storyId: row.story_id,
    headline: row.headline,
    category: row.category,
    outlets: safeJsonArray(row.outlets_json),
    outletCount: row.outlet_count,
    lastSeenAt: row.last_seen_at,
    reasons: safeJsonArray(row.reasons_json),
    bookmarkedById: row.bookmarked_by_id,
    bookmarkedByName: row.bookmarked_by_name,
    createdAt: row.created_at,
  };
}

async function requireStaff(
  request: Request,
  env: BookmarksEnv,
  verifyUser: typeof verifyApiOrClerkRequest
): Promise<
  | { ok: true; user: NonNullable<Awaited<ReturnType<typeof verifyApiOrClerkRequest>>>; db: D1Database }
  | { ok: false; error: Response }
> {
  const user = await verifyUser(request, env);
  if (!user) return { ok: false, error: json({ ok: false, error: 'Authentication required.' }, 401) };
  if (!ALLOWED_ROLES.has(user.role)) {
    return {
      ok: false,
      error: json(
        { ok: false, error: 'Only writer, reviewer, editor, or admin accounts can access topic bookmarks.' },
        403
      ),
    };
  }
  if (!env.DB) {
    return { ok: false, error: json({ ok: false, error: 'Database is not configured.' }, 503) };
  }
  await ensureBookmarksTable(env.DB);
  return { ok: true, user, db: env.DB };
}

export async function handleBookmarksGet(
  request: Request,
  env: BookmarksEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const auth = await requireStaff(request, env, verifyUser);
  if (!auth.ok) return auth.error;

  const { results } = await auth.db
    .prepare(
      `SELECT story_id, headline, category, outlets_json, outlet_count, last_seen_at,
              reasons_json, bookmarked_by_id, bookmarked_by_name, created_at
       FROM topic_bookmarks
       ORDER BY created_at DESC`
    )
    .all<BookmarkRow>();

  return json({
    ok: true,
    bookmarks: (results ?? []).map(serializeBookmark),
  });
}

export async function handleBookmarksPost(
  request: Request,
  env: BookmarksEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const auth = await requireStaff(request, env, verifyUser);
  if (!auth.ok) return auth.error;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Invalid JSON body.' }, 400);
  }

  const storyId = typeof body.storyId === 'string' ? body.storyId.trim() : '';
  const headline = typeof body.headline === 'string' ? body.headline.trim() : '';
  if (!storyId || !headline) {
    return json({ ok: false, error: 'storyId and headline are required.' }, 400);
  }

  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const outlets = Array.isArray(body.outlets)
    ? body.outlets.filter((x): x is string => typeof x === 'string').slice(0, 30)
    : [];
  const outletCount =
    typeof body.outletCount === 'number' && Number.isFinite(body.outletCount)
      ? Math.max(0, Math.round(body.outletCount))
      : outlets.length;
  const lastSeenAt = typeof body.lastSeenAt === 'string' ? body.lastSeenAt.trim() : '';
  const reasons = Array.isArray(body.reasons)
    ? body.reasons.filter((x): x is string => typeof x === 'string').slice(0, 20)
    : [];
  const bookmarkedByName = auth.user.name || auth.user.email || 'Staff';

  await auth.db
    .prepare(
      `INSERT INTO topic_bookmarks (
         story_id, headline, category, outlets_json, outlet_count, last_seen_at,
         reasons_json, bookmarked_by_id, bookmarked_by_name, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
       ON CONFLICT(story_id) DO UPDATE SET
         headline = excluded.headline,
         category = excluded.category,
         outlets_json = excluded.outlets_json,
         outlet_count = excluded.outlet_count,
         last_seen_at = excluded.last_seen_at,
         reasons_json = excluded.reasons_json`
    )
    .bind(
      storyId,
      headline,
      category,
      JSON.stringify(outlets),
      outletCount,
      lastSeenAt,
      JSON.stringify(reasons),
      auth.user.userId,
      bookmarkedByName
    )
    .run();

  return json({ ok: true, storyId });
}

export async function handleBookmarksDelete(
  request: Request,
  env: BookmarksEnv,
  verifyUser: typeof verifyApiOrClerkRequest = verifyApiOrClerkRequest
): Promise<Response> {
  const auth = await requireStaff(request, env, verifyUser);
  if (!auth.ok) return auth.error;

  const url = new URL(request.url);
  const storyId = (url.searchParams.get('storyId') || '').trim();
  if (!storyId) {
    return json({ ok: false, error: 'storyId query parameter is required.' }, 400);
  }

  await auth.db.prepare('DELETE FROM topic_bookmarks WHERE story_id = ?').bind(storyId).run();
  return json({ ok: true, storyId });
}

export async function onRequestGet({ request, env }: { request: Request; env: BookmarksEnv }) {
  return handleBookmarksGet(request, env);
}

export async function onRequestPost({ request, env }: { request: Request; env: BookmarksEnv }) {
  return handleBookmarksPost(request, env);
}

export async function onRequestDelete({ request, env }: { request: Request; env: BookmarksEnv }) {
  return handleBookmarksDelete(request, env);
}
