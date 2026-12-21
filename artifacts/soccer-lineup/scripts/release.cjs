#!/usr/bin/env node
// Runs the release checks, bumps the version, commits, and pushes main and the
// new tag in one step.
// Usage: node scripts/release.cjs <major|minor|patch> ["commit message"]
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const level = process.argv[2];
const LEVELS = ['major', 'minor', 'patch'];
if (!LEVELS.includes(level)) {
  console.error('Usage: node scripts/release.cjs <' + LEVELS.join('|') + '> ["commit message"]');
  process.exit(1);
}
const message = process.argv.slice(3).join(' ').trim();

const isWindows = process.platform === 'win32';
const pnpm = isWindows ? 'pnpm.cmd' : 'pnpm';

function readVersion(file) {
  const match = fs.readFileSync(file, 'utf8').match(/"version":\s*"([^"]+)"/);
  if (!match) throw new Error('No version field in ' + file);
  return match[1];
}

function nextVersion(current, bump) {
  const [major, minor, patch] = current.split('.').map(Number);
  if (bump === 'major') return [major + 1, 0, 0].join('.');
  if (bump === 'minor') return [major, minor + 1, 0].join('.');
  return [major, minor, patch + 1].join('.');
}

function git(args, options = {}) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', ...options });
}

function gitStatus(args, cwd) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (result.error) throw result.error;
  return result.status;
}

