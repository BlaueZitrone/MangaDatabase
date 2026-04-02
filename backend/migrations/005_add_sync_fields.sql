-- Add sync fields for Xiangxiang external integration
ALTER TABLE manga ADD COLUMN sync_chapter_id VARCHAR(50);
ALTER TABLE manga ADD COLUMN sync_chapter_title VARCHAR(255);
