---
name: Compact controls
description: User intent for reducing whitespace in labeled buttons and input boxes without shrinking their text.
---

Keep three independent controls: Text size changes typography; Button size changes whitespace only; Interface scale changes typography, control/card dimensions, icons, and player markers throughout the app. Compact removes padding, Standard uses base spacing, and Spacious adds padding. Preserve usable minimum tap dimensions and keep the settings preview responsive.

**Why:** The user wants tighter controls without shrinking their text, then explicitly chose a separate app-wide scale instead of replacing Button size. They also confirmed Compact should tighten content cards. An aggressive horizontal trim pushed the lineup submenu icon too close to the left edge.

**How to apply:** Route shared controls, text, icons, player markers, and summary-card containers through the relevant independent preference. Clamp spacing at zero and preserve a usable press area. Restore an inset on leading icons in submenu rows when compact padding removes it. Keep an outside inset around roster player cards in Compact mode so the identity box and expand control do not touch the edges, whether ratings are visible or hidden. Do not let Button size change text or pitch proportions.
