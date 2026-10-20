---
name: Supported platforms
description: Browser delivery now and future Android intent for Pitch Control.
---

Android is the priority platform, and Pitch Control’s core workflows must run locally without an internet connection. Keep Chrome support, too, and preserve the Expo/React Native implementation across both platforms.

**Why:** The user said Android is the priority and wants the app to run locally without requiring internet.

**How to apply:** Reuse the same app screens and on-device data model for web and Android. Do not add mandatory server or network dependencies. Any online convenience, such as loading a remote weight profile, must remain optional; file import should continue to work offline.

Wear OS companion development is deferred; keep current work focused on the main Pitch Control app.

**Why:** The user is unsure about building the watch app and asked to focus on the main app.

**How to apply:** Do not add watch-specific features unless the user brings the companion app back into scope.

Keep visible, legible text labels alongside the bottom navigation icons.

**Why:** The user initially could not read the bottom menu and later confirmed, “The label changes look good.”

**How to apply:** Preserve readable Lineup and Roster labels in both browser and future Android layouts rather than reverting to icon-only navigation.

Do not treat a workspace HTTP 200 response as proof that a preview URL works on the user's phone.

**Why:** The user could not load the Expo preview link. The standard browser development link then also failed in Android Chrome with ERR_SSL_PROTOCOL_ERROR, despite successful HTTPS responses from inside the workspace. The user confirmed that the browser preview loads with Wi-Fi off on mobile data and attributed the failure to school Wi-Fi.

**How to apply:** Obtain the current development hostname rather than guessing another domain. Distinguish workspace reachability from device TLS/public reachability. For a recurrence on school Wi-Fi, use the confirmed mobile-data workaround before changing application code. Do not promise a replacement link works based only on workspace requests.
