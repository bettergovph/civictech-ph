-- Inline review comments on articles (highlight + comment, replies, resolve).
-- Kept in step with ensureArticleCommentsTable in functions/api/article-comments.ts.
CREATE TABLE IF NOT EXISTS article_comments (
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
);

CREATE INDEX IF NOT EXISTS idx_article_comments_slug_created
  ON article_comments (article_slug, created_at);
