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

Keep the header-to-team-selector gap compact and consistent across main screens, at about 60% of the former spacing. Preserve the shared selector's size and shape, then keep about 12px between the selector/toolbar and the first content section and tighten repeated rows to roughly 7–9px. Do not force every gap to the same size. Keep primary controls at 44px and secondary disclosure rows near 38px.

**Why:** The user wants the page header and first selector closer together, while keeping the team selector styled consistently with the other screens and preserving a little more space before the main content.

**How to apply:** Use one shared header/context grouping for the compact top gap; keep the next content separation and denser internal gaps independent. Avoid additive local margins when a parent already supplies them. Preserve intentional exceptions such as compact roster rows, horizontally scrolling stat tables, and compact scoreboards. Inspect expanded and collapsed states.

Do not wrap `AppPressable` styles in `useCompactCardStyle`; `AppPressable` already applies interface scaling and button-spacing adjustments. Use `useCompactCardStyle` on non-interactive containers, and inset outlined pressables inside clipping parents.

**Why:** Applying both helpers shrinks radii, margins, and control spacing twice, which can clip outlines at reduced interface scales.

**How to apply:** Before scaling a pressable, check whether its shared component already scales layout metrics. At 90%, verify border radii and outlines against the parent clipping radius.

For toolbar dropdowns, center the icon-and-label pair in the available area before the trailing chevron.

**Why:** Centering the icon, label, and chevron as one row makes the visible label pair appear left-shifted. A shared child component can also hide its text from `AppPressable` and prevent button-size adjustments.

**How to apply:** Keep the label as an `AppText` descendant in each `AppPressable`, and reserve only the trailing chevron's width on the right. This lets button-size presets continue to adjust padding and height.

Button shape, surface texture, and outline are independent app-wide Theme settings. Default shape to each control's existing design; only standardize corners when the user selects Rounded, Pill, or Angular.

**Why:** The user wants the glossy raised-button look to be configurable as part of the theme, but broad default shape changes could disrupt existing layouts.

**How to apply:** Keep color theme, shape, texture, and outline composable and exportable. The Bubble texture should use theme-colored surfaces with a translucent upper sheen and raised lower edge; do not replace the user's theme palette with a separate blue button skin.

Team and Lineups triggers should follow the Match picker pattern: left-aligned icon and title/summary, with a trailing chevron. Opening them should show a separate modal picker rather than expanding inline; do not center these triggers.

**Why:** The user prefers the Match menu’s separate picker window with clear choices and actions, and explicitly rejected centered Team and Lineups triggers.

**How to apply:** Keep the trigger content left-aligned and the chevron trailing. In picker sheets, use the Match event-button surface colors for unselected choices; show the selected choice with the brighter primary-soft fill, primary outline, and check-circle. Keep close, manage/edit, and selection actions inside the sheet.

The Teams page's third menu is Club & team identity, not a duplicate Roster menu. Edit those shared identities without reassigning a season roster.

**Why:** The user said a Roster menu duplicates the dedicated Roster page and chose Club and team identity for the third menu.

**How to apply:** Keep Club/team identity editing separate from Season editing. Update the existing club and team records so all related seasons keep their links.
