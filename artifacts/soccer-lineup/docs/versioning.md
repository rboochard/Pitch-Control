# Version numbers

The app uses three numbers: `MAJOR.MINOR.PATCH`, for example `1.2.0`.
One released state on `main` gets one Git tag: `v1.2.0`.

## Which number to change

- **MAJOR** (`2.0.0`): a saved backup no longer loads, or a coach must redo work
  after the update.
- **MINOR** (`1.3.0`): a new feature, or a change a coach can see. Saved data
  keeps working.
- **PATCH** (`1.2.1`): a fix or a speed change. Nothing new to learn.

## Where the number lives

| File | Field | Use |
| --- | --- | --- |
| `app.json` | `expo.version` | source of the release number |
| `package.json` | `version` | same number, for tools |
| `android/app/build.gradle` | `versionName`, `versionCode` | name and install number on the phone |
| `android/wear/build.gradle` | `versionName`, `versionCode` | name and install number on the watch |

The bump script moves `app.json` and `package.json` to the new number every
time. It moves an APK version only when that APK's own code changed since the
last tag. So one release can have a new watch version and an old phone
version, or the other way round.

A part that did not change keeps its old APK in the new release. The file name
holds its old number, so the phone and the watch see no update for it.

`versionCode` is a whole number that Android reads to compare two APKs. It
comes from the version name: `1.2.15` becomes `10215` (major 1, minor 2, patch
15). A new version always has a bigger number, so Android accepts the update.
The build and `scripts/version.cjs` both use this rule, so the number can never
fall behind the APK that is already on the phone.

## Steps for one change

From the repo root, on branch `main`, run one command:

```sh
cd artifacts/soccer-lineup
pnpm run release patch "Move the live match clock into its own component"
```

Use `minor` or `major` in place of `patch`. The message is the commit message.
If you leave it out, the script uses `Pitch Control X.Y.Z`.

Before you run the script, write the notes for the new number in
[Release notes](release-notes.md). The script stops when that section is
missing or has no `- ` line.

The script does these steps in order:

1. Runs the typecheck, the unit tests, and the browser tests that the build
   runs. It uses Chrome from `CHROMIUM_PATH`, or finds Chrome on the machine.
   If a check fails, the script stops before it changes any version.
2. Runs `scripts/version.cjs` to bump the version. It reads the files that
   changed since the last tag and bumps only the parts that changed.
3. Stages the tracked changes and the new files in the app, then commits them.
4. Makes the tag `vX.Y.Z` on that commit.
5. Pushes `main` and the tag to `origin` in one push.

Pushing the tag also builds both APKs and makes a GitHub release, so the
phone can install the new version from a web page. See
[Get the APKs from GitHub and install them](apk-download-and-install.md).

You can also run the steps by hand:

1. Run `pnpm run release:version minor` (or `major`, or `patch`).
2. Commit the code and the version change together.
3. Tag that commit: `git tag -a v1.2.0 -m "Pitch Control 1.2.0"`.
4. Push the commit and the tag: `git push origin main v1.2.0`.

Do not move a tag. If a release is wrong, make a new patch version.

## Release notes

[docs/release-notes.md](release-notes.md) holds the change list for each
version. Each GitHub release shows the section for its version under "What
changed", then the install steps.

Add a section at the top of the file for the new number before you release:

    ## X.Y.Z

    - Short line that says what a coach sees.

When a tag is pushed by hand without a section, the build lists the commit
titles instead, so the release page never has an empty list.

To copy the notes in the file to the release pages that already exist, run:

```sh
node scripts/sync-release-notes.cjs
```

Push the version commit and its tag in the same command. A tag on an older
commit starts a build with the old number in `app.json`. The app then shows
that old number as the installed version and keeps asking for the update. The
build now stops when the tag and `app.json` disagree.

## Tags so far

Tags from `v1.2.29` on are listed in [Release notes](release-notes.md).

