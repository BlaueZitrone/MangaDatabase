-- Drop serialization_status, status_updated_at, and publication_year

ALTER TABLE manga DROP COLUMN serialization_status;
ALTER TABLE manga DROP COLUMN status_updated_at;
ALTER TABLE manga DROP COLUMN publication_year;
