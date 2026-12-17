const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const appDir = path.resolve(__dirname, '..');
const archive = JSON.parse(fs.readFileSync(path.join(appDir, 'test-data/pitch-control-demo-season.json'), 'utf8'));
const roster = archive.rosters[0];
const clubArchive = JSON.parse(fs.readFileSync(path.join(appDir, 'test-data/pitch-control-club-demo.json'), 'utf8'));
const featuredDemoRoster = clubArchive.rosters.find(
  (team) => team.id === 'pc-demo-roster-northstar-u12-blue-fall-2026',
);
assert.ok(featuredDemoRoster, 'the club demo includes the featured practice roster');
const sentinelId = 'browser-test-demo-replacement-sentinel';
const replacementTestData = {
  ...featuredDemoRoster,
  savedTeams: [
    ...clubArchive.rosters,
    {
      ...featuredDemoRoster,
      id: sentinelId,
      name: 'Browser Test Sentinel',
    },
  ],
  activeTeamId: featuredDemoRoster.id,
  clubs: clubArchive.clubs,
  teams: clubArchive.teams,
  seasons: clubArchive.seasons,
  opponents: clubArchive.opponents ?? [],
  customFormations: clubArchive.customFormations ?? [],
  darkMode: false,
  appearanceVersion: 1,
  kitPaletteVersion: 1,
};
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
const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-practices-web-'));
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-practices-chrome-'));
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
  assert.equal(result.status, 0, 'Expo web export must succeed before running practice browser tests');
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

