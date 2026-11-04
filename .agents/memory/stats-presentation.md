---
name: Stats presentation
description: User preferences for Stats navigation, terminology, and layout.
---

Use title case for screen and section headers. Present total stats in compact category groups, with the stat name on the left and value on the right. Keep category headers distinct in the shared type scale; PC-11 uses the approved 18px section-heading size. Keep stat groups in one column on phones and use two columns only on wide screens. Team and Club reports include a Player Summary table with Summary, Defense, Offense, Passing, GK, and All Stats categories. Put those category choices as compact wrapping tabs inside the Player Summary card, directly above the table; selecting Player Summary closes View. Keep the report name “Player Summary” distinct from the “Summary” category. Support Overall/Home/Away, minimum-app, and all-player filters inside Filters. Do not show xG until shot-quality data is recorded.

Use **Level**, **View**, and **Filters** as the three Stats controls. Share the presentation icon between Stats View and Match Display, and keep the other icons purpose-matched. Put expanded menu panels immediately below the toolbar and context selectors directly below the panel. Keep selection-group labels above their choices and align choice groups consistently. Reserve Filters for analytical filters such as position, venue, appearance count, and player inclusion. Keep the Season selector collapsed initially. Put the page-specific help `?` inline beside the Stats title. Avoid duplicate or hidden Match choices. Keep filter choices collapsed until opened, and nest stat groups inside Totals.

For shooting metrics, define accuracy as shots on target / all shots, goal conversion as goals / all shots, and goals per shot on target as goals / shots on target; a goal counts as one shot and one on-target shot. Save percentage is saves / shots on target against; use “Shots on target against,” not “Shots faced,” in user-facing labels. Match totals compare both teams in columns against shared stat rows. Derived rates belong in CSV exports; full backups preserve the source events used to calculate them.

Use the shared nested-surface and selection-color rules in `docs/ui-pattern-guide.md`. Do not restore the live Typography Review editor; for app-wide typography or color changes, audit and propose adjustments before applying them.

**Why:** The user prefers compact Stats navigation, less wasted space, comparable rate metrics, and a Player Summary table modeled on their reference image. A separate category row beneath the toolbar felt disconnected, so categories should be grouped with the table they control. The user also wants matching presentation icons across Stats and Match. xG is not currently supported by the recorded shot data.

**How to apply:** Reuse the Roster toolbar geometry, Lineup disclosure-row geometry, `SubsectionHeader`, and `submenuChoicePalette()` for Stats and future controls. Keep Level, View, Filters, and context choices collapsed by default. Preserve visible rate denominators and show a dash when there are no attempts.
