import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Gabungkan class Tailwind; class terakhir menang saat ada konflik.
 */
export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}
