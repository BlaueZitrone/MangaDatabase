package models

import "time"

// Manga represents the core manga entity.
type Manga struct {
	ID                  int64      `json:"id"`
	OriginalLanguage    string     `json:"original_language"`
	DisplayLanguage     *string    `json:"display_language"`
	LatestChapter       *int       `json:"latest_chapter"`
	ReadingProgress     *int       `json:"reading_progress"`
	PersonalNotes       *string    `json:"personal_notes"`
	SyncChapterID       *string    `json:"sync_chapter_id"`
	SyncChapterTitle    *string    `json:"sync_chapter_title"`
	SyncChaptersPayload *string    `json:"sync_chapters_payload"`
	SyncLastFetchedAt   *time.Time `json:"sync_last_fetched_at"`
	HasRemoteUpdate     bool       `json:"has_remote_update"`
	UpdateCheckedAt     *time.Time `json:"update_checked_at"`
	CreatedAt           time.Time  `json:"created_at"`
	UpdatedAt           time.Time  `json:"updated_at"`

	// Populated via joins
	Titles        []MangaTitle   `json:"titles"`
	Covers        []MangaCover   `json:"covers"`
	Authors       []AuthorBrief  `json:"authors"`
	Tags          []CustomTag    `json:"tags"`
	ExternalLinks []ExternalLink `json:"external_links"`

	// Computed display fields
	DisplayTitle string `json:"display_title"`
	DisplayCover string `json:"display_cover"`
}

// MangaTitle represents a title in a specific language.
type MangaTitle struct {
	ID           int64  `json:"id"`
	MangaID      int64  `json:"manga_id"`
	LanguageCode string `json:"language_code"`
	Title        string `json:"title"`
}

// MangaCover represents a cover image in a specific language.
type MangaCover struct {
	ID           int64  `json:"id"`
	MangaID      int64  `json:"manga_id"`
	LanguageCode string `json:"language_code"`
	FilePath     string `json:"file_path"`
}

// Author represents a manga author/artist.
type Author struct {
	ID          int64             `json:"id"`
	Name        string            `json:"name"`
	Aliases     []string          `json:"aliases"`
	SocialLinks map[string]string `json:"social_links"`
	BornDate    *string           `json:"born_date"`
	DiedDate    *string           `json:"died_date"`
	CreatedAt   time.Time         `json:"created_at"`
	UpdatedAt   time.Time         `json:"updated_at"`

	// Populated via joins
	Names []AuthorName `json:"names"`
	Works []MangaBrief `json:"works,omitempty"` // populated only in GetAuthor detail
}

// AuthorName represents a name in a specific language.
type AuthorName struct {
	ID           int64  `json:"id"`
	AuthorID     int64  `json:"author_id"`
	LanguageCode string `json:"language_code"`
	Name         string `json:"name"`
}

// AuthorBrief is a lightweight author reference used in manga responses.
type AuthorBrief struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
	Role string `json:"role"`
}

// MangaBrief is a lightweight manga reference used in author responses.
type MangaBrief struct {
	ID           int64  `json:"id"`
	DisplayTitle string `json:"display_title"`
	DisplayCover string `json:"display_cover"`
}



// CustomTag represents a user-created free-form tag.
type CustomTag struct {
	ID         int64     `json:"id"`
	Name       string    `json:"name"`
	CreatedAt  time.Time `json:"created_at"`
	UsageCount int       `json:"usage_count"`
}

// ExternalLink represents an external URL associated with a manga.
type ExternalLink struct {
	ID      int64  `json:"id"`
	MangaID int64  `json:"manga_id"`
	Label   string `json:"label"`
	URL     string `json:"url"`
}



// ============================================
// Request/Response types
// ============================================

// CreateMangaRequest is the request body for creating a new manga.
type CreateMangaRequest struct {
	Titles              []MangaTitleInput   `json:"titles" validate:"required,min=1"`
	OriginalLanguage    string              `json:"original_language" validate:"required"`
	DisplayLanguage     *string             `json:"display_language"`
	LatestChapter       *int                `json:"latest_chapter"`
	CreatedAt           *time.Time          `json:"created_at"`
	ReadingProgress     *int                `json:"reading_progress"`
	PersonalNotes       *string             `json:"personal_notes"`
	SyncChapterID       *string             `json:"sync_chapter_id"`
	SyncChapterTitle    *string             `json:"sync_chapter_title"`
	SyncChaptersPayload *string             `json:"sync_chapters_payload"`
	SyncLastFetchedAt   *time.Time          `json:"sync_last_fetched_at"`
	AuthorIDs           []AuthorRoleInput   `json:"author_ids"`
	TagNames            []string            `json:"tag_names"`
	ExternalLinks       []ExternalLinkInput `json:"external_links"`
}

// MangaTitleInput is used in create/update requests.
type MangaTitleInput struct {
	LanguageCode string `json:"language_code" validate:"required"`
	Title        string `json:"title" validate:"required"`
}

// AuthorRoleInput specifies an author and their role.
type AuthorRoleInput struct {
	AuthorID int64  `json:"author_id" validate:"required"`
	Role     string `json:"role"`
}

// ExternalLinkInput is used in create/update requests.
type ExternalLinkInput struct {
	Label string `json:"label" validate:"required"`
	URL   string `json:"url" validate:"required"`
}



// CreateAuthorRequest is the request body for creating a new author.
type CreateAuthorRequest struct {
	Name        string            `json:"name" validate:"required"` // primary name
	Names       []AuthorNameInput `json:"names"`                    // multi-lingual names
	Aliases     []string          `json:"aliases"`
	SocialLinks map[string]string `json:"social_links"`
	BornDate    *string           `json:"born_date"`
	DiedDate    *string           `json:"died_date"`
}

// AuthorNameInput is used in create/update requests.
type AuthorNameInput struct {
	LanguageCode string `json:"language_code" validate:"required"`
	Name         string `json:"name" validate:"required"`
}

// MangaListResponse wraps a paginated list of manga.
type MangaListResponse struct {
	Data       []Manga `json:"data"`
	Total      int64   `json:"total"`
	Page       int     `json:"page"`
	PageSize   int     `json:"page_size"`
	TotalPages int     `json:"total_pages"`
}

// MangaListQuery represents query parameters for listing manga.
type MangaListQuery struct {
	Search         string   `json:"search"`
	AuthorID       *int64   `json:"author_id"`
	TagNames []string `json:"tag_names"`
	Language string   `json:"language"`
	SortBy         string   `json:"sort_by"`
	Order          string   `json:"order"`
	Page           int      `json:"page"`
	PageSize       int      `json:"page_size"`
}
