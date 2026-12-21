#!/usr/bin/env node
// Prints the release notes for one version from docs/release-notes.md.
// Usage: node scripts/release-notes.cjs <version>
const fs = require('node:fs');
const path = require('node:path');

const version = (process.argv[2] || '').replace(/^v/, '').trim();
if (!version) {
  console.error('Usage: node scripts/release-notes.cjs <version>');
  process.exit(1);
}

const file = path.join(__dirname, '..', 'docs', 'release-notes.md');
const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
const heading = '## ' + version;
const start = lines.findIndex((line) => line.replace(/\s+$/, '') === heading);
if (start === -1) {
  console.error('No "' + heading + '" section in docs/release-notes.md.');
  process.exit(1);
}

const body = [];
for (let i = start + 1; i < lines.length; i += 1) {
  if (/^#{1,2}\s/.test(lines[i])) break;
  body.push(lines[i]);
}
const text = body.join('\n').trim();
if (!text) {
  console.error('The "' + heading + '" section in docs/release-notes.md is empty.');
  process.exit(1);
}
console.log(text);
