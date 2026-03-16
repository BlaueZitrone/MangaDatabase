package handlers

import (
	"log"
	"net/http"
	"strconv"

	"mangadatabase/internal/models"
)

// RegisterMangaRoutes registers manga-related API routes.
func (h *Handler) RegisterMangaRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/manga", h.CreateManga)
	mux.HandleFunc("GET /api/manga", h.ListManga)
	mux.HandleFunc("GET /api/manga/{id}", h.GetManga)
	mux.HandleFunc("PUT /api/manga/{id}", h.UpdateManga)
	mux.HandleFunc("DELETE /api/manga/{id}", h.DeleteManga)
	mux.HandleFunc("PATCH /api/manga/{id}/progress", h.IncrementProgress)
	mux.HandleFunc("GET /api/platform-names", h.ListPlatformNames)
}

// CreateManga handles POST /api/manga
func (h *Handler) CreateManga(w http.ResponseWriter, r *http.Request) {
	var req models.CreateMangaRequest
	if err := decodeJSON(r, &req); err != nil {
		respondError(w, http.StatusBadRequest, "Invalid request body: "+err.Error())
		return
	}
	log.Printf("CreateManga Request Payload: %+v", req)

	if len(req.Titles) == 0 {
		respondError(w, http.StatusBadRequest, "At least one title is required")
		return
	}
	if req.OriginalLanguage == "" {
		respondError(w, http.StatusBadRequest, "Original language is required")
		return
	}

	manga, err := h.DB.CreateManga(&req)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to create manga: "+err.Error())
		return
	}

	respondJSON(w, http.StatusCreated, manga)
}

// GetManga handles GET /api/manga/{id}
func (h *Handler) GetManga(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid manga ID")
		return
	}

	manga, err := h.DB.GetManga(id)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to get manga: "+err.Error())
		return
	}
	if manga == nil {
		respondError(w, http.StatusNotFound, "Manga not found")
		return
	}

	respondJSON(w, http.StatusOK, manga)
}

// UpdateManga handles PUT /api/manga/{id}
func (h *Handler) UpdateManga(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid manga ID")
		return
	}

	var req models.CreateMangaRequest
	if err := decodeJSON(r, &req); err != nil {
		respondError(w, http.StatusBadRequest, "Invalid request body: "+err.Error())
		return
	}

	if len(req.Titles) == 0 {
		respondError(w, http.StatusBadRequest, "At least one title is required")
		return
	}

	manga, err := h.DB.UpdateManga(id, &req)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to update manga: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, manga)
}

// DeleteManga handles DELETE /api/manga/{id}
func (h *Handler) DeleteManga(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid manga ID")
		return
	}

	if err := h.DB.DeleteManga(id); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to delete manga: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, map[string]string{"message": "Manga deleted"})
}

// ListManga handles GET /api/manga with query params for search, filter, sort, paginate.
func (h *Handler) ListManga(w http.ResponseWriter, r *http.Request) {
	q := &models.MangaListQuery{
		Search:   r.URL.Query().Get("search"),
		Status:   r.URL.Query().Get("status"),
		Language: r.URL.Query().Get("language"),
		SortBy:   r.URL.Query().Get("sort_by"),
		Order:    r.URL.Query().Get("order"),
	}

	if v := r.URL.Query().Get("page"); v != "" {
		q.Page, _ = strconv.Atoi(v)
	}
	if v := r.URL.Query().Get("page_size"); v != "" {
		q.PageSize, _ = strconv.Atoi(v)
	}
	if v := r.URL.Query().Get("author_id"); v != "" {
		id, _ := strconv.ParseInt(v, 10, 64)
		q.AuthorID = &id
	}
	if v := r.URL.Query().Get("year_from"); v != "" {
		y, _ := strconv.Atoi(v)
		q.YearFrom = &y
	}
	if v := r.URL.Query().Get("year_to"); v != "" {
		y, _ := strconv.Atoi(v)
		q.YearTo = &y
	}

	// Parse tags (multiple "tag_names" params or legacy "tags" CSV)
	q.TagNames = r.URL.Query()["tag_names"]
	if len(q.TagNames) == 0 {
		if v := r.URL.Query().Get("tags"); v != "" {
			q.TagNames = splitAndTrim(v, ",")
		}
	}

	result, err := h.DB.ListManga(q)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to list manga: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, result)
}

// IncrementProgress handles PATCH /api/manga/{id}/progress
func (h *Handler) IncrementProgress(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid manga ID")
		return
	}

	var req struct {
		Field string `json:"field"` // "read" or "chapter"
	}
	if err := decodeJSON(r, &req); err != nil {
		respondError(w, http.StatusBadRequest, "Invalid request body: "+err.Error())
		return
	}

	if req.Field != "read" && req.Field != "chapter" {
		respondError(w, http.StatusBadRequest, "Field must be 'read' or 'chapter'")
		return
	}

	if err := h.DB.IncrementMangaProgress(id, req.Field); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to increment progress: "+err.Error())
		return
	}

	// Fetch updated manga to return
	manga, err := h.DB.GetManga(id)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to get updated manga")
		return
	}

	respondJSON(w, http.StatusOK, manga)
}

// ListPlatformNames handles GET /api/platform-names?type=social|external|all
func (h *Handler) ListPlatformNames(w http.ResponseWriter, r *http.Request) {
	sourceType := r.URL.Query().Get("type")
	names, err := h.DB.GetPlatformSuggestions(sourceType)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to list platform names: "+err.Error())
		return
	}

	if names == nil {
		names = []string{}
	}

	respondJSON(w, http.StatusOK, names)
}
