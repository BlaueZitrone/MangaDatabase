---
last_updated: "2026-03-07"
---

# Architecture & Design Decisions

## High-Level Architecture

```mermaid
graph LR
    subgraph Client ["Browser (Chrome)"]
        FE["React SPA<br/>TypeScript + Vite"]
    end
    subgraph Server ["macOS (Mac Mini)"]
        BE["Go HTTP Server<br/>:8081"]
        DB["SQLite DB<br/>data/manga.db"]
        FS["Filesystem<br/>data/images/"]
    end
    FE -->|REST API /api/*| BE
    FE -->|Static files /images/*| BE
    BE -->|Read/Write| DB
    BE -->|Read/Write| FS
```

## Database Schema (Entity Relationship)

```mermaid
erDiagram
    MANGA ||--o{ MANGA_TITLE : has
    MANGA ||--o{ MANGA_COVER : has
    MANGA }o--o{ AUTHOR : created_by
    MANGA }o--o{ PRESET_TAG : tagged_with
    MANGA }o--o{ CUSTOM_TAG : tagged_with
    MANGA ||--o{ EXTERNAL_LINK : has
    MANGA ||--o| RATING : rated

    MANGA {
        int id PK
        string original_language
        string display_language
        int publication_year
        string serialization_status
        int latest_chapter
        datetime status_updated_at
        int reading_progress
        text personal_notes
        datetime created_at
        datetime updated_at
    }

    MANGA_TITLE {
        int id PK
        int manga_id FK
        string language_code
        string title
    }

    MANGA_COVER {
        int id PK
        int manga_id FK
        string language_code
        string file_path
    }

    AUTHOR {
        int id PK
        string name
        json aliases
        string nationality
        json social_links
        string avatar_path
        datetime created_at
    }

    PRESET_TAG {
        int id PK
        int category_id FK
        string name
        string display_name_en
        string display_name_zh
    }

    CUSTOM_TAG {
        int id PK
        string name
        datetime created_at
    }

    EXTERNAL_LINK {
        int id PK
        int manga_id FK
        string label
        string url
    }

    RATING {
        int id PK
        int manga_id FK
        int art_style
        int story
        int characters
        int world_building
        int emotional_impact
        int overall_enjoyment
    }
```

## Key Design Decisions

### 1. Multi-language Title/Cover System
- Titles and covers stored as separate rows keyed by `language_code` (ISO 639-1: ja, ko, zh, en, etc.)
- Display logic: use `display_language` if set → fallback to `original_language`
- Allows unlimited language variants per manga

### 2. Author Auto-Association
- Many-to-many via `manga_authors` join table
- When querying an author's works, it's a simple JOIN — no separate "works" field to maintain
- Frontend uses autocomplete with existing authors + option to create new

### 3. Hybrid Tag System
- **Preset tags**: organized by category (Genre, Setting, Style, Color, Audience, Language)
- **Custom tags**: free-form, user-created, no category constraint
- Both are many-to-many with manga

### 4. Image Storage
- Images stored on local filesystem under `data/images/`
- Backend serves them via static file handler
- Organized: `covers/{manga_id}/{lang_code}.{ext}`, `authors/{author_id}.{ext}`

### 5. Single Binary Deployment
- Go compiles to a single binary
- Backend serves both API and frontend static files in production
- SQLite = single file database, trivial backup
