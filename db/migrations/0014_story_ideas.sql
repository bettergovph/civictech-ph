-- Newsroom story board: pitch, approve, claim, then draft.
-- Kept in step with ensureStoryIdeasTable in functions/_lib/storyIdeas.ts.
CREATE TABLE IF NOT EXISTS story_ideas (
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
);

CREATE INDEX IF NOT EXISTS idx_story_ideas_status_created ON story_ideas (status, created_at);
CREATE INDEX IF NOT EXISTS idx_story_ideas_article_slug ON story_ideas (article_slug);
