-- Migration 003: Add author_names table for multilingual support

CREATE TABLE IF NOT EXISTS author_names (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    author_id INTEGER NOT NULL,
    language_code TEXT NOT NULL,
    name TEXT NOT NULL,
    FOREIGN KEY (author_id) REFERENCES authors(id) ON DELETE CASCADE,
    UNIQUE(author_id, language_code)
);

CREATE INDEX idx_author_names_author_id ON author_names(author_id);
CREATE INDEX idx_author_names_name ON author_names(name COLLATE NOCASE);

-- Seed with existing author primary names (assuming default 'ja' for now)
INSERT INTO author_names (author_id, language_code, name)
SELECT id, 'ja', name FROM authors;
