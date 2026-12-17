@echo off
setlocal EnableExtensions
title Pitch Control Android APK Builder

rem Project-specific Android SDK versions in this Pitch Control snapshot.
rem Update these four values if a later project version changes its Gradle config.
set "SDK_PLATFORM=android-36"
set "BUILD_TOOLS_VERSION=36.0.0"
set "NDK_VERSION=27.1.12297006"
set "CMAKE_VERSION=3.22.1"

echo.
echo  Pitch Control - Windows Android APK Builder
echo  --------------------------------------------
echo  Builds phone and Wear OS APKs into one shared folder.
echo  Default: %%USERPROFILE%%\PitchControl\APKs
echo  Keep this project folder and android\app\debug.keystore for future updates.
echo  The first build needs internet to download packages and Gradle components.
echo.

if "%~1"=="" (
  set /p "PROJECT_DIR=Enter the project root folder (for example C:\PC2): "
) else (
  set "PROJECT_DIR=%~1"
)

if not defined PROJECT_DIR (
  echo ERROR: No project folder was provided.
  goto :fail
)

for %%I in ("%PROJECT_DIR%") do set "PROJECT_DIR=%%~fI"
if "%~2"=="" (
  set "APK_OUTPUT_DIR=%USERPROFILE%\PitchControl\APKs"
) else (
  set "APK_OUTPUT_DIR=%~2"
)
for %%I in ("%APK_OUTPUT_DIR%") do set "APK_OUTPUT_DIR=%%~fI"
set "ANDROID_DIR=%PROJECT_DIR%\artifacts\soccer-lineup\android"
set "APK_SOURCE_64=%ANDROID_DIR%\app\build\outputs\apk\release\app-arm64-v8a-release.apk"
set "APK_SOURCE_32=%ANDROID_DIR%\app\build\outputs\apk\release\app-armeabi-v7a-release.apk"
set "APK_COPY_64=%APK_OUTPUT_DIR%\PitchControl-arm64-v8a-release.apk"
set "APK_COPY_32=%APK_OUTPUT_DIR%\PitchControl-armeabi-v7a-release.apk"
set "WEAR_APK_SOURCE=%ANDROID_DIR%\wear\build\outputs\apk\release\wear-release.apk"
set "WEAR_APK_COPY=%APK_OUTPUT_DIR%\PitchControl-WearOS-release.apk"
set "BUILD_LOG=%PROJECT_DIR%\pitch-control-build.log"
set "PNPM_LOG=%PROJECT_DIR%\pnpm-install.log"

if not exist "%PROJECT_DIR%\package.json" (
  echo ERROR: package.json was not found in "%PROJECT_DIR%".
  echo Choose the workspace root, not its parent or the Android subfolder.
  goto :fail
)
if not exist "%PROJECT_DIR%\pnpm-workspace.yaml" (
  echo ERROR: pnpm-workspace.yaml was not found in "%PROJECT_DIR%".
  goto :fail
)
if not exist "%ANDROID_DIR%\gradlew.bat" (
  echo ERROR: The Pitch Control Android Gradle wrapper was not found:
  echo "%ANDROID_DIR%\gradlew.bat"
  goto :fail
)
if not exist "%ANDROID_DIR%\wear\build.gradle" (
  echo ERROR: The Wear OS companion module was not found:
  echo "%ANDROID_DIR%\wear\build.gradle"
  goto :fail
)
if not exist "%~dp0install-wearos.ps1" (
  echo ERROR: The shared Wear OS installer script was not found beside this builder.
  goto :fail
)
if not exist "%~dp0PitchControl-WearOS-Install.cmd" (
  echo ERROR: The Wear OS install launcher was not found beside this builder.
  goto :fail
)

rem Native CMake compilation for both APKs needs substantial temporary disk space.
for /f "usebackq delims=" %%F in (`powershell.exe -NoProfile -Command "$root=[System.IO.Path]::GetPathRoot($env:PROJECT_DIR); [math]::Floor(([System.IO.DriveInfo]::new($root)).AvailableFreeSpace / 1GB)"`) do set "PROJECT_FREE_GB=%%F"
if not defined PROJECT_FREE_GB (
  echo WARNING: Could not check free space on the project drive.
) else (
  echo Free space on the project drive: %PROJECT_FREE_GB% GB
  if %PROJECT_FREE_GB% LSS 20 (
    echo WARNING: This build compiles native code for both the phone and Wear OS apps.
    echo At least 20 GB free is recommended to avoid a mid-build disk-full failure.
    choice /C YN /M "Continue anyway"
    if errorlevel 2 goto :fail
  )
)

