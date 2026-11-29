---
name: Team ownership
description: User intent for named teams and player transfers.
---

Keep teams independently editable, including each roster, formation, lineup, field orientation, and team/keeper jersey colors. Keep the app's light/dark theme global rather than tied to a team.

Each team can have multiple named lineups that share that team's roster.

Use the hierarchy Club → Team → Season roster. Each season roster owns its roster, lineup/tactics, kit, and match history, with a required date range for season reporting. Keep migrated rosters with dates unset separate so completing one legacy roster cannot silently assign a date range to another.

**Why:** The user chose the club/team/season-roster structure so player stats can be grouped by roster and season without mixing independent teams.

**How to apply:** New season rosters should preserve each saved snapshot and start with separate match history. Aggregate match events only when the match date falls inside that season's inclusive date range.

Organize reports by Club, Team, Player, and Match. Club/team leaderboards honor the selected season and support stat and position-group filters. Keep match time, lineup history, and player minutes under Stats → Match.

**Why:** The user wants club/team/player/match views with top-player comparisons, while match timing and minutes belong with match statistics.

**How to apply:** Use the selected season’s date range for club and team totals. Keep Game Day focused on event entry, clock controls, and substitutions. Stats → Match is a read-only report with the result, player stats, minutes, and recorded lineup history.

In Stats, use the selected team at the top as the Team report filter; do not repeat a second team picker inside the report. Limit season choices to seasons with a roster for that selected team, and reset to that team's current roster season when the team changes.

**Why:** The user said a second team selection made Stats feel awkward when a team was already selected at the top, and that changing teams should pivot the available seasons.

**How to apply:** Team scope filters by the active roster’s team. Club scope keeps its club picker, and the selected team's season choices remain available for either scope. Show a compact report-scope line with the target and season under the report tabs.

The shared team-and-season selector uses a Club → Team → Season flow rather than one flat list of every roster.

**Why:** The user expects the flat roster list to become difficult to use as clubs and seasons accumulate and chose selecting each level.

**How to apply:** Keep the same compact current-selection button; in its modal, show only the next level's choices, allow returning to previous levels, and load the exact selected season roster at the final step.

Generate dated season labels from the roster start date: Winter (December–February), Spring (March–May), Summer (June–July), or Fall (August–November), followed by the start-date year. Keep season IDs and date ranges stable when standardizing an existing label.

**Why:** The user asked for consistent season labels generated from dates instead of manually entered names.

**How to apply:** Use the same date-derived label in team setup, Stats, and exports; changing dates can change the label, but must not reassign unrelated rosters or rewrite their date ranges.

Coach-facing creation should say “Add team,” not “Add season roster,” and place that action in the upper-right header like Add player and Add match. Start the app on Teams, and require selecting or creating a team before entering a new player.

**Why:** The user finds “Add season roster” confusing and wants new users guided through team setup before building a roster.

**How to apply:** Keep the underlying club/team/season relationships intact while simplifying the entry-point wording; continue the pending add-player flow after team selection or creation.

Player identity must be explicit, not inferred from matching names. A player copied to another roster keeps the same identity; separately entered duplicates can be linked by the user. Show totals by identity and separate stat lines for each roster.

**Why:** The same player may appear on multiple rosters in one season, and names are not reliable identifiers.

**How to apply:** Keep local roster player records independently editable. Resolve linked player IDs together in player match rows, but keep each match under the roster that owns it.

**Why:** The user asked, “Can we add a way to save different lineups for each team?”

**How to apply:** Switching a lineup changes formation, assignments, and field orientation—not the roster. Removing or moving a player must clear that player from every affected saved lineup.

Jersey colors belong to the team, not to an individual named lineup.

**Why:** The user asked for a way to choose “a teams jersey color and keeper color.”

**How to apply:** Team switches restore that team's kit; lineup switches retain the current team's kit. Keep reusable custom color swatches attached to that team's kit and include them with the team in full backups; editing one team's colors must not change another team's palette.

Use H for Home, A for Away, A1–A6 for Alternate 1–Alternate 6, and GK for the separate goalkeeper color. The per-team field-kit count includes only Home, Away, and alternate kits; the keeper color stays separate.

**Why:** The user clarified that H, A, GK, and numbered entries label team kit colors rather than player jersey numbers, and chose not to count GK toward the field-kit limit.

