---
name: Match event entry
description: User-approved event routing and goal-entry rules for match tracking.
---

Common match stats use direct, separate controls for our team and the opponent: shot, save, goal, tackle, and card. Do not insert an extra team-selection step. For our events, selecting the player is required; extra details are optional. Opponent attribution is optional because rosters may be incomplete. A goal button is intentional: timestamp and stop the clock at the tap; our scorer is required, while assist and goal type are optional. Less-used fouls and interceptions can retain their detailed team-specific flow; good passes remain ours-only. Fouls also capture the player fouled, awarded restart, and taker; use the recipient team's roster when available, otherwise allow an optional jersey number. Present infraction categories as in-place accordions: Contact & handling, Technical & restart, and Goalkeeper; keep custom Other as a single choice that immediately requests a description. Restart defaults are editable per club and age level because AYSO and GVSA rules can differ. Northland/NUSC and CMFC are GVSA-chartered; AYSO is a separate organization.

Event entry sheets keep the Add action in the top-right header and place event-specific choices before player attribution. The player picker supports List and Formation views, with a saved app-wide default; Formation uses the current match formation.

Collapse optional event notes and the Formation picker’s bench group by default. Opponent player attribution starts as Unassigned; do not implicitly attach a player when the opponent roster or formation is missing.

Goal entry follows the same saved List/Formation preference. Keep its view switch compact and below the player choices. Choose the scorer first, keep them visibly marked while choosing an optional assist, and prefill the shooter when a shot is changed to a goal.

**Why:** The user found the nested event flow easy to forget and wants unused form areas minimized to save space. Goal scorer and assist selection need to be clear enough to use directly on the formation. Common events should be quickly logged through separate team buttons, with only our player selection required. Event details should be reachable before player selection, and the top-right Add action should remain easy to access. The user wants goals to be separately tracked rather than requiring the shot-to-goal follow-up. The user clarified that Northland/NUSC and CMFC are chartered by GVSA, while AYSO is not, so club-level overrides must not assume one shared league affiliation.

**How to apply:** Preserve direct team-specific controls and optional details for common match stats. Keep attribution requirements asymmetric (our player required, opponent player optional); preserve detailed foul rules when changing game-day controls or event models. Keep the event-player view default configurable without removing the alternate view.
