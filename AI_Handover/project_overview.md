---
project: MangaDatabase
version: 0.1.0-dev
last_updated: "2026-03-07"
---

# MangaDatabase — Project Overview

**One-line summary**: A self-hosted personal manga metadata management platform with multi-language support, running on macOS with LAN browser access.

## Tech Stack

| Layer    | Technology                |
| -------- | ------------------------- |
| Backend  | Go 1.25 + SQLite (go-sqlite3) |
| API      | REST (JSON)               |
| Frontend | React 19 + TypeScript (Vite) |
| Styling  | Vanilla CSS (custom properties) |
| i18n     | react-i18next (CN/EN)     |
| Database | SQLite 3 (single file)    |

## Directory Structure

```
MangaDatabase/
├── backend/                  # Go REST API server
│   ├── cmd/server/           # Entry point (main.go)
│   ├── internal/
│   │   ├── models/           # Data structures
│   │   ├── handlers/         # HTTP route handlers
│   │   ├── database/         # DB init, queries, migrations
│   │   └── middleware/       # CORS, logging, etc.
│   └── migrations/           # SQL migration files
├── frontend/                 # React SPA
├── data/                     # Runtime data (gitignored)
│   └── images/               # Uploaded images
└── AI_Handover/              # This documentation
```

## How to Run

```bash
# Backend
cd backend && go run ./cmd/server

# Frontend
cd frontend && npm install && npm run dev
```

## Key Design Decisions

- **Single-user system** — no authentication needed (shared by a couple)
- **Multi-language titles/covers** — language-keyed key-value pairs with display preference fallback
- **Author auto-association** — many-to-many via join table, no manual sync
- **Hybrid tag system** — preset categories (single/multi-select) + free-form custom tags
- **6-dimension rating** — displayed as hexagonal radar chart
