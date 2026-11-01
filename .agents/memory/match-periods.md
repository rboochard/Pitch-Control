---
name: Match periods
description: Match-specific half or quarter formats and their clock behavior.
---

Each match can use two halves or four quarters. New matches default to halves; coaches choose the format before kickoff. The match clock accumulates active time across periods, and period boundaries are advanced manually so a coach confirms each break and restart. Tapping the clock starts or resumes it, or stops it immediately and asks for the reason. Empty match-specific starter assignments should fall back to a saved starting plan or the current lineup when starting a match.

Standard is the scores-up layout: scores flank the centered clock, with no visible period label. Large preserves the former clock-above-scores layout with the period label. Compact keeps a smaller version of its selected layout. Optional counters remain off by default; when shown, center each stat name between separate left/right team values. The top Match selector is the single place to choose or manage a match. Under it, use Lineup / Events / Display tabs: Lineup holds availability, starting lineup, period actions, substitutions, and minutes; Events holds event controls and the log; Display holds scoreboard options. Keep these details in their tabs instead of duplicating them below the scoreboard.

**Why:** Match period structures vary, so the scoreboard must make the current period clear while leaving the coach in control. The user prefers a centered clock, rejected an added Shots row and separate clock-button row, and chose task-focused tabs without a redundant Match tab. A prior “Lineup details” jump targeted a layout coordinate inside the manage-match modal, so lineup content belongs directly in its tab rather than relying on scrolling to a separate section.

**How to apply:** Keep period format with the match and preserve it through import/export. Do not repeat the halves/quarters choice in a tab; keep it in match setup. Period breaks stop the clock, and play resumes only when the coach advances the period. Keep clock interaction on the time display with an inline play/stop icon and no additional control row.