async function waitFor(description, expression, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs;
  let lastValue;
  while (Date.now() < deadline) {
    lastValue = await evaluate(expression);
    if (lastValue) return lastValue;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${description}; last result: ${JSON.stringify(lastValue)}`);
}

async function saveVisualCheck(name) {
  if (process.env.PRACTICES_TEST_SCREENSHOTS !== '1') return;
  await new Promise((resolve) => setTimeout(resolve, 400));
  const { data } = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  fs.writeFileSync(path.join(os.tmpdir(), `pitch-practices-${name}.png`), Buffer.from(data, 'base64'));
}

async function clickTestId(testId) {
  const escaped = testId.replaceAll('"', '\\"');
  const clicked = await evaluate(`(() => {
    const target = [...document.querySelectorAll('[data-testid="${escaped}"]')]
      .find((element) => {
        const rect = element.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden';
      });
    if (!target) return false;
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.click();
    return true;
  })()`);
  assert.equal(clicked, true, `Expected visible practice control "${testId}"`);
}

async function clickVisibleNavigationTestId(testId) {
  const escaped = testId.replaceAll('"', '\\"');
  const clicked = await evaluate(`(() => {
    const isVisible = (element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    };
    const target = [...document.querySelectorAll('[data-testid="${escaped}"]')].find(isVisible);
    if (!target) return false;
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.click();
    return true;
  })()`);
  assert.equal(clicked, true, `Expected visible navigation control "${testId}"`);
}

async function isVisibleTestId(testId) {
  const escaped = testId.replaceAll('"', '\\"');
  return evaluate(`(() => [...document.querySelectorAll('[data-testid="${escaped}"]')].some((element) => {
    const rect = element.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    for (let parent = element; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    }
    return true;
  }))()`);
}

async function selectPracticeView(view) {
  const buttonId = `practice-view-${view}`;
  const expanded = await evaluate(`document.querySelector('[data-testid="${buttonId}"]')?.getAttribute('aria-expanded') === 'true'`);
  if (!expanded) await clickTestId(buttonId);
  await waitFor(`the ${view} section to expand`,
    `document.querySelector('[data-testid="${buttonId}"]')?.getAttribute('aria-expanded') === 'true'`);
  assert.equal(await evaluate(`['sessions', 'drills', 'day', 'progress'].filter((key) =>
    document.querySelector('[data-testid="practice-view-' + key + '"]')?.getAttribute('aria-expanded') === 'true').length`),
  1, 'only one of the four Practice areas stays expanded');
}

async function openGlobalCalendar() {
  await clickVisibleNavigationTestId('open-calendar');
  await waitFor('the global Calendar screen', `location.pathname.endsWith('/calendar') &&
    !!document.querySelector('[data-testid="practice-calendar"]')`);
}

async function openPractices() {
  await navigateFromMenu('practices');
  await waitFor('the Practices screen', `location.pathname.endsWith('/practices') &&
    !!document.querySelector('[data-testid="practice-new"]') &&
    !!document.querySelector('[data-testid="practice-view-sessions"]')`);
}

async function openTeam() {
  await navigateFromMenu('teams');
  await waitFor('the Team overview route', `location.pathname.endsWith('/team') &&
    !!document.querySelector('[data-testid="screen-header-title"]')`);
}

async function navigateFromMenu(destinationId) {
  await clickVisibleNavigationTestId('open-navigation-menu');
  await waitFor('page navigation to open', `(() => {
    const isVisible = (element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    };
    return [...document.querySelectorAll('[data-testid="open-navigation-menu"]')]
      .some((button) => isVisible(button) && button.getAttribute('aria-expanded') === 'true') &&
      [...document.querySelectorAll('[data-testid^="navigation-destination-"]')].some(isVisible);
  })()`);
  await clickVisibleNavigationTestId(`navigation-destination-${destinationId}`);
}

async function selectPracticeFilter(sessionId) {
  await clickTestId('practice-selector-toggle');
  await waitFor('the shared Practice step to open',
    `!!document.querySelector('[data-testid="team-context-step-practice"]') &&
      !!document.querySelector('[data-testid="practice-selector-option-all"]')`);
  const optionId = sessionId
    ? `practice-selector-option-${sessionId}`
    : 'practice-selector-option-all';
  await clickTestId(optionId);
  await waitFor('the selected practice filter to close the shared picker',
    `document.querySelector('[data-testid="practice-selector-toggle"]')?.getAttribute('aria-expanded') === 'false'`);
}

async function selectProgressFilter(filter, value) {
  const toggleId = `practice-history-${filter}-toggle`;
  const expanded = await evaluate(`document.querySelector('[data-testid="${toggleId}"]')?.getAttribute('aria-expanded') === 'true'`);
  if (!expanded) await clickTestId(toggleId);
  await waitFor(`${filter} options`, `!!document.querySelector('[data-testid="practice-history-${filter}-options"]')`);
  await clickTestId(`practice-history-${filter}-${value}`);
  await waitFor(`${filter} choice to close`,
    `document.querySelector('[data-testid="${toggleId}"]')?.getAttribute('aria-expanded') === 'false'`);
}

async function setInput(testId, value) {
  const escaped = testId.replaceAll('"', '\\"');
  const changed = await evaluate(`(() => {
    const input = document.querySelector('[data-testid="${escaped}"]');
    if (!input) return false;
    input.scrollIntoView({ block: 'center', inline: 'nearest' });
    const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(prototype, 'value').set.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ${JSON.stringify(value)} }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(changed, true, `Expected input "${testId}"`);
}

function playerDisplayName(player) {
  return player.nickname?.trim()
    || [player.firstName, player.lastName].filter(Boolean).join(' ').trim()
    || 'Player';
}

function playerTestSlug(player) {
  return playerDisplayName(player).toLowerCase().replace(/[^a-z0-9]+/g, '-');
}

async function runBrowserTest(origin) {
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
  await cdp('Page.navigate', { url: `${origin}/practices` });
  await waitFor('the Practices tab with a selected season', `(() => {
    const addPractice = document.querySelector('[data-testid="practice-new"]');
    return !!addPractice && !!document.querySelector('[data-testid="team-context-switcher"]') &&
      addPractice.getAttribute('aria-disabled') !== 'true' && !addPractice.disabled;
  })()`);
  const startingData = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return {
      activeTeamId: data.activeTeamId,
      savedTeams: data.savedTeams?.length,
      disabled: document.querySelector('[data-testid="practice-new"]')?.getAttribute('aria-disabled') === 'true'
        || Boolean(document.querySelector('[data-testid="practice-new"]')?.disabled),
      teamLabel: document.querySelector('[data-testid="team-context-switcher"]')?.innerText,
      text: document.body.innerText.slice(0, 260),
    };
  })()`);
  assert.ok(startingData.activeTeamId && startingData.savedTeams,
    `The browser fixture should load an active roster: ${JSON.stringify(startingData)}`);
  assert.notEqual(startingData.disabled, true, `Add practice should be enabled: ${JSON.stringify(startingData)}`);
  await clickTestId('team-context-switcher');
  await waitFor('the shared Club, Team, and Season stepper opens on Practices',
    `!!document.querySelector('[data-testid="team-context-step-progress"]') &&
      !!document.querySelector('[data-testid="team-context-step-season"]') &&
      !!document.querySelector('[data-testid="team-context-step-practice"]')`);
  const selectedPickerPath = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const roster = data.savedTeams.find((item) => item.id === data.activeTeamId);
    const club = data.clubs.find((item) => item.id === roster?.clubId);
    const team = data.teams.find((item) => item.id === roster?.teamId);
    const season = data.seasons.find((item) => item.id === roster?.seasonId);
    return {
      club: document.querySelector('[data-testid="team-context-step-club"]')?.getAttribute('aria-label'),
      team: document.querySelector('[data-testid="team-context-step-team"]')?.getAttribute('aria-label'),
      season: document.querySelector('[data-testid="team-context-step-season"]')?.getAttribute('aria-label'),
      clubName: club?.name,
      teamName: team?.name,
      seasonName: season?.name,
      practice: document.querySelector('[data-testid="team-context-step-practice"]')?.getAttribute('aria-label'),
      markers: document.querySelectorAll('[data-testid^="team-context-step-marker-"]').length,
      connectors: [...document.querySelectorAll('[data-testid^="team-context-step-connector-"]')]
        .map((element) => element.getBoundingClientRect().width),
    };
  })()`);
  assert.ok(selectedPickerPath.club?.includes(selectedPickerPath.clubName) &&
    selectedPickerPath.team?.includes(selectedPickerPath.teamName) &&
    selectedPickerPath.season?.includes(selectedPickerPath.seasonName) &&
    selectedPickerPath.practice?.includes('All practices') &&
    selectedPickerPath.markers === 4 &&
    selectedPickerPath.connectors.length === 3 &&
    selectedPickerPath.connectors.every((width) => width > 0),
  `the shared stepper shows selected values and compact connectors (${JSON.stringify(selectedPickerPath)})`);
  await clickTestId('team-context-close');
  const portraitViewMenus = await evaluate(`(() => {
    const row = document.querySelector('[data-testid="practice-view-controls"]');
    const buttons = ['sessions', 'drills', 'day', 'progress'].map((key) =>
      document.querySelector('[data-testid="practice-view-' + key + '"]').getBoundingClientRect());
    return {
      direction: getComputedStyle(row).flexDirection,
      wrap: getComputedStyle(row).flexWrap,
      widths: buttons.map((rect) => rect.width),
      tops: buttons.map((rect) => Math.round(rect.top)),
      expandedCount: ['sessions', 'drills', 'day', 'progress'].filter((key) =>
        document.querySelector('[data-testid="practice-view-' + key + '"]')?.getAttribute('aria-expanded') === 'true').length,
    };
  })()`);
  assert.equal(portraitViewMenus.direction, 'row', 'portrait keeps practice dropdowns in a row');
  assert.equal(portraitViewMenus.wrap, 'wrap', 'portrait wraps practice dropdowns when the row is too narrow');
  assert.equal(portraitViewMenus.expandedCount, 1, 'the default Plan area starts expanded');
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="practice-overview"]') &&
    !!document.querySelector('[data-testid^="practice-overview-compact-"]')`),
  'the compact overview remains visible while a view is expanded');
  assert.ok(portraitViewMenus.widths.every((width) => width >= 112),
    `portrait dropdowns keep their minimum readable width (${JSON.stringify(portraitViewMenus)})`);
  const portraitViewRows = new Map();
  portraitViewMenus.widths.forEach((width, index) => {
    const top = portraitViewMenus.tops[index];
    portraitViewRows.set(top, [...(portraitViewRows.get(top) || []), width]);
  });
  assert.equal(portraitViewRows.size, 2, `portrait dropdowns wrap onto two rows (${JSON.stringify(portraitViewMenus)})`);
  assert.ok([...portraitViewRows.values()].every((rowWidths) =>
    Math.max(...rowWidths) - Math.min(...rowWidths) <= 1),
  `portrait dropdowns share the width of each row evenly (${JSON.stringify(portraitViewMenus)})`);
  const practiceViewIconLayout = await evaluate(`(() => ['sessions', 'drills', 'day', 'progress'].map((key) => {
    const icon = document.querySelector('[data-testid="practice-view-icon-' + key + '"]').getBoundingClientRect();
    const button = document.querySelector('[data-testid="practice-view-' + key + '"]').getBoundingClientRect();
    const label = document.querySelector('[data-testid="practice-view-label-' + key + '"]').getBoundingClientRect();
    const group = document.querySelector('[data-testid="practice-view-label-group-' + key + '"]').getBoundingClientRect();
    const chevron = document.querySelector('[data-testid="practice-view-' + key + '"]')
      .lastElementChild.lastElementChild.getBoundingClientRect();
    return {
      iconFits: icon.left >= button.left && icon.right < label.left,
      labelFits: label.width > 0 && label.right < chevron.left,
      hasTrailingChevronSpace: chevron.right <= button.right,
      groupCenteredBeforeChevron: Math.abs(
        (group.left + group.right) / 2 - ((button.left + button.right) / 2 - 8)
      ) <= 1,
    };
  }))()`);
  assert.ok(practiceViewIconLayout.every((layout) => layout.iconFits && layout.labelFits &&
    layout.hasTrailingChevronSpace && layout.groupCenteredBeforeChevron),
  `practice dropdown icons sit beside centered labels without overlap (${JSON.stringify(practiceViewIconLayout)})`);
  await clickTestId('practice-view-sessions');
  await waitFor('the overview to appear when practice sections are collapsed',
    `document.querySelector('[data-testid="practice-view-sessions"]')?.getAttribute('aria-expanded') === 'false' &&
    !!document.querySelector('[data-testid="practice-overview"]') &&
    document.querySelector('[data-testid="practice-overview"]')?.innerText.includes('Practice Overview')`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="practice-overview-add-empty"]')`),
    'the no-practices overview provides a direct add action');
  await selectPracticeView('sessions');

  const firstPlayer = roster.players[0];
  const secondPlayer = roster.players[1];
  await clickTestId('practice-new');
  await waitFor('the new practice editor', `!!document.querySelector('[data-testid="practice-editor"]')`);
  await clickTestId('practice-mark-all-present');
  await clickTestId(`practice-attendance-absent-${playerTestSlug(secondPlayer)}`);
  await clickTestId('practice-add-drill');
  await setInput('practice-drill-name-0', 'First-touch gates');
  await clickTestId('practice-drill-skill-0-firstTouch');
  await clickTestId(`practice-progress-player-${firstPlayer.id}`);
  await clickTestId('practice-progress-skill-firstTouch');
  await clickTestId('practice-progress-rating-4');
  await setInput('practice-progress-note', 'Controlled touch under pressure');
  await clickTestId('practice-add-progress');
  await clickTestId('practice-save');
  await waitFor('the practice editor to close', `!document.querySelector('[data-testid="practice-editor"]')`);

  const firstSavedPractice = await waitFor('practice data to persist', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return data.practiceSessions?.length ? data.practiceSessions[0] : null;
  })()`);
  assert.equal(firstSavedPractice.attendance.find((entry) => entry.playerId === secondPlayer.id)?.status, 'absent',
    'attendance can be marked per player');
  assert.equal(firstSavedPractice.attendance.filter((entry) => entry.status === 'present').length, roster.players.length - 1,
    'Mark all present applies to the full current roster');
  assert.deepEqual(firstSavedPractice.drills[0].skillKeys, ['firstTouch'],
    'a drill saves its target skill');
  assert.equal(firstSavedPractice.observations[0].rating, 4, 'a player skill check stores its rating');
  assert.equal(firstSavedPractice.observations[0].notes, 'Controlled touch under pressure',
    'a progress check stores a separate coaching observation');
  assert.ok(firstSavedPractice.id, 'a saved practice has a stable ID');

  await clickTestId('practice-view-sessions');
  await waitFor('the all-practices overview', `document.querySelector('[data-testid="practice-overview"]')
    ?.innerText.includes('Practice Overview')`);
  await saveVisualCheck('overview-phone');
  await selectPracticeView('sessions');
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="practice-overview-compact-all"]')`),
    'the all-practices overview stays visible above Sessions');
  await clickTestId(`practice-session-quick-log-${firstSavedPractice.id}`);
  await waitFor('quick log directly from the practice list',
    `!!document.querySelector('[data-testid="practice-quick-log-modal"]')`);
  await clickTestId('practice-quick-log-close');

  await selectPracticeFilter(firstSavedPractice.id);
  await waitFor('the Sessions view to filter to one practice', `(() => {
    const cards = [...document.querySelectorAll('[data-testid^="practice-session-"]')]
      .filter((element) => {
        const testId = element.getAttribute('data-testid') || '';
        return testId !== 'practice-session-list' &&
          !testId.includes('-quick-log-') &&
          !testId.includes('-card-');
      });
    return cards.length === 1 && cards[0].getAttribute('data-testid') === ${JSON.stringify(`practice-session-${firstSavedPractice.id}`)};
  })()`);
  await saveVisualCheck('plan-setup-phone');
  await selectPracticeView('drills');
  await waitFor('the selected practice drill setup', `!!document.querySelector('[data-testid="practice-drills"]') &&
    document.querySelector('[data-testid="practice-drill-summary-${firstSavedPractice.drills[0].id}"]')
      ?.innerText.includes('First-touch gates') &&
    !!document.querySelector('[data-testid="practice-drill-edit"]')`);
  await saveVisualCheck('drill-setup-phone');
  await selectPracticeView('day');
  await waitFor('the selected practice day view', `!!document.querySelector('[data-testid="practice-day-view"]') &&
    !!document.querySelector('[data-testid="practice-day-quick-log"]') &&
    !!document.querySelector('[data-testid^="practice-day-log-"]')`);
  await saveVisualCheck('practice-day-phone');
  await selectPracticeView('sessions');
  await clickTestId('practice-view-sessions');
  await waitFor('the selected practice overview',
    `document.querySelector('[data-testid="practice-overview"]')?.innerText.includes('Selected Practice') &&
    !!document.querySelector('[data-testid="practice-overview-practice-details"]')`);
  await saveVisualCheck('overview-selected-phone');
  await clickTestId('practice-overview-quick-log');
  await waitFor('quick log from the selected practice overview',
    `!!document.querySelector('[data-testid="practice-quick-log-modal"]')`);
  await clickTestId('practice-quick-skill-general');
  await setInput('practice-quick-note-input', 'Stayed positive and supported teammates.');
  await clickTestId('practice-quick-save');
  await waitFor('a general note to save without requiring a skill rating', `(() => {
    const session = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).practiceSessions
      .find((item) => item.id === ${JSON.stringify(firstSavedPractice.id)});
    const entry = session?.observations.at(-1);
    return session?.observations.length === 2 &&
      entry?.skillKey === null &&
      entry?.rating === null &&
      entry?.notes === 'Stayed positive and supported teammates.';
  })()`);
  await clickTestId('practice-quick-log-close');
  await clickTestId('practice-overview-view-progress');
  await waitFor('the overview progress shortcut', `document.querySelector('[data-testid="practice-view-progress"]')
    ?.getAttribute('aria-expanded') === 'true' &&
    !!document.querySelector('[data-testid="practice-progress"]')`);
  await selectPracticeView('progress');
  await selectProgressFilter('player', firstPlayer.id);
  await selectProgressFilter('skill', 'firstTouch');
  await waitFor('Progress to filter to the selected practice', `document.querySelector('[data-testid="practice-progress"]')
    ?.innerText.includes('1 check-in')`);

  await openGlobalCalendar();
  if (await evaluate(`!!document.querySelector('[data-testid="calendar-menu-filter"]')`)) {
    await clickTestId('calendar-menu-filter');
  }
  await clickTestId('calendar-filter-practice');
  await waitFor('month-wide calendar summary to show the saved practice',
    `!!document.querySelector('[data-testid="calendar-month-events"]') &&
      !!document.querySelector('[data-testid=${JSON.stringify(`calendar-event-practice-${firstSavedPractice.id}`)}]')`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid=${JSON.stringify(`calendar-event-date-${firstSavedPractice.date}`)}]')`),
    'month summary groups events under their date');
  await clickTestId(`calendar-day-${firstSavedPractice.date}`);
  await waitFor('the practice in the global Calendar', `!!document.querySelector('[data-testid=${JSON.stringify(`calendar-event-practice-${firstSavedPractice.id}`)}]')`);
  assert.match(await evaluate(`document.querySelector('[data-testid="calendar-clear-day"]')?.innerText`), /Show month/i,
    'the selected-day view has a clear action back to the month');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid=${JSON.stringify(`calendar-event-date-${firstSavedPractice.date}`)}]')`), false,
    'a selected-day summary hides the broader date grouping');
  await clickTestId('calendar-clear-day');
  await waitFor('the month summary to return after clearing the selected day',
    `!!document.querySelector('[data-testid="calendar-month-events"]') &&
      !!document.querySelector('[data-testid=${JSON.stringify(`calendar-event-date-${firstSavedPractice.date}`)}]')`);
  await clickTestId(`calendar-day-${firstSavedPractice.date}`);
  const filteredCalendarPractices = await evaluate(`Array.from(document.querySelectorAll('[data-testid^="calendar-event-practice-"]'))
    .map((event) => event.getAttribute('data-testid'))`);
  assert.ok(filteredCalendarPractices.includes(`calendar-event-practice-${firstSavedPractice.id}`),
    'the global Calendar includes the saved practice independently of the Practices selector');
  await openPractices();
  await selectPracticeFilter(null);
  await selectPracticeView('sessions');

  await selectPracticeView('progress');
  await selectProgressFilter('player', secondPlayer.id);
  await waitFor('the selected player name in the progress filter',
    `document.querySelector('[data-testid="practice-history-player-toggle"]')?.getAttribute('aria-label')?.includes(${JSON.stringify(playerDisplayName(secondPlayer))})`);
  await selectProgressFilter('player', firstPlayer.id);
  await selectProgressFilter('skill', 'firstTouch');
  await waitFor('the saved skill progress history', `!!document.querySelector('[data-testid="practice-progress"]') &&
    document.querySelector('[data-testid="practice-progress"]').innerText.includes('Controlled touch under pressure')`);
  await saveVisualCheck('progress-phone');
  await clickTestId('practice-record-progress-toggle');
  await waitFor('the Record check-in practice chooser', `!!document.querySelector('[data-testid="practice-record-practice-list"]')`);
  assert.ok(await isVisibleTestId(`practice-record-session-${firstSavedPractice.id}`),
    'the check-in action offers existing practices to attach the record to');
  await clickTestId(`practice-record-session-${firstSavedPractice.id}`);
  await waitFor('the quick log for the selected practice',
    `!!document.querySelector('[data-testid="practice-quick-log-modal"]')`);
  await clickTestId('practice-quick-rating-4');
  await setInput('practice-quick-note-input', 'Won the ball back and played forward.');
  await clickTestId('practice-quick-save');
  await waitFor('the practice check-in to save immediately without replacing its earlier entry', `(() => {
    const session = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).practiceSessions
      .find((item) => item.id === ${JSON.stringify(firstSavedPractice.id)});
    const skillRatings = session?.observations
      .filter((entry) => entry.skillKey === 'firstTouch')
      .map((entry) => entry.rating);
    return session?.observations.length === 3 &&
      skillRatings?.length === 2 &&
      skillRatings.every((rating) => rating === 4) &&
      session.observations.some((entry) => entry.notes === 'Won the ball back and played forward.');
  })()`);
  await saveVisualCheck('quick-log-phone');
  await clickTestId('practice-quick-log-close');
  await waitFor('Progress to return after closing quick log',
    `!document.querySelector('[data-testid="practice-quick-log-modal"]') && !!document.querySelector('[data-testid="practice-progress"]')`);
  assert.ok((await evaluate(`document.querySelector('[data-testid="practice-rating-suggestion"]')?.innerText`))
    .includes('two different practices'),
  'multiple check-ins in one practice do not count as a multi-practice rating trend');

  await selectPracticeView('sessions');
  await clickTestId(`practice-session-${firstSavedPractice.id}`);
  await waitFor('the saved session to open for editing', `!!document.querySelector('[data-testid="practice-editor"]')`);
  await setInput('practice-title', 'Updated practice title');
  await clickTestId('practice-save');
  await waitFor('session edits to persist', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .practiceSessions?.[0]?.title === 'Updated practice title'`);

  await clickTestId('practice-new');
  await waitFor('the attendance-only editor', `!!document.querySelector('[data-testid="practice-editor"]')`);
  await clickTestId('practice-save');
  await waitFor('the attendance-only practice to persist', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .practiceSessions?.length === 2`);
  const attendanceOnlyPractice = await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).practiceSessions
    .find((session) => session.id !== ${JSON.stringify(firstSavedPractice.id)})`);
  assert.equal(attendanceOnlyPractice.drills.length, 0, 'practice sessions can be attendance-only');
  assert.equal(attendanceOnlyPractice.observations.length, 0, 'attendance-only sessions do not require progress checks');

  await clickTestId(`practice-session-${attendanceOnlyPractice.id}`);
  await waitFor('the attendance-only practice editor for a progress check-in',
    `!!document.querySelector('[data-testid="practice-editor"]')`);
  await clickTestId('practice-add-drill');
  await clickTestId('practice-drill-skill-0-firstTouch');
  await clickTestId('practice-progress-skill-firstTouch');
  await clickTestId(`practice-progress-player-${firstPlayer.id}`);
  await clickTestId('practice-progress-rating-5');
  await setInput('practice-progress-note', 'Created space under pressure');
  await clickTestId('practice-add-progress');
  await clickTestId('practice-save');
  await waitFor('the second rated practice check-in to save', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .practiceSessions?.find((session) => session.id === ${JSON.stringify(attendanceOnlyPractice.id)})
    ?.observations?.some((observation) => observation.playerId === ${JSON.stringify(firstPlayer.id)}
      && observation.skillKey === 'firstTouch' && observation.rating === 5)`);
  await selectPracticeView('progress');
  await selectProgressFilter('player', firstPlayer.id);
  await selectProgressFilter('skill', 'firstTouch');
  const trendSuggestion = await waitFor('the editable Player Rating suggestion from repeated check-ins',
    `document.querySelector('[data-testid="practice-rating-suggestion-review"]') &&
      document.querySelector('[data-testid="practice-rating-suggestion"]')?.innerText.includes('4/5 → 5/5')`);
  assert.ok(trendSuggestion, 'the recent 4-to-5 check-in trend suggests an attribute update');
  const expectedSuggestedRating = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const current = data.players.find((player) => player.id === ${JSON.stringify(firstPlayer.id)}).ratings.firstTouch;
    return Math.min(99, current + 5);
  })()`);
  const suggestedText = await evaluate(`document.querySelector('[data-testid="practice-rating-suggestion"]')?.innerText`);
  assert.ok(suggestedText.includes(`Suggested: ${expectedSuggestedRating}/99 (+5)`),
    `the trend recommends one 5-point attribute step (${suggestedText})`);
  await clickTestId('practice-rating-suggestion-review');
  await waitFor('the suggested rating editor', `!!document.querySelector('[data-testid="practice-rating-suggestion-value"]')`);
  await clickTestId('practice-rating-suggestion-increase');
  assert.equal(await evaluate(`document.querySelector('[data-testid="practice-rating-suggestion-value"]')?.innerText`),
    String(expectedSuggestedRating + 1), 'the coach can edit the proposed rating before saving');
  await clickTestId('practice-rating-suggestion-apply');
  await waitFor('the coach-approved Player Rating to save', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .players.find((player) => player.id === ${JSON.stringify(firstPlayer.id)}).ratings.firstTouch === ${expectedSuggestedRating + 1}`);
  await waitFor('the applied check-in pair to be marked as reviewed', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .practiceSessions.some((session) => session.observations.some((observation) =>
      observation.playerId === ${JSON.stringify(firstPlayer.id)} && observation.skillKey === 'firstTouch'
        && observation.ratingSuggestionAppliedAt))`);
  assert.ok((await evaluate(`document.querySelector('[data-testid="practice-rating-suggestion"]')?.innerText`))
    .includes(`Player Rating saved at ${expectedSuggestedRating + 1}/99`),
  'the Progress panel confirms the coach-approved attribute change');
  assert.equal(await isVisibleTestId('practice-rating-suggestion-review'), false,
    'the same check-in trend is not offered again after approval');
  await selectPracticeView('sessions');

  await clickTestId('practice-open-schedule');
  await waitFor('the repeating practice setup', `!!document.querySelector('[data-testid="practice-schedule-modal"]')`);
  const repeatedDay = await evaluate('new Date().getDay()');
  await clickTestId(`practice-schedule-day-${repeatedDay}`);
  await clickTestId('practice-schedule-add-time');
  const expectedScheduledPreview = await evaluate(
    `document.querySelector('[data-testid="practice-schedule-preview"]')?.innerText`,
  );
  assert.match(expectedScheduledPreview, /5 practices scheduled/,
    'a four-week inclusive weekday schedule previews five occurrences');
  await clickTestId('practice-schedule-create');
  await waitFor('repeating practice instances to be saved', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .practiceSessions?.length === 7`);
  const repeatedPracticeData = await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).practiceSessions
    .filter((session) => session.id !== ${JSON.stringify(firstSavedPractice.id)} && session.time === '17:00')`);
  assert.equal(repeatedPracticeData.length, 5, 'the selected weekday creates one timed session per matching date');
  assert.equal(new Set(repeatedPracticeData.map((session) => session.date)).size, 5,
    'repeating schedules create unique dated practice records');

  await openGlobalCalendar();
  if (await evaluate(`!!document.querySelector('[data-testid="calendar-menu-filter"]')`)) {
    await clickTestId('calendar-menu-filter');
  }
  await clickTestId('calendar-filter-all');
  await waitFor('the combined Calendar view', `!!document.querySelector('[data-testid="practice-calendar"]')`);
  const currentDate = await evaluate(`(() => {
    const date = new Date();
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  })()`);
  await clickTestId(`calendar-day-${currentDate}`);
  await waitFor('a generated practice in the calendar day detail', `!!document.querySelector('[data-testid^="calendar-event-practice-"]')`);
  const scheduledPracticeId = repeatedPracticeData.find((session) => session.date === currentDate)?.id;
  assert.ok(scheduledPracticeId, 'the chosen weekday schedule includes today');
  await clickTestId(`calendar-event-practice-${scheduledPracticeId}`);
  await waitFor('calendar practice to open for editing', `!!document.querySelector('[data-testid="practice-editor"]')`);
  await clickTestId('practice-cancel');
  await waitFor('the calendar to return after closing the practice editor', `location.pathname.endsWith('/calendar')`);

  let monthLabel = await evaluate(`document.querySelector('[data-testid="calendar-month-label"]')?.innerText`);
  let monthSteps = 0;
  while (monthLabel !== 'October 2026' && monthSteps < 24) {
    const currentMonth = new Date(`${monthLabel} 1`);
    const targetMonth = new Date('October 1, 2026');
    await clickTestId(currentMonth > targetMonth ? 'calendar-prev' : 'calendar-next');
    monthLabel = await evaluate(`document.querySelector('[data-testid="calendar-month-label"]')?.innerText`);
    monthSteps += 1;
  }
  assert.equal(monthLabel, 'October 2026', 'calendar month navigation can reach the match schedule');
  const scheduledMatch = roster.matches.find((match) => match.date === '2026-10-24');
  assert.ok(scheduledMatch, 'the fixture includes a scheduled match for the combined calendar');
  await waitFor('the full month summary to show the scheduled match',
    `!!document.querySelector('[data-testid=${JSON.stringify(`calendar-event-match-${scheduledMatch.id}`)}]')`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="calendar-event-date-2026-10-24"]')`),
    'month overview labels event dates before a day is selected');
  await clickTestId('calendar-day-2026-10-24');
  await waitFor('the scheduled match on the selected date', `!!document.querySelector('[data-testid^="calendar-event-match-"]')`);
  const matchEventText = await evaluate(`document.querySelector('[data-testid^="calendar-event-match-"]')?.innerText`);
  assert.match(matchEventText, /10:30 AM/, 'scheduled match start times are shown in the calendar');
  if (await evaluate(`!!document.querySelector('[data-testid="calendar-menu-view"]')`)) {
    await clickTestId('calendar-menu-view');
  }
  await clickTestId('calendar-view-week');
  await waitFor('the Week view to appear', `!!document.querySelector('[data-testid="calendar-week-label"]') &&
    !!document.querySelector('[data-testid="calendar-week-events"]')`);
  assert.match(await evaluate(`document.querySelector('[data-testid="calendar-clear-day"]')?.innerText`), /Show week/i,
    'the selected-day Week view has a clear action back to the week');
  await clickTestId('calendar-clear-day');
  await waitFor('the full week summary to return after clearing the selected day',
    `!!document.querySelector('[data-testid="calendar-week-events"]') &&
      !!document.querySelector('[data-testid="calendar-event-date-2026-10-24"]')`);
  await clickTestId('calendar-week-next');
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="calendar-week-label"]')`),
    'week navigation remains available');
  await clickTestId('calendar-view-month');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 820, height: 500, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('the landscape calendar layout',
    `getComputedStyle(document.querySelector('[data-testid="practice-calendar"]')).flexDirection === 'row'`);
  const calendarLayout = await evaluate(`getComputedStyle(document.querySelector('[data-testid="practice-calendar"]')).flexDirection`);
  assert.equal(calendarLayout, 'row', 'the calendar and selected-day details use two columns in landscape');
  await clickTestId('calendar-menu-view');
  await waitFor('the expanded wide calendar controls',
    `!!document.querySelector('[data-testid="calendar-control-options"]') &&
      !!document.querySelector('[data-testid="calendar-view-month"]')`);
  const calendarWideControls = await evaluate(`({
    hasIconRail: !!document.querySelector('[data-testid="calendar-menu-view"]') &&
      !!document.querySelector('[data-testid="calendar-menu-filter"]'),
    hasExpandedViewChoices: !!document.querySelector('[data-testid="calendar-control-options"]') &&
      !!document.querySelector('[data-testid="calendar-view-month"]'),
  })`);
  assert.ok(calendarWideControls.hasIconRail && calendarWideControls.hasExpandedViewChoices,
    `wide calendar view and filter options use the expandable left rail (${JSON.stringify(calendarWideControls)})`);
  await saveVisualCheck('calendar-landscape');
  await openPractices();
  await selectPracticeFilter(null);
  await selectPracticeView('progress');
  await waitFor('landscape Practices finishes expanding the Progress pane',
    `document.querySelector('[data-testid="practice-view-rail"]')?.getBoundingClientRect().width > 200`);
  await waitFor('the landscape Progress view and filters', `!!document.querySelector('[data-testid="practice-progress"]') &&
    !!document.querySelector('[data-testid="practice-history-player-toggle"]') &&
    !!document.querySelector('[data-testid="practice-history-skill-toggle"]')`);
  await waitFor('the landscape Progress panel to settle in the left rail', `(() => {
    const rail = document.querySelector('[data-testid="practice-view-rail"]').getBoundingClientRect();
    const controls = document.querySelector('[data-testid="practice-view-progress-expanded"]').getBoundingClientRect();
    const filters = document.querySelector('[data-testid="practice-progress-filters"]').getBoundingClientRect();
    return filters.width > 0 && filters.top >= controls.bottom &&
      filters.left >= rail.left && filters.right <= rail.right + 1;
  })()`);
  const pageSelectorLayout = await evaluate(`(() => {
    const selector = document.querySelector('[data-testid="team-context-switcher-bar"]').getBoundingClientRect();
    const breadcrumb = document.querySelector('[data-testid="team-context-breadcrumb"]');
    const header = document.querySelector('[data-testid="screen-header"]').getBoundingClientRect();
    const actions = document.querySelector('[data-testid="screen-header-actions"]')?.getBoundingClientRect();
    const rail = document.querySelector('[data-testid="practice-view-rail"]').getBoundingClientRect();
    return {
      left: selector.left,
      top: selector.top,
      width: selector.width,
      right: selector.right,
      bottom: selector.bottom,
      contentWidth: breadcrumb.scrollWidth,
      breadcrumbViewportWidth: breadcrumb.clientWidth,
      headerLeft: header.left,
      headerTop: header.top,
      headerRight: header.right,
      headerBottom: header.bottom,
      actionsLeft: actions?.left ?? null,
      railLeft: rail.left,
      railWidth: rail.width,
      railRight: rail.right,
      viewportWidth: window.innerWidth,
    };
  })()`);
  assert.ok(pageSelectorLayout.width < pageSelectorLayout.viewportWidth - 100 &&
    pageSelectorLayout.contentWidth <= pageSelectorLayout.breadcrumbViewportWidth + 2 &&
    Math.abs(pageSelectorLayout.width - pageSelectorLayout.contentWidth) <= 8 &&
    pageSelectorLayout.left >= pageSelectorLayout.headerLeft &&
    pageSelectorLayout.right <= pageSelectorLayout.headerRight &&
    pageSelectorLayout.top >= pageSelectorLayout.headerTop &&
    pageSelectorLayout.bottom <= pageSelectorLayout.headerBottom &&
    (pageSelectorLayout.actionsLeft === null || pageSelectorLayout.right <= pageSelectorLayout.actionsLeft) &&
    pageSelectorLayout.right <= pageSelectorLayout.viewportWidth - 16,
  `landscape Practice selector sits inline in the header and hugs its breadcrumb content (${JSON.stringify(pageSelectorLayout)})`);
  const progressLayout = await evaluate(`(() => {
    const layout = document.querySelector('[data-testid="practice-progress"]').getBoundingClientRect();
    const workspace = document.querySelector('[data-testid="practice-workspace"]').getBoundingClientRect();
    const rail = document.querySelector('[data-testid="practice-view-rail"]').getBoundingClientRect();
    const controls = document.querySelector('[data-testid="practice-view-progress-expanded"]').getBoundingClientRect();
    const content = document.querySelector('[data-testid="practice-view-content"]').getBoundingClientRect();
    const filtersElement = document.querySelector('[data-testid="practice-progress-filters"]');
    const filters = filtersElement.getBoundingClientRect();
    const filter = document.querySelector('[data-testid="practice-history-player-toggle"]').getBoundingClientRect();
    const skill = document.querySelector('[data-testid="practice-history-skill-toggle"]').getBoundingClientRect();
    const record = document.querySelector('[data-testid="practice-record-progress-toggle"]').getBoundingClientRect();
    return {
      width: window.innerWidth,
      workspaceDirection: getComputedStyle(document.querySelector('[data-testid="practice-workspace"]')).flexDirection,
      menuDirection: getComputedStyle(document.querySelector('[data-testid="practice-view-controls"]')).flexDirection,
      iconDirection: getComputedStyle(document.querySelector('[data-testid="practice-view-controls-icons"]')).flexDirection,
      layoutWidth: layout.width,
      filtersInRail: document.querySelector('[data-testid="practice-view-rail"]').contains(filtersElement),
      filterTop: filters.top,
      filterWidth: filter.width,
      skillWidth: skill.width,
      filterLeft: filter.left,
      filterRight: filter.right,
      skillRight: skill.right,
      filterToActionGap: record.top - filters.bottom,
      actionsDoNotOverlap: record.top >= filters.bottom,
      railLeft: rail.left,
      railRight: rail.right,
      controlsBottom: controls.bottom,
      contentLeft: content.left,
      contentRight: content.right,
      workspaceRight: workspace.right,
    };
  })()`);
  assert.ok(progressLayout.workspaceDirection === 'row' && progressLayout.menuDirection === 'row' &&
    progressLayout.iconDirection === 'column' &&
    progressLayout.filtersInRail &&
    progressLayout.filterTop >= progressLayout.controlsBottom &&
    progressLayout.filterLeft >= progressLayout.railLeft &&
    progressLayout.filterRight <= progressLayout.railRight + 1 &&
    progressLayout.filterToActionGap >= 7 && progressLayout.actionsDoNotOverlap &&
    progressLayout.contentLeft >= progressLayout.railRight + 8 &&
    progressLayout.contentRight <= progressLayout.width &&
    progressLayout.filterWidth > 180 && progressLayout.skillWidth > 180 &&
    progressLayout.skillRight <= progressLayout.railRight + 1,
  `landscape keeps Progress filters below the selected control in the left rail (${JSON.stringify(progressLayout)})`);
  await waitFor('wide Progress history list and selected details',
    `!!document.querySelector('[data-testid="practice-progress-history-list"]') &&
      !!document.querySelector('[data-testid="practice-progress-detail"]')`);
  const progressPanePlacement = await evaluate(`(() => {
    const rail = document.querySelector('[data-testid="practice-view-rail"]');
    const content = document.querySelector('[data-testid="practice-view-content"]');
    const list = document.querySelector('[data-testid="practice-progress-history-list"]');
    const detail = document.querySelector('[data-testid="practice-progress-detail"]');
    return {
      historyInLeftPane: rail.contains(list),
      detailInRightPane: content.contains(detail),
      historyOutsideRightPane: !content.contains(list),
      recordActionInLeftPane: rail.contains(document.querySelector('[data-testid="practice-record-progress-toggle"]')),
    };
  })()`);
  assert.ok(progressPanePlacement.historyInLeftPane &&
    progressPanePlacement.detailInRightPane &&
    progressPanePlacement.historyOutsideRightPane &&
    progressPanePlacement.recordActionInLeftPane,
  `wide Progress keeps its history list left and selected details right (${JSON.stringify(progressPanePlacement)})`);
  const landscapePracticeViewLayout = await evaluate(`(() => ['sessions', 'drills', 'day', 'progress'].map((key) => {
    const button = document.querySelector('[data-testid="practice-view-' + key + '"]').getBoundingClientRect();
    return {
      width: button.width,
      buttonHeight: button.height,
      top: button.top,
      expanded: document.querySelector('[data-testid="practice-view-' + key + '"]').getAttribute('aria-expanded') === 'true',
    };
  }))()`);
  assert.ok(landscapePracticeViewLayout.every((layout) =>
    layout.width >= 43 && layout.width <= 45 &&
    layout.buttonHeight >= 43 && layout.buttonHeight <= 45 &&
    layout.top >= 0),
  `landscape Practice menu items use matching touch-size icons (${JSON.stringify(landscapePracticeViewLayout)})`);
  const expandedProgressRail = await evaluate(`({
    width: document.querySelector('[data-testid="practice-view-rail"]').getBoundingClientRect().width,
    contentLeft: document.querySelector('[data-testid="practice-view-content"]').getBoundingClientRect().left,
    hasPaneToggle: !!document.querySelector('[data-testid="practice-control-pane-toggle"]'),
  })`);
  assert.ok(expandedProgressRail.width > 200 && !expandedProgressRail.hasPaneToggle,
    `wide Practices expands Progress without a separate pane handle (${JSON.stringify(expandedProgressRail)})`);
  await clickTestId('practice-view-progress');
  await waitFor('wide Practices collapses Progress to the icon rail',
    `document.querySelector('[data-testid="practice-view-progress"]')?.getAttribute('aria-expanded') === 'false' &&
      document.querySelector('[data-testid="practice-view-rail"]')?.getBoundingClientRect().width <= 48 &&
      document.querySelector('[data-testid="practice-view-content"]').getBoundingClientRect().left < ${expandedProgressRail.contentLeft - 150}`);
  await clickTestId('practice-view-progress');
  await waitFor('wide Practices reopens Progress after collapsing',
    `document.querySelector('[data-testid="practice-view-progress"]')?.getAttribute('aria-expanded') === 'true' &&
      document.querySelector('[data-testid="practice-view-rail"]')?.getBoundingClientRect().width > 200`);
  await selectProgressFilter('player', secondPlayer.id);
  await waitFor('landscape progress filter selection', `document.querySelector('[data-testid="practice-history-player-toggle"]')
    ?.getAttribute('aria-label')?.includes(${JSON.stringify(playerDisplayName(secondPlayer))})`);
  await selectProgressFilter('player', firstPlayer.id);
  await selectProgressFilter('skill', 'firstTouch');
  await waitFor('the selected Progress result details on the right',
    `document.querySelector('[data-testid="practice-progress-detail"]')?.innerText.includes('Created space under pressure')`);
  await saveVisualCheck('progress-landscape');
  await selectPracticeView('sessions');
  const sessionsPanelDeadline = Date.now() + 20000;
  let sessionsPanelLayout;
  while (Date.now() < sessionsPanelDeadline) {
    sessionsPanelLayout = await evaluate(`(() => {
      const railElement = document.querySelector('[data-testid="practice-view-rail"]');
      const controlsElement = document.querySelector('[data-testid="practice-view-sessions-expanded"]');
      const schedule = document.querySelector('[data-testid="practice-open-schedule"]');
      if (!railElement || !controlsElement || !schedule) return { settled: false, missing: true };
      const rail = railElement.getBoundingClientRect();
      const controls = controlsElement.getBoundingClientRect();
      const bounds = schedule.getBoundingClientRect();
      const options = document.querySelector('[data-testid="practice-view-options"]')?.getBoundingClientRect();
      const content = document.querySelector('[data-testid="practice-view-controls-expanded-content"]')?.getBoundingClientRect();
      return {
        settled: bounds.width > 0 && bounds.top >= controls.bottom &&
          bounds.left >= rail.left && bounds.right <= rail.right + 1,
        viewport: { width: window.innerWidth, height: window.innerHeight },
        rail: { left: rail.left, top: rail.top, right: rail.right, bottom: rail.bottom, width: rail.width, height: rail.height },
        controls: { left: controls.left, top: controls.top, right: controls.right, bottom: controls.bottom, width: controls.width, height: controls.height },
        schedule: { left: bounds.left, top: bounds.top, right: bounds.right, bottom: bounds.bottom, width: bounds.width, height: bounds.height },
        options: options ? { left: options.left, top: options.top, right: options.right, bottom: options.bottom, width: options.width, height: options.height } : null,
        content: content ? { left: content.left, top: content.top, right: content.right, bottom: content.bottom, width: content.width, height: content.height } : null,
      };
    })()`);
    if (sessionsPanelLayout.settled) break;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(sessionsPanelLayout?.settled,
    `landscape Sessions panel did not settle in the left rail (${JSON.stringify(sessionsPanelLayout)})`);
  const sessionOptionsLayout = await evaluate(`(() => {
    const rail = document.querySelector('[data-testid="practice-view-rail"]').getBoundingClientRect();
    const controls = document.querySelector('[data-testid="practice-view-sessions-expanded"]').getBoundingClientRect();
    const schedule = document.querySelector('[data-testid="practice-open-schedule"]');
    const bounds = schedule.getBoundingClientRect();
    const panel = document.querySelector('[data-testid="practice-view-rail"]');
    const content = document.querySelector('[data-testid="practice-view-content"]');
    const list = document.querySelector('[data-testid="practice-session-list"]');
    const detail = document.querySelector('[data-testid="practice-overview-practice-details"]');
    return {
      inRail: document.querySelector('[data-testid="practice-view-rail"]').contains(schedule),
      belowControls: bounds.top >= controls.bottom,
      fitsRail: bounds.left >= rail.left && bounds.right <= rail.right + 1,
      sessionListInLeftPane: panel.contains(list),
      sessionListOutsideRightPane: !content.contains(list),
      selectedDetailsInRightPane: content.contains(detail),
    };
  })()`);
  assert.ok(sessionOptionsLayout.inRail && sessionOptionsLayout.belowControls && sessionOptionsLayout.fitsRail &&
    sessionOptionsLayout.sessionListInLeftPane && sessionOptionsLayout.sessionListOutsideRightPane &&
    sessionOptionsLayout.selectedDetailsInRightPane,
  `landscape Sessions keeps its list left and selected details right (${JSON.stringify(sessionOptionsLayout)})`);
  await saveVisualCheck('sessions-landscape');
  await selectPracticeView('drills');
  await clickTestId(`practice-drill-session-${firstSavedPractice.id}`);
  await waitFor('wide Drill setup details', `!!document.querySelector('[data-testid="practice-drills"]') &&
    !!document.querySelector('[data-testid="practice-drill-edit"]')`);
  const drillPanePlacement = await evaluate(`(() => ({
    pickerInLeftPane: document.querySelector('[data-testid="practice-view-rail"]')
      .contains(document.querySelector('[data-testid="practice-drill-practice-options"]')),
    detailsInRightPane: document.querySelector('[data-testid="practice-view-content"]')
      .contains(document.querySelector('[data-testid="practice-drills"]')),
  }))()`);
  assert.ok(drillPanePlacement.pickerInLeftPane && drillPanePlacement.detailsInRightPane,
    `wide Drills keeps practice selection left and the drill plan right (${JSON.stringify(drillPanePlacement)})`);
  await saveVisualCheck('drill-setup-landscape');
  await selectPracticeView('day');
  await waitFor('wide Practice Day details', `!!document.querySelector('[data-testid="practice-day-view"]') &&
    !!document.querySelector('[data-testid="practice-day-quick-log"]')`);
  const dayPanePlacement = await evaluate(`(() => ({
    practiceListInLeftPane: document.querySelector('[data-testid="practice-view-rail"]')
      .contains(document.querySelector('[data-testid="practice-session-list"]')),
    dayDetailsInRightPane: document.querySelector('[data-testid="practice-view-content"]')
      .contains(document.querySelector('[data-testid="practice-day-view"]')),
  }))()`);
  assert.ok(dayPanePlacement.practiceListInLeftPane && dayPanePlacement.dayDetailsInRightPane,
    `wide Practice Day keeps practice selection left and live details right (${JSON.stringify(dayPanePlacement)})`);
  assert.ok(!await evaluate(`!!document.querySelector('[data-testid="practice-session-quick-log-${firstSavedPractice.id}"]')`),
    'wide Practice Day does not duplicate Quick log beside each practice');
  await saveVisualCheck('practice-day-landscape');
  await selectPracticeView('sessions');
  await clickTestId('practice-view-sessions');
  await waitFor('the landscape selected-practice overview',
    `!!document.querySelector('[data-testid="practice-overview"]')`);
  const collapsedPracticeView = await evaluate(`(() => {
    const selectedButton = document.querySelector('[data-testid="practice-view-sessions"]');
    const otherButton = document.querySelector('[data-testid="practice-view-drills"]');
    const details = document.querySelector('[data-testid="practice-overview-practice-details"]')?.getBoundingClientRect();
    const skills = document.querySelector('[data-testid="practice-overview-skills-card"]')?.getBoundingClientRect();
    return {
      selectedButtonIsCollapsed: selectedButton?.getAttribute('aria-expanded') === 'false',
      selectedButtonHasDistinctFill: getComputedStyle(selectedButton).backgroundColor !== getComputedStyle(otherButton).backgroundColor,
      selectedButtonHasMutedMarker: (() => {
        const marker = selectedButton?.querySelector('[data-testid="practice-view-sessions-selection-mark"]');
        return !!marker && marker.getBoundingClientRect().height > 0 &&
          Number(getComputedStyle(marker).opacity) < 1;
      })(),
      overviewColumnsHaveRoom: !!details && !!skills && details.width > 100 && skills.width > 100 && skills.left >= details.right - 1,
    };
  })()`);
  assert.ok(collapsedPracticeView.selectedButtonIsCollapsed &&
    collapsedPracticeView.selectedButtonHasDistinctFill &&
    collapsedPracticeView.selectedButtonHasMutedMarker &&
    collapsedPracticeView.overviewColumnsHaveRoom,
  `collapsed selection stays subtly marked and overview columns remain readable (${JSON.stringify(collapsedPracticeView)})`);
  await saveVisualCheck('overview-landscape');
  await selectPracticeView('sessions');
  await clickTestId(`practice-session-select-${firstSavedPractice.id}`);
  await waitFor('the selected practice details on the right',
    `!!document.querySelector('[data-testid="practice-overview-practice-details"]')`);
  await clickTestId('practice-overview-practice-details');
  await waitFor('the editor to adapt to landscape', `(() => {
    const dialog = document.querySelector('[data-testid="practice-editor"]')?.getBoundingClientRect();
    const columns = document.querySelector('[data-testid="practice-editor-columns"]');
    return !!dialog && !!columns && getComputedStyle(columns).flexDirection === 'row';
  })()`);
  await saveVisualCheck('editor-landscape');
  const landscapeEditor = await evaluate(`(() => {
    const rect = document.querySelector('[data-testid="practice-editor"]').getBoundingClientRect();
    return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
  })()`);
  assert.ok(landscapeEditor.left >= 0 && landscapeEditor.right <= 820 &&
    landscapeEditor.top >= 0 && landscapeEditor.bottom <= 500,
  `landscape editor stays inside the viewport: ${JSON.stringify(landscapeEditor)}`);
  await clickTestId('practice-cancel');

  await selectPracticeFilter(null);
  await selectPracticeView('sessions');
  const deleteId = attendanceOnlyPractice.id;
  await clickTestId(`practice-session-select-${deleteId}`);
  await waitFor('the selected attendance-only practice details',
    `!!document.querySelector('[data-testid="practice-overview-practice-details"]')`);
  await clickTestId('practice-overview-practice-details');
  await waitFor('the delete action for a saved session', `!!document.querySelector('[data-testid="practice-delete"]')`);
  const clickPending = cdp('Runtime.evaluate', {
    expression: `document.querySelector('[data-testid="practice-delete"]').click()`,
    returnByValue: true,
    awaitPromise: true,
    userGesture: true,
  });
  await new Promise((resolve) => setTimeout(resolve, 100));
  await cdp('Page.handleJavaScriptDialog', { accept: true });
  await clickPending;
  await waitFor('the removed practice to disappear from storage', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .practiceSessions?.length === 6`);

  await openGlobalCalendar();
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 820, height: 650, deviceScaleFactor: 1, mobile: true,
  });
  await clickVisibleNavigationTestId('open-navigation-menu');
  await waitFor('the navigation menu to show every page', `(() => {
    const isVisible = (element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    };
    return [...document.querySelectorAll('[data-testid="open-navigation-menu"]')]
      .some((button) => isVisible(button) && button.getAttribute('aria-expanded') === 'true') &&
      [...document.querySelectorAll('[data-testid^="navigation-destination-"]')].filter(isVisible).length === 8;
  })()`);
  await saveVisualCheck('calendar-navigation-menu');
  assert.equal(await evaluate(`(() => {
    const element = [...document.querySelectorAll('[data-testid="open-calendar"]')].find((candidate) => {
      const rect = candidate.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      for (let parent = candidate; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    });
    return !!element;
  })()`), true,
    'Calendar is a separate header shortcut');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="open-settings"]')`), false,
    'Settings is no longer a separate header action');
  const navigationOrder = await evaluate(`Array.from(document.querySelectorAll('[data-testid^="navigation-destination-"]'))
    .filter((element) => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    })
    .map((element) => element.getAttribute('data-testid'))`);
  assert.deepEqual(navigationOrder, [
    'navigation-destination-matches',
    'navigation-destination-practices',
    'navigation-destination-lineup',
    'navigation-destination-roster',
    'navigation-destination-teams',
    'navigation-destination-stats',
    'navigation-destination-calendar',
    'navigation-destination-settings',
  ], 'page options reverse the former tab order, with new destinations at the bottom');
  const destinationGeometry = await evaluate(`(() => {
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    };
    const sheet = [...document.querySelectorAll('[data-testid="navigation-menu-sheet"]')].find(visible);
    const sheetRect = sheet.getBoundingClientRect();
    const visibleButtons = [...document.querySelectorAll('[data-testid^="navigation-destination-"]')]
      .filter(visible).map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          width: Math.round(rect.width),
          left: rect.left,
          top: Math.round(rect.top),
          bottom: rect.bottom,
          center: rect.left + rect.width / 2,
        };
      });
    const rows = [...new Set(visibleButtons.map(({ top }) => top))]
      .map((top) => visibleButtons.filter((button) => button.top === top));
    return {
      widths: [...new Set(visibleButtons.map(({ width }) => Math.round(width)))],
      groupLabels: [...document.querySelectorAll('[data-testid^="navigation-group-"]')]
        .map((group) => group.firstElementChild?.innerText?.trim()),
      rows: rows.length,
      columnsPerRow: rows.map((row) => row.length),
      rowsCentered: rows.every((row) =>
        row.length === 2 &&
        Math.abs((row[0].center + row[1].center) / 2 - (sheetRect.left + sheetRect.width / 2)) <= 1),
      sheetWidth: sheetRect.width,
      lastButtonVisible: visibleButtons.at(-1)?.bottom <= sheetRect.bottom - 4,
    };
  })()`);
  assert.equal(destinationGeometry.widths.length, 1, 'all page choices use the width needed by the longest choice');
  assert.deepEqual(destinationGeometry.groupLabels, ['Matches & Practices', 'Team', 'Planning'],
    'page choices are grouped without changing their top-level order');
  assert.equal(destinationGeometry.rows, 4, 'wide page navigation uses four rows');
  assert.deepEqual(destinationGeometry.columnsPerRow, [2, 2, 2, 2],
    'wide page navigation uses two equal columns');
  assert.equal(destinationGeometry.rowsCentered, true, 'each grid row is centered within the selection sheet');
  assert.ok(destinationGeometry.widths[0] >= 300 &&
    destinationGeometry.sheetWidth >= 700 && destinationGeometry.sheetWidth <= 780,
  `wide navigation uses roomy buttons inside a prominent hub (${JSON.stringify(destinationGeometry)})`);
  assert.equal(destinationGeometry.lastButtonVisible, true,
    `the complete two-column page grid fits without scrolling (${JSON.stringify(destinationGeometry)})`);
  await clickVisibleNavigationTestId('navigation-destination-settings');
  await waitFor('Settings to open from the page menu', `location.pathname.endsWith('/settings') &&
    !!document.querySelector('[data-testid="settings-screen"]')`);
  await clickVisibleNavigationTestId('settings-back');
  await waitFor('Calendar to return from Settings', `location.pathname.endsWith('/calendar') &&
    !!document.querySelector('[data-testid="practice-calendar"]')`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 402, height: 874, deviceScaleFactor: 1, mobile: true,
  });
  await clickVisibleNavigationTestId('open-navigation-menu');
  await waitFor('the portrait page menu to open', `(() => {
    const isVisible = (element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    };
    return [...document.querySelectorAll('[data-testid="navigation-menu-sheet"]')].some(isVisible) &&
      [...document.querySelectorAll('[data-testid^="navigation-destination-"]')].filter(isVisible).length === 8;
  })()`);
  const portraitNavigationGeometry = await evaluate(`(() => {
    const sheet = document.querySelector('[data-testid="navigation-menu-sheet"]');
    const sheetRect = sheet.getBoundingClientRect();
    const buttons = [...document.querySelectorAll('[data-testid^="navigation-destination-"]')].map((element) => {
      const rect = element.getBoundingClientRect();
      return { left: rect.left, top: Math.round(rect.top), width: Math.round(rect.width) };
    });
    return {
      rows: new Set(buttons.map(({ top }) => top)).size,
      centered: buttons.every(({ left, width }) => Math.abs(left + width / 2 - (sheetRect.left + sheetRect.width / 2)) <= 1),
      sheetWidth: sheetRect.width,
    };
  })()`);
  assert.equal(portraitNavigationGeometry.rows, 8, 'portrait page navigation stays in one column');
  assert.equal(portraitNavigationGeometry.centered, true, 'portrait page choices stay centered');
  assert.ok(portraitNavigationGeometry.sheetWidth <= 400,
    `portrait navigation stays inside the phone viewport (${JSON.stringify(portraitNavigationGeometry)})`);
  await clickVisibleNavigationTestId('navigation-menu-close');
  await waitFor('the portrait page menu to close', `(() => {
    const element = document.querySelector('[data-testid="navigation-menu-sheet"]');
    return !element || element.getBoundingClientRect().width === 0;
  })()`);
  monthLabel = await evaluate(`document.querySelector('[data-testid="calendar-month-label"]')?.innerText`);
  monthSteps = 0;
  while (monthLabel !== 'October 2026' && monthSteps < 24) {
    const currentMonth = new Date(`${monthLabel} 1`);
    const targetMonth = new Date('October 1, 2026');
    await clickTestId(currentMonth > targetMonth ? 'calendar-prev' : 'calendar-next');
    monthLabel = await evaluate(`document.querySelector('[data-testid="calendar-month-label"]')?.innerText`);
    monthSteps += 1;
  }
  assert.equal(monthLabel, 'October 2026', 'the calendar restores navigation after switching views');
  await clickTestId('calendar-day-2026-10-24');
  await clickTestId(`calendar-event-match-${scheduledMatch.id}`);
  await waitFor('the selected match to open from the calendar', `location.pathname.endsWith('/gameday') &&
    JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).activeMatchId === ${JSON.stringify(scheduledMatch.id)}`);
  assert.equal(await evaluate(`location.pathname.endsWith('/gameday') &&
    [...document.querySelectorAll('[data-testid="open-calendar"]')].some((candidate) => {
      const rect = candidate.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;
      for (let parent = candidate; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    })`), true, 'Matches keeps the Calendar shortcut in the upper-right header');
  assert.equal(await isVisibleTestId('page-back'), true, 'Matches has a Back button');
  await openTeam();
  assert.equal(await isVisibleTestId('page-back'), true, 'Teams has a Back button');
  await navigateFromMenu('roster');
  await waitFor('the Team Roster section', `location.pathname.endsWith('/team/roster') &&
    !!document.querySelector('[data-testid="screen-header-title"]')`);
  assert.equal(await isVisibleTestId('page-back'), true, 'Roster has a Back button');
  await navigateFromMenu('stats');
  await waitFor('the Team Stats section', `location.pathname.endsWith('/team/stats') &&
    !!document.querySelector('[data-testid="screen-header-title"]')`);
  assert.equal(await isVisibleTestId('page-back'), true, 'Stats has a Back button');
  await navigateFromMenu('teams');
  await waitFor('the Team overview section', `location.pathname.endsWith('/team')`);
  await navigateFromMenu('matches');
  await waitFor('Matches from the page menu', `location.pathname.endsWith('/gameday') &&
    [...document.querySelectorAll('[data-testid="screen-header-title"]')].some((title) => title.innerText === 'Matches')`);
  await navigateFromMenu('lineup');
  await waitFor('Lineup from the page menu', `location.pathname === '/' &&
    [...document.querySelectorAll('[data-testid="screen-header-title"]')].some((title) => title.innerText === 'Lineup')`);
  assert.equal(await isVisibleTestId('page-back'), true, 'Lineup has a Back button');
  await navigateFromMenu('practices');
  await waitFor('Practices from the page menu', `location.pathname.endsWith('/practices')`);
  assert.equal(await isVisibleTestId('page-back'), true, 'Practices has a Back button');
  await navigateFromMenu('settings');
  await waitFor('Settings from the page menu', `location.pathname.endsWith('/settings') &&
    !!document.querySelector('[data-testid="settings-screen"]')`);
  assert.equal(await isVisibleTestId('settings-back'), true, 'Settings has its existing Back button');
  await clickVisibleNavigationTestId('settings-back');
  await waitFor('Settings to return to Practices', `location.pathname.endsWith('/practices')`);

}

