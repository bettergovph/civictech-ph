/**
 * Story board storage shared by the stories API and the articles API.
 * Kept in step with db/migrations/0014_story_ideas.sql.
 */

interface StoryIdeasStatement {
  bind(...values: unknown[]): StoryIdeasStatement;
  run(): Promise<unknown>;
}

export interface StoryIdeasDatabase {
  prepare(query: string): StoryIdeasStatement;
}

const ensuredDbs = new WeakSet<object>();

export async function ensureStoryIdeasTable(db: StoryIdeasDatabase): Promise<void> {
  if (ensuredDbs.has(db)) return;
  await db
    .prepare(
      `CREATE TABLE IF NOT EXISTS story_ideas (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        angle TEXT NOT NULL DEFAULT '',
        category TEXT NOT NULL DEFAULT '',
        format TEXT NOT NULL DEFAULT '',
        sources TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pitched',
        wants_to_write INTEGER NOT NULL DEFAULT 0,
        pitched_by_id TEXT NOT NULL,
        pitched_by_name TEXT NOT NULL DEFAULT '',
        claimed_by_id TEXT NOT NULL DEFAULT '',
        claimed_by_name TEXT NOT NULL DEFAULT '',
        claimed_at TEXT NOT NULL DEFAULT '',
        reviewed_by TEXT NOT NULL DEFAULT '',
        review_note TEXT NOT NULL DEFAULT '',
        article_slug TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )`
    )
    .run();
  await db
    .prepare('CREATE INDEX IF NOT EXISTS idx_story_ideas_status_created ON story_ideas (status, created_at)')
    .run();
  await db
    .prepare('CREATE INDEX IF NOT EXISTS idx_story_ideas_article_slug ON story_ideas (article_slug)')
    .run();
  ensuredDbs.add(db);
}

/** An article was deleted: its story goes back to "claimed, no draft yet". */
export async function unlinkStoryArticle(db: StoryIdeasDatabase, slug: string): Promise<void> {
  if (!slug) return;
  await ensureStoryIdeasTable(db);
  await db
    .prepare("UPDATE story_ideas SET article_slug = '', updated_at = datetime('now') WHERE article_slug = ?")
    .bind(slug)
    .run();
}

/** An article moved to another author: the board should name the new writer. */
export async function reassignStoryArticle(
  db: StoryIdeasDatabase,
  slug: string,
  writer: { userId: string; name: string }
): Promise<void> {
  if (!slug) return;
  await ensureStoryIdeasTable(db);
  await db
    .prepare(
      `UPDATE story_ideas SET claimed_by_id = ?, claimed_by_name = ?, updated_at = datetime('now')
       WHERE article_slug = ?`
    )
    .bind(writer.userId, writer.name, slug)
    .run();
}
