---
name: Supported platforms
description: Browser delivery now and future Android intent for Pitch Control.
---

Pitch Control should run directly in Chrome without requiring Expo Go. Preserve the Expo/React Native implementation for a future Android app rather than replacing it with a browser-only implementation.

**Why:** The user approved adding browser support and said, “Id like to make it an android app eventually.”

**How to apply:** Reuse the same app screens and state for web and native builds. Keep browser-specific capabilities behind platform checks, and do not remove Android compatibility while improving browser delivery.

Keep visible, legible text labels alongside the bottom navigation icons.

**Why:** The user initially could not read the bottom menu and later confirmed, “The label changes look good.”

**How to apply:** Preserve readable Lineup and Roster labels in both browser and future Android layouts rather than reverting to icon-only navigation.

Do not treat a workspace HTTP 200 response as proof that a preview URL works on the user's phone.

**Why:** The user could not load the Expo preview link. The standard browser development link then also failed in Android Chrome with ERR_SSL_PROTOCOL_ERROR, despite successful HTTPS responses from inside the workspace. The user confirmed that the browser preview loads with Wi-Fi off on mobile data and attributed the failure to school Wi-Fi.

**How to apply:** Obtain the current development hostname rather than guessing another domain. Distinguish workspace reachability from device TLS/public reachability. For a recurrence on school Wi-Fi, use the confirmed mobile-data workaround before changing application code. Do not promise a replacement link works based only on workspace requests.
