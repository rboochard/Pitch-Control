---
name: Typography hierarchy
description: Approved shared font sizes and weights for Pitch Control's compact controls, choices, and headings.
---

Use the shared `TEXT_ROLE_SIZE` roles across screens: 12px for compact toolbar/control labels and metadata, 14px for choices and compact card headings, 16px for subsection headings, and 18px for major section headings. Section and subsection headings use the shared Inter bold face and foreground color; keep page titles, control labels, selected-state colors, and body text as distinct roles. Use medium weight for selectable age/foot preference choices, bold for control labels and headings, and extra-bold for jersey/position markers.

**Why:** The user iteratively adjusted typography on the Team, Match, Roster, Lineup, Stats, Settings, and Suggestions screens and asked for those choices to remain consistent across the app.

**How to apply:** Use `TEXT_ROLE_SIZE`, `TEXT_ROLE_FONT_FAMILY`, and `TEXT_WEIGHT` from the shared typography constants instead of introducing page-specific numeric sizes or font faces for these roles. Keep section headings foreground-colored; selected menu controls can still use their selected-state palette. Preserve AppText scaling and other distinct hierarchy roles unless the user asks to change them.
