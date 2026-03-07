-- MangaDatabase Schema Migration 001
-- Initial schema for all core entities

-- ============================================
-- Manga (core entity)
-- ============================================
CREATE TABLE IF NOT EXISTS manga (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    original_language TEXT NOT NULL DEFAULT 'ja',
    display_language TEXT,
    publication_year INTEGER,
    serialization_status TEXT NOT NULL DEFAULT 'unknown'
        CHECK (serialization_status IN ('ongoing', 'completed', 'hiatus', 'cancelled', 'unknown')),
    latest_chapter INTEGER,
    status_updated_at DATETIME,
    reading_progress INTEGER,
    personal_notes TEXT,
    created_at DATETIME NOT NULL DEFAULT (datetime('now')),
    updated_at DATETIME NOT NULL DEFAULT (datetime('now'))
);

-- ============================================
-- Manga Titles (multi-language)
-- ============================================
CREATE TABLE IF NOT EXISTS manga_titles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    manga_id INTEGER NOT NULL,
    language_code TEXT NOT NULL,
    title TEXT NOT NULL,
    FOREIGN KEY (manga_id) REFERENCES manga(id) ON DELETE CASCADE,
    UNIQUE(manga_id, language_code)
);

CREATE INDEX idx_manga_titles_manga_id ON manga_titles(manga_id);

-- ============================================
-- Manga Covers (multi-language)
-- ============================================
CREATE TABLE IF NOT EXISTS manga_covers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    manga_id INTEGER NOT NULL,
    language_code TEXT NOT NULL,
    file_path TEXT NOT NULL,
    FOREIGN KEY (manga_id) REFERENCES manga(id) ON DELETE CASCADE,
    UNIQUE(manga_id, language_code)
);

CREATE INDEX idx_manga_covers_manga_id ON manga_covers(manga_id);

-- ============================================
-- Authors
-- ============================================
CREATE TABLE IF NOT EXISTS authors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    aliases TEXT DEFAULT '[]',          -- JSON array of alternative names
    nationality TEXT,
    social_links TEXT DEFAULT '{}',     -- JSON object {platform: url}
    avatar_path TEXT,
    created_at DATETIME NOT NULL DEFAULT (datetime('now')),
    updated_at DATETIME NOT NULL DEFAULT (datetime('now'))
);

-- ============================================
-- Manga-Author relationship (many-to-many)
-- ============================================
CREATE TABLE IF NOT EXISTS manga_authors (
    manga_id INTEGER NOT NULL,
    author_id INTEGER NOT NULL,
    role TEXT NOT NULL DEFAULT 'author', -- author, artist, writer, etc.
    PRIMARY KEY (manga_id, author_id),
    FOREIGN KEY (manga_id) REFERENCES manga(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES authors(id) ON DELETE CASCADE
);

CREATE INDEX idx_manga_authors_author_id ON manga_authors(author_id);

-- ============================================
-- Preset Tag Categories
-- ============================================
CREATE TABLE IF NOT EXISTS preset_tag_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,           -- internal name (e.g. 'genre')
    display_name_en TEXT NOT NULL,
    display_name_zh TEXT NOT NULL,
    selection_mode TEXT NOT NULL DEFAULT 'multi'
        CHECK (selection_mode IN ('single', 'multi'))
);

-- ============================================
-- Preset Tags
-- ============================================
CREATE TABLE IF NOT EXISTS preset_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    name TEXT NOT NULL,                  -- internal name (e.g. 'action')
    display_name_en TEXT NOT NULL,
    display_name_zh TEXT NOT NULL,
    FOREIGN KEY (category_id) REFERENCES preset_tag_categories(id) ON DELETE CASCADE,
    UNIQUE(category_id, name)
);

CREATE INDEX idx_preset_tags_category_id ON preset_tags(category_id);

-- ============================================
-- Manga-Preset Tag relationship (many-to-many)
-- ============================================
CREATE TABLE IF NOT EXISTS manga_preset_tags (
    manga_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    PRIMARY KEY (manga_id, tag_id),
    FOREIGN KEY (manga_id) REFERENCES manga(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES preset_tags(id) ON DELETE CASCADE
);

-- ============================================
-- Custom Tags
-- ============================================
CREATE TABLE IF NOT EXISTS custom_tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    created_at DATETIME NOT NULL DEFAULT (datetime('now'))
);

-- ============================================
-- Manga-Custom Tag relationship (many-to-many)
-- ============================================
CREATE TABLE IF NOT EXISTS manga_custom_tags (
    manga_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    PRIMARY KEY (manga_id, tag_id),
    FOREIGN KEY (manga_id) REFERENCES manga(id) ON DELETE CASCADE,
    FOREIGN KEY (tag_id) REFERENCES custom_tags(id) ON DELETE CASCADE
);

-- ============================================
-- External Links
-- ============================================
CREATE TABLE IF NOT EXISTS external_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    manga_id INTEGER NOT NULL,
    label TEXT NOT NULL,
    url TEXT NOT NULL,
    FOREIGN KEY (manga_id) REFERENCES manga(id) ON DELETE CASCADE
);

CREATE INDEX idx_external_links_manga_id ON external_links(manga_id);

-- ============================================
-- Ratings (6-dimension, all optional)
-- ============================================
CREATE TABLE IF NOT EXISTS ratings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    manga_id INTEGER NOT NULL UNIQUE,
    art_style INTEGER CHECK (art_style BETWEEN 1 AND 10),
    story INTEGER CHECK (story BETWEEN 1 AND 10),
    characters INTEGER CHECK (characters BETWEEN 1 AND 10),
    world_building INTEGER CHECK (world_building BETWEEN 1 AND 10),
    emotional_impact INTEGER CHECK (emotional_impact BETWEEN 1 AND 10),
    overall_enjoyment INTEGER CHECK (overall_enjoyment BETWEEN 1 AND 10),
    FOREIGN KEY (manga_id) REFERENCES manga(id) ON DELETE CASCADE
);

-- ============================================
-- Search index support
-- We use LIKE queries with indexes for search instead of FTS5,
-- as FTS5 may not be available in all SQLite builds.
-- These indexes help optimize search performance.
-- ============================================
CREATE INDEX idx_manga_titles_title ON manga_titles(title COLLATE NOCASE);
CREATE INDEX idx_authors_name ON authors(name COLLATE NOCASE);
CREATE INDEX idx_custom_tags_name ON custom_tags(name COLLATE NOCASE);
CREATE INDEX idx_preset_tags_name ON preset_tags(name COLLATE NOCASE);
