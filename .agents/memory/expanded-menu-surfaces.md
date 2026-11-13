---
name: Expanded menu surfaces
description: Shared appearance and scope for simple expanded toolbar menus.
---

Use the page-background expansion with a subtle full-width bottom divider for the top toolbar menus on Lineup; Match Lineup, Events, and Display; Roster Sort and Display; Stats Scope, View, and Filters; and Teams Club & Season and Settings. Expanded sections span the same width as their toolbar; avoid extra horizontal insets that make some sections look narrower. Use short, inset, hairline dividers for breaks between sections inside an element, with consistent left-aligned section headings. Keep selected/unselected controls on their normal theme palettes and preserve distinct surfaces for selectable records and dense content. Teams Settings groups sit directly on the page background.

**Why:** The user chose this treatment because nested panels reuse the same background too much, then asked to include Stats Filters and Team Settings after noticing those were left out. They also found full-width internal dividers and inconsistent Match Display headings confusing. Player Details and its form groups remain separate.

**How to apply:** Reuse `ExpandedMenuContent` for toolbar expansions, including Filters and Team Settings. Keep Team Settings group wrappers transparent and use the shared inset divider for internal group breaks; retain fills on their actual controls and on selectable records. Keep full-width separators for dense table/list rows when they improve scanning; use inset lines for section breaks, not as a blanket replacement. Use the shared section-heading alignment/typography.
