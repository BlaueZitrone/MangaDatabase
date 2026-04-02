package handlers

import (
	"crypto/tls"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"regexp"
	"strconv"
	"strings"
)

type XiangxiangChapter struct {
	ID         int    `json:"id"`
	Title      string `json:"title"`
	CreateTime string `json:"create_time"`
}

type XiangxiangResponse struct {
	List []XiangxiangChapter `json:"list"`
}

func (h *Handler) GetXiangxiangChapters(w http.ResponseWriter, r *http.Request) {
	id, err := strconv.ParseInt(r.PathValue("id"), 10, 64)
	if err != nil {
		respondError(w, http.StatusBadRequest, "Invalid manga ID")
		return
	}

	manga, err := h.DB.GetManga(id)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to fetch manga")
		return
	}
	if manga == nil {
		respondError(w, http.StatusNotFound, "Manga not found")
		return
	}

	// Find Xiangxiang link
	var xiangxiangURL string
	for _, link := range manga.ExternalLinks {
		if link.Label == "香香" {
			xiangxiangURL = link.URL
			break
		}
	}

	if xiangxiangURL == "" {
		respondError(w, http.StatusBadRequest, "No '香香' external link found for this manga")
		return
	}

	// Fetch HTML
	// Configure transport to skip TLS verify if needed, and pretend to be a browser
	tr := &http.Transport{
		TLSClientConfig: &tls.Config{InsecureSkipVerify: true},
	}
	client := &http.Client{Transport: tr}
	req, err := http.NewRequest("GET", xiangxiangURL, nil)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to create request")
		return
	}
	req.Header.Set("User-Agent", "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")

	resp, err := client.Do(req)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to fetch from boylove.cc: "+err.Error())
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != 200 {
		respondError(w, http.StatusInternalServerError, fmt.Sprintf("Failed to fetch from boylove.cc: status code %d", resp.StatusCode))
		return
	}

	bodyBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to read response body")
		return
	}

	htmlContent := string(bodyBytes)

	// Extract JSON using regexp
	re := regexp.MustCompile(`JSON\.parse\("(\{\\"list\\".*?\})"\)`)
	matches := re.FindStringSubmatch(htmlContent)
	
	if len(matches) < 2 {
		reFallback := regexp.MustCompile(`JSON\.parse\('(\{\\'list\\'.*?\})'\)`)
		matches = reFallback.FindStringSubmatch(htmlContent)
	}

	if len(matches) < 2 {
		respondError(w, http.StatusInternalServerError, "Could not locate chapter list in external page")
		return
	}

	jsonStr := matches[1]
	// Unescape the JSON string (convert \" to " and \\ to \)
	jsonStr = strings.ReplaceAll(jsonStr, `\"`, `"`)
	jsonStr = strings.ReplaceAll(jsonStr, `\\`, `\`)

	var parsedData XiangxiangResponse
	if err := json.Unmarshal([]byte(jsonStr), &parsedData); err != nil {
		respondError(w, http.StatusInternalServerError, "Failed to parse chapter list JSON: "+err.Error())
		return
	}

	respondJSON(w, http.StatusOK, parsedData.List)
}
