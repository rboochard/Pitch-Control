# Pitch Control UI Pattern Guide

Use these names when asking to reuse or adjust a screen pattern. The pattern ID is a stable shorthand; the component and `testID` references identify the current implementation.

## How To Request A Pattern

Use this format:

> Apply **PC-03 Disclosure Row** from **Lineup → Formation** to **Stats → Filters**. Keep the current behavior and use the Stats test IDs.

You can also ask to compare two patterns:

> Make **Stats → Scope** match **PC-02 Page Toolbar** from **Roster → Search / Sort / Display**.

`testID` values are code and accessibility anchors, not text shown in the app. When adding a new interactive element, give it a stable, descriptive `testID` using the page and purpose, such as `stats-filter-season`.

## Pattern Catalog

| ID | Pattern | What It Looks Like / Does | Current Reference |
|---|---|---|---|
| **PC-01** | Screen Header | Small app name, large page title, optional context subtitle, and a right-side action. Put a page-specific help `?` inline beside its title instead of giving it a separate row. Keep title and settings placement consistent across pages. | `components/ScreenHeader.tsx`; used by Roster, Stats, Teams, and Lineup |
| **PC-02** | Page Toolbar | One horizontal row of equally sized compact controls. Each has a left icon, a short label, and a right chevron. Show the selected choice inside its expanded panel rather than adding a second label line when the page needs denser controls. Open the panel directly below the toolbar, before context selectors or content. | Roster → Search / Sort / Display (`roster-search-toggle`, `roster-sort-toggle`, `roster-display-toggle`); Stats → Report / View / Filters (`stats-controls`, `stats-menu-scope`, `stats-menu-view`, `stats-menu-filters`) |
| **PC-03** | Disclosure Row | A bordered row with a 12px horizontal and 6px vertical inset, the setting name on the left, current value on the right, and a small up/down chevron. Tapping opens only that setting’s choices below it. | Lineup → Formation (`formation-base-toggle`, `formation-variation-toggle`); Roster → Display (`roster-display-section-*`); Stats → Context (`stats-context-*`) and Filters (`stats-filter-*`) |
| **PC-04** | Choice Chip | Compact selection button. For ordinary touch-choice groups, use a 38px base minimum height and 6px gaps, with equal-width options when the choices share a row. The global button-spacing preference may reduce the rendered height. Selected choices use the theme primary color; unselected choices use the shared secondary control surface with a visible outline. Keep dense filters, multi-line records, and richer cards purpose-sized rather than forcing this baseline onto them. | Shared `submenuChoicePalette()`; examples include `formation-family-*`, `tactic-attack-*`, `roster-rating-visibility-*`, and `stats-scope-*` |
| **PC-05** | Control Panel | Bordered card surface for dense, multi-group settings where an inner panel keeps related controls together. Avoid using it behind simple toolbar choices. | Settings categories; dense content groups |
| **PC-06** | Context Selector | Compact team, season, or match selector that shows the current choice and expands only when changed. Keep the selected context visible near the page title or relevant report. | `components/TeamContextSwitcher.tsx`; match selector on Game Day |
| **PC-07** | Header Action | The primary Add action belongs in the page header, beside Settings when both are present. Use the same button sizing, text style, and spacing across Add Team, Add Player, and Add Match. | `components/ScreenHeader.tsx` consumers |
| **PC-08** | Content Card | A grouped content surface with a subtle border and readable inset. Compact mode may trim generous padding, but preserves 12px horizontal and 8px vertical insets when those were the original values. | Roster player cards, match panels, Settings sections, and Stats report cards |
| **PC-09** | Stat List Row | Stat name aligned left and value aligned right, inside a collapsible category when grouping is useful. | Stats → Totals; list IDs are supplied by the report, with `-group-*` and `-group-toggle-*` suffixes |
| **PC-10** | Bottom Navigation | Persistent primary destinations with consistent icon, label, selected color, and safe-area spacing. | Expo Router tab layout |
| **PC-11** | Subsection Header | Bold Inter heading at the 18px section size on a subtle theme-colored surface with 14px horizontal and 8px vertical insets; may include a chevron when it expands a group. | `components/SubsectionHeader.tsx`; Stats → Scoring / Passing / Defense / Goalkeeping / Playing Time; Lineup → attacking and defensive tactical groups (`lineup-tactic-*-heading`) |
| **PC-12** | Centered Popout | A dimmed overlay with a compact, rounded dialog centered vertically and horizontally. Use a fade transition; reserve bottom-up motion for genuine full-screen navigation or OS-native controls. | Team selector (`components/TeamContextSwitcher.tsx`); roster/player chooser (`app/(tabs)/index.tsx`) |
| **PC-13** | Expanded Menu Section | Toolbar choices expand directly on the page background and span the same width as their toolbar. Keep the choices' normal selected/unselected colors, then use a subtle bottom divider to mark the end. When an expanded area has its own subsections, use shorter internal dividers and the shared left-aligned section-heading style. Preserve distinct inner cards when they represent selectable records or dense data groups. | `components/ExpandedMenuContent.tsx`; Lineup, Match, Roster, Stats (including Filters), and Teams (including Settings) |

