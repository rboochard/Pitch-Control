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

Keep the GK and In Squad highlights yellow in every app color theme, and offer a neutral gray theme.

**Why:** The user wants a gray-based theme while retaining the familiar yellow goalkeeper and squad-count indicators across themes.

**How to apply:** Use a shared semantic highlight color for those indicators; do not let per-theme accent colors replace it.
