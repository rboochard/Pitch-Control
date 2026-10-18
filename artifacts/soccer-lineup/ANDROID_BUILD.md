# Pitch Control Android build

Pitch Control is local-first. Match, roster, lineup, settings, and statistics data
are stored on the device. The Android app bundles its JavaScript and fonts into
the APK; it does not need a running Replit server or Metro to use the installed
app.

The only network-dependent action in the app is loading a tactical weight profile
from a remote URL. That action is optional. Importing a profile JSON file works
offline.

Android automatic app-data backup is disabled. Use Pitch Control's **Full device
backup** export and restore to move data or keep a backup. Uninstalling the app
deletes its local data, so export a backup first.

## Build an installable APK in Android Studio

The Android Studio project is `artifacts/soccer-lineup/android`. Open the full
repository (not just the `android` directory) so Gradle can find the Expo app,
workspace packages, and installed Node dependencies.

1. On a computer, install Android Studio, its Android SDK, and Node.js with pnpm.
   Use JDK 17 or 21 for this project; JDK 25 can fail in Android native build
   steps. The Android Studio bundled JDK is suitable when it is version 17 or 21.
2. Download or clone the full project and run `pnpm install` from the repository
   root.
3. In Android Studio, choose **Open** and select
   `artifacts/soccer-lineup/android`. Allow Gradle sync to finish.
4. Build both release APKs. The root `build-android-apk.cmd` does this and copies
   them to the project root. From Android Studio or the Android directory, run
   `:app:assembleRelease` for the phone and `:wear:assembleRelease` for the watch.
5. The installable APK is written to
   `artifacts/soccer-lineup/android/app/build/outputs/apk/release/app-release.apk`.
   The Wear OS companion APK is written to
   `artifacts/soccer-lineup/android/wear/build/outputs/apk/release/wear-release.apk`.
6. Transfer that APK to the Android device and open it to install. Android may
   ask you to allow installation from that file source.

The generated release build currently uses the project's local debug signing
configuration for personal sideloading. Do not distribute this build. For a
public release, create and protect a private signing key and configure release
signing separately.

The first build needs internet access on the computer to download packages,
Gradle, and Android SDK components. Once installed, the app's normal features
work without internet. The APK does not contain the browser's existing local
data; use Full device backup in the browser version and restore it in the
installed app if you need to transfer that data.

For pairing, installing, and using the watch companion, see
[`WEAR_OS_SETUP.md`](./WEAR_OS_SETUP.md).
