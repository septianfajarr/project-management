param(
    [string]$ServerUrl = 'http://127.0.0.1:8000/ticket-queue',
    [string]$Apk = (Join-Path $PSScriptRoot 'TriscoKiosk.apk'),
    [switch]$SetHome,
    [switch]$StayAwake,
    [int]$Volume = 0
)

$ErrorActionPreference = 'Stop'

$sdk = if ($env:ANDROID_HOME) {
    $env:ANDROID_HOME
} elseif ($env:ANDROID_SDK_ROOT) {
    $env:ANDROID_SDK_ROOT
} else {
    Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}
$adb = Join-Path $sdk 'platform-tools\adb.exe'

if (-not (Test-Path $adb)) {
    throw "adb tidak ditemukan di $adb. Set ANDROID_HOME."
}

if (-not (Test-Path $Apk)) {
    throw "APK tidak ditemukan: $Apk. Jalankan build.ps1 dulu."
}

$device = & $adb devices | Select-String -Pattern '\tdevice$'

if (-not $device) {
    throw 'Tidak ada perangkat Android terhubung. Sambungkan box lewat USB/ADB lalu jalankan lagi.'
}

Write-Host "Memasang $Apk ..."
& $adb install -r $Apk

Write-Host "Membuka kiosk dengan URL $ServerUrl ..."
& $adb shell am start -n com.trisco.kiosk/.MainActivity -e url $ServerUrl

if ($StayAwake) {
    Write-Host 'Mengatur layar agar selalu menyala ...'
    & $adb shell settings put system screen_off_timeout 2147483647
    & $adb shell svc power stayon true
}

if ($Volume -gt 0) {
    Write-Host "Mengatur volume media ke $Volume ..."
    & $adb shell media volume --stream 3 --set $Volume
}

if ($SetHome) {
    Write-Host 'Menjadikan Trisco Kiosk sebagai launcher/HOME ...'
    & $adb shell cmd package set-home-activity com.trisco.kiosk/.MainActivity
}

Write-Host ''
Write-Host 'Selesai. Langkah manual berikutnya:'
Write-Host '1. Login sekali dengan akun kiosk (ticket.announcement).'
Write-Host '2. Sambungkan speaker dan atur volume.'
Write-Host '3. Tekan MENU atau BACK 3x untuk mengubah URL server.'

if (-not $SetHome) {
    Write-Host '4. Jalankan ulang dengan -SetHome agar kiosk otomatis terbuka saat box menyala.'
}
