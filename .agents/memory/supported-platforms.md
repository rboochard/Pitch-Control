---
name: Supported platforms
description: Browser delivery now and future Android intent for Pitch Control.
---

Pitch Control should run directly in Chrome without requiring Expo Go. Preserve the Expo/React Native implementation for a future Android app rather than replacing it with a browser-only implementation.

**Why:** The user approved adding browser support and said, “Id like to make it an android app eventually.”

**How to apply:** Reuse the same app screens and state for web and native builds. Keep browser-specific capabilities behind platform checks, and do not remove Android compatibility while improving browser delivery.
