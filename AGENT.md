# AGENTS.md

## 1. Tech Stack & Architecture
- **Stack:** Laravel 12, Inertia.js, React 19, TypeScript, Tailwind CSS, PostgreSQL.
- **Architecture:** Monolith Inertia (single repository).
- **Authentication:** Login menggunakan `username` + `password` + `remember me`.
- **Prinsip Kerja Agent:** Bekerja secara profesional, terukur, dan deterministik. **Jangan menebak-nebak** detail skema, route, atau perilaku UI yang belum ditetapkan.

## 2. Hard Guardrails (Non-Destructive & No Double Feature)
- **Non-Destructive:** **Jangan mengubah atau mengedit fitur/kode yang sudah ada** saat mengerjakan fitur atau halaman baru, kecuali diminta secara eksplisit untuk perbaikan bug atau penyesuaian kontrak yang jelas.
- **No Double Feature & No Copywriting Duplication:** **Jangan menyalin copywriting** dari halaman manapun dan **jangan mengulang fitur ganda** antar halaman. Setiap halaman memiliki fungsi, judul, label, dan tanggung jawab yang spesifik.
- **Satu Modul, Satu Tanggung Jawab:** Pisahkan secara jelas antara Dashboard, Ticketing, Project Interaktif, Performa & Statistik Penilaian, dan User Management.

## 3. Roles, Access & Permissions
- **Roles:** `superuser` (Dev), `manager`, `staff`, `operator`.
- **User Management (Khusus `superuser`):**
  - Hanya `superuser` yang memiliki akses ke User Management (tambah, edit, hapus data user/role/department).
  - `manager`, `staff`, dan `operator` **tidak** memiliki akses ke User Management.
- **Performa & Statistik Penilaian (`staff` & `operator`):**
  - Hanya `manager` (di area/departemennya) dan `superuser` yang memiliki akses ke fitur performa & statistik penilaian `staff` dan `operator`.
  - `staff` dan `operator` **tidak** memiliki akses ke fitur penilaian performa & statistik tersebut.
- **Matriks Hak Akses Modul Project (Khusus Project & Task):**
  - **Manager Departemen:** Dapat **tambah, edit, hapus**, dan **assign** tugas project kepada `staff` dan `operator` di departemennya.
  - **Staff:** Dapat **tambah** dan **edit** project/task (tidak dapat **hapus**), **dapat memberi `assign` kepada `operator`**, serta **tidak boleh mengedit** item/tugas yang di-assign ke `staff` atau `operator` lain.
  - **Operator:** Hanya dapat **tambah** dan **edit** project/task miliknya sendiri; **tidak dapat menghapus**, **tidak dapat memberi `assign`** ke `staff`/`operator`, dan **tidak boleh mengedit** item/tugas yang di-assign ke `staff` atau `operator` lain.

## 4. Ticketing Module (Phase 1: Standard Model)
- **Status Tiket Baku:** `Request`, `Progress`, `Hold`, `Done`.
- **Model Biasa & Pemisahan Role:** Gunakan **model ticketing biasa** (alur/workflow internal web + PostgreSQL + riwayat aktivitas). **Aturan role pada modul Project tidak diterapkan pada Ticketing.**
- **API Mobile Ditunda Sementara:** **Jangan sambungkan ke API mobile terlebih dahulu** sampai fase integrasi API mobile diminta secara khusus.
- **Hak Akses Ticketing (Phase 1):**
  - Semua user yang login dapat membuat tiket.
  - Creator dapat mengedit tiket miliknya.
  - `manager` dapat membuat, mengedit, assign, mengubah status, dan menghapus tiket di department-nya, termasuk tiket milik role lain.
  - `superuser` dapat melakukan semua aksi lintas department sebagai override.
  - Assignee (`staff`/`operator`) hanya dapat melihat dan berkomentar.
  - Komentar hanya untuk assignee dan creator; `superuser` sebagai override.
  - **Akses Manage Ticket:** Diberikan lewat checkbox "Manage tickets" pada tambah/edit user. Berlaku untuk pengelolaan tiket di department user tersebut. Ticketing tidak memiliki akses lintas department.
  - Catatan: `AGENT.md` §3 menetapkan User Management hanya untuk `superuser`, jadi checkbox ini saat ini di-set oleh `superuser`. Bila `manager` juga harus bisa memberikannya, aturan §3 harus diubah eksplisit.

