-- Migration 005: Remove Preset Tags System
-- We are simplifying to a single free-form tagging system (custom_tags).

DROP TABLE IF EXISTS manga_preset_tags;
DROP TABLE IF EXISTS preset_tags;
DROP TABLE IF EXISTS preset_tag_categories;
