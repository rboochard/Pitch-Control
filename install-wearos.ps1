param(
  [string]$ApkPath
)

$ErrorActionPreference = "Stop"
$exitCode = 0

function Find-Adb {
  $sdkRoots = @(
    $env:ANDROID_HOME,
    $env:ANDROID_SDK_ROOT,
    (Join-Path $env:LOCALAPPDATA "Android\Sdk")
  ) | Where-Object { $_ } | Select-Object -Unique

  foreach ($sdkRoot in $sdkRoots) {
    $candidate = Join-Path $sdkRoot "platform-tools\adb.exe"
    if (Test-Path -LiteralPath $candidate -PathType Leaf) {
      return $candidate
    }
  }

  $command = Get-Command "adb.exe" -ErrorAction SilentlyContinue
  if ($command) {
    return $command.Source
  }

  throw "Android Debug Bridge was not found. Install Android SDK Platform-Tools in Android Studio."
}

function Invoke-Adb([string]$AdbPath, [string[]]$Arguments) {
  $previousErrorActionPreference = $ErrorActionPreference
  try {
    # Windows PowerShell can turn native stderr output into a terminating
    # NativeCommandError when ErrorActionPreference is Stop. ADB commonly
    # writes harmless startup messages to stderr, so capture both streams
    # and rely on the process exit code instead.
    $ErrorActionPreference = "Continue"
    $output = (& $AdbPath @Arguments 2>&1 | Out-String).Trim()
    $commandExitCode = $LASTEXITCODE
    return [pscustomobject]@{
      Output   = $output
      ExitCode = $commandExitCode
    }
  } finally {
    $ErrorActionPreference = $previousErrorActionPreference
  }
}

function Read-AdbAddress([string]$Prompt) {
  $address = (Read-Host $Prompt).Trim()
  if ($address -notmatch "^(?<host>[^:\s]+):(?<port>\d{1,5})$") {
    throw "Enter the full current address in IP:port format, for example 192.168.1.20:32851."
  }
  $port = [int]$Matches.port
  if ($port -lt 1 -or $port -gt 65535) {
    throw "The port must be between 1 and 65535."
  }
  return $address
}

function Test-IPv4Address([string]$Address) {
  try {
    $parsed = [System.Net.IPAddress]::Parse($Address)
    return (
      $parsed.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and
      $parsed.ToString() -eq $Address
    )
  } catch {
    return $false
  }
}

function Read-WatchHost {
  $configDirectory = Join-Path $env:LOCALAPPDATA "PitchControl"
  $configPath = Join-Path $configDirectory "wear-watch-ip.txt"
  $savedHost = "192.168.182.227"

  if (Test-Path -LiteralPath $configPath -PathType Leaf) {
    $configuredHost = (Get-Content -LiteralPath $configPath -Raw).Trim()
    if (Test-IPv4Address $configuredHost) {
      $savedHost = $configuredHost
    } else {
      Write-Host "Saved watch IP is invalid; using the default IP."
    }
  }

  Write-Host ""
  Write-Host "Saved watch IP: $savedHost"
  Write-Host "1. Use saved IP"
  Write-Host "2. Change and save IP"
  $choice = (Read-Host "Choose 1 or 2 [1]").Trim()
  if (-not $choice) { $choice = "1" }

  if ($choice -eq "1") {
    return $savedHost
  }
  if ($choice -ne "2") {
    throw "Choose 1 or 2."
  }

  do {
    $newHost = (Read-Host "Enter the watch IP address").Trim()
    if (-not (Test-IPv4Address $newHost)) {
      Write-Host "Enter a valid IPv4 address, such as 192.168.182.227." -ForegroundColor Yellow
    }
  } while (-not (Test-IPv4Address $newHost))

  if (-not (Test-Path -LiteralPath $configDirectory -PathType Container)) {
    New-Item -ItemType Directory -Path $configDirectory -Force | Out-Null
  }
  [System.IO.File]::WriteAllText($configPath, $newHost)
  Write-Host "Saved watch IP for next time."
  return $newHost
}

function Read-AdbPort([string]$Prompt) {
  do {
    $portText = (Read-Host $Prompt).Trim()
    $port = 0
    $validPort = [int]::TryParse($portText, [ref]$port) -and $port -ge 1 -and $port -le 65535
    if (-not $validPort) {
      Write-Host "Enter a port number between 1 and 65535." -ForegroundColor Yellow
    }
  } while (-not $validPort)
  return $port
}

