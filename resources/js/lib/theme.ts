export const THEME_EVENT = 'trisco:theme-change';

export type Theme = 'light' | 'dark';

export function currentTheme(): Theme {
    return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
}

/**
 * Satu jalur untuk mengganti tema: class di <html>, localStorage, dan event
 * agar overlay transisi bisa mendengarkannya.
 */
export function applyTheme(theme: Theme): void {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem('theme', theme);
    window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: { theme } }));
}
