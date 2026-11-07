---
name: Wear OS wireless ADB install
description: Samsung Wear OS sideloading workflow and the distinction between wireless pairing and the active ADB debug connection.
---

On Samsung Wear OS, wireless debugging shows a temporary pairing address/code and a separate current debug address/port. `adb pair` uses the pairing address and code; after successful pairing, `adb devices` can still be empty. Run `adb connect` with the current address shown on the main Wireless debugging screen, then confirm the device appears before installing the watch APK. The ports can change, so do not reuse old addresses or the pairing port for `adb connect`. Do not first run `adb disconnect` against a device that is not connected; it can report “no such device” and abort Windows PowerShell installers before they reach `adb connect`. If the first connect fails, restart the ADB server and retry. In Windows PowerShell, ADB may write harmless startup notices to stderr; do not treat stderr alone as failure when `$ErrorActionPreference` is `Stop`—capture both streams and check the process exit code.

For network troubleshooting, keep the computer and watch on the same trusted Wi-Fi or personal hotspot. Hotel/public Wi-Fi can use client isolation. A TCP port probe alone does not confirm that the address is the watch's current ADB service. Turn Wireless debugging off after sideloading; the app's normal Wear OS Data Layer sync is separate from ADB.

**Why:** Pairing succeeded during setup, but installation still failed until the separate debug endpoint was connected. Windows PowerShell can also promote ADB's normal “daemon not running; starting now” stderr line into a terminating error, preventing the installer from reaching its prompts.

**How to apply:** In future Samsung Wear OS install guides, document `adb pair` and `adb connect` as separate commands, tell the user where to read each live address, never require a pre-connect `adb disconnect`, handle native ADB output without stopping on stderr alone, retry after restarting ADB when needed, and require `adb devices -l` to show `device` before `adb install`.
