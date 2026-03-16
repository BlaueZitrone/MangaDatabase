package models

import "time"

// Manga represents the core manga entity.
type Manga struct {
	ID                  int64      `json:"id"`
	OriginalLanguage    string     `json:"original_language"`
	DisplayLanguage     *string    `json:"display_language"`
	PublicationYear     *int       `json:"publication_year"`
	SerializationStatus string     `json:"serialization_status"`
	LatestChapter       *int       `json:"latest_chapter"`
	StatusUpdatedAt     *time.Time `json:"status_updated_at"`
	ReadingProgress     *int       `json:"reading_progress"`
	PersonalNotes       *string    `json:"personal_notes"`
	CreatedAt           time.Time  `json:"created_at"`
	UpdatedAt           time.Time  `json:"updated_at"`

	// Populated via joins
	Titles        []MangaTitle   `json:"titles"`
	Covers        []MangaCover   `json:"covers"`
	Authors       []AuthorBrief  `json:"authors"`
	PresetTags    []PresetTag    `json:"preset_tags"`
	CustomTags    []CustomTag    `json:"custom_tags"`
	ExternalLinks []ExternalLink `json:"external_links"`
	Rating        *Rating        `json:"rating"`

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
	Nationality *string           `json:"nationality"`
	SocialLinks map[string]string `json:"social_links"`
	AvatarPath  *string           `json:"avatar_path"`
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

// PresetTagCategory represents a category of preset tags.
type PresetTagCategory struct {
	ID            int64  `json:"id"`
	Name          string `json:"name"`
	DisplayNameEN string `json:"display_name_en"`
	DisplayNameZH string `json:"display_name_zh"`
	SelectionMode string `json:"selection_mode"`

	Tags []PresetTag `json:"tags"`
}

// PresetTag represents a single preset tag within a category.
type PresetTag struct {
	ID            int64  `json:"id"`
	CategoryID    int64  `json:"category_id"`
	CategoryName  string `json:"category_name,omitempty"`
	Name          string `json:"name"`
	DisplayNameEN string `json:"display_name_en"`
	DisplayNameZH string `json:"display_name_zh"`
}

// CustomTag represents a user-created free-form tag.
type CustomTag struct {
	ID        int64     `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}

// ExternalLink represents an external URL associated with a manga.
type ExternalLink struct {
	ID      int64  `json:"id"`
	MangaID int64  `json:"manga_id"`
	Label   string `json:"label"`
	URL     string `json:"url"`
}

// Rating represents 6-dimension manga ratings.
type Rating struct {
	ID               int64 `json:"id"`
	MangaID          int64 `json:"manga_id"`
	ArtStyle         *int  `json:"art_style"`
	Story            *int  `json:"story"`
	Characters       *int  `json:"characters"`
	WorldBuilding    *int  `json:"world_building"`
	EmotionalImpact  *int  `json:"emotional_impact"`
	OverallEnjoyment *int  `json:"overall_enjoyment"`
}

// ============================================
// Request/Response types
// ============================================

// CreateMangaRequest is the request body for creating a new manga.
type CreateMangaRequest struct {
	Titles              []MangaTitleInput   `json:"titles" validate:"required,min=1"`
	OriginalLanguage    string              `json:"original_language" validate:"required"`
	DisplayLanguage     *string             `json:"display_language"`
	PublicationYear     *int                `json:"publication_year"`
	SerializationStatus string              `json:"serialization_status"`
	LatestChapter       *int                `json:"latest_chapter"`
	StatusUpdatedAt     *time.Time          `json:"status_updated_at"`
	CreatedAt           *time.Time          `json:"created_at"`
	ReadingProgress     *int                `json:"reading_progress"`
	PersonalNotes       *string             `json:"personal_notes"`
	AuthorIDs           []AuthorRoleInput   `json:"author_ids"`
	PresetTagIDs        []int64             `json:"preset_tag_ids"`
	CustomTagNames      []string            `json:"custom_tag_names"`
	ExternalLinks       []ExternalLinkInput `json:"external_links"`
	Rating              *RatingInput        `json:"rating"`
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

// RatingInput is used in create/update requests.
type RatingInput struct {
	ArtStyle         *int `json:"art_style"`
	Story            *int `json:"story"`
	Characters       *int `json:"characters"`
	WorldBuilding    *int `json:"world_building"`
	EmotionalImpact  *int `json:"emotional_impact"`
	OverallEnjoyment *int `json:"overall_enjoyment"`
}

// CreateAuthorRequest is the request body for creating a new author.
type CreateAuthorRequest struct {
	Name        string            `json:"name" validate:"required"` // primary name
	Names       []AuthorNameInput `json:"names"`                    // multi-lingual names
	Aliases     []string          `json:"aliases"`
	Nationality *string           `json:"nationality"`
	SocialLinks map[string]string `json:"social_links"`
	AvatarPath  *string           `json:"avatar_path"`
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
	TagIDs         []int64  `json:"tag_ids"`
	CustomTagNames []string `json:"custom_tag_names"`
	Status         string   `json:"status"`
	YearFrom       *int     `json:"year_from"`
	YearTo         *int     `json:"year_to"`
	Language       string   `json:"language"`
	SortBy         string   `json:"sort_by"`
	Order          string   `json:"order"`
	Page           int      `json:"page"`
	PageSize       int      `json:"page_size"`
}
