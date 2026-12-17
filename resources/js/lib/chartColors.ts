/**
 * Palet kualitatif Okabe-Ito yang aman untuk buta warna.
 * Halaman memilih warna lewat nama, bukan mengulang hex.
 */
export const CHART = {
    blue: '#0072B2',
    orange: '#E69F00',
    green: '#009E73',
    pink: '#CC79A7',
    sky: '#56B4E9',
    vermillion: '#D55E00',
    purple: '#8E6BBE',
    slate: '#64748B',
} as const;

/** Urutan default untuk chart kategori (Reports, workload). */
export const CHART_PALETTE = [
    CHART.blue,
    CHART.vermillion,
    CHART.green,
    CHART.orange,
    CHART.pink,
    CHART.sky,
];
