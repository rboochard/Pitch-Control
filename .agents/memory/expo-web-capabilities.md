---
name: Expo web capability gaps
description: Native confirmation and appearance APIs behave differently in the browser preview.
---

Do not assume native Alert confirmations or Appearance overrides work in the Expo browser preview.

**Why:** The installed React Native Web implements Alert.alert as a no-op and does not provide native setColorScheme behavior, despite generic guidance describing Alert as polyfilled.

**How to apply:** Derive app colors directly from the persisted preference; guard native Appearance calls. Use an explicit browser confirmation or an in-app confirmation dialog for destructive web actions.
