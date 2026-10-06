---
name: Team ownership
description: User intent for named teams and player transfers.
---

Keep teams independently editable, including each roster, formation, lineup, and field orientation. Keep appearance preferences global rather than tied to a team.

Each team can have multiple named lineups that share that team's roster.

**Why:** The user asked, “Can we add a way to save different lineups for each team?”

**How to apply:** Switching a lineup changes formation, assignments, and field orientation—not the roster. Removing or moving a player must clear that player from every affected saved lineup.

Keep named lineup snapshots separate from the automatically persisted working draft. Update a named snapshot only when the user explicitly saves or updates it.

**Why:** Preparing an alternative formation should not silently overwrite the lineup the coach intended to keep.

**How to apply:** Warn before loading another saved lineup over unsaved draft changes; retain the draft across reloads and team switches.

**Why:** The user chose multiple named teams and said: “Several teams. It would be nice to be able to copy or move players to other teams.”

**How to apply:** A copy preserves the source player and creates an independently editable destination record. A move removes the source player and clears their source lineup assignments. Preserve offline/local behavior and existing saved data.
