---
name: Expanded menu surfaces
description: Shared appearance and scope for simple expanded toolbar menus.
---

Use the page-background expansion with a subtle full-width bottom divider for top toolbar menus. The outer panel spans the toolbar width, while its content uses the shared 12px horizontal inset established by the compact Roster Display menu. Use short, inset, hairline dividers for breaks between sections inside an element, with consistent left-aligned section headings. Keep selected/unselected controls on their normal theme palettes and preserve distinct surfaces for selectable records and dense content. Teams Settings groups sit directly on the page background.

For top-level page menus, start closed and keep the page's default section visible below expanded content. The Teams page's Club, Team, and Season menus are mutually exclusive; menus on other pages keep their existing independent behavior.

**Why:** The user wants the page's normal content to remain available while a menu is expanded, and expects switching among Teams' three entity menus to close the previous one.

Group Teams Settings as Team Kits, Team Venue, Match Timing (age and period length), and Player Evaluation (ratings and position-fit preferences). Make each group an independent disclosure section using the shared roster disclosure header. Start them closed, allow several to stay open, and keep expanded content on the page background with short inset dividers rather than adding nested cards.

Keep Team Settings helper copy brief; use the help tip for explanations that do not need to stay visible.

**Why:** The user chose page-background expansions and inset dividers because nested panels reused the same background too much; they later said Team Settings still felt fragmented and that Player Fit had too much visible text, so related controls are grouped and explanatory copy is kept out of the main flow. They then asked the three Team Settings groups to behave like other dropdown sections. Player Details and its form groups remain separate.

The user later asked to split Team Details into separate Team Kits and Team Venue dropdowns because the nested dropdown structure did not read clearly. Show a compact jersey preview in the collapsed Team Kits header; keep the full preview and editing controls inside the expanded section.

**How to apply:** Reuse `ExpandedMenuContent` for toolbar expansions, including Filters and Team Settings. Enable its shared content inset for top-level two- and three-button page menus while keeping the outer panel and bottom divider full width. Use `RosterDisclosureHeader` for Team Kits, Team Venue, Match Timing, and Player Evaluation as four independently toggleable groups, resetting them closed when the parent menu closes. Avoid nesting another disclosure inside Team Kits or Team Venue. Keep Team Settings group wrappers transparent and use the shared inset divider for internal group breaks; retain fills on their actual controls and on selectable records. Keep full-width separators for dense table/list rows when they improve scanning; use inset lines for section breaks, not as a blanket replacement. Use the shared section-heading alignment/typography.

On the Teams page, store one selected entity menu, close its nested Team disclosures when leaving Team, and omit the empty expanded-content wrapper when no entity menu is selected. Keep the Team Overview identity, roster, and match snapshot visible while any entity menu is selected; show coach contacts and Team settings in the selector details without repeating the team identity. On other pages, retain their existing menu behavior. Reset top-level menus to closed when a page is newly mounted.

**Why:** Teams' top controls are alternate views of one selected club, team, or season, not independent panels. The user prefers a stable overview that does not lose content when a selector changes.

Use distinct icons for adjacent menu controls with different purposes. For disclosure controls, use the shared palette consistently: muted icon and chevron when closed, primary-colored icon when selected, and foreground-colored label.

**Why:** The user noticed duplicate Formation and Formation Fit icons and inconsistent icon color between menus; green is acceptable as the selected state.

**How to apply:** Use `submenuTogglePalette()` for icon and chevron colors instead of setting them to the label color. Choose separate semantic icons for Formation and Formation Fit.

On wide Teams layouts, show Club, Team, and Season as a vertical icon rail that expands the selected item and its options; keep the team overview visible beside it.

**Why:** The user chose selection-driven expansion from a compact icon column instead of keeping all three top-level buttons full-width in a horizontal row.

**How to apply:** Use the shared progressive rail for the three mutually exclusive entity selectors and keep their detailed content inside the expanded left pane.

On Team, Roster, Lineup, Matches, Practices, and Stats, combine the current Club → Team → Season and page selection into one compact, clickable breadcrumb row. Each segment opens its corresponding existing picker. Keep the separate Stats shortcut pinned at the row's right when available. Keep this row above the panes when the left control rail is minimized; allow horizontal scrolling on narrow screens. On wide workspaces, align page-specific toolbar controls to the left rail and keep their expanded options there while the main content stays on the right.

**Why:** The user approved merging Team and page context into clickable breadcrumbs to reduce top-of-page space and make the current selection visible, while keeping the Stats shortcut separate.

**How to apply:** Reuse `TeamContextSwitcher` for the shared path; attach each page's selector action to its segment, preserve each page's menus and defaults, and keep the breadcrumb row independent of pane visibility.

On Lineup, include saved-lineup selection as the final step in the same Club → Team → Season picker flow. The Lineup breadcrumb opens that step, and Add lineup opens its creation mode there.

**Why:** The user said the separate saved-lineup menu did not feel like part of the selection process and chose one shared picker flow.

**How to apply:** Embed the existing saved-lineup manager inside the shared picker instead of opening a second modal. Preserve its load, add, rename, update, delete, and unsaved-change behavior.

