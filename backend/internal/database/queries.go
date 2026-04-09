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

	result, err := tx.Exec(`
		INSERT INTO manga (original_language, display_language,
			latest_chapter, reading_progress, personal_notes, sync_chapter_id, sync_chapter_title, sync_chapters_payload, sync_last_fetched_at, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		req.OriginalLanguage, req.DisplayLanguage,
		req.LatestChapter,
		req.ReadingProgress, req.PersonalNotes,
		req.SyncChapterID, req.SyncChapterTitle,
		req.SyncChaptersPayload, req.SyncLastFetchedAt,
		createdAt, now,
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

	// Insert tags (create if not exists, then associate)
	for _, tagName := range req.TagNames {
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

	// Cleanup orphaned tags
	if err := cleanupOrphanedTags(tx); err != nil {
		return nil, fmt.Errorf("cleanup tags: %w", err)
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
		SELECT id, original_language, display_language,
			latest_chapter, reading_progress, personal_notes,
			sync_chapter_id, sync_chapter_title, sync_chapters_payload, sync_last_fetched_at,
			has_remote_update, update_checked_at, created_at, updated_at
		FROM manga WHERE id = ?`, id).Scan(
		&manga.ID, &manga.OriginalLanguage, &manga.DisplayLanguage,
		&manga.LatestChapter, &manga.ReadingProgress, &manga.PersonalNotes,
		&manga.SyncChapterID, &manga.SyncChapterTitle,
		&manga.SyncChaptersPayload, &manga.SyncLastFetchedAt,
		&manga.HasRemoteUpdate, &manga.UpdateCheckedAt,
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

	// Load tags
	if err := db.loadMangaTags(manga); err != nil {
		return nil, err
	}

	// Load external links
	if err := db.loadMangaExternalLinks(manga); err != nil {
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

	var errs error
	if req.CreatedAt != nil {
		// Update manga base record including created_at
		_, errs = tx.Exec(`
			UPDATE manga SET original_language = ?, display_language = ?,
				latest_chapter = ?,
				reading_progress = ?, personal_notes = ?,
				sync_chapter_id = ?, sync_chapter_title = ?, sync_chapters_payload = ?, sync_last_fetched_at = ?,
				has_remote_update = CASE WHEN ? IS NOT NULL THEN 0 ELSE has_remote_update END,
				created_at = ?, updated_at = ?
			WHERE id = ?`,
			req.OriginalLanguage, req.DisplayLanguage,
			req.LatestChapter,
			req.ReadingProgress, req.PersonalNotes,
			req.SyncChapterID, req.SyncChapterTitle, req.SyncChaptersPayload, req.SyncLastFetchedAt,
			req.SyncLastFetchedAt,
			req.CreatedAt.UTC(), now, id,
		)
	} else {
		// Update manga base record
		_, errs = tx.Exec(`
			UPDATE manga SET original_language = ?, display_language = ?,
				latest_chapter = ?,
				reading_progress = ?, personal_notes = ?,
				sync_chapter_id = ?, sync_chapter_title = ?, sync_chapters_payload = ?, sync_last_fetched_at = ?,
				has_remote_update = CASE WHEN ? IS NOT NULL THEN 0 ELSE has_remote_update END,
				updated_at = ?
			WHERE id = ?`,
			req.OriginalLanguage, req.DisplayLanguage,
			req.LatestChapter,
			req.ReadingProgress, req.PersonalNotes,
			req.SyncChapterID, req.SyncChapterTitle, req.SyncChaptersPayload, req.SyncLastFetchedAt,
			req.SyncLastFetchedAt,
			now, id,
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

	// Replace tag associations
	if _, err := tx.Exec(`DELETE FROM manga_custom_tags WHERE manga_id = ?`, id); err != nil {
		return nil, fmt.Errorf("delete custom tags: %w", err)
	}
	for _, tagName := range req.TagNames {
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

	// Cleanup orphaned tags
	if err := cleanupOrphanedTags(tx); err != nil {
		return nil, fmt.Errorf("cleanup tags: %w", err)
	}

	if err := tx.Commit(); err != nil {
		return nil, fmt.Errorf("commit: %w", err)
	}

	return db.GetManga(id)
}

// DeleteManga deletes a manga and all related data (via CASCADE).
func (db *DB) DeleteManga(id int64) error {
	tx, err := db.Begin()
	if err != nil {
		return fmt.Errorf("begin transaction: %w", err)
	}
	defer tx.Rollback()

	result, err := tx.Exec(`DELETE FROM manga WHERE id = ?`, id)
	if err != nil {
		return fmt.Errorf("delete manga: %w", err)
	}
	rows, _ := result.RowsAffected()
	if rows == 0 {
		return fmt.Errorf("manga not found")
	}

	// Cleanup orphaned tags
	if err := cleanupOrphanedTags(tx); err != nil {
		return fmt.Errorf("cleanup tags: %w", err)
	}

	return tx.Commit()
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
			SELECT mct.manga_id FROM manga_custom_tags mct
				JOIN custom_tags ct ON ct.id = mct.tag_id WHERE ct.name LIKE ?
		)`)
		args = append(args, searchPattern, searchPattern, searchPattern)
	}

	// Filter by author
	if q.AuthorID != nil {
		conditions = append(conditions, `m.id IN (SELECT manga_id FROM manga_authors WHERE author_id = ?)`)
		args = append(args, *q.AuthorID)
	}

	// Filter by tags
	if len(q.TagNames) > 0 {
		for _, name := range q.TagNames {
			if name == "__no_tags__" {
				conditions = append(conditions, `m.id NOT IN (SELECT manga_id FROM manga_custom_tags)`)
			} else if name == "__has_updates__" {
				conditions = append(conditions, `m.has_remote_update = 1`)
			} else {
				conditions = append(conditions, `m.id IN (
					SELECT mct.manga_id FROM manga_custom_tags mct
					JOIN custom_tags ct ON ct.id = mct.tag_id WHERE ct.name = ?
				)`)
				args = append(args, name)
			}
		}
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
		"created_at":       "m.created_at",
		"updated_at":       "m.updated_at",
		"reading_progress": "CAST(m.reading_progress AS FLOAT) / NULLIF(m.latest_chapter, 0)",
	}
	if col, ok := validSorts[q.SortBy]; ok {
		order := "DESC"
		if q.Order == "asc" || (q.Order == "" && q.SortBy == "reading_progress") {
			order = "ASC"
		} else if q.Order == "desc" {
			order = "DESC"
		}
		orderBy = fmt.Sprintf("%s %s", col, order)
	}

	offset := (q.Page - 1) * q.PageSize
	query := fmt.Sprintf(`
		SELECT m.id, m.original_language, m.display_language,
			m.latest_chapter, m.reading_progress, m.personal_notes,
			m.sync_chapter_id, m.sync_chapter_title, m.sync_chapters_payload, m.sync_last_fetched_at,
			m.has_remote_update, m.update_checked_at, m.created_at, m.updated_at
		FROM manga m %s
		ORDER BY %s
		LIMIT ? OFFSET ?`,
		where, orderBy,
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
			&m.LatestChapter, &m.ReadingProgress, &m.PersonalNotes,
			&m.SyncChapterID, &m.SyncChapterTitle,
			&m.SyncChaptersPayload, &m.SyncLastFetchedAt,
			&m.HasRemoteUpdate, &m.UpdateCheckedAt,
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
		if err := db.loadMangaTags(&m); err != nil {
			return nil, err
		}
		if err := db.loadMangaExternalLinks(&m); err != nil {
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

func (db *DB) loadMangaTags(m *models.Manga) error {
	rows, err := db.Query(`
		SELECT ct.id, ct.name, ct.created_at
		FROM custom_tags ct
		JOIN manga_custom_tags mct ON mct.tag_id = ct.id
		WHERE mct.manga_id = ?`, m.ID)
	if err != nil {
		return fmt.Errorf("load tags: %w", err)
	}
	defer rows.Close()
	m.Tags = []models.CustomTag{}
	for rows.Next() {
		var t models.CustomTag
		if err := rows.Scan(&t.ID, &t.Name, &t.CreatedAt); err != nil {
			return fmt.Errorf("scan tag: %w", err)
		}
		// Usage count not needed/computed for individual manga detail
		m.Tags = append(m.Tags, t)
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

// cleanupOrphanedTags removes tags from the custom_tags table that are no longer referenced by any manga.
func cleanupOrphanedTags(tx *sql.Tx) error {
	_, err := tx.Exec(`
		DELETE FROM custom_tags 
		WHERE id NOT IN (SELECT DISTINCT tag_id FROM manga_custom_tags)
	`)
	return err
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
		INSERT INTO authors (name, aliases, social_links, born_date, died_date, created_at, updated_at)
		VALUES (?, ?, ?, ?, ?, ?, ?)`,
		req.Name, string(aliasesJSON), string(socialJSON), req.BornDate, req.DiedDate, now, now,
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
		SELECT id, name, aliases, social_links, born_date, died_date, created_at, updated_at 
		FROM authors WHERE id = ?`, id).Scan(
		&author.ID, &author.Name, &aliasesJSON,
		&socialJSON, &author.BornDate, &author.DiedDate, &author.CreatedAt, &author.UpdatedAt,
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

	if err := db.loadAuthorWorks(author); err != nil {
		return nil, err
	}
	return author, nil
}

func (db *DB) loadAuthorWorks(a *models.Author) error {
	rows, err := db.Query(`
		SELECT m.id, m.original_language, m.display_language
		FROM manga m
		JOIN manga_authors ma ON ma.manga_id = m.id
		WHERE ma.author_id = ?`, a.ID)
	if err != nil {
		return fmt.Errorf("load works: %w", err)
	}
	defer rows.Close()

	a.Works = []models.MangaBrief{}
	for rows.Next() {
		var mb models.MangaBrief
		var origLang string
		var dispLang *string
		if err := rows.Scan(&mb.ID, &origLang, &dispLang); err != nil {
			return fmt.Errorf("scan work: %w", err)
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

		a.Works = append(a.Works, mb)
	}
	return nil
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
		UPDATE authors SET name = ?, aliases = ?, social_links = ?,
			born_date = ?, died_date = ?, updated_at = ?
		WHERE id = ?`,
		req.Name, string(aliasesJSON), string(socialJSON), req.BornDate, req.DiedDate, now, id,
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
	rows, err := db.Query(`SELECT id, name, aliases, social_links, born_date, died_date, created_at, updated_at FROM authors ORDER BY name`)
	if err != nil {
		return nil, fmt.Errorf("list authors: %w", err)
	}
	defer rows.Close()
	authors := []models.Author{}
	for rows.Next() {
		var a models.Author
		var aliasesJSON, socialJSON string
		if err := rows.Scan(&a.ID, &a.Name, &aliasesJSON, &socialJSON, &a.BornDate, &a.DiedDate, &a.CreatedAt, &a.UpdatedAt); err != nil {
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
		if err := db.loadAuthorWorks(&a); err != nil {
			return nil, err
		}
		authors = append(authors, a)
	}
	if authors == nil {
		authors = []models.Author{}
	}
	return authors, nil
}

func (db *DB) SearchAuthors(query string) ([]models.Author, error) {
	pattern := "%" + query + "%"
	rows, err := db.Query(`
		SELECT DISTINCT a.id, a.name, a.aliases, a.social_links, a.born_date, a.died_date, a.created_at, a.updated_at
		FROM authors a
		LEFT JOIN author_names an ON an.author_id = a.id
		WHERE a.name LIKE ? OR an.name LIKE ?
		ORDER BY a.name LIMIT 20`, pattern, pattern)
	if err != nil {
		return nil, fmt.Errorf("search authors: %w", err)
	}
	defer rows.Close()

	authors := []models.Author{}
	for rows.Next() {
		var a models.Author
		var aliasesJSON, socialJSON string
		if err := rows.Scan(&a.ID, &a.Name, &aliasesJSON, &socialJSON, &a.BornDate, &a.DiedDate, &a.CreatedAt, &a.UpdatedAt); err != nil {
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
		if err := db.loadAuthorWorks(&a); err != nil {
			return nil, err
		}
		authors = append(authors, a)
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

// GetCustomTags returns all custom tags.
func (db *DB) GetCustomTags() ([]models.CustomTag, error) {
	rows, err := db.Query(`
		SELECT ct.id, ct.name, ct.created_at, COUNT(mct.manga_id) as usage_count
		FROM custom_tags ct
		LEFT JOIN manga_custom_tags mct ON ct.id = mct.tag_id
		GROUP BY ct.id
		ORDER BY usage_count DESC, ct.name ASC
	`)
	if err != nil {
		return nil, fmt.Errorf("list custom tags: %w", err)
	}
	defer rows.Close()
	var tags []models.CustomTag
	for rows.Next() {
		var t models.CustomTag
		if err := rows.Scan(&t.ID, &t.Name, &t.CreatedAt, &t.UsageCount); err != nil {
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

// GetPlatformSuggestions returns unique platform names.
// source can be "external", "social", or "all".
func (db *DB) GetPlatformSuggestions(source string) ([]string, error) {
	namesMap := make(map[string]bool)

	// 1. Get from external_links
	if source == "external" || source == "all" || source == "" {
		labelRows, err := db.Query(`SELECT DISTINCT label FROM external_links WHERE label != ''`)
		if err != nil {
			return nil, fmt.Errorf("query external link labels: %w", err)
		}
		defer labelRows.Close()

		for labelRows.Next() {
			var label string
			if err := labelRows.Scan(&label); err == nil {
				namesMap[label] = true
			}
		}
	}

	// 2. Get from social_links JSON
	if source == "social" || source == "all" || source == "" {
		socialRows, err := db.Query(`SELECT DISTINCT key FROM authors, json_each(authors.social_links) WHERE key != ''`)
		if err != nil {
			return nil, fmt.Errorf("query social link keys: %w", err)
		}
		defer socialRows.Close()

		for socialRows.Next() {
			var key string
			if err := socialRows.Scan(&key); err == nil {
				namesMap[key] = true
			}
		}
	}

	// Convert to slice
	var names []string
	for name := range namesMap {
		names = append(names, name)
	}

	return names, nil
}

// ============================================
// Remote Update Check Helpers
// ============================================

// MangaXiangxiangInfo holds minimal info needed for update checks.
type MangaXiangxiangInfo struct {
	ID                int64
	XiangxiangURL     string
	SyncLastFetchedAt *time.Time
}

// GetAllMangaWithXiangxiangLinks returns manga with a "香香" link that haven't been flagged as updated yet.
func (db *DB) GetAllMangaWithXiangxiangLinks() ([]MangaXiangxiangInfo, error) {
	rows, err := db.Query(`
		SELECT m.id, el.url, m.sync_last_fetched_at
		FROM manga m
		JOIN external_links el ON el.manga_id = m.id AND el.label = '香香'
		WHERE m.has_remote_update = 0
	`)
	if err != nil {
		return nil, fmt.Errorf("query manga with xiangxiang links: %w", err)
	}
	defer rows.Close()

	var results []MangaXiangxiangInfo
	for rows.Next() {
		var info MangaXiangxiangInfo
		if err := rows.Scan(&info.ID, &info.XiangxiangURL, &info.SyncLastFetchedAt); err != nil {
			return nil, fmt.Errorf("scan manga xiangxiang info: %w", err)
		}
		results = append(results, info)
	}
	return results, nil
}

// BatchUpdateRemoteStatus updates has_remote_update and update_checked_at for all given manga IDs.
func (db *DB) BatchUpdateRemoteStatus(updates map[int64]bool) error {
	tx, err := db.Begin()
	if err != nil {
		return fmt.Errorf("begin transaction: %w", err)
	}
	defer tx.Rollback()

	now := time.Now().UTC()
	stmt, err := tx.Prepare(`UPDATE manga SET has_remote_update = ?, update_checked_at = ? WHERE id = ?`)
	if err != nil {
		return fmt.Errorf("prepare statement: %w", err)
	}
	defer stmt.Close()

	for id, hasUpdate := range updates {
		if _, err := stmt.Exec(hasUpdate, now, id); err != nil {
			return fmt.Errorf("update manga %d: %w", id, err)
		}
	}

	return tx.Commit()
}

// GetLastUpdateCheckTime returns the most recent update_checked_at across all manga.
func (db *DB) GetLastUpdateCheckTime() (*time.Time, error) {
	var s *string
	err := db.QueryRow(`SELECT MAX(update_checked_at) FROM manga`).Scan(&s)
	if err != nil {
		return nil, fmt.Errorf("get last update check time: %w", err)
	}
	if s == nil || *s == "" {
		return nil, nil
	}
	// Try common SQLite datetime formats
	for _, layout := range []string{
		"2006-01-02 15:04:05.999999-07:00",
		"2006-01-02 15:04:05.999999+00:00",
		"2006-01-02T15:04:05Z",
		"2006-01-02 15:04:05",
		time.RFC3339,
		time.RFC3339Nano,
		"2006-01-02T15:04:05.000Z",
	} {
		if parsed, err := time.Parse(layout, *s); err == nil {
			return &parsed, nil
		}
	}
	return nil, fmt.Errorf("could not parse time: %s", *s)
}

// GetUpdatedMangaCount returns the number of manga with has_remote_update = true.
func (db *DB) GetUpdatedMangaCount() (int, error) {
	var count int
	err := db.QueryRow(`SELECT COUNT(*) FROM manga WHERE has_remote_update = 1`).Scan(&count)
	if err != nil {
		return 0, fmt.Errorf("count updated manga: %w", err)
	}
	return count, nil
}

// ResetRemoteUpdate sets has_remote_update = false for a specific manga.
func (db *DB) ResetRemoteUpdate(mangaID int64) error {
	_, err := db.Exec(`UPDATE manga SET has_remote_update = 0 WHERE id = ?`, mangaID)
	if err != nil {
		return fmt.Errorf("reset remote update for manga %d: %w", mangaID, err)
	}
	return nil
}
