---
name: Stats presentation
description: User preferences for headings and the Stats screen layout.
---

Use title case for screen and section headers. Present total stats in compact category groups, with the stat name on the left and its value on the right. Keep stat-category headers visibly distinct but within a clear descending type scale; the current 18px PC-11 size is under review and should not be copied app-wide yet. The Pitch Control eyebrow, page title, team name, and Add-button label are the user's preferred reference sizes. Use `docs/stats-typography-lab.html` to compare Stats elements at Small / Standard / Large; matching numeric Type IDs link size, weight, and font family. Keep the Season selector collapsed initially and expandable when the user needs to change it. Use the Roster toolbar for Scope, View, and Filters, then use Lineup-style disclosure rows and shared choice chips inside those menus. Keep filter choices collapsed until opened, and nest stat groups inside Totals. Follow `docs/ui-pattern-guide.md` for named patterns and stable references.

**Why:** the user asked for consistent header capitalization, less wasted space on Stats, grouped stat categories with prominent section headers, a minimized Season selector, and matching Roster/Lineup submenu styles. They also asked for reusable labels for identifying patterns on future screens, a descending type hierarchy based on existing text sizes, and numeric IDs to link elements that should share a type style.

**How to apply:** use the shared title-case formatter for headers; retain category grouping and aligned label/value rows in total reports. Reuse the Roster toolbar geometry, Lineup disclosure-row geometry, `SubsectionHeader`, and `submenuChoicePalette()` for Stats and future controls; keep Scope, View, and filter choices collapsed by default. Use the Typography Lab's exported CSV to confirm the Stats type scale before applying it to other screens.
