---
name: Expo web capability gaps
description: Native confirmation and appearance APIs behave differently in the browser preview.
---

Do not assume native Alert confirmations or Appearance overrides work in the Expo browser preview.

**Why:** The installed React Native Web implements Alert.alert as a no-op and does not provide native setColorScheme behavior, despite generic guidance describing Alert as polyfilled.

**How to apply:** Derive app colors directly from the persisted preference; guard native Appearance calls. Use an explicit browser confirmation or an in-app confirmation dialog for destructive web actions.

Do not reuse an exited animated container for the settled card, or reset a live outgoing animation before React commits its replacement. Prefer distinct keyed transition and non-animated settled containers.

**Why:** Reanimated web retained outgoing opacity after style removal, hiding a mounted replacement. Resetting shared progress in the completion callback then introduced another race: the previous profile jumped back before React committed the new profile.

**How to apply:** Leave the completed motion at its end position until its animated container unmounts. Mount the settled profile in a separate non-animated container. For pane pushes, a growing child in a clipped horizontal row physically displaces its sibling without separately timed transforms. Inspect captured frames through the handoff; DOM presence and endpoint measurements alone miss flicker.

Keep attribute rows compact, with the full name alongside narrow controls and a bounded numeric input. Allow long names to wrap rather than truncate them.

**Why:** The user repeatedly reported unreadable attribute names; the Chrome screenshot showed only their first letters. They then rejected the tall two-row layout and asked for shorter, skinnier buttons so names and controls share a row. A browser input's intrinsic width can consume a flex row even with a small minimum width.

**How to apply:** Bound numeric input widths explicitly and reserve flexible space for the name. Preserve the requested text outline and rating color scale. Do not restore the tall stacked layout.
