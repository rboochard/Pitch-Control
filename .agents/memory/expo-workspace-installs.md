---
name: Expo installs in this monorepo
description: Where to install Expo packages in the pnpm workspace without changing the root package.
---

**Rule:** Install Expo modules through the Expo CLI scoped to the target artifact, so versions match that artifact's Expo SDK and dependencies land in its package manifest.

**Why:** Replit's generic Node package installer attempted to add Expo modules to the monorepo root and pnpm rejected it because the root is not the intended package.

**How to apply:** Use `pnpm --filter @workspace/<artifact> exec expo install <packages>` for native Expo modules, then restart that artifact's workflow once.