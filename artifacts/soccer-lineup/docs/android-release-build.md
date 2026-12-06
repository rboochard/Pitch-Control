# Repeatable Android release builds

The release build creates optimized phone and Wear OS APKs signed with the same private key. The shared debug keystore is never used for release.

## One-time signing setup

1. Use JDK 21 (preferred) or JDK 17, and keep at least 20 GB free on the project drive.
2. In PowerShell, from the project root, create a private keystore:

   ```powershell
   New-Item -ItemType Directory -Force artifacts/soccer-lineup/android/release
   keytool -genkeypair -v `
     -keystore artifacts/soccer-lineup/android/release/pitch-control-release.jks `
     -alias pitch-control -keyalg RSA -keysize 2048 -validity 10000
   ```

3. Copy `artifacts/soccer-lineup/android/release-signing.properties.example` to `artifacts/soccer-lineup/android/release-signing.properties`. Set `storeFile`, `storePassword`, `keyAlias`, and `keyPassword`. The store path is relative to the Android folder; the example path is `release/pitch-control-release.jks`.
4. Keep both the keystore and the real properties file private. Back up the keystore securely; losing it prevents future updates from being signed as the same app.

## Build both APKs

From the project root, run:

```powershell
.\artifacts\soccer-lineup\scripts\build-release-apks.ps1
```

The script checks the Java version, free disk space, signing properties, and keystore before it builds. It builds ARM phone APKs and the Wear OS APK, then copies them to `generated-artifacts/android-release/` (ignored by Git and deployment).

For a development build, continue using the existing Expo workflow or Gradle debug tasks. They still use the debug keystore and do not require release signing setup.
