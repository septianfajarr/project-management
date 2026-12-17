# TESTING.md

Panduan pengujian fungsional dan visual untuk monolith Inertia:
**Laravel 12 + Inertia.js + React 19 + TypeScript + Tailwind CSS + PostgreSQL**.

> Jalankan di local/staging dengan data uji, bukan production. Sumber kebenaran aturan produk adalah `AGENT.md`; bila `docs/` atau `.opencode/skills/` memuat aturan lebih spesifik, aturan tersebut yang berlaku.

## 1. Prinsip Pengujian

- Uji **jalur diizinkan** dan **jalur ditolak**. Menyembunyikan menu bukan pengganti otorisasi backend: akses langsung harus ditolak (403/redirect aman).
- Uji per role dengan akun nyata, bukan asumsi.
- Setiap perubahan fitur: uji fitur tersebut + smoke regresi modul terkait.
- Perubahan dianggap **non-destruktif**: fitur lama tetap berfungsi kecuali perbaikan bug/penyesuaian kontrak diminta eksplisit.
- Catat bukti: langkah, hasil yang diharapkan, hasil aktual, screenshot, role, viewport, dan commit/build.

## 2. Data & Akun Uji

Siapkan minimal:

| Role | Kebutuhan data uji |
| --- | --- |
| `superuser` | Akses penuh area Dev. |
| `manager` | Department A dan Department B (untuk menguji batas departemen). |
| `staff` | Department A, dengan item miliknya dan item yang di-assign ke orang lain. |
| `operator` | Department A, dengan item miliknya dan item yang di-assign ke orang lain. |
| Assignment | Project/task yang di-assign ke `staff` dan ke `operator` lain. |

Sertakan juga tiket dengan keempat status dan data kalender (project + hari libur) untuk pengujian visual.

## 3. Otorisasi Modul Project

### 3.1 `manager` (departemennya)

- [ ] Dapat **tambah** project/task.
- [ ] Dapat **edit** project/task.
- [ ] Dapat **hapus** project/task.
- [ ] Dapat **assign** ke `staff` dan `operator` di departemennya.
- [ ] Assign ke user di luar departemen ditolak.
- [ ] Tidak memiliki akses ke User Management.

### 3.2 `staff`

- [ ] Dapat **tambah** project/task.
- [ ] Dapat **edit** project/task.
- [ ] **Tidak** memiliki aksi hapus; endpoint hapus ditolak meski dipanggil langsung.
- [ ] Dapat **assign** hanya ke `operator` (bukan ke `staff`).
- [ ] Tidak dapat mengedit item/tugas yang di-assign ke `staff` atau `operator` lain (UI dan backend).
- [ ] Dapat mengedit item miliknya sendiri.

### 3.3 `operator`

- [ ] Hanya dapat **tambah** dan **edit** project/task miliknya sendiri.
- [ ] **Tidak** dapat menghapus (tombol tidak ada + endpoint ditolak).
- [ ] **Tidak** dapat memberi assign ke `staff`/`operator`.
- [ ] Tidak dapat mengedit item milik `staff`/`operator` lain.
- [ ] Tidak dapat mengedit item yang di-assign ke orang lain.

### 3.4 `superuser`

- [ ] Dapat membuka modul Project.
- [ ] Catat hasil operasi tambah/edit/hapus/assign yang dijalankan.
- [ ] Kontrak akses `superuser` pada modul Project belum dirinci eksplisit di `AGENT.md`. Jangan menetapkan ekspektasi baru tanpa konfirmasi pemilik produk; pastikan hasilnya dicatat dan tidak bertentangan dengan matriks role lain.
- [ ] Akses `superuser` ke User Management dan Performa & Statistik tetap berfungsi.

## 4. User Management

- [ ] `superuser` melihat menu dan halaman User Management.
- [ ] `superuser` dapat tambah, edit, dan hapus user/role/department.
- [ ] Tambah & edit memakai **popup custom**, bukan halaman baru.
- [ ] `manager`, `staff`, `operator` tidak melihat menu; akses URL langsung ditolak.
- [ ] Popup: overlay penuh, backdrop blur ~25% (rentang 20–30%), tombol tutup berfungsi, fokus berpindah wajar, `Esc` menutup.

## 5. Performa & Statistik Penilaian

- [ ] `manager` hanya melihat `staff`/`operator` di departemennya; data departemen lain tidak muncul dan endpoint-nya ditolak.
- [ ] `superuser` dapat melihat lintas departemen.
- [ ] `staff` dan `operator` tidak melihat menu; akses langsung ditolak.
- [ ] Metrik tiket: jumlah tiket dikerjakan dan jumlah berstatus `Done`.
- [ ] Metrik project: jumlah/progres dan ketepatan waktu project, dengan rekap 1 tahun.

## 6. Ticketing

