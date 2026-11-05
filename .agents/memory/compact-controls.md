---
name: Compact controls
description: User intent for reducing whitespace in labeled buttons and input boxes without shrinking their text.
---

Keep three independent controls: Text size changes typography; Button size changes whitespace only; Interface scale changes typography, control/card dimensions, icons, and player markers throughout the app. Compact is tighter than the former Compact; Standard matches the former Compact; Spacious matches the former Standard. Compact must not make existing card insets feel cramped: preserve up to 12px horizontally and 8px vertically when the base inset allows it. Preserve usable tap dimensions and keep the settings preview responsive.

**Why:** The user wants smaller buttons without shrinking text and asked to shift the size presets down. They chose a separate app-wide scale, and confirmed Compact should affect content cards. Repeated feedback shows aggressive padding reduction makes box headers and card content feel cramped.

**How to apply:** Route shared controls, text, icons, player markers, and summary-card containers through the relevant independent preference. For compact card styles, trim only generous padding and retain readable horizontal/vertical insets; do not apply the card floor to small chips or custom dense tables. Preserve a usable press area and leading-icon inset. Keep roster player cards away from the outer edges with ratings on or off. Do not let Button size change text or pitch proportions.

For icon-led toolbar controls, keep a small visible gap between the icon and label rather than placing them flush together.

**Why:** The user repeatedly found zero-gap icon-label pairs too tight and wants toolbar spacing to remain consistent.

**How to apply:** Use a small consistent gap (currently 6px) across the Stats, Roster, Lineup, Suggestions, and Matches toolbar controls.

Keep the Stats player/match selector section evenly spaced from both the toolbar above and results below; avoid negative-margin adjustments that make spacing change when a selector expands.

**Why:** The user repeatedly noticed uneven Stats spacing around the player selector, including when it is expanded.

**How to apply:** Preserve the same 15px separation above and below the context selector group; keep spacing between selector rows independently compact.

For shared layout, use a simple 4/8/12/16/24px spacing scale: 16px between major page sections, 12px for standard Settings groups and standard card insets, and 8px minimum vertical inset inside ordinary content cards. Keep primary controls at 44px and secondary disclosure rows at 40px. Remove additive local margins when the parent already provides section spacing.

**Why:** The user approved a targeted spacing cleanup after repeated cross-screen inconsistencies; they want a consistent baseline without making dense data views or match controls wasteful.

**How to apply:** Preserve intentional exceptions such as compact roster rows, horizontally scrolling stat tables, and compact scoreboards. Prefer tokens over one-off gaps, and inspect both expanded and collapsed states before changing surrounding margins.

Button shape, surface texture, and outline are independent app-wide Theme settings. Default shape to each control's existing design; only standardize corners when the user selects Rounded, Pill, or Angular.

**Why:** The user wants the glossy raised-button look to be configurable as part of the theme, but broad default shape changes could disrupt existing layouts.

**How to apply:** Keep color theme, shape, texture, and outline composable and exportable. The Bubble texture should use theme-colored surfaces with a translucent upper sheen and raised lower edge; do not replace the user's theme palette with a separate blue button skin.
