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
| `app.json` | `expo.version` | source of the number |
| `package.json` | `version` | same number, for tools |
| `android/app/build.gradle` | `versionName`, `versionCode` | name and install number on the phone |
| `android/wear/build.gradle` | `versionName`, `versionCode` | name and install number on the watch |

The bump script writes the same number to all four files, so the name in the
APK always matches the tag.

`versionCode` is a whole number. It must grow for every APK that you install
over an old one. The script below adds one to both.

## Steps for one change

1. Run `pnpm run release:version minor` (or `major`, or `patch`).
2. Commit the code and the version change together.
3. Tag that commit: `git tag -a v1.2.0 -m "Pitch Control 1.2.0"`.
4. Push the commit and the tag: `git push origin main v1.2.0`.

Pushing the tag also builds both APKs and makes a GitHub release, so the
phone can install the new version from a web page. See
[Get the APKs from GitHub and install them](apk-download-and-install.md).

Do not move a tag. If a release is wrong, make a new patch version.

## Tags so far

| Tag | Commit | What changed |
| --- | --- | --- |
| `v1.0.0` | `16685b0` | App as it stood after the Replit import |
| `v1.1.0` | `f7bea5c` | Narrow context reads, cached key, diagnostics export |
| `v1.1.1` | `6558756` | Reuse unchanged matches when saving |
| `v1.2.0` | `607cbc4` | One storage slice per match, cloud build, download page |
