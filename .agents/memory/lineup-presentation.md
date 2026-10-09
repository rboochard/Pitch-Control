---
name: Lineup presentation
description: User intent for darker colors and optional player labels on pitch views.
---

Default pitch labels to nickname, falling back to first name. Allow independent switches for first name/nickname, last name, jersey number, and position; the last three start hidden.

**Why:** The user proposed first name or nickname as the default and requested show/hide options so the lineup could be simplified.

**How to apply:** Keep display controls inside Lineup, and apply their choices to the lineup pitch and both tactical phase diagrams without deleting names or numbers from player records. Keep empty slots identifiable.

Keep these presentation preferences device-wide rather than tied to teams or named lineup snapshots.

**Why:** These controls format the coach's view rather than changing a team's personnel or tactics; loading a lineup should not unexpectedly change the chosen level of detail.

Prefer slightly darker jersey palette colors and darker attribute colors, retaining the red–orange–yellow–green progression and outlined text.

**Why:** The user said the jersey colors need to be “a little darker” and that attribute colors should also be darker.

**How to apply:** Update existing preset kits consistently while retaining custom color choices. Avoid repeatedly modifying custom colors on reload.

Use the active theme’s primary color for GK and In Squad badges instead of a fixed yellow. Let roster attribute-group rating boxes use either the theme color or the rating gradient.

**Why:** The user clarified that GK and In Squad badges should change with the selected theme and need not remain bright yellow; they also requested a choice between theme-colored and rating-colored attribute badges.

**How to apply:** Use theme palette colors for GK and squad-count indicators. Keep the roster’s score gradient available and make the theme-color option follow the active palette.
