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