where node >nul 2>nul
if errorlevel 1 (
  echo ERROR: Node.js was not found on PATH. Install the project-compatible Node.js version and reopen this window.
  goto :fail
)
where pnpm.cmd >nul 2>nul
if errorlevel 1 (
  echo ERROR: pnpm.cmd was not found on PATH.
  echo Install it with: npm.cmd install --global pnpm@12.14.0
  echo Then close and reopen Command Prompt and run this builder again.
  goto :fail
)
if exist "%ProgramFiles%\Git\bin\bash.exe" (
  set "GIT_BASH=%ProgramFiles%\Git\bin\bash.exe"
) else if exist "%ProgramFiles%\Git\usr\bin\bash.exe" (
  set "GIT_BASH=%ProgramFiles%\Git\usr\bin\bash.exe"
) else if exist "%ProgramFiles(x86)%\Git\bin\bash.exe" (
  set "GIT_BASH=%ProgramFiles(x86)%\Git\bin\bash.exe"
) else (
  echo ERROR: Git Bash was not found. Install Git for Windows, then run this builder again.
  goto :fail
)

if not defined ANDROID_HOME set "ANDROID_HOME=%LOCALAPPDATA%\Android\Sdk"
if not exist "%ANDROID_HOME%\platform-tools\adb.exe" (
  echo Android SDK not found at the default location:
  echo "%ANDROID_HOME%"
  set /p "ANDROID_HOME=Enter your Android SDK folder: "
)
if not exist "%ANDROID_HOME%\platform-tools\adb.exe" (
  echo ERROR: Android SDK Platform-Tools were not found under ANDROID_HOME.
  goto :fail
)
set "ANDROID_SDK_ROOT=%ANDROID_HOME%"

rem Prefer the previously used Gradle-managed JDK 21 or 17 over a newer Android Studio JBR.
if not defined JAVA_HOME (
  for /d %%J in ("%USERPROFILE%\.gradle\jdks\*21*") do if not defined JAVA_HOME if exist "%%~fJ\bin\javac.exe" set "JAVA_HOME=%%~fJ"
)
if not defined JAVA_HOME (
  for /d %%J in ("%USERPROFILE%\.gradle\jdks\*17*") do if not defined JAVA_HOME if exist "%%~fJ\bin\javac.exe" set "JAVA_HOME=%%~fJ"
)
if not defined JAVA_HOME (
  if exist "%ProgramFiles%\Android\Android Studio\jbr\bin\java.exe" (
    set "JAVA_HOME=%ProgramFiles%\Android\Android Studio\jbr"
  ) else (
    set /p "JAVA_HOME=Enter JAVA_HOME (JDK 17 or 21 folder, not its bin folder): "
  )
)
if not exist "%JAVA_HOME%\bin\java.exe" (
  echo ERROR: Java was not found under "%JAVA_HOME%\bin".
  echo Set JAVA_HOME to the same JDK selected in Android Studio, then rerun.
  goto :fail
)
if not exist "%JAVA_HOME%\bin\javac.exe" (
  echo ERROR: JAVA_HOME points to a Java runtime, not a full JDK.
  echo Select an installed JDK in Android Studio and set JAVA_HOME to that folder.
  goto :fail
)
set "PATH=%JAVA_HOME%\bin;%ANDROID_HOME%\platform-tools;%PATH%"
for /f "tokens=3" %%V in ('java -version 2^>^&1 ^| findstr /I "version"') do set "JAVA_VERSION=%%~V"
for /f "tokens=1 delims=." %%V in ("%JAVA_VERSION%") do set "JAVA_MAJOR=%%V"
if not "%JAVA_MAJOR%"=="17" if not "%JAVA_MAJOR%"=="21" (
  echo ERROR: Detected Java %JAVA_VERSION% under "%JAVA_HOME%".
  echo The Android Prefab CMake tasks in this project fail under JDK 25 with a restricted-method error.
  echo Use JDK 21, or JDK 17, and rerun this builder.
  goto :fail
)

