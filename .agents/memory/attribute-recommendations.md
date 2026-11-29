---
name: Attribute-based recommendations
description: Product intent and boundaries for suggested positions and formations.
---

The user wants position suggestions for each player and formation suggestions for each team based on player attributes, alongside the existing player picks and coach approvals.

**Why:** The user asked to “suggest positions for players based on their attributes” and “suggest formations based on player attributes.”

**How to apply:** Keep recommendations advisory and separate from manual position choices and saved lineups. Changing ratings should update recommendations, not automatically change the coach's lineup.

For practice check-ins, compare the newest rated observation from each of the two most recent distinct practices for the same player and skill. Multiple entries in one practice remain visible but count as one practice for trend suggestions. Each one-level trend suggests a 5-point change to the matching 1–99 Player Rating; show the evidence and let the coach edit and approve before saving. Do not infer a baseline when the Player Rating is unset.

**Why:** The user wants practice trends to recommend attribute changes while preserving coach approval and edit control. Repeated in-session logging should not inflate a rating trend.

**How to apply:** Keep check-ins as dated observations. Only save a suggested attribute change after explicit approval; flat or insufficient history does not suggest a change.

Use transparent, offline rating heuristics rather than claiming validated predictions or calling external AI services.

**Why:** These are coaching aids based on locally entered evaluations, not calibrated probabilities of player success. Inventing average scores for missing ratings would falsely imply evidence.

**How to apply:** Show the supporting attributes and rating coverage. Mark incomplete evidence provisional, leave unknown skills unknown, and account for incomplete squads when comparing formations.

Evaluate role suitability in the chosen formation and tactical instructions, with an inspectable 1–100 score, supporting skills, limiting skills, and weight breakdown.

**Why:** The user requested formation-specific weighting, high pressing and inverted-fullback modifiers, and indicated that player-to-position fit belongs on the Roster page.

**How to apply:** Keep Formation Fit as a collapsed nested dropdown inside the expanded Lineup → Formation section, before Base Formation and using the same themed disclosure palette; reset it closed when the top-level menu closes or changes. Put Position Fit inside each player's existing Player Details section, not in a separate team-wide Roster panel. Show the top three positions, ordered by their slots in the active formation, on a separate summary line; mark their ranks beside the individual fit scores. Put the single primary-position choice in the Player/Coach position matrix, separate from those independent preference and approval controls. Keep score details accessible and never change player or coach selections when setting the primary position. Selecting a suggested formation updates only its comparison view; it must not silently change the working formation, assignments, or saved lineup snapshots.

**Why:** The roster-wide recommendations felt like a large box of buttons; the user chose per-player placement so suggestions sit with the player-specific controls. The user later asked for three lineup-ordered ranks and for primary position to live in the same position matrix.

Reuse the existing attribute taxonomy rather than inventing or reclassifying ratings when interpreting tactical language.

**Why:** Vision already belongs to Mental, and goalkeeper Positioning is a different skill from outfield positioning. The request adds calculation detail, not a rating-data migration.

**How to apply:** Use Defensive positioning or Attacking positioning for outfield roles. Preserve legacy formation identifiers and old saved shapes while adding the declared variants.
