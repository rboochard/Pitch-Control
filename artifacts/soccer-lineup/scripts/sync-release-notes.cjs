#!/usr/bin/env node
// Copies each version's notes from docs/release-notes.md into its GitHub
// release page. The install text already on the page is kept.
// Usage: node scripts/sync-release-notes.cjs [owner/repo]
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const notesFile = path.join(root, 'docs', 'release-notes.md');
const repo = process.argv[2] || 'rboochard/Pitch-Control';

function readNotes() {
  const lines = fs.readFileSync(notesFile, 'utf8').split(/\r?\n/);
  const notes = new Map();
  let version = null;
  let body = [];
  const save = () => {
    if (!version) return;
    const text = body.join('\n').trim();
    if (text) notes.set(version, text);
  };
  for (const line of lines) {
    const match = line.match(/^##\s+(\d+\.\d+\.\d+)\s*$/);
    if (match) {
      save();
      version = match[1];
      body = [];
    } else if (/^#{1,2}\s/.test(line)) {
      save();
      version = null;
      body = [];
    } else if (version) {
      body.push(line);
    }
  }
  save();
  return notes;
}

function githubToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  if (process.env.GH_TOKEN) return process.env.GH_TOKEN;
  const filled = execFileSync('git', ['credential', 'fill'], {
    cwd: root,
    encoding: 'utf8',
    input: 'protocol=https\nhost=github.com\n\n',
  });
  const line = filled.split(/\r?\n/).find((entry) => entry.startsWith('password='));
  if (!line) throw new Error('No GitHub token. Set GITHUB_TOKEN or sign in with git.');
  return line.slice('password='.length);
}

function installText(body) {
  const marker = '\n## Install\n';
  const index = body.indexOf(marker);
  if (index !== -1) return body.slice(index + marker.length).trim();
  if (body.startsWith('## What changed')) return '';
  return body.trim();
}

function releaseBody(version, notes, oldBody) {
  const install = installText(oldBody || '');
  const parts = ['## What changed in ' + version, '', notes];
  if (install) parts.push('', '## Install', '', install);
  return parts.join('\n');
}

async function main() {
  const token = githubToken();
  const notes = readNotes();
  console.log('Read notes for ' + notes.size + ' versions from docs/release-notes.md.');
  let updated = 0;
  let unchanged = 0;
  let skipped = 0;
  for (let page = 1; ; page += 1) {
    const response = await fetch(
      'https://api.github.com/repos/' + repo + '/releases?per_page=100&page=' + page,
      {
        headers: {
          Authorization: 'Bearer ' + token,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'pitch-control-release-notes',
        },
      },
    );
    if (!response.ok) throw new Error('Could not list releases: ' + response.status);
    const releases = await response.json();
    if (releases.length === 0) break;
    for (const release of releases) {
      const version = release.tag_name.replace(/^v/, '');
      const note = notes.get(version);
      if (release.draft) {
        console.log(release.tag_name + ': draft release, left as is.');
        skipped += 1;
        continue;
      }
      if (!note) {
        console.log(release.tag_name + ': no section in release-notes.md, left as is.');
        skipped += 1;
        continue;
      }
      const oldBody = (release.body || '').replace(/\r\n/g, '\n');
      const nextBody = releaseBody(version, note, oldBody);
      if (oldBody.trim() === nextBody) {
        console.log(release.tag_name + ': already up to date.');
        unchanged += 1;
        continue;
      }
      const patch = await fetch(
        'https://api.github.com/repos/' + repo + '/releases/' + release.id,
        {
          method: 'PATCH',
          headers: {
            Authorization: 'Bearer ' + token,
            Accept: 'application/vnd.github+json',
            'Content-Type': 'application/json',
            'User-Agent': 'pitch-control-release-notes',
          },
          body: JSON.stringify({ body: nextBody }),
        },
      );
      if (!patch.ok) throw new Error('Could not update ' + release.tag_name + ': ' + patch.status);
      console.log(release.tag_name + ': notes updated.');
      updated += 1;
    }
    if (releases.length < 100) break;
  }
  console.log(updated + ' updated, ' + unchanged + ' already up to date, ' + skipped + ' skipped.');
}

main().catch((error) => {
  console.error('Sync stopped: ' + error.message);
  process.exit(1);
});
