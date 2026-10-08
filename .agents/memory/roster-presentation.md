---
name: Roster presentation
description: Requirements for compact roster player rows and display preferences.
---

Roster rows show one display name, preferring nickname and falling back to first name. Keep jersey number and name prominent; show attribute-group ratings as compact badges. Let the coach choose visibility for jersey number, overall rating, position, and each attribute group. Retain both first name and nickname in the expanded player details.

Keep each rating-group label on a neutral surface with foreground text; color only the numeric rating box. Keep all six rating groups on one row and use consistent black number text on sufficiently light red-orange-yellow-green fills.

**Why:** The user wants compact rows with controllable details, reported that light-mode group names were unreadable and the rating colors looked too dark, and explicitly rejected mixed number-text colors and wrapped rating groups.

**How to apply:** Keep roster view preferences saved on the device and consistent across teams, without changing player records or lineups; preserve the neutral label, single-row group layout, and separately colored rating-box treatment.

Keep cards and button-like controls throughout the app vertically compact by trimming excess padding without reducing text sizes or shrinking important touch targets. Button spacing should scale with the selected text size; Compact removes whitespace around the text rather than shrinking the text.

**Why:** The user asked to reduce empty space at the top and bottom of roster cards while keeping text size unchanged, then asked to apply the same treatment to buttons across the app. They clarified that button size should scale with text and Compact should remove space between the text and box.

**How to apply:** Adjust container spacing first; preserve readable text and a usable touch area, especially for primary actions. Scale button dimensions with typography and use Compact to remove padding, not to reduce font size.
