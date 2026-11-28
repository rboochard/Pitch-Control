---
name: Animated rail layout tests
description: Browser-test guidance for measuring progressive pane transitions.
---

In browser tests, wait for the progressive rail's animated layout to reach its expected geometry before measuring gaps or pane widths. An expanded/collapsed accessibility state can update before Reanimated finishes its width and translation transition.

**Why:** Immediate measurements can reflect an in-between animation frame and cause flaky spacing assertions.

**How to apply:** After a menu action, wait for a target rectangle or spacing condition instead of relying only on `aria-expanded`.