## 5. Metrics & 1-Year Calendar
- **Metrik Performa & Statistik:**
  - **Tiket:** Jumlah tiket yang dikerjakan dan jumlah tiket berstatus `Done`.
  - **Project:** Jumlah/progres project serta **ketepatan waktu project (`tepat waktu project`)**, dengan perhitungan/rekap project **1 tahun sekali**.
- **Kalender Terintegrasi (1 Tahun ke Depan):**
  - Menampilkan **project** serta **info singkat tanggal merah dan libur apa** (termasuk hari libur nasional maupun kebudayaan bila dicantumkan sebagai info singkat).
  - Tanpa pergeseran SLA otomatis yang rumit atau halaman master terpisah yang tidak diminta.

## 6. Layout, Single-Screen Fit & Navigation
- **Single-Screen / No Vertical Page Scroll:** Rancang tata letak agar setiap halaman fitur (khususnya **Dashboard**) muat dalam **1 layar (`100dvh`) tanpa scroll ke bawah (`no page scroll down`)** dengan perhitungan grid dan tinggi kontainer yang presisi.
- **Sidebar Bisa Di-Hide:** Sidebar dapat disembunyikan (*hide*) dan ditampilkan kembali secara mulus di seluruh halaman agar area kerja lebih luas saat dibutuhkan.
- **Tombol Modern Oval (Bukan Kotak Siku):** Semua tombol di seluruh halaman memakai bentuk modern **oval/membulat (`rounded-full` atau radius membulat lembut)** dan **tidak kotak siku-siku**.
- **Ikon Interaktif & Modern:** Gunakan ikon modern dengan mikro-interaksi halus (`hover` responsif, state aktif jelas, serta `aria-label` dan `title` yang informatif).
- **Navigasi Back:** Sediakan tombol navigasi kembali (`back`) bila diperlukan (seperti pada detail/sub-view, drawer, atau panel khusus) dengan perilaku *routing* yang aman.

## 7. Theme, Chart Colors & Search Behavior
- **Tema Hybrid (disetujui):** Permukaan UI memakai netral abu (slate), sedangkan **5 gradasi biru TRISCO** dipakai untuk aksen, aksi utama, status aktif, dan panel brand.
- **Warna Chart Bervariasi:** **Warna pada chart wajib bervariasi (tidak sama / tidak seragam mengikuti tema 5 gradasi biru)** agar tiap seri, kategori, atau metrik mudah dibedakan.
- **Global Search vs Local Search:**
  - **Global Search (Topbar):** Mencari lintas modul/entitas secara global dengan *live suggestions* yang mengarah ke tujuan.
  - **Local Search (Dalam Tabel):** Hanya mencari dan memfilter data di dalam **area tabel lokal** halaman tersebut.

## 8. Smart Table User Management & Custom Popup
- **Smart Table User Management:**
  - **Tanpa KPI card** di atas tabel.
  - Tinggi kontainer tabel **fleksibel terkunci** di dalam layar dengan **header *sticky***, **infinite scroll**, dan **scrollbar yang terlihat jelas (`visible scroll`)**.
  - Dilengkapi **pencarian lokal**, **filter**, **checkbox** seleksi baris + *bulk action*, kolom identitas user/department/role/status, serta ikon **edit** & **delete** per baris.
- **Tambah & Edit User Wajib Lewat Popup Custom:**
  - **Jangan membuat halaman baru** untuk tambah atau edit user.
  - Tambah dan edit user wajib menggunakan **popup custom** melayang dengan *full-screen overlay* dan **backdrop blur sekitar 20–30%**.

## 9. Notifications & Modals Across All Pages
- **Lambang Notifikasi:** Tersedia di *topbar* dengan indikator jumlah/status yang mengikuti **role** dan **departemen** pengguna yang sedang login.
- **Notifikasi Melayang di Samping (Sonner):** Menggunakan **Sonner** untuk *toast* notifikasi pembaruan/update yang melayang di samping layar; bila ada **2 atau 3 notifikasi**, tersusun rapi di bawahnya dan **menghilang berurutan** satu per satu.
- **Konfirmasi Aksi:** Gunakan **Custom Modal** untuk konfirmasi aksi (hindari *browser alert* atau *SweetAlert*).