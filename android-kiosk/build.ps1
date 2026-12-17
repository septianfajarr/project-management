$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $MyInvocation.MyCommand.Path

$sdk = if ($env:ANDROID_HOME) {
    $env:ANDROID_HOME
} elseif ($env:ANDROID_SDK_ROOT) {
    $env:ANDROID_SDK_ROOT
} else {
    Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}

if (-not (Test-Path $sdk)) {
    throw "Android SDK not found at $sdk. Set ANDROID_HOME."
}

$buildTools = Get-ChildItem (Join-Path $sdk 'build-tools') -Directory |
    Sort-Object { [version]$_.Name } -Descending |
    Select-Object -First 1
$platform = Get-ChildItem (Join-Path $sdk 'platforms') -Directory |
    Sort-Object Name -Descending |
    Select-Object -First 1
$androidJar = Join-Path $platform.FullName 'android.jar'

$javaHome = if ($env:JAVA_HOME) {
    $env:JAVA_HOME
} elseif (Test-Path 'C:\Program Files\Android\Android Studio\jbr') {
    'C:\Program Files\Android\Android Studio\jbr'
} else {
    throw 'JDK not found. Set JAVA_HOME.'
}
$env:JAVA_HOME = $javaHome

$javac = Join-Path $javaHome 'bin\javac.exe'
$jar = Join-Path $javaHome 'bin\jar.exe'
$keytool = Join-Path $javaHome 'bin\keytool.exe'
$aapt2 = Join-Path $buildTools.FullName 'aapt2.exe'
$d8 = Join-Path $buildTools.FullName 'd8.bat'
$zipalign = Join-Path $buildTools.FullName 'zipalign.exe'
$apksigner = Join-Path $buildTools.FullName 'apksigner.bat'

$build = Join-Path $root 'build'
$classes = Join-Path $build 'classes'
$dex = Join-Path $build 'dex'
$baseApk = Join-Path $build 'base.apk'
$alignedApk = Join-Path $build 'aligned.apk'
$finalApk = Join-Path $root 'TriscoKiosk.apk'

if (Test-Path $build) {
    Remove-Item $build -Recurse -Force
}
New-Item -ItemType Directory -Path $classes, $dex | Out-Null

Write-Host "Platform: $($platform.Name) | Build tools: $($buildTools.Name) | JDK: $javaHome"

& $aapt2 link -o $baseApk -I $androidJar --manifest (Join-Path $root 'AndroidManifest.xml') --min-sdk-version 21 --target-sdk-version 34
if ($LASTEXITCODE -ne 0) { throw 'aapt2 link failed' }

$sources = Get-ChildItem (Join-Path $root 'src') -Recurse -Filter *.java | ForEach-Object { $_.FullName }
& $javac -source 8 -target 8 -bootclasspath $androidJar -encoding UTF-8 -d $classes $sources
if ($LASTEXITCODE -ne 0) { throw 'javac failed' }

$classFiles = Get-ChildItem $classes -Recurse -Filter *.class | ForEach-Object { $_.FullName }
& $d8 --lib $androidJar --min-api 21 --output $dex $classFiles
if ($LASTEXITCODE -ne 0) { throw 'd8 failed' }

Copy-Item (Join-Path $dex 'classes.dex') (Join-Path $build 'classes.dex')
Push-Location $build
try {
    & $jar uf (Split-Path -Leaf $baseApk) classes.dex
    if ($LASTEXITCODE -ne 0) { throw 'jar uf failed' }
} finally {
    Pop-Location
}

& $zipalign -f 4 $baseApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

$keystore = Join-Path $root 'kiosk.keystore'
if (-not (Test-Path $keystore)) {
    & $keytool -genkeypair -keystore $keystore -storepass kiosk123 -keypass kiosk123 `
        -alias kiosk -keyalg RSA -keysize 2048 -validity 10000 `
        -dname 'CN=Trisco Kiosk, OU=IT, O=Trisco, L=Jakarta, C=ID'
    if ($LASTEXITCODE -ne 0) { throw 'keytool failed' }
}

& $apksigner sign --ks $keystore --ks-pass pass:kiosk123 --key-pass pass:kiosk123 `
    --ks-key-alias kiosk --out $finalApk $alignedApk
if ($LASTEXITCODE -ne 0) { throw 'apksigner sign failed' }

& $apksigner verify --print-certs $finalApk
Write-Host "APK: $finalApk"
exit 0