**How to apply:** Default to three field kits (Home, Away, Alternate 1), allow 1–8 total field kits, and use the selected match kit for field players while applying the separate GK color automatically to goalkeepers. Keep existing saved match kit selections stable when display labels change.

Tactical position and formation scoring profiles, including the selected youth age range, belong to each team.

**Why:** The user asked to choose an age range and apply its position/formation weights to a team.

**How to apply:** Switching teams restores that team's profile. Applying an imported or age-based profile must not change other teams' scoring or their saved lineups.

Foot-fit preferences are team-level auto-fill settings, separate from each player's preferred-foot data. Configure same-side, opposite-side, or neutral preferences independently for left and right roles in the back line, wide midfield, and winger groups.

**Why:** The user wants teams to be able to use inverted roles selectively, without changing player positions or field coordinates.

**How to apply:** Use these preferences only for position-fit ranking and auto-fill. Keep central positions neutral, preserve the previous back-line preference when importing older data, and include the new choices in team backups.

Keep named lineup snapshots separate from the automatically persisted working draft. Update a named snapshot only when the user explicitly saves or updates it.

**Why:** Preparing an alternative formation should not silently overwrite the lineup the coach intended to keep.

**How to apply:** Warn before loading another saved lineup over unsaved draft changes; retain the draft across reloads and team switches.

**Why:** The user chose multiple named teams and said: “Several teams. It would be nice to be able to copy or move players to other teams.”

**How to apply:** A copy preserves the source player and creates an independently editable destination record. A move removes the source player and clears their source lineup assignments. Preserve offline/local behavior and existing saved data.

Match schedules, opponent notes, and timestamped goal/pass/tackle/save logs belong to the selected team. New teams start with empty match history, and event entries keep player-name snapshots so older stats remain readable after roster edits.

**Why:** Match records describe one team’s season, and historical goal logs should not lose their displayed names when its roster changes.

**How to apply:** Keep match data inside each team’s persisted snapshot; save local timestamps, optional event notes, and both player IDs and name snapshots for every event participant.

Import player stats through complete match records, not as independent totals. Imported matches need valid dates and event history; rebuild stats from those events inside the destination season’s date range. Preserve player identity IDs when possible and never link players by name alone.

**Why:** The user chose to recalculate stats from imported games and said stats need to arrive with enough match information to recreate a match if necessary.

**How to apply:** Use match JSON for stats import and a season-roster archive when the destination is missing the source players or their identity links.

For Match JSON imports, carry the source Club → Team → Season identity and choose the existing destination roster with separate Club, Team, and Season dropdowns. Default to the current selection, allow another existing roster, and warn when its identity differs from the source; do not create organization records from a match-only file.

**Why:** The user wants an explicit destination selection so imported matches stay linked to the intended team when the source roster is not on the device.

**How to apply:** Keep the match file additive and preserve the current active roster when importing into another saved roster. Use the full season archive to add a missing organization or roster.

Scoreboard labels are a global preference: Home/Away, Us/Them, or team codes. For Us/Them and team-code modes, the coach can choose which side shows their team; the quick event buttons follow the same side. Each team has a generated, editable 3–4 character code, and each opponent code is stored with its match.

**Why:** The coach wants their score and event controls consistently aligned on a chosen side, while retaining familiar Home/Away and compact abbreviation options.

**How to apply:** Keep label mode and team-side choice in app settings and backups. Generate team codes from names but allow edits in team setup; generate opponent codes from match opponent names and allow edits in match details.

Keep team and season management on a permanent Teams tab; keep Roster focused on the selected season’s players. Reach lineup and player suggestions from their corresponding sections rather than a permanent Suggestions tab.

**Why:** The user chose a permanent Teams tab and asked to integrate lineup and player suggestions into the relevant sections.

**How to apply:** Preserve five main tabs—Lineup, Teams, Roster, Games, and Stats—and use contextual links to open the matching suggestion view.

Keep the header’s Club → Team → Season picker as the single source of selection on the Teams page. Below it, use the shared top-menu row for Club, Team, and Season details; show a compact Team overview when all three menus are closed. Team details include separate Kits and Venue cards, while Team Settings remains a distinct inline disclosure with its setting groups nested beneath it.

**Why:** The user said the Teams page felt structurally different from the other pages and chose Club, Team, and Season top menus. They also rejected a separate settings screen and chose separate Kits and Venue cards because those editors can be large.

