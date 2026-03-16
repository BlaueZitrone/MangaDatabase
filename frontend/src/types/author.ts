import type { Manga, AuthorName } from './manga';

export interface Author {
    id: number;
    name: string;
    names?: AuthorName[];
    original_name?: string;
    aliases?: string[];
    biography?: string;
    website?: string;
    social_links?: Record<string, string>;
    born_date?: string;
    died_date?: string;
    works_count?: number;
    created_at: string;
    updated_at: string;

    works?: Manga[];
}
