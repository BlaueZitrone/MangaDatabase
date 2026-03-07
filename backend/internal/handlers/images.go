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