Keep the older dot-and-line progress trail inside selection screens, with the selected value shown at each level instead of generic category names. Include page-specific selections such as the match, practice, Stats report, or saved lineup as the final connected step. Shorten connector lines as needed on narrow screens.

**Why:** The user preferred the original connected-dot stepper over the newer breadcrumb treatment and wanted page selections to feel like part of the same flow rather than a separate menu.

**How to apply:** Keep the page-level clickable context row and the in-picker progress trail visually distinct. Reuse the shared dot-and-line stepper for Club → Team → Season → page selection across Team, Roster, Lineup, Matches, Practices, and Stats; make each step display its selected value, mark completed/current/future steps clearly, and let the connector lines flex to fit.

Keep the page-level selector bar sized to its breadcrumb content instead of stretching across the available pane. Use a short fade with a slight vertical shift when the picker changes steps, plus restrained press feedback on selector buttons.

**Why:** The user wanted less empty space around the combined selector and asked for smoother feedback without adding unnecessary motion across the app.

**How to apply:** Let the breadcrumb row remain horizontally scrollable when its selected values exceed the viewport. Keep motion limited to the shared selector and its buttons unless the user requests broader animation.

On narrow layouts, keep top-level pane buttons on one line with the icon beside the label and a consistent trailing chevron. On wide layouts, keep a vertical icon-only rail until a menu is selected, then show its label and options.

**Why:** The user approved consistent button sizes and chevron treatment first, then chose icon-only wide rails to save space without a separate minimize button.

**How to apply:** Use `TopMenuButton` in narrow horizontal rows and the shared progressive rail in wide split layouts; preserve each page's menu choices and accessible names.

On wide Settings layouts, place the five categories in a compact vertical rail beside a controls column capped at 760px. On narrow layouts, keep category buttons in one horizontally scrollable row. Use the shared top-menu button dimensions and spacing for category buttons; keep selectable preference buttons at least 44px tall with 7px gaps.

**Why:** The user found Settings too stretched out and asked for its button sizes and spacing to match other pages.

**How to apply:** Switch to the split layout at 800px; use the shared 44px control height, 11px radius, and 7px gap while preserving global button-spacing adjustments.

In Settings, keep explanatory text concise in the default view and move longer background details into the existing help tooltips. Keep important consequences visible in confirmation steps.

**Why:** The user asked to reduce text in Settings and put the longer explanations behind tooltips.

**How to apply:** Use the help icon for static descriptions; do not hide replacement, backup, or other safety-critical consequences from the action confirmation.

On wide Matches layouts, place the team and match selectors together in one compact row above the panes so match controls start higher. Keep both selectors visible when the control pane is minimized.

**Why:** The separate match-selector row left unused vertical space above the event workspace, especially on tablet screens.

**How to apply:** Use the compact inline TeamContextSwitcher variant only on wide Matches layouts; preserve the stacked selector order on narrow screens.

On wide split layouts, start the left controls as a 44px vertical icon rail. Selecting a menu expands that rail to show its label and options while the main pane shifts right; selecting it again collapses back to icons and lets the main pane fill the space. Place options in the adjacent column directly below the selected label, keep the icon rail visible, and scroll long option lists within that column instead of moving them to the bottom or using the full pane. Do not add a separate minimize handle. Keep the existing horizontal menus on narrow layouts.

**Why:** The user wants the menu button itself to control expansion, without a separate handle or divider, and wants the behavior consistent across Team, Roster, Matches, Lineup, Practices, and Stats.

**How to apply:** Use the shared animated control-pane wrapper and progressive icon rail on Team, Roster, Matches, Lineup, Practices, and Stats. Keep each page's own menu choices and options; render every expanded menu in the shared adjacent options column, bound its height to the visible area, and preserve descriptive accessibility labels for icon-only buttons. When switching between two open menus, fade and slightly slide the new content while animating its alignment to the selected icon; keep the existing width expansion animation for first open.

On Matches, opening the Lineup menu only reveals the inline Lineup controls. Open the saved-starting-lineup picker only after an explicit tap on its selector or a required-lineup action, never just because the menu was expanded.

**Why:** The user confirmed that expanding a menu should not unexpectedly launch a second picker; the menu should reveal its options first.

**How to apply:** Keep the incomplete-lineup warning visible in the page, retain its explicit Choose lineup action, and let the inline starting-lineup selector open the picker on demand.

When moving sibling options into the rail panel, remove them from the original child tree and assign each moved top-level option a unique key. Nested `Children.toArray` calls can generate identical keys such as `.1` when separate fragments are flattened together.

**Why:** The user encountered React's duplicate-child-key warning when opening Team submenus; the same warning can cause items to appear twice or disappear.

**How to apply:** Re-key each option once when collecting it for the shared panel, render that collected copy only in the panel, and keep a browser assertion against duplicate-key warnings when opening menus.

For the “Choose a page” hub, use a prominent panel with section labels, a centered two-column grid in wide landscape, and a single column in narrow or portrait layouts. Preserve the existing destination order and selected-page styling.

**Why:** The user wanted global page selection to feel like a primary part of the app rather than a small popup.

**How to apply:** Group Matches & Practices, Team pages, and Planning without changing the underlying route order. Use a stronger title/subtitle and larger touch targets; switch to one column on portrait/narrow screens.
