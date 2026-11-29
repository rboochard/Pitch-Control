---
name: Progressive pane sizing
description: Shared width behavior for expandable left-side controls.
---

Size expanded left panes from available screen width with minimum and maximum bounds; do not resize them to each menu label or option. Keep the collapsed icon rail fixed and preserve a small inset before the main pane.

**Why:** Content-measured widths make the main pane jump when users switch menus, while a bounded responsive width stays predictable across pages and screen sizes.

**How to apply:** Use the shared progressive pane sizing for every left-pane page. Avoid local width caps that conflict with the shared range.