| Tag | Commit | What changed |
| --- | --- | --- |
| `v1.0.0` | `16685b0` | App as it stood after the Replit import |
| `v1.1.0` | `f7bea5c` | Narrow context reads, cached key, diagnostics export |
| `v1.1.1` | `6558756` | Reuse unchanged matches when saving |
| `v1.2.0` | `607cbc4` | One storage slice per match, cloud build, download page |
| `v1.2.4` | `1c54372` | Watch can update itself, own icon on its update screen |
| `v1.2.5` | `0571710` | Watch icon sized like the app icon; phone unchanged |
| `v1.2.6` | `4bfb90b` | Menu row after a fold, landscape columns by percent; watch unchanged |
| `v1.2.7` | `9e47812` | Landscape pitch fit, match side columns, wrapped Settings rows; watch unchanged |
| `v1.2.8` | `bcb4786` | Landscape lineup card shrinks to fit, so nothing is cut off; watch unchanged |
| `v1.2.9` | `9399a29` | Before kickoff card spans the match row, clock keeps its width, Practices picker opens; watch unchanged |
| `v1.2.10` | `81b3b35` | Landscape pitch column has an exact width, so the pitch stays centred when the menu opens; watch unchanged |
| `v1.2.11` | `bd6de5e` | Landscape menu and pitch column take their width from the measured row; Settings category buttons share one width; install button hidden when the version matches; watch unchanged |
| `v1.2.12` | `74624fe` | Wide menus reserve their space in one step on every page; one shared header action button on every page; watch unchanged |
| `v1.2.13` | `74624fe` | Same code as 1.2.12, with a new version number so the in-app update shows it; watch unchanged |
| `v1.2.14` | `cd7ffad` | The build stops when the tag and `app.json` disagree, so the panel shows the true installed version; watch unchanged |
| `v1.2.15` | `cd495bb` | The panel reads the installed version from the APK itself; the install number follows the version name; watch unchanged |
| `v1.2.16` | `347dbe4` | Menu column and panel move together on Lineup, Matches, Stats and Practices, with one duration; the menu slides out on close; watch unchanged |
| `v1.2.17` | `a327483` | The small icons slide out into the big buttons, then the open option grows down from a fixed top edge; watch unchanged |
| `v1.2.18` | `d3ca2a2` | The open icon and its bar share one outline, with no line between them; watch unchanged |
| `v1.2.19` | `0eb5f11` | The line is back between the icon and the bar; the bar grows out of the icon and back into it with the pane; the options come out of the bar from below; watch unchanged |
| `v1.2.20` | `1bff0f9` | The bar slides out from behind its icon like a drawer and slides back behind it; 300 ms moves; the data slides down out of the bar after the bar is out, to a 12 px gap; watch unchanged |
| `v1.2.21` | `f60367b` | Every open menu keeps 12 px of space between its items and the icon rail; no card or field touches an icon; watch unchanged |
| `v1.2.22` | `f22251f` | Tapping another icon while a menu is open closes the old menu like a normal close, then opens the new one like a normal open; watch unchanged |
| `v1.2.23` | `316e8a2` | Portrait menus unfold their options down from the button row, the content below moves with them, and the chevron turns at the same time; close folds up and a switch closes the old menu first; wide menus and the watch are unchanged |
| `v1.2.24` | `61aa084` | Portrait menu options keep their full height on Android, so they open, switch, and close on the phone; wide menus and the watch are unchanged |
| `v1.2.25` | `8e9eb2e` | A portrait menu switch keeps the panel open and swaps the options in place, moving the height straight to the new menu and fading the new options in over 220 ms; wide menus and the watch are unchanged |
| `v1.2.26` | `741615f` | Event choice sections unfold, fade, and turn their chevron like the page menus; wide menus and the watch are unchanged |
| `v1.2.27` | `8386aa8` | The running clock updates every second, and event choice options keep their full height inside the folded clip on Android; wide menus and the watch are unchanged |
| `v1.2.28` | `e370d4c` | Team foot-fit choice, live clock every second, and browser test fixes; wide menus and the watch are unchanged |
