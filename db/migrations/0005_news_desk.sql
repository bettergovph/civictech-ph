-- News desk: one row per biasd.news story the scheduled pipeline has looked at,
-- so a story is never sent to the model or drafted twice.
CREATE TABLE IF NOT EXISTS news_desk_stories (
  story_id TEXT PRIMARY KEY,
  headline TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  -- The model's checklist for the editor: why it picked the story and which claims to verify.
  editor_notes TEXT NOT NULL DEFAULT '',
  article_slug TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_news_desk_stories_decision
  ON news_desk_stories (decision, updated_at DESC);