async function runDemoReplacementBrowserTest(origin) {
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
    source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(replacementTestData))});`,
  });
  await cdp('Page.navigate', { url: `${origin}/settings?expand=data` });
  await waitFor('the demo replacement action in Settings',
    `!!document.querySelector('[data-testid="backup-and-load-demo"]')`);
  const seededState = await waitFor('the sentinel data to load',
    `(() => {
      const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
      return data.savedTeams?.some((team) => team.id === ${JSON.stringify(sentinelId)}) ? data : null;
    })()`);
  assert.equal(seededState.darkMode, false, 'the fixture starts with non-default settings');

  const installBackupTestHooks = async (responses) => evaluate(`(() => {
    window.__confirmResponses = ${JSON.stringify(responses)};
    window.__confirmMessages = [];
    window.confirm = (message) => {
      window.__confirmMessages.push(message);
      return window.__confirmResponses.shift() ?? false;
    };
    window.__demoBackupDownloads ??= [];
    window.__backupPayload = null;
    const originalAnchorClick = HTMLAnchorElement.prototype.click;
    if (!window.__demoBackupClickHooked) {
      HTMLAnchorElement.prototype.click = function () {
        if (this.download?.startsWith('pitch-control-backup-before-demo-')) {
          window.__demoBackupDownloads.push(this.download);
        }
        return originalAnchorClick.call(this);
      };
      const originalCreateObjectURL = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        if (blob instanceof Blob) {
          blob.text().then((text) => { window.__backupPayload = JSON.parse(text); });
        }
        return originalCreateObjectURL(blob);
      };
      window.__demoBackupClickHooked = true;
    }
    return true;
  })()`);

  await installBackupTestHooks([true, false]);
  await clickTestId('backup-and-load-demo');
  await waitFor('the canceled demo reset notice',
    `document.body.innerText.includes('Demo load canceled. Your existing data was not changed.')`);
  await waitFor('the full pre-demo backup package',
    `window.__backupPayload?.format === 'pitch-control-backup' && window.__backupPayload?.data?.savedTeams?.length === 20`);
  const canceledDemoReset = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return {
      sentinelStillExists: data.savedTeams.some((team) => team.id === ${JSON.stringify(sentinelId)}),
      rosterCount: data.savedTeams.length,
      settingsUnchanged: data.darkMode === false,
      prompts: window.__confirmMessages,
      backupDownloads: window.__demoBackupDownloads,
      backupRosterCount: window.__backupPayload?.data?.savedTeams?.length,
      backupFormat: window.__backupPayload?.format,
    };
  })()`);
  assert.equal(canceledDemoReset.sentinelStillExists, true, 'canceling the final confirmation preserves existing rosters');
  assert.equal(canceledDemoReset.settingsUnchanged, true, 'canceling the final confirmation preserves settings');
  assert.equal(canceledDemoReset.prompts.length, 2, 'the flow asks before backup and again before replacement');
  assert.equal(canceledDemoReset.backupDownloads.length, 1, 'the backup download starts before replacement is confirmed');
  assert.equal(canceledDemoReset.backupFormat, 'pitch-control-backup', 'the backup is a full device backup package');
  assert.equal(canceledDemoReset.backupRosterCount, 20, 'the backup includes all existing rosters before reset');

  await installBackupTestHooks([true, true]);
  await clickTestId('backup-and-load-demo');
  await waitFor('the successful demo replacement message',
    `document.body.innerText.includes('Demo loaded: 19 season rosters and 14 practices.')`);
  const replacedDemoData = await waitFor('the replaced data to persist',
    `(() => {
      const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
      return data.savedTeams?.length === 19 &&
        data.activeTeamId === 'pc-demo-roster-northstar-u12-blue-fall-2026' &&
        data.practiceSessions?.length === 14
        ? data
        : null;
    })()`);
  assert.equal(replacedDemoData.savedTeams.some((team) => team.id === sentinelId), false,
    'confirming replacement removes non-demo saved data');
  assert.equal(replacedDemoData.darkMode, true, 'confirming replacement restores default settings');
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
    if (process.env.DEMO_REPLACEMENT_ONLY === '1') {
      await runDemoReplacementBrowserTest(origin);
      console.log('PASS: demo replacement creates a full backup, preserves data on cancel, and replaces all data after confirmation.');
    } else {
      await runBrowserTest(origin);
      console.log('PASS: Practices, weekday scheduling, optional times, combined game/practice calendar, and responsive layouts.');
    }
  } finally {
    await cleanup();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
