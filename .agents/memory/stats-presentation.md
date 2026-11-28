---
name: Stats presentation
description: User preferences for Stats navigation, terminology, and layout.
---

Use title case for screen and section headers. Present total stats in compact category groups, with the stat name on the left and value on the right. Keep category headers distinct in the shared type scale; PC-11 uses the approved 18px section-heading size. Keep stat groups in one column on phones and use two columns only on wide screens. Team and Club reports include a Player Summary table with Overview, Defense, Offense, Passing, GK, and All Stats categories. Put those choices in a collapsed Category dropdown inside the Player Summary card, directly above the table, using compact labels (Overview, Def., Off., Pass, GK, All). Use a fixed Report menu for Player Summary, Match Stats, and Player Card; expose only the relevant Team/Club, match, or player context below it, with Filters separate. Support Overall/Home/Away, Minimum Appearances, and player inclusion filters inside Filters. Label the inclusion toggle “Include zero-stat players” consistently in both states. Do not show xG until shot-quality data is recorded.

Use **Report** and **Filters** as the fixed Stats toolbar labels. Report offers Player Summary, Match Stats, and Player Card regardless of the current context. Show Team/Club choices for Player Summary and Player Card, a match selector for Match Stats, and a player selector for Player Card. Use the shared top context picker for club/team/season selection; do not duplicate a Club selector inside Stats. Keep selected choices out of the toolbar labels. Keep the Report choices expanded after a report is selected so switching reports is quick; opening another top menu or a context picker may close it. Place Team/Club choices inside the expanded Report panel so its bottom divider falls below them. Abbreviate the all-position filter summary as “All Pos.” Put expanded menu panels immediately below the toolbar and context selectors directly below it. When Player or Match context selectors are open, keep balanced spacing above their choices and before the report below; wrap options across as many rows as needed instead of requiring horizontal scrolling, and collapse after a choice. Keep selection-group labels above their choices and align choice groups consistently. Use the shared 14px choice size for selectable filter buttons. Reserve Filters for analytical filters such as position, venue, appearance count, and player inclusion. Keep the Season selector collapsed initially. Put the page-specific help `?` inline beside the Stats title. Keep filter choices collapsed until opened.

Keep the Report menu separate from the shared Club/Team/Season picker. Tapping Report expands its choices directly in the Stats controls; keep Player Summary, Match Stats, and Player Card there, with Club/Team/Season scope choices shown in the same expanded menu when applicable.

**Why:** The user wants the report choices to expand from Report directly, without adding them to the team picker flow.

**How to apply:** The top context selector handles only club, team, and season; report and scope choices belong under the expandable Report control.

For shooting metrics, define accuracy as shots on target / all shots, goal conversion as goals / all shots, and goals per shot on target as goals / shots on target; a goal counts as one shot and one on-target shot. Save percentage is saves / shots on target against; use “Shots on target against,” not “Shots faced,” in user-facing labels. Match totals compare both teams in columns against shared stat rows. Derived rates belong in CSV exports; full backups preserve the source events used to calculate them.

Use a neutral, static “Category” label on the collapsed Player Summary control. Do not show the selected category in the closed control; keep its selected state highlighted in the expanded choices.

**Why:** The selected “Summary” value was redundant inside “Player Summary,” and the user preferred the static-label pattern used by the Stats toolbar.

**How to apply:** Keep only “Category” and a chevron visible when closed. When expanded, mark the selected option using the existing selection palette and keep the established equal-width grid.

Use a lighter nested-control fill for the collapsed Category dropdown inside Player Summary; the app-canvas fill blends too much into that setup. Preserve its neutral static label and keep the selection highlight in the expanded options.

**Why:** The user prefers Team scope with Player Summary, but said the Category dropdown needs clearer contrast or no background; the lighter fill preserves the control's affordance without changing the report's layout.

**How to apply:** Use the shared nested dropdown palette rather than a page-background fill, and leave the selected category out of the collapsed label.

Use one compact report-card surface across Team, Club, Player, and Match views: the same theme fill, outline, corner radius, padding, title scale, and row rhythm. Keep each report's appropriate table, totals, rankings, or match-comparison layout, and give nested stat groups a visible page-background fill and border. Use the shared nested-surface and selection-color rules in `docs/ui-pattern-guide.md`. Do not restore the live Typography Review editor; for app-wide typography or color changes, audit and propose adjustments before applying them.

