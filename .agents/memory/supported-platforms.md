---
name: Supported platforms
description: Browser delivery now and future Android intent for Pitch Control.
---

Pitch Control should run directly in Chrome without requiring Expo Go. Preserve the Expo/React Native implementation for a future Android app rather than replacing it with a browser-only implementation.

**Why:** The user approved adding browser support and said, “Id like to make it an android app eventually.”

**How to apply:** Reuse the same app screens and state for web and native builds. Keep browser-specific capabilities behind platform checks, and do not remove Android compatibility while improving browser delivery.

Do not treat a workspace HTTP 200 response as proof that a preview URL works on the user's phone.

**Why:** The user could not load the Expo preview link. The standard browser development link then also failed in Android Chrome with ERR_SSL_PROTOCOL_ERROR, despite successful HTTPS responses from inside the workspace.

**How to apply:** Obtain the current development hostname rather than guessing another domain. Distinguish workspace reachability from device TLS/public reachability. Diagnose the HTTPS/preview connection before changing application code, and do not promise a replacement link works based only on workspace requests.
