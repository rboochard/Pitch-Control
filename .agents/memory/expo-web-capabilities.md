---
name: Expo web capability gaps
description: Native confirmation and appearance APIs behave differently in the browser preview.
---

Do not assume native Alert confirmations or Appearance overrides work in the Expo browser preview.

**Why:** The installed React Native Web implements Alert.alert as a no-op and does not provide native setColorScheme behavior, despite generic guidance describing Alert as polyfilled.

**How to apply:** Derive app colors directly from the persisted preference; guard native Appearance calls. Use an explicit browser confirmation or an in-app confirmation dialog for destructive web actions.

Keep attribute names fully readable at phone widths. Do not let numeric inputs and adjustment buttons compete with the attribute name for horizontal space.

**Why:** The user repeatedly reported unreadable attribute names; the Chrome screenshot showed only their first letters. A browser text input's intrinsic width can consume a flex row even when only a small minimum width is specified.

**How to apply:** Bound numeric input widths explicitly, place full names on their own line above controls, and allow long names to wrap. Preserve the requested text outline and rating color scale.
