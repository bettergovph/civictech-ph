interface RedirectD1PreparedStatement {
  bind(...values: unknown[]): RedirectD1PreparedStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ success: boolean }>;
}

export interface RedirectD1Database {
  prepare(query: string): RedirectD1PreparedStatement;
}

const ensuredDbs = new WeakSet<RedirectD1Database>();

export async function ensureArticleRedirectsTable(db: RedirectD1Database): Promise<void> {
  if (ensuredDbs.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS article_redirects (
        old_slug TEXT PRIMARY KEY,
        new_slug TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();
  await db
    .prepare(
      `CREATE INDEX IF NOT EXISTS idx_article_redirects_new_slug
       ON article_redirects (new_slug)`
    )
    .run();
  ensuredDbs.add(db);
}

export async function resolveRedirectSlug(
  db: RedirectD1Database,
  oldSlug: string
): Promise<string | null> {
  await ensureArticleRedirectsTable(db);
  const row = await db
    .prepare('SELECT new_slug FROM article_redirects WHERE old_slug = ?')
    .bind(oldSlug)
    .first<{ new_slug?: string }>();
  return row?.new_slug ? row.new_slug : null;
}

/**
 * Records a slug rename redirect (`oldSlug -> newSlug`), collapses any existing
 * redirect chains pointing to `oldSlug`, removes any stale self-redirect on
 * `newSlug`, and updates optional referencing tables (`article_comments`,
 * `news_desk_stories`, `story_ideas`).
 */
export async function recordSlugRename(
  db: RedirectD1Database,
  oldSlug: string,
  newSlug: string
): Promise<void> {
  if (!oldSlug || !newSlug || oldSlug === newSlug) return;
  await ensureArticleRedirectsTable(db);

  await db
    .prepare('DELETE FROM article_redirects WHERE old_slug = ?')
    .bind(newSlug)
    .run();

  await db
    .prepare(
      `INSERT INTO article_redirects (old_slug, new_slug)
       VALUES (?, ?)
       ON CONFLICT(old_slug) DO UPDATE SET new_slug = excluded.new_slug`
    )
    .bind(oldSlug, newSlug)
    .run();

  await db
    .prepare('UPDATE article_redirects SET new_slug = ? WHERE new_slug = ?')
    .bind(newSlug, oldSlug)
    .run();

  for (const stmt of [
    'UPDATE article_comments SET article_slug = ? WHERE article_slug = ?',
    'UPDATE news_desk_stories SET article_slug = ? WHERE article_slug = ?',
    'UPDATE story_ideas SET article_slug = ? WHERE article_slug = ?',
  ]) {
    try {
      await db.prepare(stmt).bind(newSlug, oldSlug).run();
    } catch {
      // Optional table may not exist in minimal test/local DBs
    }
  }
}
