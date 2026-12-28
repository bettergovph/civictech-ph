-- When a ready article should go live by itself (UTC, "YYYY-MM-DD HH:MM:SS"). Empty = not scheduled.
ALTER TABLE articles ADD COLUMN publish_at TEXT NOT NULL DEFAULT '';
