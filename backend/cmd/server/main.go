package main

import (
	"flag"
	"fmt"
	"log"
	"net/http"
	"os"
	"path/filepath"
	"strings"

	"mangadatabase/internal/database"
	"mangadatabase/internal/handlers"
	"mangadatabase/internal/middleware"
)

func main() {
	// Command-line flags
	port := flag.Int("port", 8073, "Server port")
	dataDir := flag.String("data", "", "Data directory path (default: ../data relative to binary)")
	flag.Parse()

	// Determine data directory
	if *dataDir == "" {
		execPath, err := os.Executable()
		// If running via go run, the executable is in os.TempDir() or go-build cache.
		if err == nil && !strings.HasPrefix(execPath, os.TempDir()) && !strings.Contains(execPath, "go-build") {
			*dataDir = filepath.Join(filepath.Dir(execPath), "..", "..", "data")
		} else {
			// Fallback: Calculate relative to working directory
			wd, _ := os.Getwd()
			if filepath.Base(wd) == "backend" {
				*dataDir = filepath.Join(wd, "..", "data")
			} else {
				*dataDir = filepath.Join(wd, "data")
			}
		}
	}

	// Resolve to absolute path
	absDataDir, err := filepath.Abs(*dataDir)
	if err != nil {
		log.Fatalf("Failed to resolve data directory: %v", err)
	}

	log.Printf("Data directory: %s", absDataDir)

	// Ensure image directories exist
	for _, dir := range []string{"images/covers", "images/authors"} {
		if err := os.MkdirAll(filepath.Join(absDataDir, dir), 0755); err != nil {
			log.Fatalf("Failed to create directory %s: %v", dir, err)
		}
	}

	// Determine migrations directory (relative to backend/)
	migrationsDir := filepath.Join(filepath.Dir(absDataDir), "backend", "migrations")
	// If running via `go run ./cmd/server` from backend/, adjust path
	if _, err := os.Stat(migrationsDir); os.IsNotExist(err) {
		wd, _ := os.Getwd()
		migrationsDir = filepath.Join(wd, "migrations")
	}

	log.Printf("Migrations directory: %s", migrationsDir)

	// Initialize database
	db, err := database.New(absDataDir, migrationsDir)
	if err != nil {
		log.Fatalf("Failed to initialize database: %v", err)
	}
	defer db.Close()

	// Create handler
	h := handlers.New(db, absDataDir)

	// Set up router
	mux := http.NewServeMux()
	h.RegisterRoutes(mux)

	// Apply middleware
	handler := middleware.Logger(middleware.CORS(mux))

	// Start server
	addr := fmt.Sprintf("0.0.0.0:%d", *port)
	log.Printf("MangaDatabase server starting on http://%s", addr)
	log.Printf("Access from other devices: http://<your-lan-ip>:%d", *port)

	if err := http.ListenAndServe(addr, handler); err != nil {
		log.Fatalf("Server failed: %v", err)
	}
}