- [ ] Status baku bekerja: `Request` → `Progress` → `Hold` → `Done` (sesuai alur yang berlaku), dengan riwayat aktivitas tercatat.
- [ ] Model ticketing internal biasa: **aturan role modul Project tidak diterapkan** (mis. pembatasan "hanya milik sendiri" atau larangan assign tidak muncul di Ticketing).
- [ ] Berbagai role dapat bekerja pada tiket sesuai alur standar tanpa pembatasan khas Project.
- [ ] Tidak ada ketergantungan ke API mobile: tab Network tidak memanggil API mobile, dan aplikasi tetap berfungsi saat API tersebut tidak tersedia.
- [ ] Tidak ada integrasi API mobile yang ditambahkan sebelum fase integrasi diminta.

## 7. Layout & Navigasi

- [ ] Halaman fitur (khususnya Dashboard) muat dalam `100dvh` **tanpa scroll ke bawah** pada viewport desktop umum (mis. 1280×720 dan 1440×900). Scroll hanya terjadi di dalam kontainer yang memang dirancang (mis. tabel).
- [ ] Sidebar dapat di-hide dan ditampilkan kembali dengan mulus di seluruh halaman.
- [ ] Semua tombol membulat (oval/`rounded-full` atau radius lembut) — tidak ada tombol siku.
- [ ] Ikon memiliki hover/active state jelas, `aria-label`, dan `title`.
- [ ] Tombol back tersedia di detail/sub-view/drawer/panel dan mengarah ke rute yang aman (tidak loop).
- [ ] Tidak ada horizontal overflow pada lebar mobile/tablet.

## 8. Tema, Chart & Pencarian

- [ ] Shell/elemen utama memakai tema 5 gradasi biru (biru muda → navy).
- [ ] Warna chart **bervariasi** dan tiap seri/kategori mudah dibedakan; bukan seragam mengikuti 5 gradasi biru.
- [ ] **Global Search** di topbar mencari lintas modul dengan live suggestions dan mengarahkan ke tujuan.
- [ ] **Local Search** di tabel hanya memfilter data tabel halaman tersebut; tidak memicu pencarian global.

## 9. Smart Table User Management

- [ ] Tanpa KPI card di atas tabel.
- [ ] Tinggi kontainer fleksibel dan terkunci di dalam layar.
- [ ] Header tabel sticky saat scroll.
- [ ] Infinite scroll memuat data berikutnya tanpa reload.
- [ ] Scrollbar terlihat jelas.
- [ ] Pencarian lokal dan filter bekerja.
- [ ] Checkbox seleksi baris + bulk action bekerja (termasuk state kosong/sebagian/semua).
- [ ] Kolom identitas user, department, role, status tampil benar.
- [ ] Ikon edit & delete per baris bekerja; delete memakai konfirmasi Custom Modal.
- [ ] Tambah/edit lewat popup custom ber-backdrop blur (bukan halaman baru).

## 10. Kalender 1 Tahun

- [ ] Menampilkan project pada rentang 1 tahun ke depan.
- [ ] Menampilkan info singkat tanggal merah/hari libur (nasional maupun budaya bila datanya tersedia).
- [ ] Tidak ada pergeseran SLA otomatis yang rumit.
- [ ] Tidak ada halaman master terpisah yang tidak diminta.

## 11. Notifikasi & Modal

- [ ] Lambang notifikasi di topbar mengikuti role dan departemen user yang sedang login.
- [ ] Sonner menampilkan toast di samping layar.
- [ ] Saat ada 2–3 notifikasi, toast tersusun rapi ke bawah dan menghilang berurutan satu per satu.
- [ ] Konfirmasi aksi memakai Custom Modal; tidak ada `alert`/`confirm` browser atau SweetAlert.

## 12. Regresi Non-Destruktif & Anti-Double Feature

- [ ] Fitur yang sudah ada tidak berubah perilakunya kecuali perubahan yang diminta.
- [ ] Tidak ada fitur ganda antar halaman.
- [ ] Tidak ada copywriting yang disalin antar halaman; tiap halaman punya judul, label, dan tanggung jawab spesifik.
- [ ] Pemisahan tanggung jawab modul tetap jelas: Dashboard, Ticketing, Project, Performa & Statistik, User Management.

## 13. Format Bukti Uji

| Field | Isi |
| --- | --- |
| ID | Singkat dan unik, mis. `PRJ-STAFF-03` |
| Role / akun | Role dan department |
| Environment | Local/staging, commit/build |
| Viewport | Desktop/mobile |
| Langkah | Aksi yang dilakukan |
| Diharapkan | Sesuai `AGENT.md`/kontrak |
| Aktual | Hasil nyata |
| Status | Pass/Fail |
| Bukti | Screenshot/log |
| Catatan | Bug/severity |

**Kriteria keluar:** tidak ada kegagalan pada otorisasi, data loss, atau layout `100dvh`; kegagalan minor boleh dicatat untuk follow-up tanpa memblokir rilis.
