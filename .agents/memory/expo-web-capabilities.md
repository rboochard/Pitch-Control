---
name: Expo web capability gaps
description: Native confirmation and appearance APIs behave differently in the browser preview.
---

Do not assume native Alert confirmations or Appearance overrides work in the Expo browser preview.

**Why:** The installed React Native Web implements Alert.alert as a no-op and does not provide native setColorScheme behavior, despite generic guidance describing Alert as polyfilled.

**How to apply:** Derive app colors directly from the persisted preference; guard native Appearance calls. Use an explicit browser confirmation or an in-app confirmation dialog for destructive web actions.

Explicitly reset animated opacity and transforms when a transition container returns to its settled state; removing an animated style alone does not reliably clear it on web.

**Why:** The roster replacement card inherited the outgoing card's invisible styling after an exit animation, so users saw a flash followed by an empty pane despite the new content being mounted.

**How to apply:** Keep the animated style attached and restore its shared values at completion. Check computed opacity and transforms after completion, not just DOM presence.

Keep attribute rows compact, with the full name alongside narrow controls and a bounded numeric input. Allow long names to wrap rather than truncate them.

**Why:** The user repeatedly reported unreadable attribute names; the Chrome screenshot showed only their first letters. They then rejected the tall two-row layout and asked for shorter, skinnier buttons so names and controls share a row. A browser input's intrinsic width can consume a flex row even with a small minimum width.

**How to apply:** Bound numeric input widths explicitly and reserve flexible space for the name. Preserve the requested text outline and rating color scale. Do not restore the tall stacked layout.
