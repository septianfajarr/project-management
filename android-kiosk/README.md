# Trisco Kiosk (Android)

WebView kiosk ringan untuk Android box yang menampilkan halaman antrian dari aplikasi web.

## Build

```powershell
powershell -ExecutionPolicy Bypass -File android-kiosk\build.ps1
```

Hasil: `android-kiosk\TriscoKiosk.apk`.

Butuh Android SDK (`ANDROID_HOME` atau `%LOCALAPPDATA%\Android\Sdk`) dan JDK (otomatis memakai JDK dari Android Studio bila ada).

## Instal ke box

Setelah box terhubung lewat ADB:

```powershell
powershell -ExecutionPolicy Bypass -File android-kiosk\provision.ps1 `
  -ServerUrl "http://192.168.1.10:8000/ticket-queue" `
  -SetHome -StayAwake -Volume 15
```

Skrip ini memasang APK, membuka kiosk dengan URL server, menjaga layar tetap menyala, mengatur volume, dan (dengan `-SetHome`) menjadikan kiosk sebagai launcher.

Atau lakukan manual:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe" install -r android-kiosk\TriscoKiosk.apk
```

Atau salin APK ke box lalu pasang manual.

## Konfigurasi

1. Buka aplikasi. Saat pertama kali, isi URL server, misalnya `http://192.168.1.10:8000/ticket-queue`.
2. Untuk mengubah URL kemudian: tekan tombol **MENU** pada remote, atau tekan **BACK 3x** cepat.
3. Login sekali dengan akun kiosk `ticket.announcement` (role Announcement). Sesi tersimpan di WebView.
4. Hubungkan speaker ke box, set volume, lalu kunci layar dalam mode kiosk.

## Agar selalu jalan

- Set aplikasi ini sebagai **HOME/launcher** default di box (paling andal), atau
- aktifkan auto-start lewat pengaturan box / aplikasi kiosk launcher.

`BootReceiver` juga mencoba membuka aplikasi setelah boot, tapi Android versi baru sering membatasi membuka activity dari background.

## Catatan

- Layar tetap menyala (`FLAG_KEEP_SCREEN_ON`) dan sistem bar disembunyikan.
- Offline: aplikasi mencoba ulang tiap 10 detik.
- Untuk audio, WebView mengizinkan pemutaran tanpa gestur pengguna. Satu ketukan tetap disarankan setelah boot.
