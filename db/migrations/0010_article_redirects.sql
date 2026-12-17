CREATE TABLE IF NOT EXISTS article_redirects (
  old_slug TEXT PRIMARY KEY,
  new_slug TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_article_redirects_new_slug
  ON article_redirects (new_slug);
