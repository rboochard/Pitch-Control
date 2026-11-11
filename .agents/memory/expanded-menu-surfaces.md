---
name: Expanded menu surfaces
description: Shared appearance and scope for simple expanded toolbar menus.
---

Use the page-background expansion with a subtle bottom divider for the top toolbar menus on Lineup; Match Lineup, Events, and Display; Roster Sort and Display; Stats Scope, View, and Filters; and Teams Season, Club, and Settings. Expanded sections span the same width as their toolbar; avoid extra horizontal insets that make some sections look narrower. Within a multi-section expansion, use shorter inset dividers and consistent left-aligned section headings. Keep selected/unselected controls on their normal theme palettes. Preserve distinct inner surfaces for selectable records and dense content.

**Why:** The user chose this treatment because nested panels reuse the same background too much, then asked to include Stats Filters and Team Settings after noticing those were left out. They also found full-width internal dividers and inconsistent Match Display headings confusing. Player Details and its form groups remain separate.

**How to apply:** Reuse `ExpandedMenuContent` for toolbar expansions, including Filters and Team Settings. Remove only the outer filled panel; keep meaningful inner setting cards, forms, and record cards distinct. Give internal separators less visual weight and use shared section-heading alignment/typography.
