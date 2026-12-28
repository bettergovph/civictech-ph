/**
 * Scheduled publishing: a scheduled article is `ready_to_publish` with `publish_at` set.
 * The Worker's cron trigger publishes it once that time has passed.
 */

interface Statement {
  bind(...values: unknown[]): Statement;
  all<T = unknown>(): Promise<{ results: T[] }>;
}

interface Database {
  prepare(query: string): Statement;
  batch<T = unknown>(statements: Statement[]): Promise<{ results: T[] }[]>;
}

const MAX_DAYS_AHEAD = 366;

/** Same format as SQLite's datetime('now'), so stored times compare and sort as text. */
export function toSqlTime(date: Date): string {
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

export function parsePublishAt(
  raw: unknown,
  now = new Date()
): { ok: true; publishAt: string } | { ok: false; error: string } {
  // A time without an offset would be read in the server's zone, so require one.
  const text = typeof raw === 'string' ? raw.trim() : '';
  const time = /T\d{2}:\d{2}.*(Z|[+-]\d{2}:\d{2})$/i.test(text) ? Date.parse(text) : NaN;
  if (Number.isNaN(time)) return { ok: false, error: 'Choose a valid date and time to publish.' };
  if (time <= now.getTime()) return { ok: false, error: 'Choose a publish time in the future.' };
  if (time > now.getTime() + MAX_DAYS_AHEAD * 86_400_000) {
    return { ok: false, error: 'Articles can be scheduled up to a year ahead.' };
  }
  return { ok: true, publishAt: toSqlTime(new Date(time)) };
}

/** Publishes every article whose time has come and returns their slugs. */
export async function publishDueArticles(db: Database, now = new Date()): Promise<string[]> {
  const due = "status = 'ready_to_publish' AND publish_at != '' AND publish_at <= ?1";
  // A scheduled lead or long read takes the homepage spot only when it goes live. If two are due
  // at once, the later one gets it. With none due, the subquery is NULL and nothing changes.
  const releaseSpot = (column: 'is_featured' | 'is_long_read') =>
    db
      .prepare(
        `UPDATE articles SET ${column} = 0
         WHERE ${column} = 1 AND (status = 'published' OR (${due}))
           AND slug != (SELECT slug FROM articles WHERE ${column} = 1 AND ${due} ORDER BY publish_at DESC, id DESC LIMIT 1)`
      )
      .bind(toSqlTime(now));
  const results = await db.batch<{ slug: string }>([
    releaseSpot('is_featured'),
    releaseSpot('is_long_read'),
    // created_at is the date readers see and the order of every list, so it becomes the go-live time.
    db
      .prepare(
        `UPDATE articles
         SET status = 'published', created_at = publish_at, updated_at = ?1, review_note = '', publish_at = ''
         WHERE ${due}
         RETURNING slug`
      )
      .bind(toSqlTime(now)),
  ]);
  return results[2].results.map((row) => row.slug);
}