## Type And Color Roles

### Surface hierarchy

- **Page:** use `colors.background`.
- **Top-level content card:** use `contentCardPalette(colors)` (`colors.card` fill with the normal border).
- **Nested, non-interactive content:** use `insetSurfacePalette(colors)` (`colors.background` fill with no visible second outline).
- **Interactive controls:** keep their semantic control palette (`submenuTogglePalette()`, `submenuChoicePalette()`, or `selectableCardPalette()`); do not style them as content surfaces.
- Preserve borders where they communicate a real boundary, selected state, warning, or action. Use spacing and dividers—not another outlined card—to separate sibling content inside a card.
- **Simple expanded toolbar choices:** use PC-13 on the page background; do not add a filled outer panel. Keep semantic control fills and meaningful inner cards.

The shared helpers live in `components/surfacePalette.ts`. Use them when adding or restyling nested content so future pages keep the same hierarchy.

Use the shared `TEXT_SIZE` roles rather than choosing a nearby one-off size:

| Role | Size |
|---|---:|
| Page title | 26px |
| Dialog or sheet title | 20px |
| Section heading | 18px |
| Nested section heading | 16px |
| Body text | 14px |
| Button label | 13px |
| Supporting text | 12px |
| Caption | 11px |

Use the system font for ordinary app text. PC-11 deliberately uses bold Inter as its section-heading accent. Keep very small pitch/player labels and large score, clock, and rating values as purpose-specific exceptions.

Use semantic colors from `useColors()`. On light themes, muted text must reach at least 4.5:1 contrast against the surfaces where it appears. Rating gradients and team kit colors are separate semantic colors and should not be replaced with the app accent.

For nested surfaces, use `card` for the outer content card and `background` for inset non-interactive stat rows or subgroups. Choice chips use the shared `secondary` control surface when unselected and the filled `primary` surface when selected. Option cards use the soft primary fill and primary outline when selected via `selectableCardPalette()`. Avoid border-only selection for these controls.

`nestedSubmenuChoicePalette()` remains available for explicit nested selectors and uses the same secondary/primary choice colors. Nested disclosures keep the standard toggle fill and outline so their expanded state matches the page toolbars.

## Shared Rules

- Get colors from `useColors()`; do not hard-code a theme color into a control.
- Use `submenuChoicePalette()` for selected and unselected choices.
- Button shape, surface texture, and outline are independent global theme preferences; shared `AppPressable` applies them consistently, and raised gloss uses a theme-colored surface with a translucent highlight rather than a separate palette.
- Use the type roles above with `TEXT_SIZE` and `TEXT_WEIGHT`; use the existing app text components.
- Use the reusable `SubsectionHeader` for PC-11 rather than styling section titles separately.
- Use PC-12 for app popouts; center the dialog, round all corners, and avoid bottom-sheet handles.
- Use `useSquadButtonSpacing()` for compact-button insets and `useCompactCardStyle()` for content-card density.
- Keep the vertical gap between major page sections at the shared 12px `SCREEN_STACK_GAP`; tune spacing inside a section rather than adding local margins that change the page rhythm.
- Use the same `chevron-up` / `chevron-down` disclosure behavior. Expose expanded or selected state to accessibility APIs.
- For Stats Player Summary, keep stat categories in one compact horizontal row and put venue, appearance, and player-inclusion choices inside the Filters panel.
- Use **PC-11** for named content groups; reserve compact disclosure-row typography for settings controls.
- Preserve each page’s behavior and data. Reuse the pattern’s appearance and interaction, not its unrelated business logic.
- Prefer a single disclosure level. Avoid placing a second expandable menu inside an already expanded menu unless the content requires it.

## When Adding A New Pattern

Add a new `PC-##` entry only when the interface needs a genuinely different reusable setup. Include its name, purpose, component reference, and at least one stable `testID`. Update this guide instead of creating a page-specific duplicate style.
