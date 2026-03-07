# MangaDatabase

A self-hosted personal manga metadata management platform — your own Douban/IMDB for manga.

## Features

- **Manga Catalog**: Add, browse, and manage your manga collection with rich metadata
- **Multi-language Support**: Store titles and covers in multiple languages with display preference
- **Author Management**: Track authors with auto-linked works, social media profiles
- **Smart Tagging**: Preset category tags + custom free-form tags
- **Rating System**: 6-dimension scoring (art, story, characters, world, emotion, overall) with radar chart
- **Powerful Search**: Full-text multi-language search across titles, authors, and tags
- **Responsive Design**: Works on desktop, iPad, and mobile via LAN browser access
- **Bilingual UI**: Chinese / English interface toggle

## Tech Stack

| Layer    | Technology                |
| -------- | ------------------------- |
| Backend  | Go + SQLite               |
| Frontend | React + TypeScript (Vite) |
| Styling  | Vanilla CSS               |
| Database | SQLite (via go-sqlite3)   |

## Prerequisites

- Go 1.21+ (`brew install go`)
- Node.js 18+ (`brew install node`)
- npm 9+

## Quick Start

```bash
# 1. Start backend
cd backend
go run ./cmd/server

# 2. Start frontend (in another terminal)
cd frontend
npm install
npm run dev
```

The app will be available at `http://localhost:5173` (frontend) with API at `http://localhost:8080`.

To access from other devices on your LAN, use your Mac's local IP address.

## Project Structure

```
MangaDatabase/
├── backend/                  # Go backend
│   ├── cmd/server/           # Main entry point
│   ├── internal/
│   │   ├── models/           # Data models
│   │   ├── handlers/         # HTTP handlers
│   │   ├── database/         # DB connection & queries
│   │   └── middleware/       # HTTP middleware
│   └── migrations/           # SQLite migration files
├── frontend/                 # React frontend
├── data/                     # Runtime data
│   └── images/               # Uploaded images
│       ├── covers/           # Manga cover images
│       └── authors/          # Author avatars
└── AI_Handover/              # AI handover documentation
```

## License

Private / Personal Use
