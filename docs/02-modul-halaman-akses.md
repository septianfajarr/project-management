# 2. Modul, Halaman, Role, dan Hak Akses

## 2.1 Role pengguna

Role disimpan di `users.role` (`App\Models\User`).

| Role | Konstanta | Karakter |
|---|---|---|
| Superuser | `superuser` | Administrator penuh. Selalu lolos semua fitur dan panel admin. |
| Manager | `manager` | Memimpin departemen. Bisa mengelola user di departemennya dan melihat laporan. |
| Staff | `staff` | Anggota tim. Bisa membuat/menangani proyek dan tiket sesuai fitur. |
| Operator | `operator` | Teknisi dengan grade (1A, 1B, ...). Sama seperti staff plus atribut grade. |
| Announcement | `announcement` | Akun kiosk layar antrian. Hanya boleh membuka antrian dan logout. |

Status akun: `pending`, `active`, `rejected`. Hanya akun `active` yang bisa login.

## 2.2 Fitur per user

Fitur adalah saklar akses per akun, dikelola di **Settings → Feature management** (`features` JSON di `users`). Katalognya di `App\Support\Features`:

| Key | Label | Grup |
|---|---|---|
| `projects` | Projects | Workspace |
| `ticketing` | Ticketing | Workspace |
| `queue` | Queue display | Workspace |
| `reports` | Reports | Insights |
| `performance` | Performance | Insights |
| `settings` | Settings | Administration |
| `user_management` | User management | Administration |
| `registrations` | Registrations | Administration |
| `announcement` | Announcement settings | Administration |

Aturan:

- Superuser otomatis punya semua fitur.
- Akun `announcement` otomatis punya fitur `queue`, walaupun checkbox-nya tidak dicentang.
- Fitur yang tidak dimiliki user tidak muncul di sidebar, dan `EnsureFeatureAccess` menolak route-nya dengan 403.

## 2.3 Matriks akses ringkas

| Area | Superuser | Manager | Staff / Operator | Announcement |
|---|---|---|---|---|
| Dashboard | Ya | Ya | Ya | Dialihkan ke antrian |
| Projects | Ya | Ya | Sesuai fitur | Tidak |
| Ticketing | Ya | Ya | Ya jika departemen IT/EDP dan fitur aktif | Tidak |
| Queue display | Ya | Tidak (dialihkan) | Tidak (dialihkan) | Ya |
| Reports / Performance | Ya | Ya | Ya jika fitur dan izin | Tidak |
| User control | Ya | Ya (departemennya) | Tidak | Tidak |
| Feature management, Registrations, Announcement settings, Data asset, Master asset | Ya | Tidak | Tidak | Tidak |

Catatan: halaman antrian hanya untuk kiosk (`announcement`) atau superuser, `authorizeKiosk()` di `TicketController`.

## 2.4 Halaman dan modul

### Autentikasi

| Route | Komponen | Keterangan |
|---|---|---|
| `GET /login` | `Auth/Index` (mode login) | Username + password. Rate limit 5 percobaan. |
| `POST /login` | sama | Redirect ke `/`. |
| `GET /register` | `Auth/Index` (mode register) | Pendaftaran akun baru. |
| `POST /register` | sama | Akun dibuat `pending`, menunggu approval superuser. |
| `POST /logout` | sama | Hapus sesi. |
| `GET/PATCH /password/change` | `Auth/ChangePassword` | Gerbang wajib ganti sandi setelah reset admin. Modal tidak bisa dilewati sampai sandi diganti. |

### Dashboard

- Route `GET /` → `Home.tsx`.
- Superuser melihat ringkasan admin: projects, departments, active members, pending registrations, chart projects per department/status, tabel department, dan team performance.
- Manager melihat ringkasan departemennya.
- Staff/operator melihat ringkasan personal: tiket, tugas, overdue, rata-rata resolusi, chart aktivitas, tabel tugas dan tiket.
- Realtime: mendengarkan `ticket.changed`, polling cadangan 5 menit, refresh saat fokus/visibility/popstate.

### Projects

- `GET /projects` → `Projects/Index` (board/list proyek).
- `GET /projects/{project}` → `Projects/Show` (detail proyek + task).
- `POST /projects`, `PATCH /projects/{project}`, `DELETE /projects/{project}`.
- `POST /projects/{project}/tasks`, `PATCH .../tasks/{task}`, `DELETE .../tasks/{task}`.
- Policy: `ProjectPolicy`, `TaskPolicy`.

### Ticketing

- `GET /tickets` → `Ticketing/Index`.
  - Tabel tiket dari Trisco mobile dengan kolom: No, ID lokal, Ticket No (link ke detail), Status (bisa difilter per kolom), Issue date, Category, Site, Issue, PIC, Respond date, Counting.
  - Pencarian teks, filter status, pilihan baris, bulk delete (superuser), tombol Sync Trisco, tombol Notification board.
  - Realtime: `useTicketRealtime({ only: ['tickets'] })`.
- `GET /tickets/{ticket}` → `Ticketing/Show`.
  - Header: back, judul, badge status/prioritas, `#id · department`.
  - Card Description (dengan Edit ticket), Trisco mobile (field API + activity log + evidence), Details, History (timeline), rating CSAT.
  - Realtime hanya untuk tiket yang sedang dibuka.
- Aksi tiket: update konten, assign, ubah status, triage, CSAT, reopen, queue-call, komentar, delete (single/bulk).
- Policy: `TicketPolicy`.

