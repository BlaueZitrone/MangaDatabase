package handlers

import (
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"time"
)

// RegisterImageRoutes registers image-related API routes.
func (h *Handler) RegisterImageRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/manga/{id}/covers", h.UploadMangaCover)
	mux.HandleFunc("POST /api/manga/{id}/covers/url", h.UploadMangaCoverURL)
	mux.HandleFunc("POST /api/authors/{id}/avatar", h.UploadAuthorAvatar)
}

// UploadMangaCover handles POST /api/manga/{id}/covers
// Expects multipart form with fields: "file" (image) and "language_code"
func (h *Handler) UploadMangaCover(w http.ResponseWriter, r *http.Request) {
	mangaID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid manga ID")
		return
	}

	// Verify manga exists
	manga, err := h.DB.GetManga(mangaID)
	if err != nil || manga == nil {
		respondError(w, http.StatusNotFound, "Manga not found")
		return
	}

	// Parse multipart form (max 10MB)
	if err := r.ParseMultipartForm(10 << 20); err != nil {
		respondError(w, http.StatusBadRequest, "Failed to parse form: "+err.Error())
		return
	}

	languageCode := r.FormValue("language_code")
	if languageCode == "" {
		respondError(w, http.StatusBadRequest, "Language code is required")
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		respondError(w, http.StatusBadRequest, "File is required: "+err.Error())
		return
	}
	defer file.Close()

	// Validate file type
	ext := strings.ToLower(filepath.Ext(header.Filename))
	if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".webp" && ext != ".gif" {
		respondError(w, http.StatusBadRequest, "Unsupported image format. Use JPG, PNG, WebP, or GIF")
		return
	}

	// Create directory
	coverDir := filepath.Join(h.DataDir, "images", "covers", fmt.Sprintf("%d", mangaID))
	if err := os.MkdirAll(coverDir, 0755); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to create directory")
		return
	}

	// Save file with language code as filename
	filename := fmt.Sprintf("%s%s", languageCode, ext)
	filePath := filepath.Join(coverDir, filename)

	dst, err := os.Create(filePath)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to save file")
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to write file")
		return
	}

	// Store relative path in DB (for URL construction)
	relativePath := fmt.Sprintf("covers/%d/%s", mangaID, filename)
	if err := h.DB.AddMangaCover(mangaID, languageCode, relativePath); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to save cover record: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, map[string]string{
		"message":   "Cover uploaded",
		"path":      relativePath,
		"image_url": "/images/" + relativePath,
	})
}

// UploadMangaCoverURL handles POST /api/manga/{id}/covers/url
// Expects JSON: { "url": "...", "language_code": "..." }
func (h *Handler) UploadMangaCoverURL(w http.ResponseWriter, r *http.Request) {
	mangaID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid manga ID")
		return
	}

	// Verify manga exists
	manga, err := h.DB.GetManga(mangaID)
	if err != nil || manga == nil {
		respondError(w, http.StatusNotFound, "Manga not found")
		return
	}

	var req struct {
		URL          string `json:"url"`
		LanguageCode string `json:"language_code"`
	}
	if err := decodeJSON(r, &req); err != nil {
		respondError(w, http.StatusBadRequest, "Invalid request body")
		return
	}

	if req.URL == "" || req.LanguageCode == "" {
		respondError(w, http.StatusBadRequest, "URL and language code are required")
		return
	}

	client := http.Client{Timeout: 15 * time.Second}
	resp, err := client.Get(req.URL)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Failed to download image: "+err.Error())
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respondError(w, http.StatusBadRequest, "Failed to download image: HTTP status "+strconv.Itoa(resp.StatusCode))
		return
	}

	contentType := resp.Header.Get("Content-Type")
	var ext string
	switch contentType {
	case "image/jpeg", "image/jpg":
		ext = ".jpg"
	case "image/png":
		ext = ".png"
	case "image/webp":
		ext = ".webp"
	case "image/gif":
		ext = ".gif"
	default:
		// Try to guess from URL
		extParts := strings.Split(req.URL, "?")[0]
		ext = strings.ToLower(filepath.Ext(extParts))
		if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".webp" && ext != ".gif" {
			ext = ".jpg" // fallback
		}
	}

	// Create directory
	coverDir := filepath.Join(h.DataDir, "images", "covers", fmt.Sprintf("%d", mangaID))
	if err := os.MkdirAll(coverDir, 0755); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to create directory")
		return
	}

	// Save file with language code as filename
	filename := fmt.Sprintf("%s%s", req.LanguageCode, ext)
	filePath := filepath.Join(coverDir, filename)

	dst, err := os.Create(filePath)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to save file")
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, resp.Body); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to write file")
		return
	}

	// Store relative path in DB (for URL construction)
	relativePath := fmt.Sprintf("covers/%d/%s", mangaID, filename)
	if err := h.DB.AddMangaCover(mangaID, req.LanguageCode, relativePath); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to save cover record: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, map[string]string{
		"message":   "Cover uploaded from URL",
		"path":      relativePath,
		"image_url": "/images/" + relativePath,
	})
}

// UploadAuthorAvatar handles POST /api/authors/{id}/avatar
// Expects multipart form with field: "file" (image)
func (h *Handler) UploadAuthorAvatar(w http.ResponseWriter, r *http.Request) {
	authorID, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid author ID")
		return
	}

	// Verify author exists
	author, err := h.DB.GetAuthor(authorID)
	if err != nil || author == nil {
		respondError(w, http.StatusNotFound, "Author not found")
		return
	}

	// Parse multipart form (max 5MB)
	if err := r.ParseMultipartForm(5 << 20); err != nil {
		respondError(w, http.StatusBadRequest, "Failed to parse form: "+err.Error())
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		respondError(w, http.StatusBadRequest, "File is required: "+err.Error())
		return
	}
	defer file.Close()

	// Validate file type
	ext := strings.ToLower(filepath.Ext(header.Filename))
	if ext != ".jpg" && ext != ".jpeg" && ext != ".png" && ext != ".webp" {
		respondError(w, http.StatusBadRequest, "Unsupported image format. Use JPG, PNG, or WebP")
		return
	}

	// Save file
	authorDir := filepath.Join(h.DataDir, "images", "authors")
	if err := os.MkdirAll(authorDir, 0755); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to create directory")
		return
	}

	// Use timestamp to avoid caching issues
	filename := fmt.Sprintf("%d_%d%s", authorID, time.Now().Unix(), ext)
	filePath := filepath.Join(authorDir, filename)

	dst, err := os.Create(filePath)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to save file")
		return
	}
	defer dst.Close()

	if _, err := io.Copy(dst, file); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to write file")
		return
	}

	// Store relative path
	relativePath := fmt.Sprintf("authors/%s", filename)
	if err := h.DB.SetAuthorAvatar(authorID, relativePath); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to save avatar: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, map[string]string{
		"message":   "Avatar uploaded",
		"path":      relativePath,
		"image_url": "/images/" + relativePath,
	})
}
