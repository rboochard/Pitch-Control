---
name: Expanded menu surfaces
description: Shared appearance and scope for simple expanded toolbar menus.
---

Use the page-background expansion with a subtle full-width bottom divider for top toolbar menus. The outer panel spans the toolbar width, while its content uses the shared 12px horizontal inset established by the compact Roster Display menu. Use short, inset, hairline dividers for breaks between sections inside an element, with consistent left-aligned section headings. Keep selected/unselected controls on their normal theme palettes and preserve distinct surfaces for selectable records and dense content. Teams Settings groups sit directly on the page background.

Group Teams Settings by purpose: Team setup (kits and venue), Match setup (age and period length), then Player evaluation (ratings and position-fit preferences). Keep these groups on the page background and separate them with the shared inset divider rather than adding more nested cards.

Keep Team Settings helper copy brief; use the help tip for explanations that do not need to stay visible.

**Why:** The user chose page-background expansions and inset dividers because nested panels reused the same background too much; they later said Team Settings still felt fragmented and that Player Fit had too much visible text, so related controls are grouped and explanatory copy is kept out of the main flow. Player Details and its form groups remain separate.

**How to apply:** Reuse `ExpandedMenuContent` for toolbar expansions, including Filters and Team Settings. Enable its shared content inset for top-level two- and three-button page menus while keeping the outer panel and bottom divider full width. Keep Team Settings group wrappers transparent and use the shared inset divider for internal group breaks; retain fills on their actual controls and on selectable records. Keep full-width separators for dense table/list rows when they improve scanning; use inset lines for section breaks, not as a blanket replacement. Use the shared section-heading alignment/typography.

Use distinct icons for adjacent menu controls with different purposes. For disclosure controls, use the shared palette consistently: muted icon and chevron when closed, primary-colored icon when selected, and foreground-colored label.

**Why:** The user noticed duplicate Formation and Formation Fit icons and inconsistent icon color between menus; green is acceptable as the selected state.

**How to apply:** Use `submenuTogglePalette()` for icon and chevron colors instead of setting them to the label color. Choose separate semantic icons for Formation and Formation Fit.
