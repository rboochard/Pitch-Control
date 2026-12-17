#!/usr/bin/env node
// Bumps the release number, and the APK version of the parts that changed.
// Usage: node scripts/version.cjs <major|minor|patch>
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const level = process.argv[2];
const LEVELS = ['major', 'minor', 'patch'];
if (!LEVELS.includes(level)) {
  console.error('Usage: node scripts/version.cjs <' + LEVELS.join('|') + '>');
  process.exit(1);
}

function readVersion(file) {
  const match = fs.readFileSync(file, 'utf8').match(/"version":\s*"([^"]+)"/);
  if (!match) throw new Error('No version field in ' + file);
  return match[1];
}

function writeVersion(file, version) {
  const text = fs.readFileSync(file, 'utf8');
  const next = text.replace(/("version":\s*")[^"]+(")/, '$1' + version + '$2');
  if (next === text) throw new Error('No version field in ' + file);
  fs.writeFileSync(file, next);
}

function writeVersionName(file, version) {
  const text = fs.readFileSync(file, 'utf8');
  const next = text.replace(/versionName\s+"[^"]*"/, 'versionName "' + version + '"');
  if (next === text) throw new Error('No versionName in ' + file);
  fs.writeFileSync(file, next);
}

// The install number follows the version name: 1.2.15 becomes 10215. A new
// version always has a bigger number, so Android accepts the update over the
// APK that is already on the phone or the watch.
function versionCode(version) {
  const [major, minor, patch] = version.split('.').map(Number);
  return major * 10000 + minor * 100 + patch;
}

function writeVersionCode(file, version) {
  const text = fs.readFileSync(file, 'utf8');
  const match = text.match(/versionCode\s+(\d+)/);
  if (!match) return null;
  const before = Number(match[1]);
  const after = versionCode(version);
  fs.writeFileSync(file, text.replace(/versionCode\s+\d+/, 'versionCode ' + after));
  return [before, after];
}

function readVersionName(file) {
  const match = fs.readFileSync(file, 'utf8').match(/versionName\s+"([^"]*)"/);
  return match ? match[1] : 'unknown';
}

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8' });
}

function lines(text) {
  return text.split('\n').map((line) => line.trim()).filter(Boolean);
}

// Reads the files that differ from the last tag, plus new files that are not
// committed yet. A part with no changed file keeps its old APK version.
function changedFiles() {
  const top = git(['rev-parse', '--show-toplevel'], root).trim();
  let tag = '';
  try {
    tag = git(['describe', '--tags', '--abbrev=0'], root).trim();
  } catch {
    tag = '';
  }
  const files = new Set(lines(git(['ls-files', '--others', '--exclude-standard'], top)));
  if (tag) lines(git(['diff', '--name-only', tag], top)).forEach((file) => files.add(file));
  const relative = path.relative(top, root).split(path.sep).join('/') + '/';
  return { tag, relative, files: [...files] };
}

const appFile = path.join(root, 'app.json');
const pkgFile = path.join(root, 'package.json');
const current = readVersion(appFile);
if (current !== readVersion(pkgFile)) {
  console.error('app.json says ' + current + ', package.json says ' + readVersion(pkgFile));
  process.exit(1);
}

const { tag, relative, files } = changedFiles();
const watchPrefix = relative + 'android/wear/';
const inProject = files.filter((file) => file.startsWith(relative));
const watchChanged = inProject.some((file) => file.startsWith(watchPrefix));
const phoneChanged = files.some((file) =>
  file === 'pnpm-lock.yaml' ||
  (file.startsWith(relative) &&
    !file.startsWith(watchPrefix) &&
    !file.startsWith(relative + 'docs/')));

if (!watchChanged && !phoneChanged) {
  console.error('No phone or watch file changed since ' + (tag || 'the start') + '. No version change.');
  process.exit(1);
}

const [major, minor, patch] = current.split('.').map(Number);
const next = (level === 'major' ? [major + 1, 0, 0]
  : level === 'minor' ? [major, minor + 1, 0]
  : [major, minor, patch + 1]).join('.');

// app.json and package.json hold the release number. Each APK gets that
// number only when its own code changed.
writeVersion(appFile, next);
writeVersion(pkgFile, next);

console.log('Pitch Control ' + current + ' -> ' + next + (tag ? ' (since ' + tag + ')' : ''));

const phoneBuild = path.join(root, 'android/app/build.gradle');
const watchBuild = path.join(root, 'android/wear/build.gradle');

if (phoneChanged) {
  writeVersionName(phoneBuild, next);
  const phone = writeVersionCode(phoneBuild, next);
  console.log('phone changed: version ' + next + (phone ? ', versionCode ' + phone[0] + ' -> ' + phone[1] : ''));
} else {
  console.log('phone did not change: it stays ' + readVersionName(phoneBuild));
}

if (watchChanged) {
  writeVersionName(watchBuild, next);
  const wear = writeVersionCode(watchBuild, next);
  console.log('watch changed: version ' + next + (wear ? ', versionCode ' + wear[0] + ' -> ' + wear[1] : ''));
} else {
  console.log('watch did not change: it stays ' + readVersionName(watchBuild));
}

// release.cjs commits, tags, and pushes by itself. Skip the manual steps there.
if (!process.env.PITCH_CONTROL_RELEASE) {
  console.log('Next steps:');
  console.log('  1. commit the version change with the work');
  console.log('  2. git tag -a v' + next + ' -m "Pitch Control ' + next + '"');
  console.log('  3. git push origin main v' + next);
}
