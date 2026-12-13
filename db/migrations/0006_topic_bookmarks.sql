-- Staff-bookmarked topic leads from the /seeder feed.
CREATE TABLE IF NOT EXISTS topic_bookmarks (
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
);

CREATE INDEX IF NOT EXISTS idx_topic_bookmarks_created_at
  ON topic_bookmarks (created_at DESC);
