#!/usr/bin/env node
// Bumps the app version and the Android build numbers, then shows the tag step.
// Usage: node scripts/version.cjs <major|minor|patch>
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

function bumpVersionCode(file) {
  const text = fs.readFileSync(file, 'utf8');
  const match = text.match(/versionCode\s+(\d+)/);
  if (!match) return null;
  const before = Number(match[1]);
  const after = before + 1;
  fs.writeFileSync(file, text.replace(/versionCode\s+\d+/, 'versionCode ' + after));
  return [before, after];
}

const appFile = path.join(root, 'app.json');
const pkgFile = path.join(root, 'package.json');
const current = readVersion(appFile);
if (current !== readVersion(pkgFile)) {
  console.error('app.json says ' + current + ', package.json says ' + readVersion(pkgFile));
  process.exit(1);
}

const [major, minor, patch] = current.split('.').map(Number);
const next = (level === 'major' ? [major + 1, 0, 0]
  : level === 'minor' ? [major, minor + 1, 0]
  : [major, minor, patch + 1]).join('.');

writeVersion(appFile, next);
writeVersion(pkgFile, next);
const phoneBuild = path.join(root, 'android/app/build.gradle');
const watchBuild = path.join(root, 'android/wear/build.gradle');
// The Gradle files carry their own name and install number, so set them too.
writeVersionName(phoneBuild, next);
writeVersionName(watchBuild, next);
const phone = bumpVersionCode(phoneBuild);
const wear = bumpVersionCode(watchBuild);

console.log('Pitch Control ' + current + ' -> ' + next);
console.log('APK version name set to ' + next + ' on the phone and the watch');
if (phone) console.log('phone versionCode ' + phone[0] + ' -> ' + phone[1]);
if (wear) console.log('watch versionCode ' + wear[0] + ' -> ' + wear[1]);
console.log('Next steps:');
console.log('  1. commit the version change with the work');
console.log('  2. git tag -a v' + next + ' -m "Pitch Control ' + next + '"');
console.log('  3. git push origin main v' + next);
