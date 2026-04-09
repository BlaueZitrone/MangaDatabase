package handlers

import (
	"crypto/tls"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"
)

var (
	updateCheckRunning bool
	updateCheckMutex   sync.Mutex
)

// StartUpdateCheck handles POST /api/manga/check-updates
func (h *Handler) StartUpdateCheck(w http.ResponseWriter, r *http.Request) {
	updateCheckMutex.Lock()
	if updateCheckRunning {
		updateCheckMutex.Unlock()
		respondJSON(w, http.StatusConflict, map[string]string{"status": "already_running"})
		return
	}
	updateCheckRunning = true
	updateCheckMutex.Unlock()

	// Start async goroutine
	go h.performUpdateCheck()

	respondJSON(w, http.StatusAccepted, map[string]string{"status": "started"})
}

// GetUpdateStatus handles GET /api/manga/update-status
func (h *Handler) GetUpdateStatus(w http.ResponseWriter, r *http.Request) {
	updateCheckMutex.Lock()
	running := updateCheckRunning
	updateCheckMutex.Unlock()

	lastChecked, err := h.DB.GetLastUpdateCheckTime()
	if err != nil {
		log.Printf("Error getting last update check time: %v", err)
	}

	count, err := h.DB.GetUpdatedMangaCount()
	if err != nil {
		log.Printf("Error getting updated manga count: %v", err)
	}

	type StatusResponse struct {
		Checking      bool    `json:"checking"`
		LastCheckedAt *string `json:"last_checked_at"`
		UpdatedCount  int     `json:"updated_count"`
	}

	resp := StatusResponse{
		Checking:     running,
		UpdatedCount: count,
	}
	if lastChecked != nil {
		s := lastChecked.Format(time.RFC3339)
		resp.LastCheckedAt = &s
	}

	respondJSON(w, http.StatusOK, resp)
}

// performUpdateCheck runs the actual update check in a goroutine.
func (h *Handler) performUpdateCheck() {
	defer func() {
		updateCheckMutex.Lock()
		updateCheckRunning = false
		updateCheckMutex.Unlock()
	}()

	log.Println("[UpdateCheck] Starting remote update check...")

	mangaList, err := h.DB.GetAllMangaWithXiangxiangLinks()
	if err != nil {
		log.Printf("[UpdateCheck] Failed to get manga list: %v", err)
		return
	}

	log.Printf("[UpdateCheck] Found %d manga with Xiangxiang links", len(mangaList))

	updates := make(map[int64]bool)

	for i, info := range mangaList {
		log.Printf("[UpdateCheck] Checking %d/%d (manga ID: %d)", i+1, len(mangaList), info.ID)

		chapters, err := fetchXiangxiangChaptersFromURL(info.XiangxiangURL)
		if err != nil {
			log.Printf("[UpdateCheck] Error fetching manga %d: %v", info.ID, err)
			// On error, mark as not updated (silent failure per spec)
			updates[info.ID] = false
			continue
		}

		if len(chapters) == 0 {
			updates[info.ID] = false
			continue
		}

		// Find the latest create_time from fetched chapters
		latestTime := chapters[0].CreateTime
		for _, c := range chapters[1:] {
			if c.CreateTime > latestTime {
				latestTime = c.CreateTime
			}
		}

		// Compare with stored sync_last_fetched_at
		hasUpdate := false
		if info.SyncLastFetchedAt != nil {
			// Parse the latest chapter time
			parsed, err := time.Parse("2006-01-02 15:04:05", latestTime)
			if err != nil {
				// Try alternative format
				parsed, err = time.Parse("2006-01-02T15:04:05", latestTime)
			}
			if err == nil && parsed.After(*info.SyncLastFetchedAt) {
				hasUpdate = true
			}
		} else {
			// If never synced, any chapters = has update
			hasUpdate = true
		}

		updates[info.ID] = hasUpdate
		log.Printf("[UpdateCheck] Manga %d: has_update=%v (latest_time=%s)", info.ID, hasUpdate, latestTime)

		// Small delay to be polite to the server
		time.Sleep(500 * time.Millisecond)
	}

	// Batch update all results
	if err := h.DB.BatchUpdateRemoteStatus(updates); err != nil {
		log.Printf("[UpdateCheck] Failed to batch update: %v", err)
		return
	}

	log.Printf("[UpdateCheck] Completed. Checked %d manga.", len(updates))
}

// fetchXiangxiangChaptersFromURL fetches and parses chapters from a Xiangxiang URL.
// This is a standalone function that reuses the same logic as GetXiangxiangChapters handler.
func fetchXiangxiangChaptersFromURL(url string) ([]XiangxiangChapter, error) {
	tr := &http.Transport{
		TLSClientConfig: &tls.Config{InsecureSkipVerify: true},
	}
	client := &http.Client{Transport: tr, Timeout: 30 * time.Second}
	req, err := http.NewRequest("GET", url, nil)
	if err != nil {
		return nil, fmt.Errorf("create request: %w", err)
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")

	resp, err := client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("fetch: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("status code: %d", resp.StatusCode)
	}

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("read body: %w", err)
	}

	htmlContent := string(bodyBytes)

	re := regexp.MustCompile(`JSON\.parse\("(\{\\\"list\\\".*?\})"\)`)
	matches := re.FindStringSubmatch(htmlContent)

	if len(matches) < 2 {
		reFallback := regexp.MustCompile(`JSON\.parse\('(\{\\'list\\'.*?\})'\)`)
		matches = reFallback.FindStringSubmatch(htmlContent)
	}

	if len(matches) < 2 {
		return nil, fmt.Errorf("could not locate chapter list in page")
	}

	jsonStr := matches[1]
	jsonStr = strings.ReplaceAll(jsonStr, `\"`, `"`)
	jsonStr = strings.ReplaceAll(jsonStr, `\\`, `\`)

	var parsedData XiangxiangResponse
	if err := json.Unmarshal([]byte(jsonStr), &parsedData); err != nil {
		return nil, fmt.Errorf("parse JSON: %w", err)
	}

	return parsedData.List, nil
}
