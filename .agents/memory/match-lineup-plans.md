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
