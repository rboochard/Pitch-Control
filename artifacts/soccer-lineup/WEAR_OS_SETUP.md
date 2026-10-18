# Pitch Control Wear OS Companion

The watch companion records match events on the watch and syncs them to the
active match in Pitch Control on the paired Android phone. It uses the Wear OS
Data Layer, not a cloud account or a project server. Events are saved on the
watch first, so a temporary loss of connection does not discard them.

## Requirements

- An Android phone with Pitch Control installed.
- A Wear OS watch paired with that phone using Google's Wear OS app.
- Google Play services enabled on both devices.
- A match selected and started in Pitch Control before logging watch events.

The Data Layer works between Wear OS and Android. It does not sync to an iPhone.

## Build the APKs

Use the repository's `build-android-apk.cmd` in Windows. It builds and copies
both files to the project root:

- `PitchControl-release.apk` — install on the phone.
- `PitchControl-WearOS-release.apk` — install on the watch.

The first build needs internet on the computer to download Gradle and Android
dependencies. Match use and event logging do not require internet access.

Both apps use the same application ID and debug signing key so the private Wear
OS Data Layer can recognize the pair. Keep the same project signing key when
building updates. These APKs are for personal sideloading, not public release.

## Install on the phone and watch

1. Install `PitchControl-release.apk` on the Android phone.
2. Pair the watch in the Wear OS phone app and confirm both devices are signed
   into Google Play services.
3. Enable Developer options and Wireless debugging on the watch. On recent
   watches, this is under **Settings → System → About → Versions**; tap **Build
   number** repeatedly, then open **Developer options**.
4. Connect to the watch from a computer with Android platform-tools:

   ```powershell
   adb pair WATCH_IP:PAIRING_PORT
   adb connect WATCH_IP:DEBUG_PORT
   adb install -r .\PitchControl-WearOS-release.apk
   ```

   Use the IP address and ports shown on the watch's **Wireless debugging**
   screen. If you use an Android Studio Wear OS emulator, select the `wear`
   module and run its release or debug variant on that emulator instead.
5. Open Pitch Control on the phone, select the team and match, set the lineup,
   and start the match. Then open Pitch Control on the watch.

## During a match

- The watch shows the selected match, score, period, and running clock.
- Event buttons are grouped under **Us** and **Them**: Goal, Shot, Save,
  Tackle, and Card.
- Player selection for your team lists on-field players first. Absent players
  are omitted.
- Shots ask whether they were off target or on target. On-target shots then ask
  whether the result was a goal or save.
- Goals include a scorer, optional assister, goal type, and optional assist
  type. Cards include
  yellow/red and allow player, coach, or assistant coach for your team.
- Save entries include the save type (including kick save) and optional
  movement/stance tags.
- The event time is captured when the event button is first tapped, before the
  follow-up choices.
- Goals stop the match clock. The watch also has Pause Clock and Resume Clock
  controls.

The phone app imports the events into its regular match log. A saved shot and
the opposing goalkeeper's save are paired; a goal also counts as a shot. If an
event is waiting, the watch shows how many events are queued locally. They sync
when the watch and phone reconnect. Open Pitch Control on the phone to apply
queued events to the match log. Once imported, events are part of the match and
are included in Pitch Control's normal full backup. The watch's not-yet-synced
queue is not part of that phone backup, so wait for its queued count to reach
zero before uninstalling or resetting the watch.

## Moving or updating the apps

Keep the phone and watch apps on the same build version and signing key. Install
updates with `adb install -r` so the existing app data remains. Do not uninstall
the watch app while its pending-event count is above zero; uninstalling deletes
the watch's local queue.

The watch currently follows the phone app's single active match. Choose a
different match on the phone before recording events for it.
