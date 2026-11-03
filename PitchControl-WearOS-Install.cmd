@echo off
setlocal
set "SCRIPT=%~dp0install-wearos.ps1"
if not exist "%SCRIPT%" (
  echo ERROR: install-wearos.ps1 was not found beside this launcher.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT%" %*
set "RESULT=%ERRORLEVEL%"
endlocal & exit /b %RESULT%
