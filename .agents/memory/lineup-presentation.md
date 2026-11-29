---
name: Lineup presentation
description: User intent for darker colors and optional player labels on pitch views.
---

Default pitch labels to nickname, falling back to first name. Allow independent switches for first name/nickname, last name, jersey number, and position; the last three start hidden.

**Why:** The user proposed first name or nickname as the default and requested show/hide options so the lineup could be simplified.

**How to apply:** Keep display controls inside Lineup, and apply their choices to the lineup pitch and both tactical phase diagrams without deleting names or numbers from player records. Keep empty slots identifiable.

Keep these presentation preferences device-wide rather than tied to teams or named lineup snapshots.

**Why:** These controls format the coach's view rather than changing a team's personnel or tactics; loading a lineup should not unexpectedly change the chosen level of detail.

Prefer slightly darker jersey palette colors and darker attribute colors, retaining the red–orange–yellow–green progression. Attribute text should be white without an outline.

**Why:** The user said the jersey colors need to be “a little darker” and that attribute colors should also be darker.

**How to apply:** Update existing preset kits consistently while retaining custom color choices. Avoid repeatedly modifying custom colors on reload.

Use the active theme’s colors for GK and Auto-fill indicators; do not force fixed yellow/lime. Omit a separate success banner when all 11 lineup slots are filled, but keep the compact selected count. Let roster attribute-group rating boxes use either the theme color or the rating gradient.

**Why:** The user clarified that status colors should follow the selected theme, requested theme-colored or rating-colored attribute badges, and asked to remove the full-lineup confirmation while keeping the interface concise.

**How to apply:** Use theme palette colors for GK and Auto-fill indicators. Keep the roster’s score gradient available and make the theme-color option follow the active palette.

Use Add lineup in the upper-right header beside Settings, like Add team, Add player, and Add match. Keep player counts off the Roster and Lineup headers so their structure matches the other main screens.

**Why:** The user said the player-count lines make Roster and Lineup structurally different from the other screens.

**How to apply:** Keep player fit available through the Suggestions tab rather than adding a count or extra shortcut row above the Roster list. Add lineup creates a named copy of the current pitch; keep switching and updating existing named lineups available without replacing them unintentionally.

Offer field appearance inside Lineup Display, including a translucent theme tint and a way back to grass colors. Treat it as a device-wide viewing preference, not a saved tactical or team property.

**Why:** The user requested a translucent field matching the app theme, classic field colors, and alternate field colors; changing appearance must not change formations or personnel.

**How to apply:** Keep edit, offensive, defensive, and full-screen pitch appearance consistent. Update label and marking contrast with the selected field surface without making player markers translucent.

Use the same small up/down chevron as other menus on expandable rows in Formation, Adjust, and Display. Keep short toolbar labels, bordered disclosure rows, independently expandable sections, and compact text-only choice chips. Keep explanations behind tappable info icons.

**Why:** The user repeatedly said matching buttons alone still left different workflows. They explicitly prefer the Formation subtab and asked for the other two menus to work like it, with less text in Adjust.

**How to apply:** Opening a toolbar menu should directly show its settings, not another collapsible parent. Avoid repeated panel titles when the selected toolbar label already identifies the section. Keep Formation, Adjust, and Display choice boxes the same size. Preserve settings when sections collapse; label visibility remains multi-select while formation, shape, field, and tactical styles are single-choice.

Keep the Roster and Lineup submenus consistent in disclosure rows, chevrons, choice sizing, and selected-state contrast. Use the same shared top-menu palette as Roster and Matches for Lineup’s Formation, Adjust, and Display controls; do not substitute nested-choice colors. Unselected choices should have a clearly visible outlined surface rather than blending into the panel.

**Why:** The user asked for the roster submenus to look and feel like the lineup submenus, and said lineup options were difficult to distinguish from their background.

**How to apply:** Use the shared theme-driven top-menu palette for the three Lineup toolbar controls and the same theme-driven option palette and compact layout for their submenu choices, while preserving the roster’s existing Search, Sort, and Display behavior.

On wide Lineup layouts, place each expanded control panel immediately below its own trigger and before the next control. Keep the compact horizontal toolbar’s full-width expansion below the row.

**Why:** The user said the wide layout looked strange when options appeared beneath all three controls instead of directly under the selected one.

**How to apply:** Group each stacked wide control with its expanded content; do not constrain the panel to a third of the width on compact layouts.

For expanded Lineup sections, follow the shared page-background and bottom-divider treatment in [Expanded menu surfaces](expanded-menu-surfaces.md).

**Why:** The user chose the bottom-divider treatment from previews because nested filled panels reuse the background too much.

**How to apply:** Keep disclosure controls and choices interactive and theme-styled, but avoid an extra filled container behind expanded content.

In Lineup → Formation, place Formation Fit before Base Formation. Wrap the Base Formation choices onto rows, and keep Customize Current Formation inside that disclosure instead of as a separate button. Do not add an explanatory note below the top Formation menu.

**Why:** The user asked to reduce extra text and controls, keep customization with the base-formation choices, and avoid sideways scrolling.

**How to apply:** Keep the Base Formation choices in a wrapping layout; reveal the customize action when that section opens.

On all landscape Lineup screens, keep the field upright with the goals at the top and bottom instead of turning it sideways. Provide a device-wide Height/Width fit choice, defaulting to Height. Center the phase summary over the field (and goal), not over the field-plus-phase-control group. Avoid stretching the saved-lineup selector and control rail across the full workspace.

**Why:** The user said the sideways field and full-width controls looked odd on the Fold8 screen, then asked for the summary to align with the goal and a width-versus-height fit choice.

**How to apply:** In Height mode, fit the upright field to the available viewport height. In Width mode, use the measured pitch workspace width, reserving the phase slider width where present; preserve the field's aspect ratio in both modes and allow vertical scrolling for width-fit views. Keep the summary width aligned to the field itself, excluding the phase slider.

On wide screens, use a rounded vertical phase rail beside the field, about half the soccer-ball handle’s width and colored to match its outline. Use a muted ball fill, with the ball centered on the shorter track for Offense and Defense. While dragging, move the ball continuously without changing phase; on release, spring it to the nearest endpoint and commit that phase. Keep tap-to-select and scale player markers to pitch width while clamping them inside its edges.

**Why:** The user preferred the ball itself to show which side of the field is active, rather than bulky or sideways text buttons.

**How to apply:** Keep the field upright and size it from the selected fit mode: measured available viewport height for Height, measured pitch workspace width for Width. Make the phase track narrow, accessible, and interactive by tap or swipe.

**Why:** The user approved a direct-follow drag with a spring settle so changing sides feels responsive rather than jumping immediately between endpoints.

**How to apply:** Do not switch the selected phase during the drag; commit it on release. Keep the Offense and Defense tap targets available.
