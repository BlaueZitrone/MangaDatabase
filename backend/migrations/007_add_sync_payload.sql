ALTER TABLE manga ADD COLUMN sync_chapters_payload TEXT;
ALTER TABLE manga ADD COLUMN sync_last_fetched_at DATETIME;
