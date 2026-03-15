import csv
import json
import urllib.request
import urllib.error
import re
import sys

API_BASE = "http://127.0.0.1:8081/api"

def detect_language(text):
    if not text:
        return 'ja' # Default fallback
    
    # Check for Japanese Hiragana/Katakana
    if re.search(r'[\u3040-\u30ff]', text):
        return 'ja'
    # Check for Korean Hangul
    elif re.search(r'[\uac00-\ud7a3]', text):
        return 'ko'
    # Check for Chinese CJK Unified Ideographs
    elif re.search(r'[\u4e00-\u9fff]', text):
        return 'zh'
    # Check for English/Alphabetic only
    elif re.match(r'^[a-zA-Z0-9\s.,!\'?:\-\(\)\[\]]*$', text):
        return 'en'
    
    return 'ja' # Default

def is_url(text):
    return isinstance(text, str) and (text.startswith('http://') or text.startswith('https://'))

def create_manga(payload):
    req = urllib.request.Request(f"{API_BASE}/manga", method='POST')
    req.add_header('Content-Type', 'application/json')
    data = json.dumps(payload).encode('utf-8')
    try:
        response = urllib.request.urlopen(req, data=data)
        if response.status in (200, 201):
            res_body = json.loads(response.read().decode('utf-8'))
            print(f"Successfully imported: {payload['titles'][0]['title']}")
            return True
        else:
            print(f"Failed to import (Status {response.status}): {payload['titles'][0]['title']}")
            return False
    except urllib.error.HTTPError as e:
        print(f"HTTP Error {e.code}: {e.read().decode('utf-8')}")
        return False
    except urllib.error.URLError as e:
        print(f"Connection Failed: {e.reason}")
        return False

def import_csv(filepath):
    seen_titles = set()
    
    with open(filepath, 'r', encoding='utf-8-sig') as f:
        reader = csv.DictReader(f)
        for row in reader:
            title = row.get('标题', '').strip()
            tags_str = row.get('Tag', '').strip()
            original_title = row.get('原名', '').strip()
            read_ch = row.get('已读', '').strip()
            total_ch = row.get('更新', '').strip()
            status_str = row.get('状态', '').strip()
            links_str = row.get('链接', '').strip()
            
            if not title and not original_title:
                continue
                
            # Skip duplicates
            if title in seen_titles:
                print(f"Skipping duplicate title: {title}")
                continue
            seen_titles.add(title)

            # Link processing
            external_links = []
            
            # Extract links spaced by spaces
            if links_str:
                for lnk in links_str.split():
                    lnk = lnk.strip()
                    if is_url(lnk):
                        external_links.append({"url": lnk, "label": "External Link"})
                        
            # Title processing
            titles = []
            original_lang = 'ja'
            
            # If original title is a URL
            if is_url(original_title):
                external_links.append({"url": original_title, "label": "Original Link"})
                # Use main title as original
                original_lang = detect_language(title)
                titles.append({"language_code": original_lang, "title": title})
            else:
                # If they are exactly the same, only keep one
                if title == original_title:
                    original_lang = detect_language(original_title)
                    titles.append({"language_code": original_lang, "title": original_title})
                else:
                    if original_title:
                        original_lang = detect_language(original_title)
                        titles.append({"language_code": original_lang, "title": original_title})
                    if title:
                        display_lang = detect_language(title)
                        titles.append({"language_code": display_lang, "title": title})
                        
            if not titles:
                continue
                
            # Custom tags
            custom_tags = [t.strip() for t in tags_str.split(',') if t.strip()]
            
            # Reading info
            reading_progress = int(read_ch) if read_ch.isdigit() else 0
            latest_chapter = int(total_ch) if total_ch.isdigit() else 0
            
            # Status mapping
            serialization_status = 'ongoing'
            if '已完结' in status_str:
                serialization_status = 'completed'
                
            payload = {
                "original_language": original_lang,
                "display_language": "zh" if any(t['language_code'] == 'zh' for t in titles) else original_lang,
                "serialization_status": serialization_status,
                "reading_progress": reading_progress,
                "latest_chapter": latest_chapter,
                "titles": titles,
                "custom_tag_names": custom_tags,
                "external_links": external_links
            }
            
            create_manga(payload)

if __name__ == '__main__':
    if len(sys.argv) < 2:
        print("Usage: python3 import_csv.py <path_to_csv>")
        sys.exit(1)
    import_csv(sys.argv[1])
