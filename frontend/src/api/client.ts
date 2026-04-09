import type { MangaListResponse, Manga, CustomTag } from '../types/manga';

const API_BASE = '/api';

export async function fetchMangaList(params?: Record<string, string | number | string[] | number[] | undefined | null>): Promise<MangaListResponse> {
    const url = new URL(`${API_BASE}/manga`, window.location.origin);
    if (params) {
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== '' && value !== null) {
                if (Array.isArray(value)) {
                    value.forEach(v => url.searchParams.append(key, String(v)));
                } else {
                    url.searchParams.append(key, String(value));
                }
            }
        });
    }

    const res = await fetch(url.toString());
    if (!res.ok) {
        throw new Error('Failed to fetch manga list');
    }
    return res.json();
}

export async function fetchManga(id: number | string): Promise<Manga> {
    const res = await fetch(`${API_BASE}/manga/${id}`);
    if (!res.ok) {
        if (res.status === 404) throw new Error('Manga not found');
        throw new Error('Failed to fetch manga details');
    }
    return res.json();
}

export async function createManga(data: Record<string, unknown>): Promise<Manga> {
    const res = await fetch(`${API_BASE}/manga`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create manga');
    return res.json();
}

export async function updateManga(id: number | string, data: Record<string, unknown>): Promise<Manga> {
    const res = await fetch(`${API_BASE}/manga/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update manga');
    return res.json();
}

export async function incrementMangaProgress(id: number | string, field: 'read' | 'chapter'): Promise<Manga> {
    const res = await fetch(`${API_BASE}/manga/${id}/progress`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ field }),
    });
    if (!res.ok) throw new Error('Failed to increment progress');
    return res.json();
}



export async function searchAuthors(q: string): Promise<unknown[]> {
    const res = await fetch(`${API_BASE}/authors/search?q=${encodeURIComponent(q)}`);
    if (!res.ok) throw new Error('Failed to search authors');
    return res.json();
}

export async function fetchCustomTags(): Promise<CustomTag[]> {
    const res = await fetch(`${API_BASE}/tags/custom`);
    if (!res.ok) throw new Error('Failed to fetch tags');
    return res.json();
}

export async function fetchLanguages(): Promise<string[]> {
    const res = await fetch(`${API_BASE}/languages`);
    if (!res.ok) throw new Error('Failed to fetch languages');
    return res.json();
}

export async function fetchPlatformNames(type?: 'social' | 'external' | 'all'): Promise<string[]> {
    const url = new URL(`${API_BASE}/platform-names`, window.location.origin);
    if (type) url.searchParams.append('type', type);
    const res = await fetch(url.toString());
    if (!res.ok) throw new Error('Failed to fetch platform names');
    return res.json();
}

export async function fetchAuthors(): Promise<unknown[]> {
    const res = await fetch(`${API_BASE}/authors`);
    if (!res.ok) throw new Error('Failed to fetch authors');
    return res.json();
}

export async function uploadCover(mangaId: number | string, languageCode: string, file: File): Promise<unknown> {
    const formData = new FormData();
    formData.append('image', file);
    formData.append('language_code', languageCode);

    const res = await fetch(`${API_BASE}/images/cover/${mangaId}`, {
        method: 'POST',
        body: formData,
    });
    if (!res.ok) throw new Error('Failed to upload cover');
    return res.json();
}

export async function uploadCoverFromUrl(mangaId: number | string, languageCode: string, url: string): Promise<unknown> {
    const res = await fetch(`${API_BASE}/manga/${mangaId}/covers/url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url, language_code: languageCode }),
    });
    if (!res.ok) throw new Error('Failed to upload cover from URL');
    return res.json();
}

export async function fetchAuthor(id: number | string): Promise<unknown> {
    const res = await fetch(`${API_BASE}/authors/${id}`);
    if (!res.ok) {
        if (res.status === 404) throw new Error('Author not found');
        throw new Error('Failed to fetch author details');
    }
    return res.json();
}

export async function createAuthor(data: Record<string, unknown>): Promise<unknown> {
    const res = await fetch(`${API_BASE}/authors`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to create author');
    return res.json();
}

export async function updateAuthor(id: number | string, data: Record<string, unknown>): Promise<unknown> {
    const res = await fetch(`${API_BASE}/authors/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update author');
    return res.json();
}

export async function deleteManga(id: number | string): Promise<void> {
    const res = await fetch(`${API_BASE}/manga/${id}`, {
        method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete manga');
}

export async function deleteAuthor(id: number | string): Promise<void> {
    const res = await fetch(`${API_BASE}/authors/${id}`, {
        method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to delete author');
}

export async function fetchXiangxiangChapters(id: number | string): Promise<import('../types/manga').XiangxiangChapter[]> {
    const res = await fetch(`${API_BASE}/manga/${id}/external/xiangxiang`);
    if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to fetch external chapters');
    }
    return res.json();
}

export async function startUpdateCheck(): Promise<{status: string}> {
    const res = await fetch(`${API_BASE}/manga/check-updates`, { method: 'POST' });
    if (!res.ok && res.status !== 409) {
        throw new Error('Failed to start update check');
    }
    return res.json();
}

export async function getUpdateStatus(): Promise<{checking: boolean, last_checked_at: string | null, updated_count: number}> {
    const res = await fetch(`${API_BASE}/manga/update-status`);
    if (!res.ok) throw new Error('Failed to get update status');
    return res.json();
}
