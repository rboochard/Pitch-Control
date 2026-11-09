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

Live match substitutions can be staged as several field-to-bench swaps before one save. Applying a reusable saved lineup creates a match-only lineup change and must not overwrite the saved lineup.

**Why:** The user wants to select players from the formation, prepare multiple substitutions together, or apply a saved lineup without changing its reusable team version.

**How to apply:** Validate the whole batch against the evolving on-field group, record each swap at the same match time in order, and preserve the current match’s independent lineup history and minutes.

Keep a visible Quick Sub action beside the Subs queue disclosure directly on the Match screen below the scoreboard and clock controls, outside the Lineup & Minutes dropdown. Quick Sub opens the formation-based picker, where coaches can stage substitutions and position swaps together, queue them, and approve them when the referee stops play. Keep saved-lineup tools and minutes/history inside Lineup & Minutes.

**Why:** The user wants Quick Sub to be the primary way to make match-day changes, with final approval left to the coach when the referee signals a stoppage. Saved lineup management and history remain separate.

**How to apply:** Keep Quick Sub and the Subs queue visible under the scoreboard. Queue changes without applying them; surface the approval action after queuing. Plan-by-minute entry is an optional Display setting, off by default. Hiding it must not delete existing scheduled plans. Preserve mixed-batch atomicity, match snapshots, and minutes history.

The substitution picker accepts either tap order for a field/bench pair and swaps positions when two field players are selected. Position swaps are recorded as lineup snapshots, not substitutions, so they do not interrupt playing-time totals.

**Why:** The user wants lineup edits to work from two player taps without requiring an out-first sequence, including direct repositioning of two players on the field.

**How to apply:** Stage substitutions and positional swaps together, validate them in order against the changing lineup, and save the full sequence atomically with match history.

In the reusable lineup editor, tapping a position opens one picker containing the formation and bench. Choosing another on-field player swaps the two assignments; choosing a bench player replaces the target and sends its current player to the bench. Keep goalkeeper eligibility intact when moving players between GK and outfield roles.

**Why:** The user wants to choose a position and its replacement in the same formation-oriented flow, with the bench available there too.

**How to apply:** Keep bench choices first in the picker, show the target position and current player clearly, and preserve swaps rather than silently clearing another occupied position.

Edit opponent details and match setup from the **Manage match** action at the bottom of the match selector. Keep the editor out of the main Matches page flow.

**Why:** The user wants the selector to offer a clear match-management entry point and does not want a Match details panel at the bottom of Matches.

**How to apply:** Preserve opponent, date/time/location, period, formation, roster, and delete controls in the Manage match sheet; do not remove the underlying editing capability when simplifying the main page.
