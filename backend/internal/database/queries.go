package database

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"strings"
	"time"

	"mangadatabase/internal/models"
)

// ============================================
// Manga CRUD
// ============================================

// CreateManga creates a new manga with all related entities in a single transaction.
func (db *DB) CreateManga(req *models.CreateMangaRequest) (*models.Manga, error) {
	tx, err := db.Begin()
	if err != nil {
		return nil, fmt.Errorf("begin transaction: %w", err)
	}
	defer tx.Rollback()

	now := time.Now().UTC()
	createdAt := now
	if req.CreatedAt != nil {
		createdAt = req.CreatedAt.UTC()
	}

	// Insert manga base record
	status := req.SerializationStatus
	if status == "" {
		status = "unknown"
	}

	result, err := tx.Exec(`
		INSERT INTO manga (original_language, display_language, publication_year,
			serialization_status, latest_chapter, status_updated_at,
			reading_progress, personal_notes, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		req.OriginalLanguage, req.DisplayLanguage, req.PublicationYear,
		status, req.LatestChapter, req.StatusUpdatedAt,
		req.ReadingProgress, req.PersonalNotes, createdAt, now,
	)
	if err != nil {
		return nil, fmt.Errorf("insert manga: %w", err)
	}

	mangaID, err := result.LastInsertId()
	if err != nil {
		return nil, fmt.Errorf("get manga id: %w", err)
	}

	// Insert titles
	for _, t := range req.Titles {
		_, err := tx.Exec(`INSERT INTO manga_titles (manga_id, language_code, title) VALUES (?, ?, ?)`,
			mangaID, t.LanguageCode, t.Title)
		if err != nil {
			return nil, fmt.Errorf("insert title: %w", err)
		}
	}

	// Insert author associations
	for _, a := range req.AuthorIDs {
		role := a.Role
		if role == "" {
			role = "author"
		}
		_, err := tx.Exec(`INSERT INTO manga_authors (manga_id, author_id, role) VALUES (?, ?, ?)`,
			mangaID, a.AuthorID, role)
		if err != nil {
			return nil, fmt.Errorf("insert manga author: %w", err)
		}
	}

	// Insert preset tag associations
	for _, tagID := range req.PresetTagIDs {
		_, err := tx.Exec(`INSERT INTO manga_preset_tags (manga_id, tag_id) VALUES (?, ?)`,
			mangaID, tagID)
		if err != nil {
			return nil, fmt.Errorf("insert preset tag: %w", err)
		}
	}

	// Insert custom tags (create if not exists, then associate)
	for _, tagName := range req.CustomTagNames {
		tagName = strings.TrimSpace(tagName)
		if tagName == "" {
			continue
		}
		// Upsert custom tag
		_, err := tx.Exec(`INSERT OR IGNORE INTO custom_tags (name) VALUES (?)`, tagName)
		if err != nil {
			return nil, fmt.Errorf("insert custom tag: %w", err)
		}
		var tagID int64
		err = tx.QueryRow(`SELECT id FROM custom_tags WHERE name = ?`, tagName).Scan(&tagID)
		if err != nil {
			return nil, fmt.Errorf("get custom tag id: %w", err)
		}
		_, err = tx.Exec(`INSERT OR IGNORE INTO manga_custom_tags (manga_id, tag_id) VALUES (?, ?)`,
			mangaID, tagID)
		if err != nil {
			return nil, fmt.Errorf("insert manga custom tag: %w", err)
		}
	}

	// Insert external links
	for _, link := range req.ExternalLinks {
		_, err := tx.Exec(`INSERT INTO external_links (manga_id, label, url) VALUES (?, ?, ?)`,
			mangaID, link.Label, link.URL)
		if err != nil {
			return nil, fmt.Errorf("insert external link: %w", err)
		}
	}

	// Insert ratings if provided
	if req.Rating != nil {
		_, err := tx.Exec(`
			INSERT INTO ratings (manga_id, art_style, story, characters,
				world_building, emotional_impact, overall_enjoyment)
			VALUES (?, ?, ?, ?, ?, ?, ?)`,
			mangaID, req.Rating.ArtStyle, req.Rating.Story, req.Rating.Characters,
			req.Rating.WorldBuilding, req.Rating.EmotionalImpact, req.Rating.OverallEnjoyment)
		if err != nil {
			return nil, fmt.Errorf("insert ratings: %w", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit: %w", err)
	}

	return db.GetManga(mangaID)
}

// GetManga retrieves a single manga with all related data.
func (db *DB) GetManga(id int64) (*models.Manga, error) {
	manga := &models.Manga{}

	err := db.QueryRow(`
		SELECT id, original_language, display_language, publication_year,
			serialization_status, latest_chapter, status_updated_at,
			reading_progress, personal_notes, created_at, updated_at
		FROM manga WHERE id = ?`, id).Scan(
		&manga.ID, &manga.OriginalLanguage, &manga.DisplayLanguage,
		&manga.PublicationYear, &manga.SerializationStatus,
		&manga.LatestChapter, &manga.StatusUpdatedAt,
		&manga.ReadingProgress, &manga.PersonalNotes,
		&manga.CreatedAt, &manga.UpdatedAt,
	)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("query manga: %w", err)
	}

	// Load titles
	if err := db.loadMangaTitles(manga); err != nil {
		return nil, err
	}

	// Load covers
	if err := db.loadMangaCovers(manga); err != nil {
		return nil, err
	}

	// Load authors
	if err := db.loadMangaAuthors(manga); err != nil {
		return nil, err
	}

	// Load preset tags
	if err := db.loadMangaPresetTags(manga); err != nil {
		return nil, err
	}

	// Load custom tags
	if err := db.loadMangaCustomTags(manga); err != nil {
		return nil, err
	}

	// Load external links
	if err := db.loadMangaExternalLinks(manga); err != nil {
		return nil, err
	}

	// Load ratings
	if err := db.loadMangaRating(manga); err != nil {
		return nil, err
	}

	// Compute display fields
	computeDisplayFields(manga)

	return manga, nil
}

// UpdateManga updates a manga and all its related entities.
func (db *DB) UpdateManga(id int64, req *models.CreateMangaRequest) (*models.Manga, error) {
	tx, err := db.Begin()
	if err != nil {
		return nil, fmt.Errorf("begin transaction: %w", err)
	}
	defer tx.Rollback()

	now := time.Now().UTC()

	status := req.SerializationStatus
	if status == "" {
		status = "unknown"
	}

	var errs error
	if req.CreatedAt != nil {
		// Update manga base record including created_at
		_, errs = tx.Exec(`
			UPDATE manga SET original_language = ?, display_language = ?,
				publication_year = ?, serialization_status = ?,
				latest_chapter = ?, status_updated_at = ?,
				reading_progress = ?, personal_notes = ?, created_at = ?, updated_at = ?
			WHERE id = ?`,
			req.OriginalLanguage, req.DisplayLanguage, req.PublicationYear,
			status, req.LatestChapter, req.StatusUpdatedAt,
			req.ReadingProgress, req.PersonalNotes, req.CreatedAt.UTC(), now, id,
		)
	} else {
		// Update manga base record
		_, errs = tx.Exec(`
			UPDATE manga SET original_language = ?, display_language = ?,
				publication_year = ?, serialization_status = ?,
				latest_chapter = ?, status_updated_at = ?,
				reading_progress = ?, personal_notes = ?, updated_at = ?
			WHERE id = ?`,
			req.OriginalLanguage, req.DisplayLanguage, req.PublicationYear,
			status, req.LatestChapter, req.StatusUpdatedAt,
			req.ReadingProgress, req.PersonalNotes, now, id,
		)
	}

	if errs != nil {
		return nil, fmt.Errorf("update manga: %w", errs)
	}

	// Replace titles
	if _, err := tx.Exec(`DELETE FROM manga_titles WHERE manga_id = ?`, id); err != nil {
		return nil, fmt.Errorf("delete titles: %w", err)
	}
	for _, t := range req.Titles {
		_, err := tx.Exec(`INSERT INTO manga_titles (manga_id, language_code, title) VALUES (?, ?, ?)`,
			id, t.LanguageCode, t.Title)
		if err != nil {
			return nil, fmt.Errorf("insert title: %w", err)
		}
	}

	// Replace author associations
	if _, err := tx.Exec(`DELETE FROM manga_authors WHERE manga_id = ?`, id); err != nil {
		return nil, fmt.Errorf("delete authors: %w", err)
	}
	for _, a := range req.AuthorIDs {
		role := a.Role
		if role == "" {
			role = "author"
		}
		_, err := tx.Exec(`INSERT INTO manga_authors (manga_id, author_id, role) VALUES (?, ?, ?)`,
			id, a.AuthorID, role)
		if err != nil {
			return nil, fmt.Errorf("insert manga author: %w", err)
		}
	}

	// Replace preset tag associations
	if _, err := tx.Exec(`DELETE FROM manga_preset_tags WHERE manga_id = ?`, id); err != nil {
		return nil, fmt.Errorf("delete preset tags: %w", err)
	}
	for _, tagID := range req.PresetTagIDs {
		_, err := tx.Exec(`INSERT INTO manga_preset_tags (manga_id, tag_id) VALUES (?, ?)`,
			id, tagID)
		if err != nil {
			return nil, fmt.Errorf("insert preset tag: %w", err)
		}
	}

	// Replace custom tag associations
	if _, err := tx.Exec(`DELETE FROM manga_custom_tags WHERE manga_id = ?`, id); err != nil {
		return nil, fmt.Errorf("delete custom tags: %w", err)
	}
	for _, tagName := range req.CustomTagNames {
		tagName = strings.TrimSpace(tagName)
		if tagName == "" {
			continue
		}
		_, err := tx.Exec(`INSERT OR IGNORE INTO custom_tags (name) VALUES (?)`, tagName)
		if err != nil {
			return nil, fmt.Errorf("insert custom tag: %w", err)
		}
		var tagID int64
		err = tx.QueryRow(`SELECT id FROM custom_tags WHERE name = ?`, tagName).Scan(&tagID)
		if err != nil {
			return nil, fmt.Errorf("get custom tag id: %w", err)
		}
		_, err = tx.Exec(`INSERT OR IGNORE INTO manga_custom_tags (manga_id, tag_id) VALUES (?, ?)`,
			id, tagID)
		if err != nil {
			return nil, fmt.Errorf("insert manga custom tag: %w", err)
		}
	}

	// Replace external links
	if _, err := tx.Exec(`DELETE FROM external_links WHERE manga_id = ?`, id); err != nil {
		return nil, fmt.Errorf("delete external links: %w", err)
	}
	for _, link := range req.ExternalLinks {
		_, err := tx.Exec(`INSERT INTO external_links (manga_id, label, url) VALUES (?, ?, ?)`,
			id, link.Label, link.URL)
		if err != nil {
			return nil, fmt.Errorf("insert external link: %w", err)
		}
	}

	// Upsert ratings
	if req.Rating != nil {
		_, err := tx.Exec(`
			INSERT INTO ratings (manga_id, art_style, story, characters,
				world_building, emotional_impact, overall_enjoyment)
			VALUES (?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT(manga_id) DO UPDATE SET
				art_style = excluded.art_style,
				story = excluded.story,
				characters = excluded.characters,
				world_building = excluded.world_building,
				emotional_impact = excluded.emotional_impact,
				overall_enjoyment = excluded.overall_enjoyment`,
			id, req.Rating.ArtStyle, req.Rating.Story, req.Rating.Characters,
			req.Rating.WorldBuilding, req.Rating.EmotionalImpact, req.Rating.OverallEnjoyment)
		if err != nil {
			return nil, fmt.Errorf("upsert ratings: %w", err)
		}
	} else {
		// Remove ratings if set to nil
		if _, err := tx.Exec(`DELETE FROM ratings WHERE manga_id = ?`, id); err != nil {
			return nil, fmt.Errorf("delete ratings: %w", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit: %w", err)
	}

	return db.GetManga(id)
}

// DeleteManga deletes a manga and all related data (via CASCADE).
func (db *DB) DeleteManga(id int64) error {
	result, err := db.Exec(`DELETE FROM manga WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete manga: %w", err)
	}
	rows, _ := result.RowsAffected()
	if rows == 0 {
		return fmt.Errorf("manga not found")
	}
	return nil
}

// ListManga returns a paginated, filtered, sorted list of manga.
func (db *DB) ListManga(q *models.MangaListQuery) (*models.MangaListResponse, error) {
	// Default pagination
	if q.Page < 1 {
		q.Page = 1
	}
	if q.PageSize < 1 || q.PageSize > 1000 {
		q.PageSize = 20
	}

	var conditions []string
	var args []interface{}

	// Search across titles, author names, and tags
	if q.Search != "" {
		searchPattern := "%" + q.Search + "%"
		conditions = append(conditions, `m.id IN (
			SELECT manga_id FROM manga_titles WHERE title LIKE ?
			UNION
			SELECT ma.manga_id FROM manga_authors ma
				JOIN authors a ON a.id = ma.author_id WHERE a.name LIKE ?
			UNION
			SELECT mpt.manga_id FROM manga_preset_tags mpt
				JOIN preset_tags pt ON pt.id = mpt.tag_id
				WHERE pt.display_name_en LIKE ? OR pt.display_name_zh LIKE ?
			UNION
			SELECT mct.manga_id FROM manga_custom_tags mct
				JOIN custom_tags ct ON ct.id = mct.tag_id WHERE ct.name LIKE ?
		)`)
		args = append(args, searchPattern, searchPattern, searchPattern, searchPattern, searchPattern)
	}

	// Filter by author
	if q.AuthorID != nil {
		conditions = append(conditions, `m.id IN (SELECT manga_id FROM manga_authors WHERE author_id = ?)`)
		args = append(args, *q.AuthorID)
	}

	// Filter by preset tags (AND logic — manga must have all specified tags)
	if len(q.TagIDs) > 0 {
		for _, tagID := range q.TagIDs {
			conditions = append(conditions, `m.id IN (SELECT manga_id FROM manga_preset_tags WHERE tag_id = ?)`)
			args = append(args, tagID)
		}
	}

	// Filter by custom tags
	if len(q.CustomTagNames) > 0 {
		for _, name := range q.CustomTagNames {
			conditions = append(conditions, `m.id IN (
				SELECT mct.manga_id FROM manga_custom_tags mct
				JOIN custom_tags ct ON ct.id = mct.tag_id WHERE ct.name = ?
			)`)
			args = append(args, name)
		}
	}

	// Filter by serialization status
	if q.Status != "" {
		conditions = append(conditions, `m.serialization_status = ?`)
		args = append(args, q.Status)
	}

	// Filter by year range
	if q.YearFrom != nil {
		conditions = append(conditions, `m.publication_year >= ?`)
		args = append(args, *q.YearFrom)
	}
	if q.YearTo != nil {
		conditions = append(conditions, `m.publication_year <= ?`)
		args = append(args, *q.YearTo)
	}

	// Filter by original language
	if q.Language != "" {
		conditions = append(conditions, `m.original_language = ?`)
		args = append(args, q.Language)
	}

	// Build WHERE clause
	where := ""
	if len(conditions) > 0 {
		where = "WHERE " + strings.Join(conditions, " AND ")
	}

	// Count total
	var total int64
	countQuery := fmt.Sprintf(`SELECT COUNT(*) FROM manga m %s`, where)
	if err := db.QueryRow(countQuery, args...).Scan(&total); err != nil {
		return nil, fmt.Errorf("count manga: %w", err)
	}

	// Determine sort order
	orderBy := "m.created_at DESC" // default
	validSorts := map[string]string{
		"created_at":        "m.created_at",
		"updated_at":        "m.updated_at",
		"status_updated_at": "m.status_updated_at",
		"publication_year":  "m.publication_year",
		"art_style":         "r.art_style",
		"story":             "r.story",
		"characters":        "r.characters",
		"world_building":    "r.world_building",
		"emotional_impact":  "r.emotional_impact",
		"overall_enjoyment": "r.overall_enjoyment",
	}
	needRatingJoin := false
	if col, ok := validSorts[q.SortBy]; ok {
		order := "DESC"
		if q.Order == "asc" {
			order = "ASC"
		}
		orderBy = fmt.Sprintf("%s %s", col, order)
		if strings.HasPrefix(q.SortBy, "art_") || q.SortBy == "story" ||
			q.SortBy == "characters" || q.SortBy == "world_building" ||
			q.SortBy == "emotional_impact" || q.SortBy == "overall_enjoyment" {
			needRatingJoin = true
		}
	}

	// Build main query
	ratingJoin := ""
	if needRatingJoin {
		ratingJoin = "LEFT JOIN ratings r ON r.manga_id = m.id"
	}

	offset := (q.Page - 1) * q.PageSize
	query := fmt.Sprintf(`
		SELECT m.id, m.original_language, m.display_language, m.publication_year,
			m.serialization_status, m.latest_chapter, m.status_updated_at,
			m.reading_progress, m.personal_notes, m.created_at, m.updated_at
		FROM manga m %s %s
		ORDER BY %s
		LIMIT ? OFFSET ?`,
		ratingJoin, where, orderBy,
	)

	queryArgs := append(args, q.PageSize, offset)
	rows, err := db.Query(query, queryArgs...)
	if err != nil {
		return nil, fmt.Errorf("list manga: %w", err)
	}
	defer rows.Close()

	var mangaList []models.Manga
	for rows.Next() {
		var m models.Manga
		if err := rows.Scan(
			&m.ID, &m.OriginalLanguage, &m.DisplayLanguage,
			&m.PublicationYear, &m.SerializationStatus,
			&m.LatestChapter, &m.StatusUpdatedAt,
			&m.ReadingProgress, &m.PersonalNotes,
			&m.CreatedAt, &m.UpdatedAt,
		); err != nil {
			return nil, fmt.Errorf("scan manga: %w", err)
		}

		// Load related data for each manga
		if err := db.loadMangaTitles(&m); err != nil {
			return nil, err
		}
		if err := db.loadMangaCovers(&m); err != nil {
			return nil, err
		}
		if err := db.loadMangaAuthors(&m); err != nil {
			return nil, err
		}
		if err := db.loadMangaPresetTags(&m); err != nil {
			return nil, err
		}
		if err := db.loadMangaCustomTags(&m); err != nil {
			return nil, err
		}
		if err := db.loadMangaRating(&m); err != nil {
			return nil, err
		}
		computeDisplayFields(&m)

		mangaList = append(mangaList, m)
	}

	if mangaList == nil {
		mangaList = []models.Manga{}
	}

	totalPages := int(total) / q.PageSize
	if int(total)%q.PageSize > 0 {
		totalPages++
	}

	return &models.MangaListResponse{
		Data:       mangaList,
		Total:      total,
		Page:       q.Page,
		PageSize:   q.PageSize,
		TotalPages: totalPages,
	}, nil
}

// ============================================
// Manga loader helpers
// ============================================

func (db *DB) loadMangaTitles(m *models.Manga) error {
	rows, err := db.Query(`SELECT id, manga_id, language_code, title FROM manga_titles WHERE manga_id = ?`, m.ID)
	if err != nil {
		return fmt.Errorf("load titles: %w", err)
	}
	defer rows.Close()
	m.Titles = []models.MangaTitle{}
	for rows.Next() {
		var t models.MangaTitle
		if err := rows.Scan(&t.ID, &t.MangaID, &t.LanguageCode, &t.Title); err != nil {
			return fmt.Errorf("scan title: %w", err)
		}
		m.Titles = append(m.Titles, t)
	}
	return nil
}

func (db *DB) loadMangaCovers(m *models.Manga) error {
	rows, err := db.Query(`SELECT id, manga_id, language_code, file_path FROM manga_covers WHERE manga_id = ?`, m.ID)
	if err != nil {
		return fmt.Errorf("load covers: %w", err)
	}
	defer rows.Close()
	m.Covers = []models.MangaCover{}
	for rows.Next() {
		var c models.MangaCover
		if err := rows.Scan(&c.ID, &c.MangaID, &c.LanguageCode, &c.FilePath); err != nil {
			return fmt.Errorf("scan cover: %w", err)
		}
		m.Covers = append(m.Covers, c)
	}
	return nil
}

func (db *DB) loadMangaAuthors(m *models.Manga) error {
	rows, err := db.Query(`
		SELECT a.id, a.name, ma.role
		FROM authors a
		JOIN manga_authors ma ON ma.author_id = a.id
		WHERE ma.manga_id = ?`, m.ID)
	if err != nil {
		return fmt.Errorf("load authors: %w", err)
	}
	defer rows.Close()
	m.Authors = []models.AuthorBrief{}
	for rows.Next() {
		var a models.AuthorBrief
		if err := rows.Scan(&a.ID, &a.Name, &a.Role); err != nil {
			return fmt.Errorf("scan author: %w", err)
		}
		m.Authors = append(m.Authors, a)
	}
	return nil
}

func (db *DB) loadMangaPresetTags(m *models.Manga) error {
	rows, err := db.Query(`
		SELECT pt.id, pt.category_id, ptc.name, pt.name, pt.display_name_en, pt.display_name_zh
		FROM preset_tags pt
		JOIN manga_preset_tags mpt ON mpt.tag_id = pt.id
		JOIN preset_tag_categories ptc ON ptc.id = pt.category_id
		WHERE mpt.manga_id = ?`, m.ID)
	if err != nil {
		return fmt.Errorf("load preset tags: %w", err)
	}
	defer rows.Close()
	m.PresetTags = []models.PresetTag{}
	for rows.Next() {
		var t models.PresetTag
		if err := rows.Scan(&t.ID, &t.CategoryID, &t.CategoryName, &t.Name, &t.DisplayNameEN, &t.DisplayNameZH); err != nil {
			return fmt.Errorf("scan preset tag: %w", err)
		}
		m.PresetTags = append(m.PresetTags, t)
	}
	return nil
}

func (db *DB) loadMangaCustomTags(m *models.Manga) error {
	rows, err := db.Query(`
		SELECT ct.id, ct.name, ct.created_at
		FROM custom_tags ct
		JOIN manga_custom_tags mct ON mct.tag_id = ct.id
		WHERE mct.manga_id = ?`, m.ID)
	if err != nil {
		return fmt.Errorf("load custom tags: %w", err)
	}
	defer rows.Close()
	m.CustomTags = []models.CustomTag{}
	for rows.Next() {
		var t models.CustomTag
		if err := rows.Scan(&t.ID, &t.Name, &t.CreatedAt); err != nil {
			return fmt.Errorf("scan custom tag: %w", err)
		}
		m.CustomTags = append(m.CustomTags, t)
	}
	return nil
}

func (db *DB) loadMangaExternalLinks(m *models.Manga) error {
	rows, err := db.Query(`SELECT id, manga_id, label, url FROM external_links WHERE manga_id = ?`, m.ID)
	if err != nil {
		return fmt.Errorf("load external links: %w", err)
	}
	defer rows.Close()
	m.ExternalLinks = []models.ExternalLink{}
	for rows.Next() {
		var l models.ExternalLink
		if err := rows.Scan(&l.ID, &l.MangaID, &l.Label, &l.URL); err != nil {
			return fmt.Errorf("scan external link: %w", err)
		}
		m.ExternalLinks = append(m.ExternalLinks, l)
	}
	return nil
}

func (db *DB) loadMangaRating(m *models.Manga) error {
	r := &models.Rating{}
	err := db.QueryRow(`
		SELECT id, manga_id, art_style, story, characters,
			world_building, emotional_impact, overall_enjoyment
		FROM ratings WHERE manga_id = ?`, m.ID).Scan(
		&r.ID, &r.MangaID, &r.ArtStyle, &r.Story, &r.Characters,
		&r.WorldBuilding, &r.EmotionalImpact, &r.OverallEnjoyment,
	)
	if err == sql.ErrNoRows {
		m.Rating = nil
		return nil
	}
	if err != nil {
		return fmt.Errorf("load rating: %w", err)
	}
	m.Rating = r
	return nil
}

// computeDisplayFields resolves the display title and cover for a manga
// based on display_language preference, falling back to original_language.
func computeDisplayFields(m *models.Manga) {
	// Determine preferred language
	lang := m.OriginalLanguage
	if m.DisplayLanguage != nil && *m.DisplayLanguage != "" {
		lang = *m.DisplayLanguage
	}

	// Find title in preferred language, fallback to original, then first available
	m.DisplayTitle = ""
	var originalTitle, firstTitle string
	for _, t := range m.Titles {
		if firstTitle == "" {
			firstTitle = t.Title
		}
		if t.LanguageCode == m.OriginalLanguage {
			originalTitle = t.Title
		}
		if t.LanguageCode == lang {
			m.DisplayTitle = t.Title
		}
	}
	if m.DisplayTitle == "" {
		m.DisplayTitle = originalTitle
	}
	if m.DisplayTitle == "" {
		m.DisplayTitle = firstTitle
	}

	// Same logic for cover
	m.DisplayCover = ""
	var originalCover, firstCover string
	for _, c := range m.Covers {
		if firstCover == "" {
			firstCover = c.FilePath
		}
		if c.LanguageCode == m.OriginalLanguage {
			originalCover = c.FilePath
		}
		if c.LanguageCode == lang {
			m.DisplayCover = c.FilePath
		}
	}
	if m.DisplayCover == "" {
		m.DisplayCover = originalCover
	}
	if m.DisplayCover == "" {
		m.DisplayCover = firstCover
	}
}

// ============================================
// Author CRUD
// ============================================

// CreateAuthor creates a new author.
func (db *DB) CreateAuthor(req *models.CreateAuthorRequest) (*models.Author, error) {
	tx, err := db.Begin()
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback()

	aliasesJSON, _ := json.Marshal(req.Aliases)
	if req.Aliases == nil {
		aliasesJSON = []byte("[]")
	}
	socialJSON, _ := json.Marshal(req.SocialLinks)
	if req.SocialLinks == nil {
		socialJSON = []byte("{}")
	}

	now := time.Now().UTC()
	result, err := tx.Exec(`
		INSERT INTO authors (name, aliases, nationality, social_links, avatar_path, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		req.Name, string(aliasesJSON), req.Nationality, string(socialJSON), req.AvatarPath, now, now,
	)
	if err != nil {
		return nil, fmt.Errorf("insert author: %w", err)
	}

	id, _ := result.LastInsertId()

	for _, n := range req.Names {
		_, err := tx.Exec(`INSERT INTO author_names (author_id, language_code, name) VALUES (?, ?, ?)`,
			id, n.LanguageCode, n.Name)
		if err != nil {
			return nil, fmt.Errorf("insert author name: %w", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit: %w", err)
	}

	return db.GetAuthor(id)
}

func (db *DB) loadAuthorNames(a *models.Author) error {
	rows, err := db.Query(`SELECT id, author_id, language_code, name FROM author_names WHERE author_id = ?`, a.ID)
	if err != nil {
		return fmt.Errorf("load names: %w", err)
	}
	defer rows.Close()
	a.Names = []models.AuthorName{}
	for rows.Next() {
		var n models.AuthorName
		if err := rows.Scan(&n.ID, &n.AuthorID, &n.LanguageCode, &n.Name); err != nil {
			return fmt.Errorf("scan name: %w", err)
		}
		a.Names = append(a.Names, n)
	}
	return nil
}

// GetAuthor retrieves an author with their works.
func (db *DB) GetAuthor(id int64) (*models.Author, error) {
	author := &models.Author{}
	var aliasesJSON, socialJSON string

	err := db.QueryRow(`
		SELECT id, name, aliases, nationality, social_links, avatar_path, created_at, updated_at
		FROM authors WHERE id = ?`, id).Scan(
		&author.ID, &author.Name, &aliasesJSON, &author.Nationality,
		&socialJSON, &author.AvatarPath, &author.CreatedAt, &author.UpdatedAt,
	)
	if err == sql.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("query author: %w", err)
	}

	// Parse JSON fields
	json.Unmarshal([]byte(aliasesJSON), &author.Aliases)
	if author.Aliases == nil {
		author.Aliases = []string{}
	}
	json.Unmarshal([]byte(socialJSON), &author.SocialLinks)
	if author.SocialLinks == nil {
		author.SocialLinks = map[string]string{}
	}

	if err := db.loadAuthorNames(author); err != nil {
		return nil, err
	}

	// Load works (auto-populated from manga_authors)
	rows, err := db.Query(`
		SELECT m.id, m.original_language, m.display_language
		FROM manga m
		JOIN manga_authors ma ON ma.manga_id = m.id
		WHERE ma.author_id = ?`, id)
	if err != nil {
		return nil, fmt.Errorf("load works: %w", err)
	}
	defer rows.Close()

	author.Works = []models.MangaBrief{}
	for rows.Next() {
		var mb models.MangaBrief
		var origLang string
		var dispLang *string
		if err := rows.Scan(&mb.ID, &origLang, &dispLang); err != nil {
			return nil, fmt.Errorf("scan work: %w", err)
		}

		// Get display title for this manga
		lang := origLang
		if dispLang != nil && *dispLang != "" {
			lang = *dispLang
		}
		db.QueryRow(`SELECT title FROM manga_titles WHERE manga_id = ? AND language_code = ?`, mb.ID, lang).Scan(&mb.DisplayTitle)
		if mb.DisplayTitle == "" {
			db.QueryRow(`SELECT title FROM manga_titles WHERE manga_id = ? AND language_code = ?`, mb.ID, origLang).Scan(&mb.DisplayTitle)
		}
		if mb.DisplayTitle == "" {
			db.QueryRow(`SELECT title FROM manga_titles WHERE manga_id = ? LIMIT 1`, mb.ID).Scan(&mb.DisplayTitle)
		}

		// Get display cover
		db.QueryRow(`SELECT file_path FROM manga_covers WHERE manga_id = ? AND language_code = ?`, mb.ID, lang).Scan(&mb.DisplayCover)
		if mb.DisplayCover == "" {
			db.QueryRow(`SELECT file_path FROM manga_covers WHERE manga_id = ? AND language_code = ?`, mb.ID, origLang).Scan(&mb.DisplayCover)
		}
		if mb.DisplayCover == "" {
			db.QueryRow(`SELECT file_path FROM manga_covers WHERE manga_id = ? LIMIT 1`, mb.ID).Scan(&mb.DisplayCover)
		}

		author.Works = append(author.Works, mb)
	}

	return author, nil
}

// UpdateAuthor updates an existing author.
func (db *DB) UpdateAuthor(id int64, req *models.CreateAuthorRequest) (*models.Author, error) {
	tx, err := db.Begin()
	if err != nil {
		return nil, fmt.Errorf("begin tx: %w", err)
	}
	defer tx.Rollback()

	aliasesJSON, _ := json.Marshal(req.Aliases)
	if req.Aliases == nil {
		aliasesJSON = []byte("[]")
	}
	socialJSON, _ := json.Marshal(req.SocialLinks)
	if req.SocialLinks == nil {
		socialJSON = []byte("{}")
	}

	now := time.Now().UTC()
	result, err := tx.Exec(`
		UPDATE authors SET name = ?, aliases = ?, nationality = ?,
			social_links = ?, avatar_path = ?, updated_at = ?
		WHERE id = ?`,
		req.Name, string(aliasesJSON), req.Nationality, string(socialJSON), req.AvatarPath, now, id,
	)
	if err != nil {
		return nil, fmt.Errorf("update author: %w", err)
	}
	rows, _ := result.RowsAffected()
	if rows == 0 {
		return nil, fmt.Errorf("author not found")
	}

	// Update author names
	_, err = tx.Exec(`DELETE FROM author_names WHERE author_id = ?`, id)
	if err != nil {
		return nil, fmt.Errorf("delete old names: %w", err)
	}

	for _, n := range req.Names {
		_, err := tx.Exec(`INSERT INTO author_names (author_id, language_code, name) VALUES (?, ?, ?)`,
			id, n.LanguageCode, n.Name)
		if err != nil {
			return nil, fmt.Errorf("insert author name: %w", err)
		}
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit: %w", err)
	}

	return db.GetAuthor(id)
}

// DeleteAuthor deletes an author.
func (db *DB) DeleteAuthor(id int64) error {
	result, err := db.Exec(`DELETE FROM authors WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete author: %w", err)
	}
	rows, _ := result.RowsAffected()
	if rows == 0 {
		return fmt.Errorf("author not found")
	}
	return nil
}

// ListAuthors returns all authors.
func (db *DB) ListAuthors() ([]models.Author, error) {
	rows, err := db.Query(`SELECT id, name, aliases, nationality, social_links, avatar_path, created_at, updated_at FROM authors ORDER BY name`)
	if err != nil {
		return nil, fmt.Errorf("list authors: %w", err)
	}
	defer rows.Close()

	var authors []models.Author
	for rows.Next() {
		var a models.Author
		var aliasesJSON, socialJSON string
		if err := rows.Scan(&a.ID, &a.Name, &aliasesJSON, &a.Nationality, &socialJSON, &a.AvatarPath, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan author: %w", err)
		}
		json.Unmarshal([]byte(aliasesJSON), &a.Aliases)
		if a.Aliases == nil {
			a.Aliases = []string{}
		}
		json.Unmarshal([]byte(socialJSON), &a.SocialLinks)
		if a.SocialLinks == nil {
			a.SocialLinks = map[string]string{}
		}
		if err := db.loadAuthorNames(&a); err != nil {
			return nil, err
		}
		authors = append(authors, a)
	}
	if authors == nil {
		authors = []models.Author{}
	}
	return authors, nil
}

// SearchAuthors searches authors by name for autocomplete.
func (db *DB) SearchAuthors(query string) ([]models.Author, error) {
	pattern := "%" + query + "%"
	rows, err := db.Query(`
		SELECT id, name, aliases, nationality, social_links, avatar_path, created_at, updated_at
		FROM authors WHERE name LIKE ? ORDER BY name LIMIT 20`, pattern)
	if err != nil {
		return nil, fmt.Errorf("search authors: %w", err)
	}
	defer rows.Close()

	var authors []models.Author
	for rows.Next() {
		var a models.Author
		var aliasesJSON, socialJSON string
		if err := rows.Scan(&a.ID, &a.Name, &aliasesJSON, &a.Nationality, &socialJSON, &a.AvatarPath, &a.CreatedAt, &a.UpdatedAt); err != nil {
			return nil, fmt.Errorf("scan author: %w", err)
		}
		json.Unmarshal([]byte(aliasesJSON), &a.Aliases)
		if a.Aliases == nil {
			a.Aliases = []string{}
		}
		json.Unmarshal([]byte(socialJSON), &a.SocialLinks)
		if a.SocialLinks == nil {
			a.SocialLinks = map[string]string{}
		}
		if err := db.loadAuthorNames(&a); err != nil {
			return nil, err
		}
		authors = append(authors, a)
	}
	if authors == nil {
		authors = []models.Author{}
	}
	return authors, nil
}

// ============================================
// Tag queries
// ============================================

// GetUsedLanguages returns all unique language codes currently in use across the database.
func (db *DB) GetUsedLanguages() ([]string, error) {
	rows, err := db.Query(`
		SELECT original_language as lang FROM manga WHERE original_language IS NOT NULL AND original_language != ''
		UNION
		SELECT display_language as lang FROM manga WHERE display_language IS NOT NULL AND display_language != ''
		UNION
		SELECT language_code as lang FROM manga_titles WHERE language_code IS NOT NULL AND language_code != ''
		UNION
		SELECT language_code as lang FROM manga_covers WHERE language_code IS NOT NULL AND language_code != ''
		UNION
		SELECT language_code as lang FROM author_names WHERE language_code IS NOT NULL AND language_code != ''
		ORDER BY lang
	`)
	if err != nil {
		return nil, fmt.Errorf("get languages: %w", err)
	}
	defer rows.Close()

	var langs []string
	for rows.Next() {
		var lang string
		if err := rows.Scan(&lang); err != nil {
			return nil, fmt.Errorf("scan language: %w", err)
		}
		langs = append(langs, lang)
	}
	if langs == nil {
		langs = []string{}
	}
	return langs, nil
}

// GetPresetTagCategories returns all preset tag categories with their tags.
func (db *DB) GetPresetTagCategories() ([]models.PresetTagCategory, error) {
	catRows, err := db.Query(`SELECT id, name, display_name_en, display_name_zh, selection_mode FROM preset_tag_categories ORDER BY id`)
	if err != nil {
		return nil, fmt.Errorf("list categories: %w", err)
	}
	defer catRows.Close()

	var categories []models.PresetTagCategory
	for catRows.Next() {
		var c models.PresetTagCategory
		if err := catRows.Scan(&c.ID, &c.Name, &c.DisplayNameEN, &c.DisplayNameZH, &c.SelectionMode); err != nil {
			return nil, fmt.Errorf("scan category: %w", err)
		}

		tagRows, err := db.Query(`SELECT id, category_id, name, display_name_en, display_name_zh FROM preset_tags WHERE category_id = ? ORDER BY id`, c.ID)
		if err != nil {
			return nil, fmt.Errorf("list tags for category %d: %w", c.ID, err)
		}
		c.Tags = []models.PresetTag{}
		for tagRows.Next() {
			var t models.PresetTag
			if err := tagRows.Scan(&t.ID, &t.CategoryID, &t.Name, &t.DisplayNameEN, &t.DisplayNameZH); err != nil {
				tagRows.Close()
				return nil, fmt.Errorf("scan tag: %w", err)
			}
			c.Tags = append(c.Tags, t)
		}
		tagRows.Close()

		categories = append(categories, c)
	}
	if categories == nil {
		categories = []models.PresetTagCategory{}
	}
	return categories, nil
}

// GetCustomTags returns all custom tags.
func (db *DB) GetCustomTags() ([]models.CustomTag, error) {
	rows, err := db.Query(`SELECT id, name, created_at FROM custom_tags ORDER BY name`)
	if err != nil {
		return nil, fmt.Errorf("list custom tags: %w", err)
	}
	defer rows.Close()

	var tags []models.CustomTag
	for rows.Next() {
		var t models.CustomTag
		if err := rows.Scan(&t.ID, &t.Name, &t.CreatedAt); err != nil {
			return nil, fmt.Errorf("scan custom tag: %w", err)
		}
		tags = append(tags, t)
	}
	if tags == nil {
		tags = []models.CustomTag{}
	}
	return tags, nil
}

// DeleteCustomTag deletes a custom tag by ID.
func (db *DB) DeleteCustomTag(id int64) error {
	result, err := db.Exec(`DELETE FROM custom_tags WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete custom tag: %w", err)
	}
	rows, _ := result.RowsAffected()
	if rows == 0 {
		return fmt.Errorf("custom tag not found")
	}
	return nil
}

// ============================================
// Cover management
// ============================================

// AddMangaCover adds or replaces a cover for a manga in a specific language.
func (db *DB) AddMangaCover(mangaID int64, languageCode string, filePath string) error {
	_, err := db.Exec(`
		INSERT INTO manga_covers (manga_id, language_code, file_path)
		VALUES (?, ?, ?)
		ON CONFLICT(manga_id, language_code) DO UPDATE SET file_path = excluded.file_path`,
		mangaID, languageCode, filePath)
	if err != nil {
		return fmt.Errorf("add cover: %w", err)
	}
	return nil
}

// SetAuthorAvatar sets the avatar path for an author.
func (db *DB) SetAuthorAvatar(authorID int64, filePath string) error {
	_, err := db.Exec(`UPDATE authors SET avatar_path = ?, updated_at = ? WHERE id = ?`,
		filePath, time.Now().UTC(), authorID)
	if err != nil {
		return fmt.Errorf("set avatar: %w", err)
	}
	return nil
}

// IncrementMangaProgress securely increments either reading_progress or latest_chapter
func (db *DB) IncrementMangaProgress(id int64, field string) error {
	var query string
	if field == "read" {
		query = `UPDATE manga SET reading_progress = reading_progress + 1, status_updated_at = CURRENT_TIMESTAMP WHERE id = ?`
	} else if field == "chapter" {
		query = `UPDATE manga SET latest_chapter = latest_chapter + 1, status_updated_at = CURRENT_TIMESTAMP WHERE id = ?`
	} else {
		return fmt.Errorf("invalid field")
	}

	result, err := db.Exec(query, id)
	if err != nil {
		return err
	}
	rows, _ := result.RowsAffected()
	if rows == 0 {
		return fmt.Errorf("manga not found")
	}
	return nil
}
