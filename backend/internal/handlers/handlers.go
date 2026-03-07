package handlers

import (
	"encoding/json"
	"net/http"
	"strings"

	"mangadatabase/internal/database"
)

// Handler holds dependencies for HTTP handlers.
type Handler struct {
	DB      *database.DB
	DataDir string
}

// New creates a new Handler with the given dependencies.
func New(db *database.DB, dataDir string) *Handler {
	return &Handler{
		DB:      db,
		DataDir: dataDir,
	}
}

// RegisterRoutes sets up all API routes on the given mux.
func (h *Handler) RegisterRoutes(mux *http.ServeMux) {
	// Health check
	mux.HandleFunc("GET /api/health", h.HealthCheck)

	// Register all route groups
	h.RegisterMangaRoutes(mux)
	h.RegisterAuthorRoutes(mux)
	h.RegisterTagRoutes(mux)
	h.RegisterImageRoutes(mux)

	// Image serving
	mux.Handle("GET /images/", http.StripPrefix("/images/",
		http.FileServer(http.Dir(h.DataDir+"/images"))))
}

// HealthCheck returns the server status.
func (h *Handler) HealthCheck(w http.ResponseWriter, r *http.Request) {
	respondJSON(w, http.StatusOK, map[string]string{
		"status": "ok",
		"name":   "MangaDatabase API",
	})
}

// ============================================
// Response helpers
// ============================================

func respondJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if data != nil {
		json.NewEncoder(w).Encode(data)
	}
}

func respondError(w http.ResponseWriter, status int, message string) {
	respondJSON(w, status, map[string]string{"error": message})
}

func decodeJSON(r *http.Request, v interface{}) error {
	defer r.Body.Close()
	return json.NewDecoder(r.Body).Decode(v)
}

// splitAndTrim splits a string by separator and trims whitespace from each part.
func splitAndTrim(s string, sep string) []string {
	parts := strings.Split(s, sep)
	var result []string
	for _, p := range parts {
		p = strings.TrimSpace(p)
		if p != "" {
			result = append(result, p)
		}
	}
	return result
}
