package handlers

import (
	"net/http"
	"strconv"

	"mangadatabase/internal/models"
)

// RegisterAuthorRoutes registers author-related API routes.
func (h *Handler) RegisterAuthorRoutes(mux *http.ServeMux) {
	mux.HandleFunc("POST /api/authors", h.CreateAuthor)
	mux.HandleFunc("GET /api/authors", h.ListAuthors)
	mux.HandleFunc("GET /api/authors/search", h.SearchAuthors)
	mux.HandleFunc("GET /api/authors/{id}", h.GetAuthor)
	mux.HandleFunc("PUT /api/authors/{id}", h.UpdateAuthor)
	mux.HandleFunc("DELETE /api/authors/{id}", h.DeleteAuthor)
}

// CreateAuthor handles POST /api/authors
func (h *Handler) CreateAuthor(w http.ResponseWriter, r *http.Request) {
	var req models.CreateAuthorRequest
	if err := decodeJSON(r, &req); err != nil {
		respondError(w, http.StatusBadRequest, "Invalid request body: "+err.Error())
		return
	}

	if req.Name == "" {
		respondError(w, http.StatusBadRequest, "Author name is required")
		return
	}

	author, err := h.DB.CreateAuthor(&req)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to create author: "+err.Error())
		return
	}

	respondJSON(w, http.StatusCreated, author)
}

// GetAuthor handles GET /api/authors/{id}
func (h *Handler) GetAuthor(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid author ID")
		return
	}

	author, err := h.DB.GetAuthor(id)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to get author: "+err.Error())
		return
	}
	if author == nil {
		respondError(w, http.StatusNotFound, "Author not found")
		return
	}

	respondJSON(w, http.StatusOK, author)
}

// UpdateAuthor handles PUT /api/authors/{id}
func (h *Handler) UpdateAuthor(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid author ID")
		return
	}

	var req models.CreateAuthorRequest
	if err := decodeJSON(r, &req); err != nil {
		respondError(w, http.StatusBadRequest, "Invalid request body: "+err.Error())
		return
	}

	if req.Name == "" {
		respondError(w, http.StatusBadRequest, "Author name is required")
		return
	}

	author, err := h.DB.UpdateAuthor(id, &req)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to update author: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, author)
}

// DeleteAuthor handles DELETE /api/authors/{id}
func (h *Handler) DeleteAuthor(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid author ID")
		return
	}

	if err := h.DB.DeleteAuthor(id); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to delete author: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, map[string]string{"message": "Author deleted"})
}

// ListAuthors handles GET /api/authors
func (h *Handler) ListAuthors(w http.ResponseWriter, r *http.Request) {
	authors, err := h.DB.ListAuthors()
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to list authors: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, authors)
}

// SearchAuthors handles GET /api/authors/search?q=
func (h *Handler) SearchAuthors(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query().Get("q")
	if query == "" {
		// Return all authors if no query
		h.ListAuthors(w, r)
		return
	}

	authors, err := h.DB.SearchAuthors(query)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to search authors: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, authors)
}
