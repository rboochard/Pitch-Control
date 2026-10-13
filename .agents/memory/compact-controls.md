---
name: Compact controls
description: User intent for reducing whitespace in labeled buttons and input boxes without shrinking their text.
---

Use the shared Button size preference to remove whitespace in text buttons, input fields, and content cards without reducing their text size. Compact removes padding, Standard uses base spacing, and Spacious adds padding. Preserve usable minimum tap dimensions and keep the settings preview responsive.

**Why:** The user repeatedly asked to make buttons and boxes shorter and skinnier while keeping text size unchanged; they confirmed Compact should also tighten content cards. A prior 2–3px adjustment looked too subtle or had no effect, and an aggressive horizontal trim pushed the lineup submenu icon too close to the left edge.

**How to apply:** Route shared labeled controls and summary-card containers through the preference, make the visual difference obvious, clamp padding at zero, and preserve a 40px effective press area for compact buttons. Restore an inset on leading icons in submenu rows when compact padding removes it. Keep an outside inset around roster player cards in Compact mode so the identity box and expand control do not touch the edges, whether ratings are visible or hidden. Leave pitch dimensions and long-form editor/modal dimensions unchanged. Avoid global font or line-height changes in response to spacing requests.
