---
name: Wear OS layout editing
description: The chosen product direction for configuring Wear OS screens.
---

Keep both a phone-side editor in Pitch Control and a Canvas prototype for Wear OS layout changes. The default round face puts match selection, score, clock, and both teams' event buttons on one screen; Scrollable remains available for watch-button mapping and the legacy flow.

**Why:** The user chose both a live in-app editor and a visual Canvas version, and prioritized recording match events from a single round watch screen.

**How to apply:** Keep the phone editor as the source of saved, synced layout settings; preserve the compact round face for live match use and Scrollable mode for watch-button mapping; use Canvas for visual exploration and comparison.

Round-face controls should maximize the small display: keep the opponent name in the tappable top arc as the match selector, make the phone's active match authoritative when new context arrives, make the clock itself the start/stop tap target with a faint state icon, and let the clock and score fill the circular center. Goal events queued on the watch should update its score optimistically and reconcile against goal IDs in phone context to avoid double-counting. Fit event buttons into the curved space between that circle and the bezel; keep the four primary event buttons larger and the lower Pass, Int., and Foul controls compact.

**Why:** The user clarified that the opponent name is the intended on-watch match selector, while match selection should also follow the phone so a stale watch selection cannot display a different score. The watch should give immediate scoreboard feedback without waiting for the phone round-trip.

**How to apply:** Preserve the tactile theme; remove the top opponent-name arc and make the configured team labels open match selection; prefer the phone's active match ID over the watch's saved selection when fresh phone context arrives; reconcile watch-side optimistic goals by matching their IDs against phone context; extend the four side event rails beyond the screen edge and align their labels to the score-circle boundary; use compact two-column choice grids on round screens; let lower Pass/Int buttons extend beyond the circular bounds while keeping their labels visible. Leave event workflow changes until the user reviews the menus.
