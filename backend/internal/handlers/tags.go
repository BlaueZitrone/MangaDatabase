package handlers

import (
	"net/http"
	"strconv"
)

// RegisterTagRoutes registers tag-related API routes.
func (h *Handler) RegisterTagRoutes(mux *http.ServeMux) {
	mux.HandleFunc("GET /api/tags/presets", h.GetPresetTags)
	mux.HandleFunc("GET /api/tags/custom", h.GetCustomTags)
	mux.HandleFunc("DELETE /api/tags/custom/{id}", h.DeleteCustomTag)
	mux.HandleFunc("GET /api/languages", h.GetLanguages)
}

// GetPresetTags handles GET /api/tags/presets
func (h *Handler) GetPresetTags(w http.ResponseWriter, r *http.Request) {
	categories, err := h.DB.GetPresetTagCategories()
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to get preset tags: "+err.Error())
		return
	}
	respondJSON(w, http.StatusOK, categories)
}

// GetCustomTags handles GET /api/tags/custom
func (h *Handler) GetCustomTags(w http.ResponseWriter, r *http.Request) {
	tags, err := h.DB.GetCustomTags()
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to get custom tags: "+err.Error())
		return
	}
	respondJSON(w, http.StatusOK, tags)
}

// DeleteCustomTag handles DELETE /api/tags/custom/{id}
func (h *Handler) DeleteCustomTag(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid tag ID")
		return
	}

	if err := h.DB.DeleteCustomTag(id); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to delete custom tag: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, map[string]string{"message": "Custom tag deleted"})
}

// GetLanguages handles GET /api/languages
func (h *Handler) GetLanguages(w http.ResponseWriter, r *http.Request) {
	langs, err := h.DB.GetUsedLanguages()
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to get languages: "+err.Error())
		return
	}
	respondJSON(w, http.StatusOK, langs)
}
