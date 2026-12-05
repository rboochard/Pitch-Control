---
name: Roster presentation
description: Requirements for compact roster player rows and display preferences.
---

Use the active top-menu style for the selected row in the middle roster pane: secondary surface with a full theme-accent outline. Keep the compact selected-row contents and details-pane push animation.

**Why:** The user said the restored slim left-edge treatment still did not read as selected and pointed to the expanded left menu as the visual reference.

**How to apply:** Match the expanded menu's full accent outline and secondary fill rather than using a left-edge-only marker or a primary-filled row.

Roster rows show one display name, preferring nickname and falling back to first name. Keep jersey number and name prominent; show attribute-group ratings as compact badges. Overall and group-rating visibility are independent choices, with per-group visibility retained. The Main Label can be jersey number, primary position, or overall. Retain both first name and nickname in expanded player details.

Keep each rating-group label on a neutral surface with foreground text; color only the numeric rating box. Keep all six rating groups on one row. The roster's Gradient color choice applies to both Overall scores and attribute-group rating boxes. In dark mode, use moderately muted score fills—not near-black—and white numbers across compact rows, detail ratings, and Overall; Theme mode uses muted theme surfaces with readable foreground text. Preserve the brighter established colors in light mode.

**Why:** The user wants compact rows with controllable details, reported that light-mode group names were unreadable and the rating colors looked too dark, and explicitly rejected mixed number-text colors and wrapped rating groups. They also asked for Overall scores to use white text like Player Details and a badge size between Player Details and compact roster ratings.

**How to apply:** Keep roster view preferences saved on the device and consistent across teams, without changing player records or lineups; preserve the neutral label, single-row group layout, and separately colored rating-box treatment when the active team uses ratings. Dark-mode ratings should balance separation from the page surface with enough brightness to scan, without changing the app-wide palette or light-mode colors. Main Label = Overall moves the score into the left label, hides the duplicate right-side score, and places the jersey number at upper right. If team ratings are disabled, visually fall back to Jersey Number without overwriting the saved Main Label. When a section is hidden, remove its layout container rather than leaving an empty row.

Ratings are an optional team-level feature. Turning them off hides rating entry and scores, removes rating-based sorting and player/formation fit recommendations, and makes auto-fill rely on coach-approved and player-preferred positions. Preserve any existing rating values in local records and exports so enabling ratings later does not erase them.

**Why:** The user wants coaches to decide per team whether ratings are part of the workflow at all, while keeping existing data recoverable.

