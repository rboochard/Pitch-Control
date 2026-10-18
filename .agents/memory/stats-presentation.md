---
name: Stats presentation
description: User preferences for headings and the Stats screen layout.
---

Use title case for screen and section headers. Present total stats in compact category groups, with the stat name on the left and its value on the right. Make stat-category headers more prominent than report section titles, using the shared PC-11 Subsection Header style. Keep the Season selector collapsed initially and expandable when the user needs to change it. Use the Roster toolbar for Scope, View, and Filters, then use Lineup-style disclosure rows and shared choice chips inside those menus. Keep filter choices collapsed until opened, and nest stat groups inside Totals. Follow `docs/ui-pattern-guide.md` for named patterns and stable references.

**Why:** the user asked for consistent header capitalization, less wasted space on Stats, grouped stat categories with prominent section headers, a minimized Season selector, and matching Roster/Lineup submenu styles. They also asked for reusable labels for identifying patterns on future screens.

**How to apply:** use the shared title-case formatter for headers; retain category grouping and aligned label/value rows in total reports. Reuse the Roster toolbar geometry, Lineup disclosure-row geometry, `SubsectionHeader`, and `submenuChoicePalette()` for Stats and future controls; keep Scope, View, and filter choices collapsed by default.
