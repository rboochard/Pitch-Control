# Pitch Control Android build

Pitch Control is local-first. Match, roster, lineup, settings, and statistics data
are stored on the device. The Android app bundles its JavaScript and fonts into
the APK; it does not need a running Replit server or Metro to use the installed
app.

The installed phone app does not contact Replit or need a server to start. Its
core match, roster, lineup, settings, and statistics workflows use local storage.
Fonts and app code are bundled in the APK. Optional connected actions are loading
a tactical weight profile from a URL and opening a Google Maps link/search; both
can be skipped, and a profile can instead be imported from a local JSON file.

The Wear OS companion queues events on the watch and uses the paired devices'
local Wear OS Data Layer connection to transfer them. It does not require general
internet access, but it does need the phone and watch paired and able to connect
over Bluetooth or another supported local transport. If disconnected, watch
events stay queued until the devices reconnect.

## Quick offline check

1. Install and open the release APK once, then turn off Wi-Fi and mobile data.
2. Force-close and reopen Pitch Control. Open Teams, Lineup, Match, and Stats;
   create or edit a match and record an event.
3. Close and reopen the app. Confirm the match, event, and score remain saved.
4. Try a local backup export/import. Do not use the remote profile or Maps
   buttons for this check; those are optional online conveniences.
5. To test watch syncing offline, keep the devices paired and Bluetooth enabled.
   Record a watch event while connected, then confirm it appears on the phone.
   If the local connection is unavailable, confirm the watch keeps the event
   queued and sends it after reconnecting.

Android automatic app-data backup is disabled. Use Pitch Control's **Full device
backup** export and restore to move data or keep a backup. Uninstalling the app
deletes its local data, so export a backup first.

## Build installable APKs on Windows

The recommended method is the repository-root script `build-android-apk.cmd`.
It builds both the phone app and the Wear OS companion and puts the finished APKs
in one shared folder under your Windows user profile:

```cmd
build-android-apk.cmd C:\PC2
```

Replace `C:\PC2` with the short folder that contains `package.json` and
`pnpm-workspace.yaml`. You can also double-click the script and enter the project
root when prompted. Keep the full workspace together; do not extract only the
`artifacts/soccer-lineup` subfolder.

By default, the reusable APK folder is
`%USERPROFILE%\PitchControl\APKs` (for example,
`C:\Users\YourName\PitchControl\APKs`). This path stays the same when you build
from `C:\PC2`, `C:\PC3`, or another extracted project folder. To choose a
different shared location, pass it as the second argument:

```cmd
build-android-apk.cmd C:\PC2 D:\Pitch-Control\APKs
```

The central folder contains `PitchControl-release.apk`,
`PitchControl-WearOS-release.apk`, and the Wear OS install launcher. Gradle's
intermediate build output and logs remain in each source project so builds can
reuse their caches; only the final installable APKs are centralized. If an older
project folder already contains APK copies, you can remove those copies after
confirming the central ones are present.

The script:

1. Checks Node, pnpm, Git Bash, Android SDK components, and a full JDK.
2. Sets the workspace `nodeLinker: hoisted` setting to avoid Windows CMake path
   length failures.
3. Runs dependency installation through Git Bash, since the root preinstall uses
   `sh` and `rm`.
4. Opens pnpm's build-script approval prompt if needed. Approve `esbuild` only.
5. Writes this computer's SDK location to `android/local.properties`.
6. Builds both release variants and copies them to the shared APK folder:
   - `PitchControl-release.apk`
   - `PitchControl-WearOS-release.apk`
    - `PitchControl-WearOS-Install.cmd`

The project snapshot used Node 24.22.0 and pnpm 12.14.0. Use JDK 21 (preferred)
or JDK 17; JDK 25 can fail during React Native Prefab/CMake tasks. The builder
checks the JDK and SDK versions before starting Gradle. Android Studio is needed
to install SDK components, but the builder runs the release build itself.
Keep at least 20 GB free on the drive containing the project before building;
the first native build compiles C++ libraries for both apps and creates large
temporary outputs.

Gradle output is saved as `pitch-control-build.log`; dependency output is saved
as `pnpm-install.log`, both in the project folder. A successful build ends with
`BUILD SUCCESSFUL` and the APKs in `%USERPROFILE%\PitchControl\APKs` (or the
custom second-argument folder). The release output folders do not exist until
Gradle has completed successfully.

### Windows issues already handled

- If PowerShell blocks `npm.ps1`, use `npm.cmd` / `pnpm.cmd`; do not change the
  machine's execution policy just for this project.
- The root install needs a POSIX shell. The builder uses Git Bash. Running
  `pnpm install` directly in PowerShell or Command Prompt can report
  `'sh' is not recognized`.
- The builder writes `nodeLinker: hoisted` in the root `pnpm-workspace.yaml`.
  Adding `node-linker=hoisted` to `.npmrc` is not equivalent. `pnpm config get
  node-linker` may still say `undefined`; that is not a reason to edit the
  workspace manually.
- If pnpm reports `ERR_PNPM_IGNORED_BUILDS` for `esbuild`, the builder opens
  `pnpm approve-builds`; approve `esbuild` only and let installation run again.
- Keep the extracted project at a short path such as `C:\PC2`. The hoisted
  layout avoids the very long `.pnpm` CMake object paths that previously failed.
- If Gradle refers to a stale `node_modules\.pnpm` path after changing linker
  layout, do not hard-code the old path into `settings.gradle`. Check the app
  package at `artifacts/soccer-lineup/node_modules/react-native-worklets/android`;
  only remove generated `node_modules`/Gradle/CMake caches if reinstalling.
- Set Android Studio's Gradle JDK and terminal `JAVA_HOME` to the same JDK 17 or
  21. Android Studio's Gradle JDK selection does not set `JAVA_HOME` in another
  terminal. A toolchain message alone is not failure; check for Gradle's final
  `BUILD SUCCESSFUL` or `BUILD FAILED`.
- The builder uses PowerShell to show log tails. Do not use Unix `tail` in
  Command Prompt; it can produce `'tail' is not recognized`.
- If the script reports `BUILD FAILED`, read `pitch-control-build.log`. The
  Gradle deprecation warning is not a failure by itself.
- If Clang reports `IO failure on output stream: No space left on device`, the
  Windows drive filled during native compilation. Free disk space on the project
  drive (20 GB free is recommended) and rerun the same builder. This is not a
  source-code or NDK configuration failure. Avoid deleting source files or
  `android/app/debug.keystore`; old generated build folders and unused extracted
  project copies can be removed if they are no longer needed.
- If the log reports `:wear:compileReleaseKotlin` and a Kotlin `e:` diagnostic,
  that is a source-code compile error, not an Android SDK or JDK setup problem.
  Use an updated project ZIP containing the source fix; changing Java versions
  will not resolve a Kotlin compiler error.

The generated release build currently uses the project's local debug signing
configuration for personal sideloading. The phone and watch use the project
keystore at `artifacts/soccer-lineup/android/app/debug.keystore`; keep that file
unchanged and build both APKs from the same project copy so updates continue to
install and the private Wear OS channel remains signed consistently. Do not
distribute this build. For a public release, create and protect a private
signing key and configure release signing separately.

The first build needs internet access on the computer to download packages,
Gradle, and Android SDK components. Once installed, the app's normal features
work without internet. The APK does not contain the browser's existing local
data; use Full device backup in the browser version and restore it in the
installed app if you need to transfer that data.

For pairing, installing, and using the watch companion, see
[`WEAR_OS_SETUP.md`](./WEAR_OS_SETUP.md).
