-- Track when an article was auto-posted to Buffer so edits never double-post.
ALTER TABLE articles ADD COLUMN social_posted_at TEXT NOT NULL DEFAULT '';