### Queue display (kiosk)

- `GET /ticket-queue` → `Ticketing/Queue`.
- Hanya untuk akun announcement atau superuser.
- Isi: topbar floating dengan jam dan status koneksi, kartu **Now calling** (nomor antrian berkode, issue, nama/bagian/site/IP, pemanggil), tabel **Waiting queue**, panel **Technician availability**, pengumuman suara otomatis (TTS), pengingat tiket Hold berkala.
- Nomor antrian harian memakai tanggal Asia/Jakarta dan kode kategori:
  - Hardware / default: `H-001`
  - Help Support: `P-001`
  - Software/Application/Install: `S-001`
  - Jaringan/Network: `J-001`
- Realtime: Echo + reload, polling cadangan 10 detik, refresh saat fokus/online/visible.
- `GET /ticket-queue/{ticket}/announcement` dan `GET /ticket-queue/hold-reminder` menghasilkan audio TTS.

### Insights

- `GET /reports` → `Reports/Index` (laporan, middleware `reports`).
- `GET /performance` → `Performance/Index` (skor performa, middleware `reports`).

### User control

- `GET /user-management` → `UserManagement/Index`.
- Superuser: semua user, department, division, log aktivitas.
- Manager: hanya user/division di departemennya, tidak bisa mengelola department.
- Fitur: tambah user, edit, reset password, hapus (single/bulk), tambah department/division (superuser/manager sesuai aturan), aktivitas terbaru.
- Role yang bisa dibuat: semua role untuk superuser (termasuk `announcement`), hanya staff/operator untuk manager.

### Feature management

- `GET /settings/features` → `Settings/Features`.
- Superuser mencentang fitur per user dalam tabel per grup (Workspace, Insights, Administration).

### Registrations

- `GET /registrations` → `UserManagement/Registrations`.
- Superuser menyetujui atau menolak pendaftaran, memilih role dan department saat approve.

### Announcement settings

- `GET /user-management/announcement` → `UserManagement/AnnouncementSettings`.
- Template teks pengumuman, voice pack Piper, preview suara.

### Asset

- `GET /settings/assets` → `Assets/Index` (Data asset).
- `GET /settings/master-assets` → `Assets/Master` (Master asset).
- Hanya superuser.
- Data asset: CRUD aset, filter client-side, pencarian live, export Excel.
- Master asset: CRUD category dan sub category.

### Lainnya

- `GET /profile` → `Profile/Edit` (data diri read-only + avatar).
- `GET /notifications/{notification}/open` → membuka notifikasi dan meneruskan ke halaman tujuan.

## 2.5 Navigasi sidebar

Dibangun di `AppLayout` dari `getNavigation()`:

- **Dashboard** (primary).
- **Workspace**: Projects, Ticketing.
- **Insights**: Reports, Performance (manager/superuser).
- **Administration**:
  - Superuser: Setting (anak: User control, Announcement text, Feature management) dan Asset (anak: Master asset, Data asset).
  - Manager: Department.
- Item disembunyikan jika fitur tidak dimiliki.
- Submenu tampil sebagai accordion saat sidebar terbuka, dan sebagai popup mengambang saat sidebar di-rail-kan. Tombol hide/show sidebar ada di topbar.

## 2.6 Middleware dan policy

| Middleware | Tugas |
|---|---|
| `EnsureFeatureAccess` | Menolak route yang fiturnya tidak dimiliki user. |
| `EnsureUserIsSuperuser` (`superuser`) | Hanya superuser. |
| `EnsureUserCanViewReports` (`reports`) | Superuser/manager atau fitur laporan. |
| `EnsurePasswordIsChanged` | Memaksa ganti sandi setelah reset admin. |
| `RestrictAnnouncementUser` | Akun kiosk hanya ke antrian, audio Hold, logout, dan broadcasting auth. |
| `AuthenticateSession` | Mengikat sesi dengan hash sandi. |
| `HandleInertiaRequests` | Props bersama (auth, flash, notifications, nav badges). |
| `LogClientAgent` | Mencatat user agent klien. |

| Policy | Mengatur |
|---|---|
| `TicketPolicy` | view, create, update, assign, updateStatus, delete, comment, reopen, triage, queueCall, rateCsat. |
| `ProjectPolicy` | Melihat/mengubah proyek dan anggota. |
| `TaskPolicy` | Assignee task sesuai peran dan departemen. |

## 2.7 Komponen frontend bersama

- Layout: `AppLayout` (sidebar + topbar + konten), `AuthLayout`.
- UI: `Button`, `IconButton`, `LinkButton`, `Badge`, `SelectField`, `InfoItem`, `Modal`, `icons`.
- Domain: `TicketStatusBadge`, `TicketPriorityBadge`, `ProjectStatusBadge`, `UserProfileCard`, `VoiceAnnouncer`, `TriscoLogo`, `BackButton`.
- Form: `RequiredMark`, `PasswordStrength`, `PasswordVisibilityButton`.
- Lain: `FlashToaster`, `RouteLoadingOverlay`, `AuthModeSwitch`, `AuthPhotoSlideshow`.
- Lib: `styles` (input/card), `dates` (formatDate, formatDateTime, formatTime), `labels` (role/status), `text`, `utils` (cn), `chartColors`, `emojis`.
- Hook: `useTicketRealtime`.
