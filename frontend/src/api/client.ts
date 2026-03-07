import type { MangaListResponse, Manga } from '../types/manga';

const API_BASE = '/api';

export async function fetchMangaList(params?: Record<string, string | number>): Promise<MangaListResponse> {
    const url = new URL(`${API_BASE}/manga`, window.location.origin);
    if (params) {
        Object.entries(params).forEach(([key, value]) => {
            if (value !== undefined && value !== '') {
                url.searchParams.append(key, String(value));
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