if not exist "%ANDROID_HOME%\platforms\%SDK_PLATFORM%\android.jar" (
  echo ERROR: Android SDK Platform %SDK_PLATFORM% is missing.
  echo Install it from Android Studio ^> Tools ^> SDK Manager.
  goto :fail
)
if not exist "%ANDROID_HOME%\build-tools\%BUILD_TOOLS_VERSION%\aapt.exe" (
  echo ERROR: Android Build Tools %BUILD_TOOLS_VERSION% are missing.
  echo Install them from Android Studio ^> Tools ^> SDK Manager.
  goto :fail
)
if not exist "%ANDROID_HOME%\ndk\%NDK_VERSION%\source.properties" (
  echo ERROR: Android NDK %NDK_VERSION% is missing.
  echo Install it from Android Studio ^> Tools ^> SDK Manager ^> SDK Tools.
  goto :fail
)
if not exist "%ANDROID_HOME%\cmake\%CMAKE_VERSION%\bin\cmake.exe" (
  echo ERROR: CMake %CMAKE_VERSION% is missing.
  echo Install it from Android Studio ^> Tools ^> SDK Manager ^> SDK Tools.
  goto :fail
)

echo.
echo Checking tools...
node --version
call pnpm.cmd --version
java -version
echo Android SDK: "%ANDROID_HOME%"
echo Java home:   "%JAVA_HOME%"
echo Project:     "%PROJECT_DIR%"
echo APK folder:  "%APK_OUTPUT_DIR%"
echo.

echo Setting the root pnpm workspace linker to hoisted for the Windows CMake path limit...
node -e "const fs=require('fs');const p=process.argv[1];const lines=fs.readFileSync(p,'utf8').split(String.fromCharCode(10));const i=lines.findIndex(x=>x.trimStart().startsWith('nodeLinker:'));if(i<0)lines.unshift('nodeLinker: hoisted');else lines[i]='nodeLinker: hoisted';fs.writeFileSync(p,lines.join(String.fromCharCode(10)),'utf8')" "%PROJECT_DIR%\pnpm-workspace.yaml"
if errorlevel 1 (
  echo ERROR: Could not update pnpm-workspace.yaml.
  goto :fail
)

echo Installing workspace dependencies through Git Bash...
echo Dependency output will be saved to "%PNPM_LOG%".
pushd "%PROJECT_DIR%"
 "%GIT_BASH%" -lc "pnpm.cmd install --force" > "%PNPM_LOG%" 2>&1
set "INSTALL_RESULT=%ERRORLEVEL%"
if not "%INSTALL_RESULT%"=="0" (
  echo.
  findstr /I /C:"ERR_PNPM_IGNORED_BUILDS" "%PNPM_LOG%" >nul
  if errorlevel 1 (
    popd
    echo ERROR: Dependency installation failed. Last 60 lines:
    powershell.exe -NoProfile -Command "Get-Content -LiteralPath '%PNPM_LOG%' -Tail 60"
    echo Full pnpm log: "%PNPM_LOG%"
    goto :fail
  )
  echo pnpm blocked a dependency build script. Its approval menu will open now.
  echo Select esbuild only, then confirm the selection.
  "%GIT_BASH%" -lc "pnpm.cmd approve-builds"
  if errorlevel 1 (
    popd
    echo ERROR: pnpm build-script approval did not complete.
    goto :fail
  )
  echo Re-running dependency installation after approval...
  "%GIT_BASH%" -lc "pnpm.cmd install --force" > "%PNPM_LOG%" 2>&1
  set "INSTALL_RESULT=%ERRORLEVEL%"
)
popd
if not "%INSTALL_RESULT%"=="0" (
  echo ERROR: Dependency installation still failed after approval. Last 60 lines:
  powershell.exe -NoProfile -Command "Get-Content -LiteralPath '%PNPM_LOG%' -Tail 60"
  echo Full pnpm log: "%PNPM_LOG%"
  goto :fail
)

if not exist "%PROJECT_DIR%\artifacts\soccer-lineup\node_modules\react-native-worklets\android" (
  echo ERROR: react-native-worklets Android sources were not found under the app's node_modules.
  echo Check the pnpm install output and verify the project ZIP is complete.
  goto :fail
)

echo Writing this computer's Android SDK path to android\local.properties...
node -e "const fs=require('fs');const p=process.argv[1];const sdk=(process.env.ANDROID_HOME||'').split(String.fromCharCode(92)).join('/');const lines=(fs.existsSync(p)?fs.readFileSync(p,'utf8'):'').split(String.fromCharCode(10));const i=lines.findIndex(x=>x.startsWith('sdk.dir='));if(i<0)lines.unshift('sdk.dir='+sdk);else lines[i]='sdk.dir='+sdk;fs.writeFileSync(p,lines.join(String.fromCharCode(10)),'utf8')" "%ANDROID_DIR%\local.properties"
if errorlevel 1 (
  echo ERROR: Could not write Android SDK location to local.properties.
  goto :fail
)

