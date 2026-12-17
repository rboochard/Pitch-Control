# Repeatable Android sideload builds

The optimized release variants for the phone and Wear OS companion use the same
existing project debug keystore for private sideloading. This preserves updates
to existing installations and allows the phone and watch to communicate.
Do not delete, replace, or regenerate `android/app/debug.keystore`.

These APKs are for private testing only, not Google Play distribution. A public
release needs a separately managed production signing process.

## Build both APKs

Use JDK 21 (preferred) or JDK 17, and keep at least 20 GB free on the project
drive. From the project root, run:

```powershell
.\artifacts\soccer-lineup\scripts\build-release-apks.ps1
```

The script checks the Java version, free disk space, and presence of the original
shared debug keystore. It builds the ARM phone APKs (one for `arm64-v8a` and one
for `armeabi-v7a`) and the Wear OS release APK, then copies them to
`generated-artifacts/android-release/` (ignored by Git and deployment).

The root `build-android-apk.cmd` builder uses the same signing identity and
copies both APKs to `%USERPROFILE%\PitchControl\APKs`.

Do you want GitHub to build the APKs and give you a download page? Push a
tag. See [Get the APKs from GitHub and install them](apk-download-and-install.md).

Before uninstalling or switching phones, export a Full device backup. Keep the
same project `debug.keystore` for future updates and watch pairing.