**How to apply:** Derive each menu’s details from the active season roster and its linked Club and Team records. Keep the top picker responsible for changing context; do not add duplicate selectors to the detail cards. Keep Team Kits and Team Venue as separate editable cards under Team rather than repeating them in Team Settings. Team Settings holds match timing and player evaluation only.

Match half length is a per-team override, with an age-group default sourced from that team’s active season roster. Four-quarter matches divide the configured half duration evenly.

**Why:** The user wants the match duration to default from the team’s age group but remain editable per team.

**How to apply:** Preserve the override on the canonical team record and include it in backups. When it is unset, use the selected roster’s age group; changing the roster age should update only the derived default, not an explicit team override.

Use “Add” consistently for player and match creation actions, and show the active team/season context at the top of Teams and Stats. Use “match” terminology in the interface.

**Why:** The user asked for matching Add player/Add match labels, the selected team to be visible on both pages, and match terminology consistent with the sport.

**How to apply:** Keep those labels aligned when adding creation entry points, and use the same Team & Season roster picker on Teams as on other pages; do not replace it with a team-only picker that automatically chooses the latest season.

Use U.S. soccer coaching terminology in visible labels: Forward/FOR, foul/violation, illegal throw-in, corner kick, and penalty kick. Distinguish dangerous play without contact from contact studs-up challenges. Use the current eight-second goalkeeper rule as the general baseline, while allowing club- and age-specific restart overrides.

**Why:** The user approved a terminology review against American soccer usage and wanted rule-sensitive descriptions and restarts to be clear.

**How to apply:** Keep event descriptions accurate and concise, use consistent position-group labels, and preserve competition-specific rules through the restart settings.

Game-day lineup and clock history should be saved on each match, independently of the team's current lineup. Record both elapsed match minutes and local event timestamps so halftime pauses do not distort player minutes.

**Why:** Coaches need to review who played where and for how long after the match, even if the team's working lineup changes later.

**How to apply:** Keep starting assignments and substitution events on the match record, calculate player minutes from game-clock intervals, and preserve the history when normalizing or transferring match records.

Keep saved opponents in an app-wide directory independent of season rosters. Store a team's home venue on its canonical Team record, while each match keeps its own venue snapshot and opponent reference.

**Why:** The user wants reusable opponents outside our roster structure and team home addresses that can autofill future home matches.

**How to apply:** Reuse opponent records when creating away matches; use the canonical team's home venue for home matches. Keep past match locations unchanged when directory or team venue details are edited, and include these records in backups and match transfers.

Use a keyless Google Maps search link for venue lookup. Show the selected team's venue address in the Team Venue dropdown; when a saved Maps URL embeds readable address text, extract and save it. Short links and coordinate-only URLs need the user to enter the address manually.

**Why:** Venue search should stay optional and avoid a paid API key; the user can paste the address or share link back into the form.

**How to apply:** Make the Maps search open with the typed venue or team/opponent name. Parse address text from Maps place/search URLs locally, abbreviate common street suffixes in the compact one-line menu summary, and explain that keyless short links do not provide an address without a network lookup.

Store optional U.S. club contact phone numbers in the display format `1 (###) ###-####`.

**Why:** The user requested a consistent, readable phone format for club contacts.

**How to apply:** Format valid ten-digit numbers and eleven-digit numbers with a leading country code consistently in the club editor, club summary, and normalized transfers. Require ten national digits for newly entered nonempty phone values.

Use one phone text field with a freely movable caret; display the country code and punctuation as formatting while accepting and storing only the ten editable phone digits.

**Why:** The user prefers editing a specific digit in one field rather than switching between area-code, exchange, and last-four inputs.

**How to apply:** Use the same cursor-editable phone control for club and team coach contact fields, including pasted values and partial edits.

Store optional coach name, phone, and email on each canonical team, separate from the club's contact information. Use the same U.S. phone format and include team coach details in backups and season archives.

**Why:** The user asked to keep optional coach contact information for each team.

**How to apply:** Edit these details with the team identity, and show them in the selected team's overview; keep club contacts on the club record.

Custom formations are shared across all teams. Editing a built-in or saved formation creates a new named custom formation rather than overwriting the original.

**Why:** The user wants custom shapes reusable for every team while preserving existing formations.

**How to apply:** Persist custom position labels and player coordinates as app-wide data, and include them in game, season, and full-backup imports and exports.