**How to apply:** Keep this setting on the shared TeamRecord (so it applies across that team's season rosters), default existing teams to enabled, and do not treat hidden rating values as deleted.

Keep cards and button-like controls throughout the app vertically compact by trimming excess padding without reducing text sizes or shrinking important touch targets. Any button-size adjustment should be scoped to the intended controls; Compact should remove whitespace, not shrink text.

**Why:** The user asked to reduce empty space at the top and bottom of roster cards while keeping text size unchanged, then asked to apply the same treatment to buttons across the app. A global sizing adjustment affected unrelated controls and the user said it threw off the app.

**How to apply:** Preserve existing shared button geometry. Make spacing changes narrowly in the specific controls that need them, preserving readable text and usable touch areas.

Keep access to player stats from the roster minimal so it does not compete with player details or ratings.

**Why:** The user asked for an unobtrusive option to show a player's stats and confirmed that the icon-only shortcut works well.

**How to apply:** Prefer a compact, clearly accessible shortcut on the player row; keep the full season and player selectors on the Stats screen.

On the Roster page, keep Add Player and settings on the title row, with the team/season selector on its own row below. Keep the title aligned with the actions, the brand label close to the title, and avoid extra top padding.

**Why:** The user found the full-width selector awkward, the brand/title gap too large, and extra top whitespace distracting.

**How to apply:** Let the selector shrink when its label is long; preserve a fixed-width Stats shortcut. When reducing top whitespace, move the full header row (including Add Player and settings) upward, then tighten the selector gap; do not offset only the title text.

Use readable Left foot, Right foot, or Both feet labels instead of cleat icons or unexplained L/R letters. Primary Position and Position Group are independent roster Display choices: primary shows the manually assigned role code; group shows FOR, MID, or DEF based on the most chosen positions, with GK for keepers. The user explicitly chose these uppercase group abbreviations. Position text belongs beside the jersey-number box, not at the far right of the row. Allow the primary position in that box instead, with the jersey number beside it prefixed by #.

**Why:** The user rejected cleat icons, found bare L/R letters unclear, and asked for distinguishable position text beside the number box with an option to swap the primary position into that box.

**How to apply:** Keep badges compact, accessible, and readable in every theme. Count distinct positions across Player and Coach selections once; show tied groups together instead of arbitrarily choosing one. Show the specific primary position in expanded details; leave unassigned information hidden. Primary position is optional and manual, not inferred from ratings or existing position lists, and does not restrict alternative playing positions.

Make the roster's number/primary-position box text prominent and use a dimmed, theme-tinted background for every player's box. Box text uses the same theme accent as the inline position/number, not the brighter general foreground. Keep roster names, identity details, and attribute ratings legible with larger text rather than extra padding.

**Why:** The user wanted larger box text and more theme color, then requested a darker/dimmer background, all identity details on the same line, and box text matching the green/theme color of the first item after the name.

**How to apply:** Keep padding compact and let larger text fit without clipping. Keep the name, inline position/number, position group, and finally foot preference together on one horizontal line, without a flexible name pushing metadata to the far right. Inline numbers and positions use the same theme accent. Allow overflow details to scroll rather than wrap into a second row. Preserve the separate attribute-rating row. This applies to either number or primary-position box mode, in both light and dark themes.

Primary-position box mode applies to every roster row, showing — for unassigned primary positions instead of silently falling back to a jersey-number box.

**Why:** The user saw only the first player switch because the fallback left other rows looking unchanged. Unassigned roles must remain explicit rather than being inferred or displaying a different box mode.

**How to apply:** Choosing primary-position box mode also enables primary-position visibility. Subsequent explicit visibility changes remain respected. Do not automatically assign primary roles from ratings or other position lists.

On wide split rosters, give the player picker enough width to show compact row details clearly while preserving a useful player-details pane. When the tools pane expands, keep the details pane beside the picker by sizing the tool pane to leave adequate width for both; do not wrap details below the visible row on desktop. Smoothly animate the picker width and card reflow, and visibly move the whole cards into their new positions; do not use only an inner-content bounce. Avoid duplicating selected-player details in the picker: compact the selected row by hiding its Overall, category-rating, and positions summaries, while retaining quick summaries for unselected players. Match the active top-menu treatment on the selected row: secondary fill and full accent outline. When a player changes, expand the incoming full right-side card from left to right at the pane edge nearest the selected row, pushing the old card out to the right without fading, scaling, or overlap; animate the card containers rather than only their text, and keep the pane slot stable. Keep left-pane resizing from interrupting the selection transition. Respect reduced-motion settings. Keep every rating tile inside its section even in narrow cards.

**Why:** The user said expanded sections initially blended together and the left roster pane needed more room, then found the stronger section contrast excessive and the selected-player details duplicated and too narrow when tools expanded. They asked for slower motion, rejected the old card fading beneath a wipe, and explicitly chose “Push old pane right.” They want the entire far-right card animated, not just the row or inner text. They also want the wide right-side details card more compact.

**How to apply:** Widen the picker rather than reducing text size or hiding information. Keep expanded section surfaces muted and value tiles inset, with theme colors reserved for ratings and selected-player emphasis. Keep the selected player's full profile on the right and compact their row on the left; keep Overall in the profile header and pin the wide details pane during roster scrolling so selecting a lower player does not hide it above the viewport. When controls expand, cap the tool pane responsively so the details pane remains at least 280px wide and visible beside the picker at desktop widths. On player changes, keep the pane in place; expand the full new card left-to-right from the pane's leading edge while translating the old full card right by exactly the same distance. Keep both opaque and unscaled. Avoid animating only the row or inner text. Tighten spacing only in the wide details card, preserving text sizes, readable insets, and usable action targets. Respect reduced motion. For left-pane expansion, drive the tools pane, picker, and details width from one shared progress value; separate timing can temporarily wrap the cards and make them snap. Animate the outer cards' actual widths and final positions instead of applying a temporary translate pulse, and leave enough room above the details pane's minimum width during the transition.
