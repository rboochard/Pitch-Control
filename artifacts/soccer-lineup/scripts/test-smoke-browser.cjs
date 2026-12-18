const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const appDir = path.resolve(__dirname, '..');
const archive = JSON.parse(fs.readFileSync(path.join(appDir, 'test-data/pitch-control-demo-season.json'), 'utf8'));
const roster = archive.rosters[0];
const testData = {
  ...roster,
  savedTeams: archive.rosters,
  activeTeamId: roster.id,
  clubs: archive.clubs,
  teams: archive.teams,
  seasons: archive.seasons,
  opponents: [],
  customFormations: [],
  darkMode: true,
  appearanceVersion: 1,
  kitPaletteVersion: 1,
};
const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-smoke-web-'));
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-smoke-chrome-'));
const chromiumPath = process.env.CHROMIUM_PATH || '/repl/tools/bin/chromium';
let server;
let browser;
let browserStderr = '';
let socket;
let cdpId = 0;
const pendingCommands = new Map();

function buildWebApp() {
  // Windows runs pnpm through a .cmd shim, which needs a shell.
  const isWindows = process.platform === 'win32';
  const result = spawnSync(isWindows ? 'pnpm.cmd' : 'pnpm', [
    'exec', 'expo', 'export', '--platform', 'web', '--output-dir', buildDir,
  ], {
    cwd: appDir,
    env: { ...process.env, CI: '1' },
    shell: isWindows,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  assert.equal(result.status, 0, 'Expo web export must succeed before running smoke browser tests');
}

function startStaticServer() {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
  };
  server = http.createServer((request, response) => {
    const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
    const requested = path.resolve(buildDir, `.${pathname}`);
    if (!requested.startsWith(`${buildDir}${path.sep}`) && requested !== buildDir) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    const file = fs.existsSync(requested) && fs.statSync(requested).isFile()
      ? requested
      : path.join(buildDir, 'index.html');
    if (!fs.existsSync(file)) {
      response.writeHead(404).end('Not Found');
      return;
    }
    response.writeHead(200, {
      'content-type': mimeTypes[path.extname(file)] || 'application/octet-stream',
      'cache-control': 'no-store',
    });
    fs.createReadStream(file).pipe(response);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => {
    resolve(`http://127.0.0.1:${server.address().port}`);
  }));
}

async function waitForDevToolsPort() {
  const activePortFile = path.join(profileDir, 'DevToolsActivePort');
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (fs.existsSync(activePortFile)) {
      return Number(fs.readFileSync(activePortFile, 'utf8').trim().split('\n')[0]);
    }
    if (browser && browser.exitCode !== null) {
      throw new Error(`Chromium exited with code ${browser.exitCode} before opening DevTools.${browserStderr ? `\n${browserStderr.slice(-2000)}` : ''}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Chromium did not open its DevTools endpoint.${browser && browser.exitCode !== null ? ` Chrome exited with code ${browser.exitCode}.` : ''}${browserStderr ? `\n${browserStderr.slice(-2000)}` : ''}`);
}

function connectToPage(target) {
  socket = new WebSocket(target.webSocketDebuggerUrl);
  return new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
    socket.addEventListener('message', ({ data }) => {
      const message = JSON.parse(data);
      if (!message.id) return;
      const pending = pendingCommands.get(message.id);
      if (!pending) return;
      pendingCommands.delete(message.id);
      if (message.error) pending.reject(new Error(message.error.message));
      else pending.resolve(message.result);
    });
  });
}

function cdp(method, params = {}) {
  const id = ++cdpId;
  socket.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pendingCommands.set(id, { resolve, reject }));
}

async function evaluate(expression) {
  const result = await cdp('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.exception?.description || result.exceptionDetails.text);
  }
  return result.result.value;
}

