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
4. Click **Releases** on the repository page. The release `v1.2.0` holds two
   files:
   - `Pitch-Control-1.2.0-phone.apk`
   - `Pitch-Control-1.2.0-watch.apk`

To build again later with a new number, run
`pnpm run release:version patch` (or `minor`), commit, tag, and push the tag.

You can also start a build by hand: **Actions** > **Build APKs** > **Run
workflow**. That build keeps the APKs in the run page only, not in a release.

## Install on the phone

1. Open the release page on the phone.
2. Tap `Pitch-Control-1.2.0-phone.apk`.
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

## Update from the app

When a newer release is on GitHub, the app can install it:

1. Open **Settings**, then **App**.
2. Tap **Check**. The panel shows the installed version and the newest release.
3. Tap **Download and install**. The app downloads the phone APK and opens the
   Android installer.
4. Allow installs from Pitch Control the first time, then tap **Install**.

Saved data stays, because both APKs use the same signing key. The watch does
not change here; update it with Wear Installer 2 or the Windows helper.

## Do it all from the phone

You need one push from the computer first. The new workflow must be on GitHub
before a tag can use it. After that, every release works from the phone.

1. Open the repository on the phone, in the GitHub app or a browser.
2. Tap **Releases**, then **Draft a new release**.
3. Tap **Choose a tag**, type the next number such as `v1.2.1`, then tap
   **Create new tag on publish**.
4. Tap **Publish release**. The new tag starts the build.
5. Wait 20 to 30 minutes. The build adds two files to that same release.
6. Tap the phone file on the phone. Allow the browser to install apps when
   Android asks, then tap **Install**.
7. For the watch, install **Wear Installer 2** from Google Play. Download the
   watch file on the phone. Open Wear Installer 2, pair it with the watch, then
   choose **Custom APK** and pick the watch file.

The phone and the watch must be on the same Wi-Fi. The watch must have
**Wireless debugging** on. Wear Installer 2 is a third-party app, not part of
this project.

Use a bigger number for each release: `v1.2.1`, then `v1.2.2`. The build makes
up the install number (`versionCode`) by itself, so Android accepts the update.
The number in the APK comes from the tag, so the files in Git can stay one step
behind until the next build on the computer.

## Keep the key

Both APKs use `android/app/debug.keystore` from the repo. Keep that file. A
new key makes Android refuse the update and breaks the phone to watch link.
