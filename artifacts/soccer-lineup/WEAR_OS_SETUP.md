# Pitch Control Wear OS Companion

The watch companion records match events on the watch and syncs them to the
active match in Pitch Control on the paired Android phone. It uses the Wear OS
Data Layer, not a cloud account or a project server. Events are saved on the
watch first, so a temporary loss of connection does not discard them.

## Requirements

- An Android phone with Pitch Control installed.
- A Wear OS watch paired with that phone using Galaxy Wearable or the Wear OS
  phone app.
- Google Play services enabled on both devices.
- Pitch Control opened on the phone so team/match context is synced. Set up and
  start the match on the phone, then select that match separately on the watch.

The Data Layer works between Wear OS and Android. It does not sync to an iPhone.

## Build the APKs

Use the repository's `build-android-apk.cmd` in Windows. It builds both apps and
copies the final APKs into a stable shared folder:

- `%USERPROFILE%\PitchControl\APKs\PitchControl-release.apk` — install on the phone.
- `%USERPROFILE%\PitchControl\APKs\PitchControl-WearOS-release.apk` — install on the watch.

The shared location is the same even when each new ZIP is extracted into a
different folder such as `C:\PC2`, `C:\PC3`, or `C:\PC7`. You can override it by
passing a second path to the builder, for example
`build-android-apk.cmd C:\PC2 D:\Pitch-Control\APKs`.

The first build needs internet on the computer to download Gradle and Android
dependencies. Match use and event logging do not require internet access.

Both apps use the same application ID and project debug signing key so the
private Wear OS Data Layer can recognize the pair. Keep
`artifacts/soccer-lineup/android/app/debug.keystore` unchanged and build from the
same project copy for updates. These APKs are for personal sideloading, not
public release.

## Install on the phone and watch

1. Install `PitchControl-release.apk` on the Android phone. Install the phone
   APK before opening the watch app.
2. Pair the watch in the Galaxy Wearable/Wear OS phone app and confirm Google
   Play services are enabled on both devices.
3. On the Samsung watch, enable Developer options by opening **Settings →
   About watch → Software information** and tapping **Software version** several
   times. Return to Settings, open **Developer options**, and enable
   **Wireless debugging**. Names can vary slightly by Wear OS version.
4. For private sideloading, connect the computer and watch to the same trusted
   Wi-Fi or personal hotspot. Avoid hotel/public Wi-Fi: client isolation may
   block the connection, and it is not a network to use for debugging.
5. On the watch's **Wireless debugging** screen, choose **Pair new device**.
   Open PowerShell on the computer and enter the current pairing address:

   ```powershell
    $adb = Join-Path $env:LOCALAPPDATA 'Android\Sdk\platform-tools\adb.exe'
    $pairAddress = Read-Host "Enter the IP:port shown on Pair new device"
    & $adb pair $pairAddress
   ```

   Enter the pairing code shown on the watch when ADB asks. The pairing port
   and code are temporary. Do not type the sample words `WATCH_IP` or
   `PAIRING_PORT`; use the actual values currently displayed on your watch.
6. Pairing only authenticates the computer; it does not create the install
   connection. Return to the watch's main **Wireless debugging** screen and
   read its separate IP address and port. Connect using that current address:

    ```powershell
    $debugAddress = Read-Host "Enter the IP:port on the main Wireless debugging screen"
    & $adb connect $debugAddress
    & $adb devices -l
    ```

   The watch should appear with status `device`. Use the main-screen debug port
   here—not the pairing port. IP addresses and ports can change after wireless
   debugging is restarted or the watch reconnects.
7. The next time you install or update the watch app, run
   `%USERPROFILE%\PitchControl\APKs\PitchControl-WearOS-Install.cmd`. Choose
   option 1 to use the saved watch IP or option 2 to change and save it, then
   enter only the current port from the watch's main **Wireless debugging**
   screen. The IP is saved in
   `%LOCALAPPDATA%\PitchControl\wear-watch-ip.txt`; the initial default is
   `192.168.182.227`. The helper starts ADB before pairing or connecting,
   checks that ADB sees the watch, and installs the central Wear APK with
   `adb install -r` so its existing data remains. If the first connection
   attempt fails, it restarts ADB and retries:

    ```powershell
    & "$env:USERPROFILE\PitchControl\APKs\PitchControl-WearOS-Install.cmd"
    ```