async function waitFor(description, expression, timeoutMs = 20000) {
  const deadline = Date.now() + timeoutMs;
  let lastValue;
  while (Date.now() < deadline) {
    lastValue = await evaluate(expression);
    if (lastValue) return lastValue;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${description}; last result: ${JSON.stringify(lastValue)}`);
}

const visibleCheck = `(element) => {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  for (let parent = element; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
  }
  return true;
}`;

async function hasVisibleTestId(testId) {
  const escaped = testId.replaceAll('"', '\\"');
  return evaluate(`(() => {
    const isVisible = ${visibleCheck};
    return [...document.querySelectorAll('[data-testid="${escaped}"]')].some(isVisible);
  })()`);
}

async function clickTestId(testId) {
  const escaped = testId.replaceAll('"', '\\"');
  const clicked = await evaluate(`(() => {
    const isVisible = ${visibleCheck};
    const target = [...document.querySelectorAll('[data-testid="${escaped}"]')].find(isVisible);
    if (!target) return false;
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.click();
    return true;
  })()`);
  assert.equal(clicked, true, `Expected visible control "${testId}"`);
}

async function openAppPage(origin, route) {
  await cdp('Page.navigate', { url: `${origin}${route}` });
}

async function checkStats(origin) {
  await openAppPage(origin, '/stats');
  await waitFor('the Stats report and player summary table', `location.pathname === '/stats' &&
    !!document.querySelector('[data-testid="stats-adaptive-workspace"]') &&
    !!document.querySelector('[data-testid="stats-report-main"]') &&
    !!document.querySelector('[data-testid="player-summary-table"]')`);
  const stats = await evaluate(`(() => ({
    title: document.querySelector('[data-testid="screen-header-title"]')?.innerText ?? '',
    hasContext: !!document.querySelector('[data-testid="team-context-switcher"]'),
    hasReportMenu: !!document.querySelector('[data-testid="stats-menu-report"]'),
    hasFilterMenu: !!document.querySelector('[data-testid="stats-menu-filters"]'),
    hasSummaryGrid: !!document.querySelector('[data-testid="player-summary-table-grid"]'),
    hasSummaryOptions: !!document.querySelector('[data-testid="player-summary-category-options"]'),
    reportText: document.querySelector('[data-testid="stats-report-main"]')?.innerText ?? '',
  }))()`);
  assert.equal(stats.title, 'Stats', `Stats header title is shown (${JSON.stringify(stats)})`);
  assert.equal(stats.hasContext, true, 'Stats shows the shared team context selector');
  assert.equal(stats.hasReportMenu, true, 'Stats shows the Report menu control');
  assert.equal(stats.hasFilterMenu, true, 'Stats shows the Filters menu control');
  assert.equal(stats.hasSummaryGrid, true, 'Stats shows the player summary table grid');
  assert.equal(stats.hasSummaryOptions, true, 'Stats shows the player summary category choices');
  assert.ok(stats.reportText.length > 20, 'Stats report main has visible content');
  await clickTestId('stats-menu-report');
  await waitFor('the Stats Report options panel', `document.querySelector('[data-testid="stats-menu-report"]')?.getAttribute('aria-expanded') === 'true' &&
    !!document.querySelector('[data-testid="stats-report-options"]')`);
  const reportOptions = await evaluate(`document.querySelectorAll('[data-testid^="stats-report-"]').length`);
  assert.ok(reportOptions >= 4, `Stats Report options are listed (${reportOptions})`);
  await clickTestId('stats-menu-report');
  await waitFor('the Stats Report options panel to close', `document.querySelector('[data-testid="stats-menu-report"]')?.getAttribute('aria-expanded') === 'false'`);
  console.log('PASS: Stats screen shows its header, controls, report options, and player summary.');
}

async function checkTeamManager(origin) {
  await openAppPage(origin, '/teams');
  await waitFor('the Team overview and manager', `location.pathname === '/teams' &&
    !!document.querySelector('[data-testid="teams-manager"]') &&
    !!document.querySelector('[data-testid="team-overview"]')`);
  const team = await evaluate(`(() => ({
    title: document.querySelector('[data-testid="screen-header-title"]')?.innerText ?? '',
    hasContext: !!document.querySelector('[data-testid="team-context-switcher"]'),
    hasOverviewPanel: !!document.querySelector('[data-testid="teams-overview-panel"]'),
    hasOverviewIdentity: !!document.querySelector('[data-testid="team-overview-identity"]'),
    hasOverviewTeam: !!document.querySelector('[data-testid="team-overview-team"]') &&
      document.querySelector('[data-testid="team-overview-team"]').innerText.length > 0,
    hasRosterCount: !!document.querySelector('[data-testid="team-overview-roster-count"]') &&
      document.querySelector('[data-testid="team-overview-roster-count"]').innerText.length > 0,
    hasPositionGroups: !!document.querySelector('[data-testid="team-overview-position-groups"]'),
    hasMatches: !!document.querySelector('[data-testid="team-overview-matches"]'),
    hasEmptyState: !!document.querySelector('[data-testid="team-overview-empty"]'),
  }))()`);
  assert.equal(team.title, 'Team', `Team header title is shown (${JSON.stringify(team)})`);
  assert.equal(team.hasContext, true, 'Team shows the shared team context selector');
  assert.equal(team.hasOverviewPanel, true, 'Team shows the overview panel');
  assert.equal(team.hasOverviewIdentity, true, 'Team shows the overview identity block');
  assert.equal(team.hasOverviewTeam, true, 'Team shows the selected team name');
  assert.equal(team.hasRosterCount, true, 'Team shows the roster count');
  assert.equal(team.hasPositionGroups, true, 'Team shows position groups');
  assert.equal(team.hasMatches, true, 'Team shows the match summary');
  assert.equal(team.hasEmptyState, false, 'Team overview does not show the empty state');

  await clickTestId('team-overview-open-details');
  await waitFor('the Team settings menu', `!!document.querySelector('[data-testid="team-settings-container"]')`);
  await waitFor('the Team kits card to be visible', `(() => {
    const isVisible = ${visibleCheck};
    return isVisible(document.querySelector('[data-testid="team-kits-card-toggle"]'));
  })()`);
  const details = await evaluate(`(() => ({
    hasKitsCard: !!document.querySelector('[data-testid="team-kits-card"]'),
    hasKitsPreview: !!document.querySelector('[data-testid="team-kits-jersey-preview"]'),
    hasVenueCard: !!document.querySelector('[data-testid="team-venue-card"]'),
    hasSettings: !!document.querySelector('[data-testid="team-settings"]'),
    hasMatchSection: !!document.querySelector('[data-testid="team-settings-section-match"]'),
    hasPlayersSection: !!document.querySelector('[data-testid="team-settings-section-players"]'),
    hasWarmupSection: !!document.querySelector('[data-testid="team-settings-section-warmups"]'),
  }))()`);
  assert.ok(Object.values(details).every(Boolean),
    `Team settings menu shows its key sections (${JSON.stringify(details)})`);

  await clickTestId('team-kits-card-toggle');
  await waitFor('the Team kits editor', `document.querySelector('[data-testid="team-kits-card-toggle"]')?.getAttribute('aria-expanded') === 'true' &&
    !!document.querySelector('[data-testid="team-kits-setting"]')`);
  await clickTestId('team-kits-card-toggle');
  await waitFor('the Team kits editor to close', `document.querySelector('[data-testid="team-kits-card-toggle"]')?.getAttribute('aria-expanded') === 'false'`);

  await clickTestId('team-settings-section-match');
  await waitFor('the match timing settings', `!!document.querySelector('[data-testid="team-age-profile"]') &&
    !!document.querySelector('[data-testid="team-period-length"]')`);
  await clickTestId('team-settings-section-players');
  await waitFor('the player rating settings', `!!document.querySelector('[data-testid="team-rating-setting"]') &&
    !!document.querySelector('[data-testid="team-position-fit-preferences"]')`);
  await clickTestId('team-settings-section-warmups');
  await waitFor('the pregame warmup settings', `!!document.querySelector('[data-testid="team-warmup-editor"]')`);
  const sections = await evaluate(`(() => ({
    hasAgeProfile: !!document.querySelector('[data-testid="team-age-profile"]'),
    hasHalfLength: !!document.querySelector('[data-testid="team-period-length"]'),
    hasRatingSetting: !!document.querySelector('[data-testid="team-rating-setting"]'),
    hasFootFit: !!document.querySelector('[data-testid="team-position-fit-preferences"]'),
    hasWarmupEditor: !!document.querySelector('[data-testid="team-warmup-editor"]'),
  }))()`);
  assert.ok(Object.values(sections).every(Boolean),
    `Team settings sections expand to show their editors (${JSON.stringify(sections)})`);
  console.log('PASS: Team Manager shows its header, overview summary, details, and settings sections.');
}

async function cleanup() {
  if (socket && socket.readyState === WebSocket.OPEN) socket.close();
  if (browser && browser.exitCode === null) {
    browser.kill('SIGTERM');
    await new Promise((resolve) => browser.once('exit', resolve));
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  // Chrome can keep writing to its profile after it exits. A leftover temp
  // folder is harmless, so do not fail a passing test on cleanup.
  for (const dir of [buildDir, profileDir]) {
    try {
      fs.rmSync(dir, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
    } catch {
      // The system cleans its temp folder later.
    }
  }
}

async function main() {
  try {
    assert.ok(fs.existsSync(chromiumPath), `Chromium executable not found at ${chromiumPath}`);
    buildWebApp();
    const origin = await startStaticServer();
    browser = spawn(chromiumPath, [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--no-first-run',
      '--no-default-browser-check',
      '--remote-debugging-port=0',
      `--user-data-dir=${profileDir}`,
      'about:blank',
    ], { stdio: ['ignore', 'ignore', 'pipe'] });
    browser.stderr?.setEncoding('utf8');
    browser.stderr?.on('data', (chunk) => { browserStderr += chunk; });
    browser.on('error', (error) => { browserStderr += `${error.message}\n`; });
    const port = await waitForDevToolsPort();
    const deadline = Date.now() + 5000;
    let targets = [];
    while (Date.now() < deadline) {
      targets = await fetch(`http://127.0.0.1:${port}/json/list`).then((response) => response.json());
      if (targets.some((target) => target.type === 'page')) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    const page = targets.find((target) => target.type === 'page');
    assert.ok(page, 'Chromium must provide a browser page target');
    await connectToPage(page);
    await cdp('Page.enable');
    await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 402, height: 874, deviceScaleFactor: 1, mobile: true,
    });
    await cdp('Page.addScriptToEvaluateOnNewDocument', {
      source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(testData))});`,
    });
    await checkStats(origin);
    await checkTeamManager(origin);
    console.log('PASS: Stats and Team Manager smoke checks passed.');
  } finally {
    await cleanup();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
