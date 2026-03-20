/**
 * Utility to map language codes to Chinese short names.
 */

export const LANGUAGE_SHORT_NAMES: Record<string, string> = {
    'ko': '韩',
    'ja': '日',
    'en': '英',
    'zh': '中'
};

/**
 * Gets the localized short name for a language code.
 * Falls back to the uppercase code if no mapping exists.
 */
export function getLanguageLabel(code: string): string {
    if (!code) return '';
    const normalized = code.toLowerCase();
    return LANGUAGE_SHORT_NAMES[normalized] || code.toUpperCase();
}

/**
 * Gets all known language codes.
 */
export function getAvailableCodes(): string[] {
    return Object.keys(LANGUAGE_SHORT_NAMES);
}
