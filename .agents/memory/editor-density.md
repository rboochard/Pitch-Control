---
name: Player editor density
description: User preferences for compact positions and collapsible evaluation sections.
---

Keep position controls compact, with player picks, coach approvals, and attribute fit alongside the position name rather than in tall cards.

**Why:** The user said positions “take up a lot of space right now” and asked for the same compact treatment as attribute rows.

**How to apply:** Preserve independent choices and fit information without restoring the tall card layout.

Major editor sections and rating categories should collapse to useful summaries. Use slightly larger, bold headings. Category scores belong on their collapsible headers, not in duplicate summary cards at the top.

**Why:** The user asked for collapsible summaries and larger bold headings, then confirmed, “That looks better.” They later said top category averages were unnecessary now that collapsed groups show them.

Position choices should have collapsible Goalkeeper, Defense, Midfield, and Attack groups. GK selection in either Player or Coach replaces the separate goalkeeper checkbox.

**Why:** The user requested position groups/subgroups and said the goalkeeper checkbox was unnecessary because GK is selected in the position section.

**How to apply:** Preserve legacy keepers by representing their old designation in the position controls. Deselecting GK must not discard their existing goalkeeper ratings.

Rated-position coverage counts should sit beside the position-group name, not beside the right-aligned fit score.

**Why:** The user found a right-side `0/1` count visually conflicts with the position-fit scores below.

**How to apply:** Keep coverage visible inline with the group label so the fit badge remains visually separate from the detailed rating column.

Category scores should appear as numbers in color-coded boxes, without the word “average” beside them.

**Why:** The user explicitly requested that presentation.

**How to apply:** Use the darker red–orange–yellow–green scale and outlined numbers in collapsible category headers. Leave unknown scores unknown.

Category-average badges in rating-group headers should be larger than individual rating boxes, with their value text matching the category heading size.

**Why:** The user wants rating-group headers to read as headers and category scores to be more prominent than individual values. Both should still follow the app’s text-size setting.

**How to apply:** Give category buttons enough padding to show the score-box outline clearly. Match category score text to the heading while preserving responsive text scaling.

**How to apply:** Keep category scores visible when that category is collapsed. Keep edited values outside collapsed content so closing, reopening, and saving sections never loses player evaluations.

Disclosure buttons should sit outside the background panel containing the content they expand. Render the trigger first, then place expanded content in a separate panel below it. On Player Details, use one equal-width bottom action row with Cancel on the left and Save on the right.

**Why:** The user explicitly rejected dropdown triggers embedded in the panel they reveal and asked for paired, equally sized Cancel/Save actions.

**How to apply:** Keep the disclosure surface and its content panel as siblings across nested editor sections; reuse the same surface roles rather than adding extra color tiers.
