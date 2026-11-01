---
name: Match periods
description: Match-specific half or quarter formats and their clock behavior.
---

Each match uses two halves or four quarters. The team’s half length comes from its explicit setting or from the active season roster’s age-group default; quarters are half that duration. The elapsed match clock remains cumulative. Ending a half or quarter stops the clock and advances it to at least the configured boundary, while preserving a later manually entered time. Starting the clock during a break advances to the next period; there is no separate “Start second half” action. Empty match-specific starter assignments should fall back to a saved starting plan or the current lineup when starting a match.

Standard is the scores-up layout: scores flank the centered clock. The optional Half/Quarter label is controlled by one global Display setting. Large preserves the former clock-above-scores layout. Compact keeps a smaller version of its selected layout. Optional counters remain off by default; when shown, center each stat name between separate left/right team values. Keep the match selector and the Lineup / Events / Display tabs, but keep event-tracking buttons visible below the scoreboard, outside the Events dropdown; Events contains the log, and Display choices are direct rather than nested under another disclosure.

**Why:** Match period structures vary, so the scoreboard must make the current period clear while leaving the coach in control. The user prefers a centered clock and compact controls, with event entry available without opening a menu. A prior “Lineup details” jump targeted a layout coordinate inside the manage-match modal, so lineup content belongs directly in its tab rather than relying on scrolling to a separate section.

**How to apply:** Keep period format with the match and preserve it through import/export. Do not repeat halves/quarters in the Game Day menus; keep it in match setup. Use the team’s period length when advancing the clock, and keep the Sub, End Period, and Start/Stop controls together below the scoreboard. Match menu toggles should use the same theme-aware selected and unselected treatment as the other page toolbars. In Lineup, show availability and the starting/current lineup first; place optional lineup plans and history after that, collapsed by default.
