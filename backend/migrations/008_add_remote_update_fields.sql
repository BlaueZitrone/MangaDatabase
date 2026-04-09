ALTER TABLE manga ADD COLUMN has_remote_update BOOLEAN DEFAULT 0;
ALTER TABLE manga ADD COLUMN update_checked_at DATETIME;
