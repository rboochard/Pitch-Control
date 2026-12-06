$ErrorActionPreference = 'Stop'

$artifactRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$androidRoot = Join-Path $artifactRoot 'android'
$gradleWrapper = Join-Path $androidRoot 'gradlew.bat'
$signingFile = Join-Path $androidRoot 'release-signing.properties'

if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
  throw 'Java is required. Install JDK 21 (preferred) or JDK 17, then reopen PowerShell.'
}
$javaVersion = (& java -version 2>&1 | Out-String)
if ($javaVersion -notmatch 'version "?(17|21)(\.|")') {
  throw "Use JDK 17 or 21 for this Android build. Detected: $($javaVersion.Trim())"
}

$driveName = ([System.IO.Path]::GetPathRoot($artifactRoot)).Substring(0, 1)
$drive = Get-PSDrive -Name $driveName -PSProvider FileSystem
$freeGiB = [math]::Floor($drive.Free / 1GB)
if ($drive.Free -lt 20GB) {
  throw "Keep at least 20 GB free on drive $driveName`: before building both APKs. Available: $freeGiB GB."
}

if (-not (Test-Path $signingFile -PathType Leaf)) {
  throw "Create $signingFile from release-signing.properties.example before building a release."
}
$signing = @{}
Get-Content $signingFile | ForEach-Object {
  $line = $_.Trim()
  if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
    $separator = $line.IndexOf('=')
    $signing[$line.Substring(0, $separator).Trim()] = $line.Substring($separator + 1).Trim()
  }
}
foreach ($requiredKey in @('storeFile', 'storePassword', 'keyAlias', 'keyPassword')) {
  if (-not $signing[$requiredKey] -or $signing[$requiredKey].StartsWith('REPLACE_')) {
    throw "The local signing file is missing a real value for $requiredKey."
  }
}
$keystorePath = if ([System.IO.Path]::IsPathRooted($signing['storeFile'])) {
  $signing['storeFile']
} else {
  Join-Path $androidRoot $signing['storeFile']
}
if (-not (Test-Path $keystorePath -PathType Leaf)) {
  throw "The private keystore listed in the local signing file was not found."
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

$phoneApk = Join-Path $androidRoot 'app\build\outputs\apk\release\app-release.apk'
$watchApk = Join-Path $androidRoot 'wear\build\outputs\apk\release\wear-release.apk'
foreach ($apk in @($phoneApk, $watchApk)) {
  if (-not (Test-Path $apk -PathType Leaf)) {
    throw "Expected release APK was not created: $apk"
  }
}

$outputDirectory = Join-Path $artifactRoot '..\..\generated-artifacts\android-release'
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null
Copy-Item $phoneApk (Join-Path $outputDirectory 'Pitch-Control-phone.apk') -Force
Copy-Item $watchApk (Join-Path $outputDirectory 'Pitch-Control-watch.apk') -Force
Write-Host "Release APKs copied to $outputDirectory"