8. Open Pitch Control on the phone, select the team and match, set the lineup,
   and start the match. Open Pitch Control on the watch and use **Choose a
   match** to select the match there too.

When only the main Wireless debugging port changes, choose option 1 and enter
the new address; you normally do not need to pair again. Choose option 2 only
if the watch no longer trusts this computer: it asks for the temporary address
and code from **Pair new device**, then asks for the separate main-screen debug
address before installing. The pairing port is not the install port.

If `adb pair` succeeds but `adb devices` is empty, pairing worked: run
`adb connect` with the current IP and port from the main Wireless debugging
screen. If `adb connect` fails, recheck that the watch still shows Wireless
debugging as enabled and use the current port; do not reuse an old port. If
there is a `protocol fault`, toggle Wireless debugging off and on, restart ADB
with `& $adb kill-server` and `& $adb start-server`, then pair again with fresh
values. A successful `Test-NetConnection` alone does not prove that the port is
the watch's current ADB debug port. If the devices are on a shared network,
client isolation may be the cause; use a personal hotspot instead.

Wireless ADB uses an authenticated pairing step and is for installation and
debugging. Turn Wireless debugging off after sideloading. Normal watch-to-phone
event sync uses the Wear OS Data Layer over supported local transports; it does
not require ADB, a public server, or internet access.

## During a match

- The default **One Screen** round layout shows the selected match, both scores,
  period, clock, and event buttons for both teams without scrolling. Choose
  **Scrollable** in Pitch Control's Wear OS layout editor to restore the
  scrollable controls and access watch-button mapping from the watch.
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
- **Map watch buttons** lets you assign Wear OS-exposed multifunction buttons
  to choose a match, pause/resume the clock, or open a goal, shot, save, tackle,
  or card workflow. The workflow still requires its normal selections before
  saving; a button press does not silently log an event. Only buttons Wear OS
  exposes to apps are listed. Assignments work while Pitch Control is in the
  foreground and cannot override system Power, Home, or Back buttons.

The phone app imports the events into its regular match log. A saved shot and
the opposing goalkeeper's save are paired; a goal also counts as a shot. If an
event is waiting, the watch shows how many events are queued locally. They sync
when the watch and phone reconnect. Open Pitch Control on the phone to apply
queued events to the match log. Once imported, events are part of the match and
are included in Pitch Control's normal full backup. The watch's not-yet-synced
queue is not part of that phone backup, so wait for its queued count to reach
zero before uninstalling or resetting the watch. The phone acknowledges an
event to the watch only after the updated match data has been written to local
storage; if that write fails, the event remains queued for another attempt.

To pause automatic phone-side importing, open **Settings → Data → Data &
backups** and enable **Pause Automatic Event Import**. New watch events remain
queued and are not removed. Match context can still be sent to the watch. Turn
the switch off to resume importing the queued events.

## Moving or updating the apps

Keep the phone and watch apps on the same build version and signing key. Install
updates with `adb install -r` so the existing app data remains. Do not uninstall
the watch app while its pending-event count is above zero; uninstalling deletes
the watch's local queue.

Build both APKs from the same ZIP using `build-android-apk.cmd`. They are copied
to `%USERPROFILE%\PitchControl\APKs` by default, not into each `PC#` project
folder. The shared folder also contains the Wear OS install command. The
detailed Windows/JDK/SDK troubleshooting is in [`ANDROID_BUILD.md`](./ANDROID_BUILD.md) and the project-level
[`Windows APK guide`](../../docs/windows-pitch-control-apk-guide.html).

The phone and watch each choose a match from the synced match list. If a match
is missing on the watch, open the phone app, make sure its data is loaded, then
reopen or refresh the watch app. Open the phone app after a queued event needs
to be imported into the match log.
