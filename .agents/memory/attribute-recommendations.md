---
name: Attribute-based recommendations
description: Product intent and boundaries for suggested positions and formations.
---

The user wants position suggestions for each player and formation suggestions for each team based on player attributes, alongside the existing player picks and coach approvals.

**Why:** The user asked to “suggest positions for players based on their attributes” and “suggest formations based on player attributes.”

**How to apply:** Keep recommendations advisory and separate from manual position choices and saved lineups. Changing ratings should update recommendations, not automatically change the coach's lineup.

Use transparent, offline rating heuristics rather than claiming validated predictions or calling external AI services.

**Why:** These are coaching aids based on locally entered evaluations, not calibrated probabilities of player success. Inventing average scores for missing ratings would falsely imply evidence.

**How to apply:** Show the supporting attributes and rating coverage. Mark incomplete evidence provisional, leave unknown skills unknown, and account for incomplete squads when comparing formations.

Evaluate role suitability in the chosen formation and tactical instructions, with an inspectable 1–100 score, supporting skills, limiting skills, and weight breakdown.

**Why:** The user requested formation-specific weighting, high pressing and inverted-fullback modifiers, and indicated that player-to-position fit belongs on the Roster page.

**How to apply:** Keep Formation Fit as a collapsed nested dropdown inside the expanded Lineup → Formation section, before Base Formation and using the same themed disclosure palette; reset it closed when the top-level menu closes or changes. Keep Position Fit as a separate expandable Roster section against the active formation. Present each player's current position as a checked plain-text row, followed by two ranked alternatives and a restrained divider; do not render alternatives as a grid of bordered buttons. Put the rating explanation behind a `?` tooltip, and let position rows open suitability details without changing assignments. Selecting a suggested formation updates only its comparison view; it must not silently change the working formation, assignments, or saved lineup snapshots.

**Why:** The bordered position chips read as a large box of buttons and obscured the ranking hierarchy.

Reuse the existing attribute taxonomy rather than inventing or reclassifying ratings when interpreting tactical language.

**Why:** Vision already belongs to Mental, and goalkeeper Positioning is a different skill from outfield positioning. The request adds calculation detail, not a rating-data migration.

**How to apply:** Use Defensive positioning or Attacking positioning for outfield roles. Preserve legacy formation identifiers and old saved shapes while adding the declared variants.
