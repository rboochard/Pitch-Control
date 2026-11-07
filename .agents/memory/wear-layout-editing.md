---
name: Wear OS layout editing
description: The chosen product direction for configuring Wear OS screens.
---

Keep both a phone-side editor in Pitch Control and a Canvas prototype for Wear OS layout changes. The default Round face keeps match selection, score, clock, and both teams' event buttons on one screen; Scrollable remains available for section ordering and watch-button mapping.

**Why:** The user chose both a live in-app editor and a visual Canvas version, and prioritized recording match events from a single round watch screen.

**How to apply:** Keep the phone editor as the source of saved, synced layout settings; preserve the compact Round face for live match use and Scrollable mode for section ordering and watch-button mapping; use Canvas for visual exploration and comparison.

The Round face has a fixed structure: section ordering and the button-mapping section do not apply there. Round mode supports event-button order and size plus hiding sync status; event buttons stay rounded, and match, clock, Sub, and quick-action controls keep their fixed styling. The phone editor must hide unsupported controls and preview the fixed watch shape accurately.

**Why:** Showing settings that the active watch mode ignores made the layout editor misleading.

**How to apply:** Keep section order, shape options, and button mapping visible only in Scrollable mode. In Round mode, expose event order/size and sync-status visibility, and keep the preview aligned with the native watch rendering.

Verify every exposed Wear setting against both the phone preview and the native watch renderer; do not assume a setting applies just because it changes the preview. Be explicit about fixed Round-face geometry that is not configurable.

**Why:** The phone preview and Kotlin watch screen are separate renderers and can drift; a native override had made the Round button-size control appear ineffective.

**How to apply:** When changing Wear layout controls, trace saved preferences through the phone-to-watch context payload into the native view, and keep the preview's positions and size behavior aligned with that view.

Round-face controls should maximize the small display: use the visible team labels as match selectors, keep enough space to read them above the event rails, let the Sub control extend slightly beyond the top edge while keeping its text inside the face, make the phone's active match authoritative when new context arrives, make the clock itself the start/stop tap target with a faint state icon, and let the clock and score fill the circular center. Goal events queued on the watch should update its score optimistically and reconcile against goal IDs in phone context to avoid double-counting. Fit event buttons into the curved space between that circle and the bezel; keep the four primary event buttons larger and the lower Pass, Int., and Foul controls compact. On the round face, the Us/Them prompt should use two large side-by-side choices that fill the screen rather than a small row at the top.

**Why:** The user clarified that short team labels should be the on-watch match selectors, while match selection should also follow the phone so a stale watch selection cannot display a different score. They also need the team labels readable, a prominent but legible Sub control, and a side-selection screen that avoids unused space. The watch should give immediate scoreboard feedback without waiting for the phone round-trip.

**How to apply:** Preserve the tactile theme; remove the top opponent-name arc and make configured team labels open match selection; leave visible space between the top Sub control and those labels; prefer the phone's active match ID over the watch's saved selection when fresh phone context arrives; reconcile watch-side optimistic goals by matching their IDs against phone context; extend the four side event rails beyond the screen edge and align their labels to the center circle boundary; use compact two-column choice grids on round screens, but let binary Us/Them choices fill the display; let lower Pass/Int buttons extend beyond the circular bounds while keeping their labels visible. Leave event workflow changes until the user reviews the menus.
