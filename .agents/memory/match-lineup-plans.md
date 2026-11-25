---
name: Planned and actual match lineups
description: Separate match-minute/halftime plans from confirmed substitutions and playing minutes.
---

Let coaches assign starting lineups and plan changes by match minute or halftime. Plans must be applied manually; they must not change on-field players or playing minutes just because their scheduled time arrives.

**Why:** The user chose timed plans plus substitution history after agreeing to distinguish intended changes from changes that actually happen.

**How to apply:** Make due plans discoverable while tracking events. Use the match clock when recording actual changes, preserve players who stay on the field, and count separate playing spells correctly.

Keep match plans and historical lineups as match-owned snapshots independent of the reusable saved-lineup collection. Actual substitutions should produce a viewable lineup history without creating a new named saved lineup each time.

**Why:** The user wants to schedule lineups and see the lineups resulting from substitutions; retaining snapshots avoids later saved-lineup edits rewriting a match’s plan or history.

**How to apply:** Preserve positions and formation alongside player names. Reject applying plans with unavailable players, retain backward compatibility for older match records, and include the snapshots in match backups.

Before kickoff, require a match-specific starting lineup selection or explicit match starter assignments. A preview of the team’s current lineup alone is not confirmation; show a clear apply/choose action, and block kickoff if the selected players are unavailable or missing from the roster.

**Why:** The user wants a reliable way to ensure a lineup is actually applied to the match rather than merely shown as a preview.

**How to apply:** Make the readiness state visible on the Match screen, link directly to the lineup picker, and validate the selection again when starting the match.

Live match substitutions can be staged as several field-to-bench swaps before one save. Applying a reusable saved lineup creates a match-only lineup change and must not overwrite the saved lineup.

**Why:** The user wants to select players from the formation, prepare multiple substitutions together, or apply a saved lineup without changing its reusable team version.

**How to apply:** Validate the whole batch against the evolving on-field group, record each swap at the same match time in order, and preserve the current match’s independent lineup history and minutes.

Keep the period and start/stop clock controls directly above Track Events on the Match screen. Put the complete substitutions area below event controls and sync notices so queued changes do not split the clock and event workflow. When Plan by minute is enabled, use a full-width Subs disclosure with Quick Sub inside it; when disabled, replace it with a direct Quick Sub button. The formation-based picker lets coaches stage substitutions and position swaps together, queue them, and approve each change separately when the referee stops play. Keep saved-lineup tools and minutes/history inside Lineup & Minutes.

**Why:** The user wants the period and clock controls grouped with event entry, and substitutions moved to the bottom so queued changes do not interrupt those controls.

**How to apply:** Keep clock and period controls immediately followed by Track Events, then place substitutions after event tracking and sync notices. In disclosure mode, keep Quick Sub and pending approval/decline actions inside it. In direct-button mode, keep pending queued or timed changes visible and actionable beneath Quick Sub. Queue changes without applying them, using a checkmark and X on each individual change. Plan-by-minute entry is an optional Display setting, off by default. Hiding it must not delete existing scheduled plans. Preserve match snapshots and minutes history.

In the live Match Lineup panel, show History and Minutes as a direct two-way selector. Avoid stacking accordions for the history section and individual snapshots; selecting a timeline row should update the pitch preview in place. Selected history rows use the shared tinted-fill/primary-outline treatment and circular primary checkmark.

**Why:** The user approved flattening the Lineup history because the nested disclosures obscured the history workflow.

**How to apply:** Keep this presentation in the Matches screen. Preserve saved-plan actions and lineup-history data; switching History/Minutes changes only the visible view. Keep selected snapshot styling consistent with other selected cards.

The substitution picker accepts either tap order for a field/bench pair and swaps positions when two field players are selected. Position swaps are recorded as lineup snapshots, not substitutions, so they do not interrupt playing-time totals.

**Why:** The user wants lineup edits to work from two player taps without requiring an out-first sequence, including direct repositioning of two players on the field.

**How to apply:** Stage substitutions and positional swaps together and validate them in order against the changing lineup. Keep the staged group intact for review, but apply and record each change separately when approved.

In the reusable lineup editor, tapping a position opens one picker containing the formation and bench. Choosing another on-field player swaps the two assignments; choosing a bench player replaces the target and sends its current player to the bench. Keep goalkeeper eligibility intact when moving players between GK and outfield roles.

**Why:** The user wants to choose a position and its replacement in the same formation-oriented flow, with the bench available there too.

**How to apply:** Keep bench choices first in the picker, show the target position and current player clearly, and preserve swaps rather than silently clearing another occupied position.

Edit opponent details and match setup from the **Manage match** action at the bottom of the match selector. Keep the editor out of the main Matches page flow.

**Why:** The user wants the selector to offer a clear match-management entry point and does not want a Match details panel at the bottom of Matches.

**How to apply:** Preserve opponent, date/time/location, period, formation, roster, and delete controls in the Manage match sheet; do not remove the underlying editing capability when simplifying the main page.

Captain assignments belong to an individual match and may include up to three players from the starting lineup or available bench. Do not create season-wide captain or vice-captain roles, or assign captains to the opponent.

**Why:** The user specifically requested two or three captains for a match, not a permanent roster hierarchy.

**How to apply:** Keep captain IDs with the match, retain them when the match is exported or restored, and flag or clear assignments for unavailable or removed players. A player remaining on the bench does not make their captain assignment invalid.