**Why:** The user said Team scope looks best overall and asked the other scopes and views to use its more consistent compact stats-card treatment.

**How to apply:** Keep shared report-card styling consistent across all scopes without forcing unlike data into one layout.

Stats should focus on two reports—Player Summary and Match Stats—plus a Player Card view for individual season performance. Keep view choices limited to these, while making them available only where their context makes sense.

**Why:** The user found the previous Stats views too fragmented and asked to keep Match Stats and Player Summary as the reports, with a FIFA-inspired individual-player stats card as the additional view.

**How to apply:** Keep one fixed Report menu and move the context choice below it; do not restore separate Scope and View menus. Match Stats selects a match, Player Card selects a player, and Player Summary/Player Card can use Team or Club context.

**Why:** The user prefers compact Stats navigation, less wasted space, comparable rate metrics, and a Player Summary table modeled on their reference image. A detached category row felt disconnected, so categories belong in a dropdown within the table card. Player and Match choice lists should use additional rows rather than sideways scrolling because their selector panels can be collapsed. The user explicitly wants the toolbar labels to remain static, wants icons adjacent to centered toolbar labels as on Matches, and wants the View/Display icon to match other pages. xG is not currently supported by the recorded shot data.

**How to apply:** Reuse the Roster toolbar geometry, Lineup disclosure-row geometry, `SubsectionHeader`, and `submenuChoicePalette()` for Stats and future controls. The Stats title uses the same screen-title element, typography, and spacing as other tab titles; its inline help is a small adjacent action, not a separate heading row. The team/season selector is the same shared context-row element and text treatment used on the other tabs—not a Stats-specific selector or heading. Keep both rows on the shared `ScreenHeader`/`ScreenContextRow` styles, with no page-specific font sizes, minimum heights, or margins. Keep Scope, View, Filters, and context choices collapsed by default. Match the Roster screen's tighter lower-content rhythm: use about 7px between repeated Stats cards, lists, and grid rows; reserve the larger 12px separation for the top-level header/context/toolbar area. Let the shared `ScreenHeader` determine the title row height from its visible actions so the context selector aligns with other screens. Do not add local top margins to content cards when the parent stack already provides that separation. Preserve visible rate denominators and show a dash when there are no attempts.

**Why:** A Stats-only minimum action-row height made its header row slightly taller than other screens when it only showed the Settings shortcut, pushing the team selector lower.

**Browser-test note:** Expo icon glyphs appear in React Native Web `innerText`, so composite button text assertions should use accessibility labels or flexible text matching rather than exact string equality.

**Why:** Exact text assertions failed when Feather icons were included as private-use glyphs in the rendered button text.

**How to apply:** Prefer `aria-label` assertions for menus, and account for icon text when reading a whole button’s `innerText`.

Make Club, Team, and Season mutually exclusive report scopes. Club covers the selected club across seasons, Team covers the selected team across seasons, and Season limits results to the selected team's season. Keep the report name as the prominent heading and show the applicable club, team, and season names beneath it in smaller muted text.

**Why:** The user wants one clear scope at a time and report headings that show which club, team, and season the numbers describe, but the full path was too long to fit in the prominent title.

**How to apply:** Use “Player Summary by Club/Team/Season” for the Summary heading. Use “Player Performance” for the Player Card heading, since Player Card is already named in the Report menu. Show the selected path as a one-line muted subtitle; if it exceeds 34 characters, use the club abbreviation when available. In the Player Card hero, show its coverage (“Selected season totals” or “Across all seasons”) instead of repeating the scope path.

In Club-scope Player Card, same-name players on different teams are separate identities. Keep them distinct and show their team in the player choices and a compact team label on each card; do not merge players based only on name or jersey number.

**Why:** Clubs can have different players with the same nickname and jersey number, and merging display-name collisions would corrupt player stats.

**How to apply:** Use each player's roster membership to identify their team. Show the team name in choices and a compact team abbreviation in selected-player controls and cards.
