# Release notes

Each GitHub release shows the section below that matches its version number,
under "What changed", then the install steps. `scripts/sync-release-notes.cjs`
copies these sections to release pages that already exist.

Write for a coach: short lines, common words, and what changes in the app.

## How to add a version

Add a section at the top of this file when you start a release:

    ## X.Y.Z

    - One change per line.
    - Say what the user sees or does.

`pnpm run release` stops when the new version has no section or no `- ` line.
When a tag is pushed by hand without a section, the build lists the commit
titles instead, so the release never has an empty list.

## 1.3.22

- Formation editor: marker names no longer get cut off on 320 px wide screens.
- Formation editor: saved player spots now stay inside the pitch.
- Saved formations keep every marker inside the pitch on the lineup screen too.
- New base shapes for 4-4-2, 4-4-2 diamond, 4-2-3-1 and 3-5-2.

## 1.3.21

- Formation editor: marker names stay whole on 320 px wide screens.
- Role codes such as CDM and CAM no longer clip.
- Markers near the touchline stay inside the pitch.

## 1.3.20

- Formation editor: marker names hide when two full labels would touch, and a short role code shows instead.
- The selected marker stays full size and on top.

## 1.3.19

- Formation editor: each block tab now shows the built-in grid for the current base formation.
- The High press tab keeps high-press positions even when the team tactic is not High press.

## 1.3.18

- Formation blocks now use natural line heights in every shape.
- The tactic menu shows a short summary for each option.
- The formation editor now edits each block on its own tab.

## 1.3.17

- Formation block shapes now match real football shapes: narrower low blocks, tucked-in back lines, and wide players on the touchline.

## 1.3.16

- The Offense block shift now applies to all built-in formations: high press raises the attacking lines, and low block drops them.
- Custom formations keep their own base attack positions.

## 1.3.15

- 4-3-3: the attacking line now moves with the defensive block.
- Each 4-3-3 variation has its own Offense and Defense grid.
- Settings categories use 4 + 3 rows on phones, with labels centered before the arrow.

## 1.3.12

- Settings categories stay in even rows.
- Internal: the test job sets up Java 17 and retries network faults.

## 1.3.11

- The practice screen list, Growth search, and day view load faster.

## 1.3.9

- The watch menu shows today's practice and match first; older items sit under Other days.
- Practice is blocked while a match is live.

## 1.3.8

- New practice insights: attendance, drill, and check-in views on the phone.
- New practice mode on the watch, with practice attendance sync to the phone.

## 1.3.7

- Internal: one shared browser test setup and a new Stats and Team Manager smoke test. No visible change.

## 1.3.6

- Internal: Team Manager, Practices, and Stats split into smaller modules. No visible change.

## 1.3.5

- New backup reminder on Team: it shows when saved data has no recent full backup.
- Dismiss hides the reminder for 7 days. A full backup clears it.
- Internal: Game Day code split into smaller modules.

## 1.3.4

- The update help names the CPU-specific phone APK file for each phone.

## 1.3.3

- The phone APK now comes in two smaller files by CPU type: phone-arm64-v8a for most phones, and phone-armeabi-v7a for older phones.
- The app update in Settings picks the right file by itself.
- Phones on 1.3.2 get one universal phone APK, so they can update from inside the app.

## 1.3.2

- Internal: new one-command release script that runs the checks before it bumps the version and tags the release. No visible change.

## 1.3.1

- Internal: the live match clock moved into its own component, so ticking does not redraw the rest of Game Day. No visible change.

## 1.3.0

- The app now checks for an update at start and shows a small notice when a new version is ready.

## 1.2.34

- The Game Day screen redraws less, so live updates are faster.

## 1.2.32

- The Game Day event log and wide Roster grid now draw only the rows on screen, so long lists stay fast.
- Long screens use the same faster lists.
- The phone checks watch updates when you ask, not all the time.
- Saved teams save faster: unchanged data is reused on each edit.
- Local data uses a smaller format, and Android encryption runs in the background so large saves do not slow the screen.
- The APK build and tests now retry when the network drops.

## 1.2.29

- An open menu now scrolls back to the top when its content changes.
- Internal: the APK build runs the typecheck and tests first, and browser tests clean up better. No visible change.

## 1.2.28

- Team: foot-fit choice.
- The live clock now updates every second.
- Internal: browser test fixes.

## 1.2.27

- The running clock now updates every second.
- Event choice options keep their full height inside the folded clip on Android.

## 1.2.26

- Event choice sections now unfold, fade, and turn their arrow like the page menus.

## 1.2.25

- Tapping another open portrait menu keeps the options open and swaps them in place.
- The new options fade in over 220 ms, and the arrow stays up.

## 1.2.24

- Portrait menu options keep their full height on Android, so they open, switch, and close correctly.

## 1.2.23

- Portrait menus unfold their options down from the button row, and the content below moves with them.
- The arrow turns at the same time. Close folds the options back up.
- Switching to another menu closes the old one first.

## 1.2.22

- Tapping another icon while a menu is open now closes the old menu like a normal close, then opens the new one.

## 1.2.21

- Every open menu keeps 12 px of space between its items and the icon rail.

## 1.2.20

- The menu bar slides out from behind its icon like a drawer and slides back behind it.
- The content slides down out of the bar after the bar is out, to a 12 px gap.

## 1.2.19

- The line is back between the icon and the bar.
- The bar grows out of the icon and back into it with the pane.
- Options come out of the bar from below.

## 1.2.18

- The open icon and its bar share one outline, with no line between them.

## 1.2.17

- The small icons slide out into the big buttons, then the open option grows down from a fixed top edge.

## 1.2.16

- The menu column and panel move together on Lineup, Matches, Stats, and Practices, with one duration.
- The menu slides out on close.

## 1.2.15

- The update panel now reads the installed version from the APK itself.
- The install number follows the version name.

## 1.2.14

- The build now stops when the tag and app.json disagree, so the update panel always shows the true installed version.

## 1.2.13

- Same code as 1.2.12, with a new version number so the in-app update finds it.

## 1.2.12

- Wide menus reserve their space in one step on every page.
- Every page uses one shared header action button.

## 1.2.11

- The landscape menu and pitch column take their width from the measured row.
- Settings category buttons share one width.
- The install button hides when the version matches.

## 1.2.10

- The landscape pitch column has an exact width, so the pitch stays centered when the menu opens.

## 1.2.9

- The Before kickoff card spans the match row, and the clock keeps its width.
- The Practices picker opens.

## 1.2.8

- The landscape lineup card shrinks to fit, so nothing is cut off.

## 1.2.7

- The landscape pitch fits better.
- Match side columns are laid out for landscape.
- Settings rows wrap.

## 1.2.6

- The menu row stays in place after a fold.
- Landscape columns now use percent widths.

## 1.2.5

- The watch icon is sized like the app icon. The phone is unchanged.

## 1.2.4

- The watch can update itself, with its own icon on its update screen.

## 1.2.3

- The watch can update itself, and unchanged watch builds are skipped.

## 1.2.2

- The top menu buttons now have a real minimum width and wrap.

## 1.2.1

- Install app updates from inside Settings.
- New download page for each version, with phone-only install help.
