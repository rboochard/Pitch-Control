$ErrorActionPreference = 'Stop'

$artifactRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$androidRoot = Join-Path $artifactRoot 'android'
$gradleWrapper = Join-Path $androidRoot 'gradlew.bat'
$debugKeystore = Join-Path $androidRoot 'app\debug.keystore'

if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
  throw 'Java is required. Install JDK 21 (preferred) or JDK 17, then reopen PowerShell.'
}
# java -version writes to stderr. Keep that output from stopping the script.
$previousErrorActionPreference = $ErrorActionPreference
$ErrorActionPreference = 'Continue'
try {
  $javaVersion = (& java -version 2>&1 | Out-String)
} finally {
  $ErrorActionPreference = $previousErrorActionPreference
}
if ($javaVersion -notmatch 'version "?(17|21)(\.|")') {
  throw "Use JDK 17 or 21 for this Android build. Detected: $($javaVersion.Trim())"
}

$driveName = ([System.IO.Path]::GetPathRoot($artifactRoot)).Substring(0, 1)
$drive = Get-PSDrive -Name $driveName -PSProvider FileSystem
$freeGiB = [math]::Floor($drive.Free / 1GB)
if ($drive.Free -lt 20GB) {
  throw "Keep at least 20 GB free on drive $driveName`: before building both APKs. Available: $freeGiB GB."
}

if (-not (Test-Path $debugKeystore -PathType Leaf)) {
  throw "The shared sideload keystore is missing: $debugKeystore. Restore the original android/app/debug.keystore; do not generate a replacement."
}

Push-Location $androidRoot
try {
  & $gradleWrapper ':app:assembleRelease' ':wear:assembleRelease' '-PreactNativeArchitectures=armeabi-v7a,arm64-v8a'
  if ($LASTEXITCODE -ne 0) {
    throw "Gradle failed with exit code $LASTEXITCODE."
  }
} finally {
  Pop-Location
}

$phoneApks = @{
  'arm64-v8a' = Join-Path $androidRoot 'app\build\outputs\apk\release\app-arm64-v8a-release.apk'
  'armeabi-v7a' = Join-Path $androidRoot 'app\build\outputs\apk\release\app-armeabi-v7a-release.apk'
}
$watchApk = Join-Path $androidRoot 'wear\build\outputs\apk\release\wear-release.apk'
foreach ($apk in @($phoneApks.Values) + @($watchApk)) {
  if (-not (Test-Path $apk -PathType Leaf)) {
    throw "Expected release APK was not created: $apk"
  }
}

$outputDirectory = Join-Path $artifactRoot '..\..\generated-artifacts\android-release'
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null
foreach ($abi in $phoneApks.Keys) {
  Copy-Item $phoneApks[$abi] (Join-Path $outputDirectory "Pitch-Control-phone-$abi.apk") -Force
}
Copy-Item $watchApk (Join-Path $outputDirectory 'Pitch-Control-watch.apk') -Force
Write-Host "Release APKs copied to $outputDirectory"
