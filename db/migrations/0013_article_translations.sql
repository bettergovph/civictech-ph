-- Add JSON map for additional regional language translations (e.g., Bisaya/Cebuano, Ilocano).
ALTER TABLE articles ADD COLUMN translations_json TEXT NOT NULL DEFAULT '';
