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



export interface CustomTag {
    id: number;
    name: string;
    created_at: string;
    usage_count?: number;
}

export interface ExternalLink {
    id: number;
    manga_id: number;
    label: string;
    url: string;
}



export interface Manga {
    id: number;
    original_language: string;
    display_language?: string;
    latest_chapter?: number;
    reading_progress?: number;
    personal_notes?: string;
    sync_chapter_id?: string;
    sync_chapter_title?: string;
    sync_chapters_payload?: string;
    sync_last_fetched_at?: string;
    has_remote_update: boolean;
    update_checked_at?: string;
    created_at: string;
    updated_at: string;

    titles: MangaTitle[];
    covers: MangaCover[];
    authors: AuthorBrief[];
    tags: CustomTag[];
    external_links: ExternalLink[];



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

export interface XiangxiangChapter {
    id: number;
    title: string;
    create_time: string;
}
