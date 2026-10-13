---
name: Compact controls
description: User intent for reducing whitespace in labeled buttons and input boxes without shrinking their text.
---

Use the shared Button size preference to remove whitespace in text buttons and input fields without reducing their text size. Compact removes padding, Standard uses base spacing, and Spacious adds padding. Preserve usable minimum tap dimensions and keep the settings preview responsive.

**Why:** The user repeatedly asked to make buttons and boxed controls shorter and skinnier while keeping text size unchanged; the prior Compact setting did not actually reduce padding.

**How to apply:** Route shared labeled controls through the preference, clamp padding at zero and tap dimensions at 40px, and leave long multiline editor/modal dimensions unchanged. Avoid global font or line-height changes in response to spacing requests.
