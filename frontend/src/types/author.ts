import type { Manga } from './manga';

export interface Author {
    id: number;
    name: string;
    original_name?: string;
    aliases?: string[];
    nationality?: string;
    biography?: string;
    born_date?: string;
    died_date?: string;
    website?: string;
    social_links?: Record<string, string>;
    avatar_path?: string;
    created_at: string;
    updated_at: string;

    works?: Manga[];
}
