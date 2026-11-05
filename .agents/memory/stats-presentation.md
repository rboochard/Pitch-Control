---
name: Stats presentation
description: User preferences for Stats navigation, terminology, and layout.
---

Use title case for screen and section headers. Present total stats in compact category groups, with the stat name on the left and value on the right. Keep category headers distinct in the shared type scale; PC-11 uses the approved 18px section-heading size. Keep stat groups in one column on phones and use two columns only on wide screens. Team and Club reports include a Player Summary table with Summary, Defense, Offense, Passing, GK, and All Stats categories. Put those choices in a collapsed Category dropdown inside the Player Summary card, directly above the table, using compact labels (Summary, Def., Off., Pass, GK, All). The top View control should show “Player Summary,” not the selected table category. Keep the report name “Player Summary” distinct from the “Summary” category. Support Overall/Home/Away, Minimum Appearances, and player inclusion filters inside Filters. Label the inclusion toggle “Include zero-stat players” consistently in both states. Do not show xG until shot-quality data is recorded.

Use **Level**, **View**, and **Filters** as the three Stats controls. For Team, View offers Player Summary, Total, and By Player; preserve the additional By Team and By Match choices at Club level. Share the presentation icon between Stats View and Match Display, and keep the other icons purpose-matched. Put expanded menu panels immediately below the toolbar and context selectors directly below the panel. Keep selection-group labels above their choices and align choice groups consistently. Use the shared 14px choice size for selectable filter buttons. When Player or Match context selectors are expanded, wrap their options across as many rows as needed instead of requiring horizontal scrolling; they collapse after a choice. Reserve Filters for analytical filters such as position, venue, appearance count, and player inclusion. Keep the Season selector collapsed initially. Put the page-specific help `?` inline beside the Stats title. Avoid duplicate or hidden Match choices. Keep filter choices collapsed until opened, and nest stat groups inside Totals.

For shooting metrics, define accuracy as shots on target / all shots, goal conversion as goals / all shots, and goals per shot on target as goals / shots on target; a goal counts as one shot and one on-target shot. Save percentage is saves / shots on target against; use “Shots on target against,” not “Shots faced,” in user-facing labels. Match totals compare both teams in columns against shared stat rows. Derived rates belong in CSV exports; full backups preserve the source events used to calculate them.

Use the shared nested-surface and selection-color rules in `docs/ui-pattern-guide.md`. Do not restore the live Typography Review editor; for app-wide typography or color changes, audit and propose adjustments before applying them.

**Why:** The user prefers compact Stats navigation, less wasted space, comparable rate metrics, and a Player Summary table modeled on their reference image. A detached category row felt disconnected, so categories belong in a dropdown within the table card. Player and Match choice lists should use additional rows rather than sideways scrolling because their selector panels can be collapsed. The user also wants matching presentation icons across Stats and Match, readable labels, and consistent button text. xG is not currently supported by the recorded shot data.

**How to apply:** Reuse the Roster toolbar geometry, Lineup disclosure-row geometry, `SubsectionHeader`, and `submenuChoicePalette()` for Stats and future controls. Keep Level, View, Filters, and context choices collapsed by default. Preserve visible rate denominators and show a dash when there are no attempts.

**Browser-test note:** Expo icon glyphs appear in React Native Web `innerText`, so composite button text assertions should use accessibility labels or flexible text matching rather than exact string equality.

**Why:** Exact text assertions failed when Feather icons were included as private-use glyphs in the rendered button text.

**How to apply:** Prefer `aria-label` assertions for menus, and account for icon text when reading a whole button’s `innerText`.