echo.
echo Building the release APK. The first build can take several minutes.
echo Gradle output will be saved to:
echo "%BUILD_LOG%"
echo To watch the log from another PowerShell window, run:
echo Get-Content -Wait "%BUILD_LOG%"
pushd "%ANDROID_DIR%"
call gradlew.bat :app:assembleRelease :wear:assembleRelease --stacktrace --console=plain > "%BUILD_LOG%" 2>&1
set "BUILD_RESULT=%ERRORLEVEL%"
popd

if not "%BUILD_RESULT%"=="0" (
  echo.
  echo BUILD FAILED. Last 100 lines of the Gradle log:
  powershell.exe -NoProfile -Command "Get-Content -LiteralPath '%BUILD_LOG%' -Tail 100"
  echo.
  echo Full log: "%BUILD_LOG%"
  goto :fail
)

if not exist "%APK_SOURCE_64%" (
  echo ERROR: Gradle returned success but the expected 64-bit phone APK was not found:
  echo "%APK_SOURCE_64%"
  echo Check the full log: "%BUILD_LOG%"
  goto :fail
)
if not exist "%APK_SOURCE_32%" (
  echo ERROR: Gradle returned success but the expected 32-bit phone APK was not found:
  echo "%APK_SOURCE_32%"
  echo Check the full log: "%BUILD_LOG%"
  goto :fail
)

if not exist "%APK_OUTPUT_DIR%\" (
  mkdir "%APK_OUTPUT_DIR%"
  if errorlevel 1 (
    echo ERROR: Could not create the shared APK folder:
    echo "%APK_OUTPUT_DIR%"
    goto :fail
  )
)

copy /y "%APK_SOURCE_64%" "%APK_COPY_64%" >nul
if errorlevel 1 (
  echo ERROR: The 64-bit phone APK built, but could not be copied to the shared APK folder.
  echo Original APK: "%APK_SOURCE_64%"
  goto :fail
)
copy /y "%APK_SOURCE_32%" "%APK_COPY_32%" >nul
if errorlevel 1 (
  echo ERROR: The 32-bit phone APK built, but could not be copied to the shared APK folder.
  echo Original APK: "%APK_SOURCE_32%"
  goto :fail
)

if not exist "%WEAR_APK_SOURCE%" (
  echo ERROR: Gradle returned success but the Wear OS APK was not found:
  echo "%WEAR_APK_SOURCE%"
  echo Check the full log: "%BUILD_LOG%"
  goto :fail
)

copy /y "%WEAR_APK_SOURCE%" "%WEAR_APK_COPY%" >nul
if errorlevel 1 (
  echo ERROR: The Wear OS APK built, but could not be copied to the shared APK folder.
  echo Original APK: "%WEAR_APK_SOURCE%"
  goto :fail
)

copy /y "%~dp0install-wearos.ps1" "%APK_OUTPUT_DIR%\install-wearos.ps1" >nul
if errorlevel 1 (
  echo ERROR: Both APKs built, but the shared Wear OS installer script could not be copied.
  goto :fail
)
copy /y "%~dp0PitchControl-WearOS-Install.cmd" "%APK_OUTPUT_DIR%\PitchControl-WearOS-Install.cmd" >nul
if errorlevel 1 (
  echo ERROR: Both APKs built, but the shared Wear OS installer launcher could not be copied.
  goto :fail
)

echo.
echo BUILD SUCCESSFUL
echo 64-bit phone APK ready: "%APK_COPY_64%"
echo 32-bit phone APK ready: "%APK_COPY_32%"
echo Wear OS APK ready: "%WEAR_APK_COPY%"
echo Shared install command: "%APK_OUTPUT_DIR%\PitchControl-WearOS-Install.cmd"
echo Full Gradle log: "%BUILD_LOG%"
echo.
echo This project uses its debug signing configuration for private sideloading.
echo Keep android\app\debug.keystore unchanged for updates and phone-watch sync.
echo Export an in-app backup before uninstalling the phone app.
echo Use adb install -r to update an installed app without removing its local data.
goto :done

:fail
echo.
echo Builder stopped. Fix the message above and run this same command again.
:done
echo.
pause
endlocal