function runPnpm(args, cwd, env = {}) {
  console.log('\n== ' + args.slice(1).join(' ') + ' ==');
  const result = spawnSync(pnpm, args, {
    cwd,
    env: { ...process.env, ...env },
    shell: isWindows,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(pnpm + ' ' + args.join(' ') + ' failed. No version change, commit, or push was made.');
  }
}

// Run browser tests directly, so env prefixes in package.json (VAR=1 ...) work
// on Windows too. CI runs the same script files and env values.
function runBrowserTest(name, script, args, env) {
  console.log('\n== ' + name + ' ==');
  const result = spawnSync(process.execPath, [path.join(root, 'scripts', script), ...args], {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(name + ' failed. No version change, commit, or push was made.');
  }
}

function findChrome() {
  if (process.env.CHROMIUM_PATH && fs.existsSync(process.env.CHROMIUM_PATH)) {
    return process.env.CHROMIUM_PATH;
  }
  const candidates = [];
  if (isWindows) {
    if (process.env.PROGRAMFILES) candidates.push(path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'));
    if (process.env['PROGRAMFILES(X86)']) candidates.push(path.join(process.env['PROGRAMFILES(X86)'], 'Google/Chrome/Application/chrome.exe'));
    if (process.env.LOCALAPPDATA) candidates.push(path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'));
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
  } else {
    candidates.push(
      '/usr/bin/google-chrome',
      '/usr/bin/google-chrome-stable',
      '/usr/bin/chromium',
      '/usr/bin/chromium-browser',
      '/opt/google/chrome/google-chrome',
    );
  }
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']) {
    const result = spawnSync(isWindows ? 'where' : 'which', [name], { encoding: 'utf8' });
    const found = result.status === 0
      ? result.stdout.split(/\r?\n/).map((line) => line.trim()).find((line) => line && fs.existsSync(line))
      : '';
    if (found) return found;
  }
  return '';
}

function remoteTagExists(tag, cwd) {
  const result = spawnSync('git', ['ls-remote', '--exit-code', '--tags', 'origin', 'refs/tags/' + tag], {
    cwd,
    encoding: 'utf8',
  });
  if (result.error) throw result.error;
  if (result.status === 0) return result.stdout.trim() !== '';
  if (result.status === 2) return false;
  throw new Error('Could not check origin for ' + tag + '. ' + (result.stderr || '').trim());
}

function main() {
  const top = git(['rev-parse', '--show-toplevel']).trim();
  const branch = git(['branch', '--show-current']).trim();
  if (branch !== 'main') {
    throw new Error('Releases must be made from main. The current branch is "' + (branch || 'none') + '".');
  }

  const current = readVersion(path.join(root, 'app.json'));
  const next = nextVersion(current, level);
  const tag = 'v' + next;
  if (gitStatus(['rev-parse', '-q', '--verify', 'refs/tags/' + tag], top) === 0) {
    throw new Error('Tag ' + tag + ' already exists locally.');
  }
  if (remoteTagExists(tag, top)) {
    throw new Error('Tag ' + tag + ' already exists on origin.');
  }

  const relative = path.relative(top, root).split(path.sep).join('/');
  const notes = spawnSync(process.execPath, [path.join(root, 'scripts', 'release-notes.cjs'), next], {
    cwd: root,
    encoding: 'utf8',
  });
  if (notes.status !== 0 || !/^\s*-\s+\S/m.test(notes.stdout || '')) {
    throw new Error(
      'Add a "## ' + next + '" section with at least one "- " line to ' +
        relative + '/docs/release-notes.md, then run the release again.',
    );
  }

  const chrome = findChrome();
  if (!chrome) {
    throw new Error('No Chrome browser found. Install Chrome or set CHROMIUM_PATH to its path.');
  }
  console.log('Release ' + current + ' -> ' + next + ' on branch main.');
  console.log('Browser: ' + chrome);

  runPnpm(['run', 'typecheck'], top);

  const unitTests = [
    'test:practices',
    'test:lineups',
    'test:local-data-migration',
    'test:local-data-encryption',
    'test:team-snapshot',
    'test:backup-reminder',
    'test:list-virtualization',
    'test:match-captains',
    'test:bundle-serving',
    'test:wear-sync',
    'test:performance-diagnostics',
    'test:theme-contrast',
  ];
  for (const test of unitTests) runPnpm(['run', test], root);

  const browserEnv = { CHROMIUM_PATH: chrome };
  runBrowserTest('test:practices-browser', 'test-practices-browser.cjs', [], browserEnv);
  runBrowserTest('test:demo-replacement-browser', 'test-practices-browser.cjs', [], {
    ...browserEnv,
    DEMO_REPLACEMENT_ONLY: '1',
  });
  runBrowserTest('test:gameday-browser', 'test-gameday-browser.cjs', [], browserEnv);
  runBrowserTest('test:live-clock-browser', 'test-gameday-browser.cjs', ['--live-clock'], browserEnv);
  runBrowserTest('test:smoke-browser', 'test-smoke-browser.cjs', [], browserEnv);
  runBrowserTest('test:list-virtualization-browser', 'test-list-virtualization-browser.cjs', [], browserEnv);
  runBrowserTest('test:data-transfer-browser', 'test-data-transfer-browser.cjs', [], browserEnv);

  console.log('\n== Bump version ==');
  const bump = spawnSync(process.execPath, [path.join(root, 'scripts', 'version.cjs'), level], {
    cwd: root,
    env: { ...process.env, PITCH_CONTROL_RELEASE: '1' },
    stdio: 'inherit',
  });
  if (bump.error) throw bump.error;
  if (bump.status !== 0) throw new Error('The version bump failed. No commit or push was made.');
  if (readVersion(path.join(root, 'app.json')) !== next) {
    throw new Error('app.json does not hold ' + next + ' after the version bump.');
  }

  git(['add', '-u'], { cwd: top });
  git(['add', '-A', '--', relative], { cwd: top });
  const staged = git(['diff', '--cached', '--name-only'], { cwd: top }).trim();
  if (!staged) throw new Error('There are no changes to commit.');
  console.log('\n== Commit ==\n' + staged.split(/\r?\n/).join('\n'));

  const commitMessage = message || 'Pitch Control ' + next;
  git(['commit', '-m', commitMessage], { cwd: top, stdio: 'inherit' });
  const commit = git(['rev-parse', '--short', 'HEAD'], { cwd: top }).trim();

  console.log('\n== Tag ' + tag + ' ==');
  git(['tag', '-a', tag, '-m', 'Pitch Control ' + next], { cwd: top });

  console.log('\n== Push main and ' + tag + ' ==');
  const push = spawnSync('git', ['push', '--atomic', 'origin', 'main', tag], {
    cwd: top,
    stdio: 'inherit',
  });
  if (push.error) throw push.error;
  if (push.status !== 0) {
    throw new Error('Push failed. Commit ' + commit + ' and tag ' + tag + ' are local only. Fix the problem, then run: git push --atomic origin main ' + tag);
  }

  console.log('\nReleased Pitch Control ' + next + ' from commit ' + commit + ' (tag ' + tag + ').');
  console.log('GitHub Actions will run the build and make the release page.');
}

try {
  main();
} catch (error) {
  console.error('\nRelease stopped: ' + error.message);
  process.exit(1);
}
