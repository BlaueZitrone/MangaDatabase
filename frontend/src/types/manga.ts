export interface MangaTitle {
    id: number;
    manga_id: number;
    language_code: string;
    title: string;
}

export interface MangaCover {
    id: number;
    manga_id: number;
    language_code: string;
    file_path: string;
}

export interface MangaBrief {
    id: number;
    display_title: string;
    display_cover: string;
}

export interface AuthorBrief {
    id: number;
    name: string;
    role: string;
}

export interface Author {
    id: number;
    name: string;
    aliases: string[];
    nationality?: string;
    social_links: Record<string, string>;
    avatar_path?: string;
    created_at: string;
    updated_at: string;
    names?: AuthorName[];
    works?: MangaBrief[];
}

export interface AuthorName {
    id: number;
    author_id: number;
    language_code: string;
    name: string;
}

export interface PresetTag {
    id: number;
    category_id: number;
    category_name: string;
    name: string;
    display_name_en: string;
    display_name_zh: string;
}

export interface CustomTag {
    id: number;
    name: string;
    created_at: string;
}

export interface ExternalLink {
    id: number;
    manga_id: number;
    label: string;
    url: string;
}

export interface Rating {
    id: number;
    manga_id: number;
    art_style: number;
    story: number;
    characters: number;
    world_building: number;
    emotional_impact: number;
    overall_enjoyment: number;
}

export interface Manga {
    id: number;
    original_language: string;
    display_language?: string;
    publication_year?: number;
    serialization_status: string;
    latest_chapter?: number;
    status_updated_at?: string;
    reading_progress?: number;
    personal_notes?: string;
    created_at: string;
    updated_at: string;

    titles: MangaTitle[];
    covers: MangaCover[];
    authors: AuthorBrief[];
    preset_tags: PresetTag[];
    custom_tags: CustomTag[];
    external_links: ExternalLink[];

    rating?: Rating;

    display_title: string;
    display_cover: string;
}

export interface MangaListResponse {
    data: Manga[];
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
}
