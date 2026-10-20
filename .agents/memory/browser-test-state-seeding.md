---
name: Browser test state seeding
description: Avoid persistence races when browser tests modify local app data before navigation.
---

For browser tests that reload the app, seed modified localStorage through a new-document script after registering the base fixture, rather than editing storage immediately before navigation.

**Why:** The mounted app may persist its in-memory state during unload and overwrite direct localStorage edits.

**How to apply:** When a test needs preloaded state on a route after navigation, have the target document restore the intended fixture before the app reads storage.