try {
  $defaultApk = Join-Path $PSScriptRoot "PitchControl-WearOS-release.apk"
  if (-not $ApkPath) {
    $ApkPath = $defaultApk
  }
  $ApkPath = [System.IO.Path]::GetFullPath($ApkPath)
  if (-not (Test-Path -LiteralPath $ApkPath -PathType Leaf)) {
    throw "Wear OS APK not found at '$ApkPath'. Run build-android-apk.cmd first, or pass the APK path to this installer."
  }

  $adb = Find-Adb
  Write-Host ""
  Write-Host "Pitch Control Wear OS installer"
  Write-Host "APK: $ApkPath"
  Write-Host "ADB: $adb"
  Write-Host ""
  Write-Host "Starting the ADB server..."
  $serverStart = Invoke-Adb -AdbPath $adb -Arguments @("start-server")
  if ($serverStart.ExitCode -ne 0) {
    throw "Could not start the ADB server. Close other ADB tools and try again."
  }
  if ($serverStart.Output) {
    Write-Host $serverStart.Output
  }
  Write-Host "ADB server is ready."
  Write-Host ""
  Write-Host "1. Reconnect and install (usual)"
  Write-Host "2. Pair/re-pair, then connect and install"
  $mode = (Read-Host "Choose 1 or 2 [1]").Trim()
  if (-not $mode) { $mode = "1" }
  if ($mode -notin @("1", "2")) {
    throw "Choose 1 or 2."
  }

  if ($mode -eq "2") {
    $pairAddress = Read-AdbAddress "Enter the temporary IP:port shown on Pair new device"
    $pairCode = (Read-Host "Enter the pairing code shown on the watch").Trim()
    if (-not $pairCode) {
      throw "The pairing code cannot be blank."
    }
    Write-Host "Pairing this computer with the watch..."
    $pairResult = Invoke-Adb -AdbPath $adb -Arguments @("pair", $pairAddress, $pairCode)
    if ($pairResult.Output) { Write-Host $pairResult.Output }
    if ($pairResult.ExitCode -ne 0) {
      throw "ADB pairing failed. Check the temporary pairing port/code and try again."
    }
  }

  $debugHost = Read-WatchHost
  $debugPort = Read-AdbPort "Enter the current port on the main Wireless debugging screen"
  $debugAddress = "{0}:{1}" -f $debugHost, $debugPort
  Write-Host "Connecting ADB to $debugAddress..."
  $connect = Invoke-Adb -AdbPath $adb -Arguments @("connect", $debugAddress)
  $connectResult = $connect.Output
  if ($connect.ExitCode -ne 0 -or $connectResult -match "(?i)failed to connect|cannot connect") {
    Write-Host "The first connection attempt failed. Restarting ADB and retrying..."
    Invoke-Adb -AdbPath $adb -Arguments @("kill-server") | Out-Null
    Invoke-Adb -AdbPath $adb -Arguments @("start-server") | Out-Null
    Start-Sleep -Seconds 2
    $connect = Invoke-Adb -AdbPath $adb -Arguments @("connect", $debugAddress)
    $connectResult = $connect.Output
  }
  if ($connectResult) { Write-Host $connectResult }
  if ($connect.ExitCode -ne 0 -or $connectResult -match "(?i)failed to connect|cannot connect") {
    throw "Could not connect. On the watch, confirm Wireless debugging is on and use the current main-screen port (not the Pair new device port)."
  }

  $stateResult = Invoke-Adb -AdbPath $adb -Arguments @("-s", $debugAddress, "get-state")
  $deviceState = $stateResult.Output
  if ($stateResult.ExitCode -ne 0 -or $deviceState -ne "device") {
    throw "ADB connected, but the watch is not ready (state: $deviceState). Check adb devices -l and accept any debugging prompt on the watch."
  }

  Write-Host "Installing the Wear OS app without removing its saved data..."
  $installResult = Invoke-Adb -AdbPath $adb -Arguments @("-s", $debugAddress, "install", "-r", $ApkPath)
  if ($installResult.Output) { Write-Host $installResult.Output }
  if ($installResult.ExitCode -ne 0) {
    throw "Installation failed. Keep the same signing key; if a pending-event queue exists, do not uninstall the watch app."
  }

  Write-Host ""
  Write-Host "Install complete. The watch can be disconnected from ADB; normal phone/watch syncing does not require Wireless debugging."
}
catch {
  Write-Host ""
  Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
  $exitCode = 1
}

Write-Host ""
Read-Host "Press Enter to close"
exit $exitCode
