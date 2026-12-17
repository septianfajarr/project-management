# Project Management TRISCO

## Dokumentasi Teknis & Panduan Maintenance

| | |
|---|---|
| Versi dokumen | 1.0 |
| Tanggal | 17 Desember 2026 |
| Basis | Kode yang ada di `C:\project\project-management` |
| Framework | Laravel 12.77, PHP 8.3, React 19 + Inertia, Tailwind CSS 4 |
| Database | PostgreSQL (nama DB dev: `pm_db`) |
| Bahasa UI | Inggris |
| Bahasa dokumen | Indonesia |

Dokumen ini disusun per bagian supaya bisa dikopi ke WordCraft halaman per halaman:

1. [Arsitektur, teknologi, dan struktur folder](01-arsitektur-teknologi.md)
2. [Modul, halaman, role, dan hak akses](02-modul-halaman-akses.md)
3. [Model data, integrasi Trisco, realtime, dan antrian](03-data-api-realtime.md)
4. [Deploy, maintenance, troubleshooting, dan QA](04-deploy-maintenance-troubleshooting.md)

## Ringkasan aplikasi

Project Management TRISCO adalah aplikasi internal untuk mengelola proyek, tiket dukungan IT, antrian layanan (kiosk), performa tim, dan inventaris aset IT. Tiket masuk dari aplikasi **Trisco mobile** dan ditarik otomatis oleh scheduler, lalu ditampilkan di aplikasi ini, dashboard, dan layar antrian.

Pengguna utama:

- **Superuser** administrator, akses penuh.
- **Manager** mengelola proyek dan user di departemennya.
- **Staff dan operator** teknisi yang menangani tiket dan tugas.
- **Announcement (kiosk)** akun layar antrian yang hanya boleh membuka tampilan antrian.

## Status dokumentasi

- Semua fakta di dokumen ini diambil dari kode, konfigurasi, dan pengujian pada tanggal dokumen.
- Kredensial, API key, dan alamat server tidak ditulis di sini. Semuanya ada di `.env`.
- Bagian yang belum terverifikasi ditandai eksplisit, terutama pengujian APK kiosk di Android box.
