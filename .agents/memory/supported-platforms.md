---
name: Supported platforms
description: Browser delivery now and future Android intent for Pitch Control.
---

Pitch Control should run directly in Chrome without requiring Expo Go. Preserve the Expo/React Native implementation for a future Android app rather than replacing it with a browser-only implementation.

**Why:** The user approved adding browser support and said, “Id like to make it an android app eventually.”

**How to apply:** Reuse the same app screens and state for web and native builds. Keep browser-specific capabilities behind platform checks, and do not remove Android compatibility while improving browser delivery.

For browser testing, share the standard project development URL, not the Expo-specific preview URL.

**Why:** The user reported that the Expo-specific link would not load on their device. The browser app and its JavaScript were verified at the standard development hostname, while mobile artifact presentation continued linking to the Expo hostname.

**How to apply:** Obtain the current browser development hostname from the workspace environment and verify it before sharing. Do not assume presenting the mobile artifact gives the user a usable browser testing link.
