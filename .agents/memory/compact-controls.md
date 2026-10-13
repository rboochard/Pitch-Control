---
name: Compact controls
description: User intent for reducing whitespace in labeled buttons and input boxes without shrinking their text.
---

Use the shared Button size preference to remove whitespace in text buttons, input fields, and content cards without reducing their text size. Compact removes padding, Standard uses base spacing, and Spacious adds padding. Preserve usable minimum tap dimensions and keep the settings preview responsive.

**Why:** The user repeatedly asked to make buttons and boxes shorter and skinnier while keeping text size unchanged; they confirmed that Compact should also tighten content cards such as player and match summaries.

**How to apply:** Route shared labeled controls and summary-card containers through the preference, clamp padding at zero and tap dimensions at 40px, and leave pitch dimensions and long-form editor/modal dimensions unchanged. Avoid global font or line-height changes in response to spacing requests.
