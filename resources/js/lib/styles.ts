/**
 * Gaya input bersama. Tambahkan variasi (lebar, ikon, dsb.) lewat cn()
 * alih-alih mengulang string class yang panjang di tiap halaman.
 */
export const inputBase =
    'h-11 rounded-xl border border-brand-600 bg-white px-4 text-sm text-brand-900 outline-none transition placeholder:text-brand-900/80 hover:border-brand-900 focus:border-brand-600 focus:ring-2 focus:ring-brand-600 disabled:cursor-not-allowed disabled:bg-slate-100';

export const fieldInputClass = `mt-1.5 w-full ${inputBase}`;

export const cardBase = 'rounded-2xl border border-slate-200 bg-white shadow-sm shadow-brand-900/5';

export const textareaClass =
    'w-full rounded-xl border border-brand-600 bg-white px-4 py-3 text-sm text-brand-900 outline-none transition placeholder:text-brand-900/80 hover:border-brand-900 focus:border-brand-600 focus:ring-2 focus:ring-brand-600';
