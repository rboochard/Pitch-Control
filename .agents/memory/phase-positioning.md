---
name: Player phase-positioning guides
description: Intent and boundaries for teaching assigned players attacking and defending positions.
---

Show assigned players their attacking and defending reference positions for each formation, with selectable styles and individual role instructions.

**Why:** The user asked for a way to show players their offensive and defensive positioning for each formation and options to select different types.

**How to apply:** Keep the working formation and assignments intact when changing views. These are coaching reference zones—not live tracking or empirically validated locations. Explain how the shape adapts with/without the ball rather than implying players should stand at fixed coordinates.

High-press defensive positioning and the high-press scoring modifier should stay consistent, and phase styles should be retained with named lineups.

**Why:** A saved tactical plan should not teach one defensive approach while evaluating players for another. The user also wants the attacking diagram as the default, with assignment changes behind an explicit Edit toggle.

**How to apply:** Default to the attacking reference diagram and allow switching to the defensive diagram. Show the selected attack and defense styles; keep inverted-back foot preference in player-fit controls only. It changes recommendations for fullback/wing-back roles, not pitch coordinates or attribute weights. Edit toggles to assignment slots; player taps outside Edit only open their positioning guide. Keep phase styles synchronized with saved lineups, separate from read-only Suggestions comparisons, and preserve actual left/right roles when mirroring the pitch.

Keep the assignment board and attacking/defensive reference boards at the same pitch proportions with matching markings, and keep a visible Exit control in full-screen view.

**Why:** The user asked for consistent pitch length and field lines across lineup and tactical views, plus full-screen viewing with a way back.

**How to apply:** Share field geometry and markings across assignment and positioning diagrams. Do not vary the pitch aspect or omit penalty/goal-box markings when switching modes; retain an explicit way to close full-screen view.

Player positioning guidance must use the active team’s selected age group and tactical style. Use simpler, more direct role cues for younger groups and retain fuller positional detail for older groups.

**Why:** The user asked that each player’s placement and guidance be checked against the age range selected for that team.

**How to apply:** Read the age group from the active team when producing offense/defense guidance. Keep advice aligned with the chosen formation, phase style, and role; do not substitute a different role or imply that coaching cues are validated rules.

Store formation positions on one canonical grid: longitudinal X runs from our goal (0) to the opponent's goal (100), and lateral Y runs left-to-right from 0 to 60. Use reference defensive-line heights around X=48 for high press, X=33 for mid block, and X=18 for low block. Convert to screen percentages only at the pitch boundary; a goalkeeper-end flip mirrors the longitudinal axis only.

**Why:** The user wants formation coordinates to scale with the field object and remain understandable across pitch sizes and orientations, with phase positions tied to the tactical guide they supplied.

**How to apply:** Keep built-in and custom coordinates field-relative. Preserve existing custom formation exports by translating their legacy screen percentages at the boundary, and apply the same screen transform to players and pitch markings.

Compact defensive diagrams must respect the structural differences between formation variations: a 3-4-3 drops its wide midfielders into a back five and its front wide players into midfield in mid/low blocks; a narrow 4-2-3-1 fans its attacking midfielders outward without changing their narrow attacking starts.

**Why:** Shape changes should represent the selected formation and phase, not apply one generic position-code adjustment that creates crowding or leaves defensive flanks uncovered.

**How to apply:** Keep base attacking positions as the formation's named structure, then make defensive phase transformations variation-aware and test each role's coordinate and instruction together.

Keep tactical choices separated into attacking width (narrow/balanced/wide), transition (keep shape/quick counter), and defensive block (high/mid/low). Keep the opposite-foot preference for fullbacks and wing-backs in team-level Auto-Fill settings, separate from phase tactics; player primary, preferred, and coach-approved positions remain on the player profile.

**Why:** The user agreed that player-fit controls are confusing inside formation tactics because they affect lineup selection, not the team's on-field shape.

**How to apply:** Auto-Fill foot preference may affect player-fit recommendations and automatic assignments, but must not alter pitch coordinates. Preserve legacy saved phase values by mapping wide to wide shape and counter to quick-counter transition.

Attacking width should preserve a separate outside outlet: narrow attacks bring wide attackers inside while fullbacks or wing-backs remain available outside; wide attacks stretch the front line and let flank defenders support from behind. Quick counters move forward runners and nearby midfield support forward while retaining the pivot and back line as cover. High presses need connected front, midfield, and defensive lines.

**Why:** The user asked to compare the physical diagrams with established coaching examples; those examples emphasize width, coordinated support, compact pressing lines, and defensive cover rather than isolated position shifts.

**How to apply:** Check every formation variation for both its structural roles and visible spacing. Keep diagrams as coaching reference zones, not exact universal coordinates, and avoid putting adjacent roles so close that the displayed markers or labels overlap.
