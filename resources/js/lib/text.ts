/** Inisial maksimal dua huruf dari nama, untuk avatar fallback. */
export function initialsOf(name: string | null | undefined, fallback = '?'): string {
    const initials = (name ?? '')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

    return initials || fallback;
}
