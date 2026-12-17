# Get the APKs from GitHub and install them

You do not need Android Studio for this. GitHub builds both APKs for you.

## Build them

1. Push the code and the tag:

   ```bash
   git push origin main
   git push origin v1.2.0
   ```

2. The push of the tag starts the build. Open the repository on GitHub and
   click **Actions**, then **Build APKs**.
3. Wait about 20 to 30 minutes. The run ends with green ticks.
4. Click **Releases** on the repository page. The release `v1.2.0` holds
   three files:
   - `Pitch-Control-1.2.0-phone-arm64-v8a.apk` (most phones)
   - `Pitch-Control-1.2.0-phone-armeabi-v7a.apk` (older 32-bit phones)
   - `Pitch-Control-1.2.0-watch.apk`

Each phone file holds the code for one CPU type. This makes the download
smaller than one file with all CPU types.

The first release with split phone files also has one larger
`Pitch-Control-1.2.0-phone.apk` file. The app in version 1.3.2 and older uses
that file for its in-app update, because those versions do not know the split
file names. After that update, the app uses the smaller split files.

To build again later with a new number, run
`pnpm run release:version patch` (or `minor`), commit, tag, and push the tag.

You can also start a build by hand: **Actions** > **Build APKs** > **Run
workflow**. That build keeps the APKs in the run page only, not in a release.

## Install on the phone

1. Open the release page on the phone.
2. Tap the phone file for the phone's CPU type:
   - Most phones made since about 2016 use `arm64-v8a`.
   - Older 32-bit phones use `armeabi-v7a`.

   For example, tap `Pitch-Control-1.2.0-phone-arm64-v8a.apk`.
3. Allow the browser to install apps when Android asks.
4. Tap **Install**. Android updates the old app and keeps the saved data.

## Install on the watch

The watch cannot download from the browser. Send the watch file to the
computer, then use the existing helper:

1. Download `Pitch-Control-1.2.0-watch.apk` on the computer.
2. Turn on **Wireless debugging** on the watch.
3. Double-click `PitchControl-WearOS-Install.cmd` in
   `%USERPROFILE%\PitchControl\APKs`, or run:

   ```powershell
   .\install-wearos.ps1 -ApkPath .\Pitch-Control-1.2.0-watch.apk
   ```

4. Type the address and port from the watch screen. The helper connects and
   installs the file with `adb install -r`, so the saved data stays.

## Update the watch from the watch

The watch can install a newer watch file by itself:

1. Open the app list on the watch and tap **Update watch app**.
2. Wait for the check. The screen shows the installed version and the newest
   one.
3. Tap **Install**.
4. Allow installs for Pitch Control the first time, then tap **Install again**.
5. Tap **Update**. The watch keeps its saved data.

The watch needs Wi-Fi or mobile data to download the file. If the watch says
it has no internet, connect it to Wi-Fi and tap **Try again**.

## Update from the app

When a newer release is on GitHub, the app can install it:

1. Open **Settings**, then **App**.
2. Tap **Check**. The panel shows the installed version and the newest release.
3. Tap **Download and install**. The app downloads the phone APK for the
   phone's CPU type and opens the Android installer.
4. Allow installs from Pitch Control the first time, then tap **Install**.

Saved data stays, because both APKs use the same signing key. The watch does
not change here. Update the watch with **Update watch app** on the watch.

## Do it all from the phone

You need one push from the computer first. The new workflow must be on GitHub
before a tag can use it. After that, every release works from the phone.

1. Open the repository on the phone, in the GitHub app or a browser.
2. Tap **Releases**, then **Draft a new release**.
3. Tap **Choose a tag**, type the next number such as `v1.2.1`, then tap
   **Create new tag on publish**.
4. Tap **Publish release**. The new tag starts the build.
5. Wait 20 to 30 minutes. The build adds two files to that same release.
6. Tap the phone file for the phone's CPU type on the phone:
   `phone-arm64-v8a` for most phones, or `phone-armeabi-v7a` for older
   phones. Allow the browser to install apps when Android asks, then tap
   **Install**.
7. For the watch, open **Update watch app** on the watch and tap **Install**.
   The watch downloads the file by itself, so no phone or computer is needed.

If the watch has no Wi-Fi, use the Windows helper or Wear Installer 2 as
before. Both still work.

The build only makes a new phone file or a new watch file when that code
changed since the last tag. When a part did not change, the release holds the
last file for it, with its old number. That part then shows no update. It
saves a long build and a needless download.

Use a bigger number for each release: `v1.2.1`, then `v1.2.2`. The build makes
the install number (`versionCode`) from the version name: `1.2.15` becomes
`10215`. Android accepts the update, because a new version always has a bigger
number. The number in the APK comes from the tag, so the files in Git can stay
one step behind until the next build on the computer.

## Keep the key

Both APKs use `android/app/debug.keystore` from the repo. Keep that file. A
new key makes Android refuse the update and breaks the phone to watch link.
