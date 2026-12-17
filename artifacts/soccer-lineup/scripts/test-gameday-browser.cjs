const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const appDir = path.resolve(__dirname, '..');
const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-control-web-'));
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-control-chrome-'));
const chromiumPath = process.env.CHROMIUM_PATH || '/repl/tools/bin/chromium';
const liveClockOnly = process.env.PC_LIVE_CLOCK_ONLY === '1' || process.argv.includes('--live-clock');
let server;
let browser;
let browserStderr = '';
let socket;
let cdpId = 0;
const pendingCommands = new Map();
const browserErrors = [];
let rosterMotionFrames = null;

function player(id, nickname) {
  return {
    id,
    identityId: id,
    firstName: nickname,
    lastName: '',
    nickname,
    jerseyNumber: '',
    goalkeeper: false,
    primaryPosition: null,
    preferredPositions: [],
    coachPositions: [],
    ratings: Object.fromEntries([
      'pace', 'acceleration', 'agility', 'balance', 'stamina', 'strength',
      'finishing', 'shotPower', 'longShots', 'attackingPositioning', 'volleys', 'heading',
      'defensiveAwareness', 'interceptions', 'standingTackle', 'slidingTackle', 'marking', 'defensiveHeading',
      'ballControl', 'dribbling', 'shortPassing', 'longPassing', 'crossing', 'firstTouch',
      'cornerKicks', 'freeKicks', 'throwIns', 'vision', 'decisions', 'teamwork',
      'communication', 'composure', 'workRate',
    ].map((key) => [key, 70])),
  };
}

const testData = {
  players: [
    player('starter', 'Starter'),
    player('fieldmate', 'Fieldmate'),
    player('captain-a', 'Captain A'),
    player('captain-b', 'Captain B'),
    player('bench', 'Bench'),
    player('unavailable', 'Unavailable'),
  ],
  formationId: '4-3-3',
  assignments: { st: 'starter', lw: 'fieldmate', rw: 'unavailable' },
  savedLineups: [{
    id: 'saved-lineup-browser-test',
    name: 'Browser Starting Lineup',
    formationId: '4-3-3',
    assignments: { st: 'starter', lw: 'fieldmate' },
    keeperAtTop: false,
    updatedAt: '2026-10-17T12:00:00.000Z',
  }, {
    id: 'captain-test-lineup',
    name: 'Captain Test Lineup',
    formationId: '4-3-3',
    assignments: {
      st: 'starter',
      lw: 'fieldmate',
      rw: 'captain-a',
      cm: 'captain-b',
    },
    keeperAtTop: false,
    updatedAt: '2026-10-17T12:00:00.000Z',
  }],
  activeLineupId: 'saved-lineup-browser-test',
  matches: [{
    id: 'match-browser-test',
    gameNumber: 1,
    opponentName: 'Browser Test FC',
    opponentAbbreviation: 'BTF',
    date: '2026-10-17',
    time: '',
    location: '',
    opponentFormationId: '4-3-3',
    kitChoice: 'home',
    periodFormat: 'halves',
    opponentRoster: ['Opponent Striker', 'Opponent Keeper'],
    goals: [],
    actions: [],
    absentPlayerIds: [],
    captainPlayerIds: [],
    lineupFormationId: '4-3-3',
    starterAssignments: {},
    status: 'scheduled',
    elapsedSeconds: 0,
    clockStartedAt: null,
    clockPauseReason: null,
    startingLineup: [],
    startingFormationId: null,
    lineupPlans: [],
    lineupChanges: [],
    substitutions: [],
    substitutionPlans: [],
    lineupEditPlans: [],
    opponentEvents: [],
  }],
  activeMatchId: 'match-browser-test',
  savedTeams: [],
  activeTeamId: null,
  darkMode: true,
  buttonSpacing: 'standard',
  appearanceVersion: 1,
  kitPaletteVersion: 1,
};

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
  assert.equal(result.status, 0, 'Expo web export must succeed before running the browser test');
}

function startStaticServer() {
  const mimeTypes = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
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
      const [port] = fs.readFileSync(activePortFile, 'utf8').trim().split('\n');
      return Number(port);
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
      if (message.method === 'Page.screencastFrame' && rosterMotionFrames) {
        rosterMotionFrames.push(message.params.data);
        void cdp('Page.screencastFrameAck', { sessionId: message.params.sessionId });
      }
      if (message.method === 'Runtime.exceptionThrown') {
        browserErrors.push({
          kind: 'exception',
          text: message.params.exceptionDetails?.exception?.description ?? message.params.exceptionDetails?.text,
        });
      } else if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
        browserErrors.push({
          kind: 'console',
          text: message.params.args?.map((arg) => arg.value ?? arg.description ?? '').join(' '),
        });
      }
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
  throw new Error(`Timed out waiting for ${description}. Last result: ${JSON.stringify(lastValue)}`);
}

async function clickTestId(testId) {
  const escaped = testId.replaceAll('"', '\\"');
  const clicked = await evaluate(`(() => {
    const matches = [...document.querySelectorAll('[data-testid="${escaped}"]')];
    const target = matches.find((element) => {
      const rect = element.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden';
    });
    if (!target) return false;
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.click();
    return true;
  })()`);
  assert.equal(clicked, true, `Expected visible test control "${testId}"`);
}

async function clickVisibleTestId(testId) {
  const escaped = testId.replaceAll('"', '\\"');
  const clicked = await evaluate(`(() => {
    const target = [...document.querySelectorAll('[data-testid="${escaped}"]')].find((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    });
    if (!target) return false;
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.click();
    return true;
  })()`);
  assert.equal(clicked, true, `Expected visible test control "${testId}"`);
}

async function waitForVisibleTestId(testId, description) {
  const escaped = testId.replaceAll('"', '\\"');
  await waitFor(description, `(() => {
    const target = [...document.querySelectorAll('[data-testid="${escaped}"]')].find((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    });
    return !!target;
  })()`);
}

async function waitForHiddenTestId(testId, description) {
  const escaped = testId.replaceAll('"', '\\"');
  await waitFor(description, `!(() => {
    return [...document.querySelectorAll('[data-testid="${escaped}"]')].some((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    });
  })()`);
}

async function openSettingsFromMenu() {
  const isSettings = await evaluate(`location.pathname.endsWith('/settings')`);
  if (isSettings) return;
  await clickVisibleTestId('open-navigation-menu');
  await waitFor('the Settings navigation option', `(() => {
    const target = document.querySelector('[data-testid="navigation-destination-settings"]');
    if (!target) return false;
    for (let parent = target; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    }
    return true;
  })()`);
  await clickVisibleTestId('navigation-destination-settings');
}

async function setTeamMenuOpen(menu, shouldOpen) {
  const testId = `teams-menu-${menu}`;
  const selector = `[data-testid="${testId}"]`;
  const expanded = await evaluate(`document.querySelector('${selector}')?.getAttribute('aria-expanded') === 'true'`);
  if (expanded !== shouldOpen) await clickTestId(testId);
  await waitFor(`${menu} menu ${shouldOpen ? 'opens' : 'closes'}`,
    `document.querySelector('${selector}')?.getAttribute('aria-expanded') === '${shouldOpen}'`);
}

async function assertInsetDividers(testIds, description, widthMode = 'inset') {
  const metrics = await evaluate(`(${JSON.stringify(testIds)}).map((id) => {
    const divider = document.querySelector('[data-testid="' + id + '"]');
    if (!divider) return { id, missing: true };
    const rect = divider.getBoundingClientRect();
    return { id, width: rect.width, parent: divider.parentElement.getBoundingClientRect().width, height: rect.height };
  })`);
  assert.ok(metrics.every(({ missing, width, parent, height }) =>
    !missing && height <= 1 && (widthMode === 'full' ? width >= parent * 0.8 : width < parent * 0.8)),
  `${description} uses ${widthMode === 'full' ? 'full-width' : 'short inset'} thin dividers (${JSON.stringify(metrics)})`);
}

async function captureRosterReflowSamples() {
  return evaluate(`new Promise((resolve) => {
    const samples = [];
    const startedAt = performance.now();
    const sample = (now) => {
      const picker = document.querySelector('[data-testid="roster-player-picker-list"]')?.parentElement;
      const details = document.querySelector('[data-testid^="roster-player-details-"]:not([data-testid*="-content-"])');
      if (picker && details) {
        const pickerRect = picker.getBoundingClientRect();
        const detailsRect = details.getBoundingClientRect();
        samples.push({
          pickerWidth: pickerRect.width,
          detailsWidth: detailsRect.width,
          detailsLeft: detailsRect.left,
          detailsTop: detailsRect.top,
        });
      }
      if (now - startedAt < 340) requestAnimationFrame(sample);
      else resolve(samples);
    };
    requestAnimationFrame(sample);
  })`);
}

async function clickAccessibleLabel(label) {
  const clicked = await evaluate(`(() => {
    const target = [...document.querySelectorAll('[aria-label]')]
      .find((element) => element.getAttribute('aria-label') === ${JSON.stringify(label)} &&
        element.getBoundingClientRect().width > 0 &&
        getComputedStyle(element).visibility !== 'hidden');
    if (!target) return false;
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.click();
    return true;
  })()`);
  assert.equal(clicked, true, `Expected visible control with accessibility label "${label}"`);
}

async function clickChoiceOption(prefix, menuId, optionId) {
  const optionTestId = `${prefix}${menuId}-option-${optionId}`;
  const toggleTestId = `${prefix}${menuId}-toggle`;
  const isVisible = (testId) => evaluate(`(() => {
    const element = document.querySelector('[data-testid="${testId.replaceAll('"', '\\"')}"]');
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden';
  })()`);
  if (!(await isVisible(optionTestId))) await clickTestId(toggleTestId);
  await waitFor(`the ${menuId} choice ${optionId}`, `(() => {
    const element = document.querySelector('[data-testid="${optionTestId.replaceAll('"', '\\"')}"]');
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(element).visibility !== 'hidden';
  })()`);
  await clickTestId(optionTestId);
}

async function clickButtonText(text) {
  const result = await evaluate(`(() => {
    const buttons = [...document.querySelectorAll('[role="button"],button')];
    const target = buttons
      .find((element) => element.innerText.trim() === ${JSON.stringify(text)});
    if (!target) return {
      clicked: false,
      buttons: buttons.map((element) => ({
        tag: element.tagName,
        role: element.getAttribute('role'),
        text: element.innerText.trim().slice(0, 100),
        testId: element.getAttribute('data-testid'),
      })).filter((element) => element.text),
    };
    target.scrollIntoView({ block: 'center', inline: 'nearest' });
    target.click();
    return { clicked: true };
  })()`);
  assert.equal(result.clicked, true, `Expected a button labeled "${text}". Found: ${JSON.stringify(result.buttons)}`);
}

async function setInput(testId, value) {
  const escaped = testId.replaceAll('"', '\\"');
  const changed = await evaluate(`(() => {
    const input = document.querySelector('[data-testid="${escaped}"]');
    if (!input) return false;
    input.scrollIntoView({ block: 'center', inline: 'nearest' });
    const prototype = input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, 'value').set;
    setter.call(input, ${JSON.stringify(value)});
    input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ${JSON.stringify(value)} }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(changed, true, `Expected input "${testId}"`);
}

async function getPageText() {
  return evaluate('document.body.innerText');
}

async function getDisplayedMatchSeconds() {
  return evaluate(`(() => {
    const clock = [...document.querySelectorAll('[data-testid="gameday-match-time"]')].find((element) => {
      const rect = element.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return false;
      for (let parent = element; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
      }
      return true;
    });
    const match = (clock?.innerText ?? '').trim().match(/^(\\d+):(\\d{2})$/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  })()`);
}

async function waitForNumberAbove(description, readNumber, threshold, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  let lastValue = null;
  while (Date.now() < deadline) {
    lastValue = await readNumber();
    if (lastValue !== null && lastValue > threshold) return lastValue;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for ${description}. Last result: ${JSON.stringify(lastValue)}`);
}

async function assertDisplayedMatchClockAdvances() {
  const startedSeconds = await getDisplayedMatchSeconds();
  assert.notEqual(startedSeconds, null, 'the running match shows its clock as minutes and seconds');
  const advancedSeconds = await waitForNumberAbove(
    'the displayed match clock to increase while running',
    getDisplayedMatchSeconds,
    startedSeconds,
    4000,
  );
  assert.ok(advancedSeconds > startedSeconds,
    `the displayed match clock increases while running (${startedSeconds}s -> ${advancedSeconds}s)`);
  return advancedSeconds;
}

const STATS_LIVE_MINUTE_PATTERN = /In progress · 1ST HALF · ([0-9]+) min/;

async function getDisplayedStatsMinute() {
  const text = await evaluate(`document.querySelector('[data-testid="stats-match-report-layout"]')?.textContent ?? ''`);
  const match = text.match(STATS_LIVE_MINUTE_PATTERN);
  return match ? Number(match[1]) : null;
}

async function runBrowserTest(origin) {
  const devToolsPort = await waitForDevToolsPort();
  const deadline = Date.now() + 5000;
  let targets = [];
  while (Date.now() < deadline) {
    targets = await fetch(`http://127.0.0.1:${devToolsPort}/json/list`).then((response) => response.json());
    if (targets.some((target) => target.type === 'page')) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const page = targets.find((target) => target.type === 'page');
  assert.ok(page, 'Chromium must provide a browser page target');
  await connectToPage(page);
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 400, height: 720, deviceScaleFactor: 1, mobile: true,
  });
  if (liveClockOnly) testData.matches[0].elapsedSeconds = 50;
  if (process.env.PC_PREGAME_READINESS_ONLY === '1' || liveClockOnly) {
    const teamId = 'warmup-browser-team';
    const rosterId = 'warmup-browser-roster';
    testData.clubs = [{ id: 'warmup-browser-club', name: 'Warmup Browser Club', abbreviation: 'WBC' }];
    testData.teams = [{
      id: teamId,
      clubId: 'warmup-browser-club',
      name: 'Warmup Browser Team',
      abbreviation: 'WBT',
      includeRatings: true,
      preferOppositeFootForBacks: false,
      footFitPreferences: {
        backs: { left: 'neutral', right: 'neutral' },
        wideMidfielders: { left: 'neutral', right: 'neutral' },
        wingers: { left: 'neutral', right: 'neutral' },
      },
      homeVenueAddress: '',
      homeVenueMapsUrl: '',
      warmupPlan: {
        calisthenics: ['Jogging', 'High knees'],
        stretches: ['Dynamic leg swings'],
        warmupDrills: ['Passing gates', '1v1 channel'],
      },
    }];
    testData.seasons = [{
      id: 'warmup-browser-season',
      name: 'Fall 2026',
      startDate: '2026-08-01',
      endDate: '2026-11-30',
    }];
    testData.savedTeams = [{
      ...testData,
      id: rosterId,
      name: 'Warmup Browser Team · Fall 2026',
      clubId: 'warmup-browser-club',
      teamId,
      seasonId: 'warmup-browser-season',
    }];
    testData.activeTeamId = rosterId;
  }
  const initialFixtureScript = await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(testData))});`,
  });
  await cdp('Page.navigate', { url: `${origin}/gameday` });

  await waitFor('the Game Day screen', `!!document.querySelector('[data-testid="gameday-new-match"]')`);
  await waitFor('the default Events tab controls', `!!document.querySelector('[data-testid="gameday-us-shot"]')`);
  if (liveClockOnly) {
    await clickTestId('gameday-fix-required-lineup');
    await waitForVisibleTestId('gameday-starting-lineup-picker', 'the lineup action opens the saved-lineup picker');
    await clickTestId('gameday-starting-lineup-option-saved-lineup-browser-test');
    await waitFor('the saved lineup applies before kickoff', `(() =>
      document.querySelector('[data-testid="gameday-pregame-status"]')?.innerText.includes('Lineup applied') &&
      !document.querySelector('[data-testid="gameday-starting-lineup-picker"]')
    )()`);
    await clickTestId('gameday-clock-action');
    await waitFor('the running first half', `document.querySelector('[data-testid="gameday-clock-status"]')?.innerText.includes('LIVE')`);
    const advancedSeconds = await assertDisplayedMatchClockAdvances();
    console.log(`PASS: the displayed match clock increased while running (${advancedSeconds}s).`);
    await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: initialFixtureScript.identifier });
    await cdp('Page.navigate', { url: `${origin}/stats?scope=match&subview=total` });
    await waitFor('the live match Stats report', `!!document.querySelector('[data-testid="stats-match-report-layout"]')`);
    const startedStatsMinute = await getDisplayedStatsMinute();
    assert.notEqual(startedStatsMinute, null, 'the live match Stats report shows its current minute');
    const advancedStatsMinute = await waitForNumberAbove(
      'the live match Stats minute to increase while the clock runs',
      getDisplayedStatsMinute,
      startedStatsMinute,
      12000,
    );
    assert.ok(advancedStatsMinute > startedStatsMinute,
      `the live match Stats minute increases while the clock runs (${startedStatsMinute} min -> ${advancedStatsMinute} min)`);
    console.log(`PASS: the live match Stats minute increased from ${startedStatsMinute} to ${advancedStatsMinute} while the clock ran.`);
    return;
  }
  if (process.env.PC_PREGAME_READINESS_ONLY === '1') {
    const initialReadiness = await evaluate(`(() => ({
      status: document.querySelector('[data-testid="gameday-pregame-status"]')?.innerText,
      warning: document.querySelector('[data-testid="gameday-required-lineup"]')?.innerText,
      kickoff: !!document.querySelector('[data-testid="gameday-pregame-kickoff"]'),
      format: !!document.querySelector('[data-testid="gameday-pregame-format"]'),
      goalkeeper: !!document.querySelector('[data-testid="gameday-pregame-goalkeeper"]'),
      warmups: document.querySelector('[data-testid="gameday-pregame-warmups"]')?.innerText,
    }))()`);
    assert.match(initialReadiness.status, /Needs lineup/);
    assert.match(initialReadiness.warning, /Apply the current lineup or choose a saved lineup/);
    assert.ok(initialReadiness.kickoff && initialReadiness.format && initialReadiness.goalkeeper);
    assert.match(initialReadiness.warmups, /Calisthenics[\s\S]*Jogging[\s\S]*Stretches[\s\S]*Dynamic leg swings[\s\S]*Warm-up drills[\s\S]*Passing gates/);
    assert.ok(await evaluate(`!!document.querySelector('[data-testid="gameday-warmup-calisthenics"]') &&
      !!document.querySelector('[data-testid="gameday-warmup-stretches"]') &&
      !!document.querySelector('[data-testid="gameday-warmup-warmupDrills"]')`),
    'the pregame card displays each configured warmup category');

    await clickTestId('gameday-pregame-kickoff');
    await waitForVisibleTestId('gameday-date', 'the kickoff item opens match details');
    await waitForVisibleTestId('gameday-time', 'the kickoff item expands the time field');
    const shortMatchSheetBounds = await evaluate(`(() => {
      const sheet = document.querySelector('[data-testid="gameday-match-manager"]');
      const scroll = document.querySelector('[data-testid="gameday-match-manager-scroll"]');
      const done = document.querySelector('[data-testid="gameday-match-details-done"]');
      if (!sheet || !scroll || !done) return null;
      scroll.scrollTop = scroll.scrollHeight;
      const sheetRect = sheet.getBoundingClientRect();
      const scrollRect = scroll.getBoundingClientRect();
      const doneRect = done.getBoundingClientRect();
      return {
        sheetTop: sheetRect.top,
        sheetBottom: sheetRect.bottom,
        viewportHeight: window.innerHeight,
        scrollBottom: scrollRect.bottom,
        doneBottom: doneRect.bottom,
        scrollHeight: scroll.scrollHeight,
        clientHeight: scroll.clientHeight,
      };
    })()`);
    assert.ok(shortMatchSheetBounds && shortMatchSheetBounds.sheetTop >= 0 &&
      shortMatchSheetBounds.sheetBottom <= shortMatchSheetBounds.viewportHeight,
    `the edit-match sheet stays inside the phone viewport: ${JSON.stringify(shortMatchSheetBounds)}`);
    assert.ok(shortMatchSheetBounds.doneBottom <= shortMatchSheetBounds.scrollBottom + 1,
      `the bottom edit action is reachable on a phone viewport: ${JSON.stringify(shortMatchSheetBounds)}`);
    await clickTestId('gameday-match-details-done');
    await waitForHiddenTestId('gameday-date', 'match details close after editing kickoff');

    await clickTestId('gameday-fix-required-lineup');
    await waitForVisibleTestId('gameday-starting-lineup-picker', 'the lineup action opens the saved-lineup picker');
    await clickTestId('gameday-starting-lineup-option-saved-lineup-browser-test');
    await waitFor('applying a saved lineup updates the readiness card', `(() =>
      document.querySelector('[data-testid="gameday-pregame-status"]')?.innerText.includes('Lineup applied') &&
      !!document.querySelector('[data-testid="gameday-pregame-lineup"]') &&
      !document.querySelector('[data-testid="gameday-required-lineup"]')
    )()`);
    await waitForHiddenTestId('gameday-starting-lineup-picker', 'the saved-lineup picker closes after a choice');
    assert.match(
      await evaluate(`document.querySelector('[data-testid="gameday-pregame-goalkeeper"]')?.innerText ?? ''`),
      /Not assigned/,
      'the keeper check reports an unassigned goalkeeper without blocking a valid saved lineup',
    );

    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 1024, height: 768, deviceScaleFactor: 1, mobile: true,
    });
    await waitFor('the readiness panel reflows at wide width',
      `document.querySelector('[data-testid="gameday-pregame-readiness"]')?.getBoundingClientRect().width > 200`);
    const readinessCardSurface = await evaluate(`(() => {
      const card = document.querySelector('[data-testid="gameday-pregame-readiness"]');
      const style = card ? getComputedStyle(card) : null;
      return style ? { borderWidth: style.borderTopWidth, borderRadius: style.borderTopLeftRadius } : null;
    })()`);
    assert.equal(readinessCardSurface.borderWidth, '1px',
      'the pregame readiness box uses the same visible outline as other cards');
    assert.ok(parseFloat(readinessCardSurface.borderRadius) >= 16,
      `the pregame readiness box uses the shared rounded-card shape: ${JSON.stringify(readinessCardSurface)}`);
    if (process.env.PC_PREGAME_READINESS_SCREENSHOT) {
      await evaluate(`document.querySelector('[data-testid="gameday-pregame-readiness"]')?.scrollIntoView({ block: 'center' })`);
      const screenshot = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
      fs.writeFileSync(process.env.PC_PREGAME_READINESS_SCREENSHOT, Buffer.from(screenshot.data, 'base64'));
    }
    await clickTestId('gameday-pregame-kickoff');
    await waitForVisibleTestId('gameday-date', 'the kickoff item opens match details at wide height');
    const matchSheetBounds = await evaluate(`(() => {
      const sheet = document.querySelector('[data-testid="gameday-match-manager"]');
      const rect = sheet?.getBoundingClientRect();
      return rect ? { top: rect.top, bottom: rect.bottom, viewportHeight: window.innerHeight } : null;
    })()`);
    assert.ok(matchSheetBounds && matchSheetBounds.top >= 0 &&
      matchSheetBounds.bottom <= matchSheetBounds.viewportHeight,
    `the edit-match sheet stays inside the short viewport: ${JSON.stringify(matchSheetBounds)}`);
    const matchSheetScrollBounds = await evaluate(`(() => {
      const scroll = document.querySelector('[data-testid="gameday-match-manager-scroll"]');
      const done = document.querySelector('[data-testid="gameday-match-details-done"]');
      if (!scroll || !done) return null;
      scroll.scrollTop = scroll.scrollHeight;
      const scrollRect = scroll.getBoundingClientRect();
      const doneRect = done.getBoundingClientRect();
      return {
        scrollHeight: scroll.scrollHeight,
        clientHeight: scroll.clientHeight,
        scrollBottom: scrollRect.bottom,
        doneBottom: doneRect.bottom,
      };
    })()`);
    assert.ok(matchSheetScrollBounds &&
      matchSheetScrollBounds.doneBottom <= matchSheetScrollBounds.scrollBottom + 1,
    `the edit-match form scrolls through its bottom action: ${JSON.stringify(matchSheetScrollBounds)}`);
    await clickTestId('gameday-match-details-done');
    await clickTestId('gameday-clock-action');
    await waitFor('the readiness panel leaves the screen after kickoff', `(() =>
      JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
        .find((match) => match.id === 'match-browser-test')?.status === 'first-half' &&
      !document.querySelector('[data-testid="gameday-pregame-readiness"]')
    )()`);

    await cdp('Emulation.setDeviceMetricsOverride', {
      width: 400, height: 720, deviceScaleFactor: 1, mobile: true,
    });
    await waitFor('the phone Game Day layout returns before editing the clock',
      `window.innerWidth <= 400 &&
        !document.querySelector('[data-testid="gameday-landscape-columns"]') &&
        !!document.querySelector('[data-testid="gameday-edit-clock"]')`);
    await clickTestId('gameday-edit-clock');
    await waitForVisibleTestId('gameday-clock-period-editor', 'the started match exposes its stage controls');
    const pregameChoiceBounds = await evaluate(`(() => {
      const choice = document.querySelector('[data-testid="gameday-clock-period-scheduled"]');
      const bounds = choice?.getBoundingClientRect();
      return bounds ? { left: bounds.left, right: bounds.right } : null;
    })()`);
    assert.ok(pregameChoiceBounds && pregameChoiceBounds.left >= 0 && pregameChoiceBounds.right <= 400,
      'the Pregame choice stays within the phone-width time editor');
    await clickTestId('gameday-clock-period-scheduled');
    assert.equal(await evaluate(`document.querySelector('[data-testid="gameday-clock-minutes"]')?.value`), '0');
    assert.equal(await evaluate(`document.querySelector('[data-testid="gameday-clock-seconds"]')?.value`), '00');
    assert.match(
      await evaluate(`document.querySelector('[data-testid="gameday-pregame-reset-hint"]')?.innerText ?? ''`),
      /Recorded events and the score stay saved/,
    );
    await clickTestId('gameday-clock-save');
    await waitFor('returning to pregame restores the checklist and keeps the applied lineup', `(() => {
      const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
        .find((entry) => entry.id === 'match-browser-test');
      return match?.status === 'scheduled' &&
        match.elapsedSeconds === 0 &&
        match.clockStartedAt === null &&
        match.startingLineup.length === 2 &&
        match.lineupPlans.some((plan) => plan.timing === 'start') &&
        !!document.querySelector('[data-testid="gameday-pregame-readiness"]');
    })()`);
    await clickTestId('gameday-edit-team-warmups');
    await waitFor('the pregame warmup action opens the team defaults editor',
      `location.pathname === '/teams' &&
      document.querySelector('[data-testid="team-settings-section-warmups"]')?.getAttribute('aria-expanded') === 'true' &&
      !!document.querySelector('[data-testid="team-warmup-editor"]')`);
    assert.deepEqual(await evaluate(`['calisthenics', 'stretches', 'warmupDrills'].map((category) =>
      document.querySelector('[data-testid="team-warmup-' + category + '"]')?.value)`),
    ['Jogging\nHigh knees', 'Dynamic leg swings', 'Passing gates\n1v1 channel'],
    'the pregame shortcut opens the correct team’s saved warmup defaults');
    console.log('PASS: Game Day readiness states and setup shortcuts.');
    return;
  }
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).buttonSpacing`),
    'standard', 'toolbar centering is checked with Standard button spacing');
  assert.equal(
    await evaluate(`getComputedStyle(document.querySelector('[data-testid="team-context-switcher"]')).paddingLeft`),
    '3px',
    'the first breadcrumb segment keeps its compact text inset at Standard button spacing',
  );
  const contextSelectorHeight = await evaluate(`document.querySelector('[data-testid="team-context-switcher-bar"]').getBoundingClientRect().height`);
  const topMenuHeight = await evaluate(`document.querySelector('[data-testid="gameday-menu-lineup"]').getBoundingClientRect().height`);
  assert.equal(contextSelectorHeight, topMenuHeight,
    'the shared breadcrumb bar should share the height of the top-level dropdown menus');
  const matchPickerHeight = await evaluate(`document.querySelector('[data-testid="gameday-match-picker"]').getBoundingClientRect().height`);
  let selectedLineupPalette;
  let sharedTopMenuCollapsedPalette;
  let sharedTopMenuExpandedPalette;
  let sharedTopMenuCollapsedIconColor;
  let sharedTopMenuExpandedIconColor;

  for (const page of [
    { route: '/roster', buttons: ['roster-search-toggle', 'roster-sort-toggle', 'roster-display-toggle'] },
    { route: '/', buttons: ['lineup-control-formation', 'lineup-control-tactics', 'lineup-control-display'] },
    { route: '/stats', buttons: ['stats-menu-report', 'stats-menu-filters'] },
    { route: '/gameday', buttons: ['gameday-menu-lineup', 'gameday-menu-events', 'gameday-menu-display'] },
    { route: '/settings', buttons: ['settings-category-theme', 'settings-category-layout', 'settings-category-match', 'settings-category-team', 'settings-category-data', 'settings-category-diagnostics'] },
  ]) {
    await cdp('Page.navigate', { url: `${origin}${page.route}` });
    await waitFor(`${page.route} toolbar`, `!!document.querySelector('[data-testid="${page.buttons[0]}"]')`);
    if (page.route === '/settings') {
      await clickTestId('settings-category-diagnostics');
      await waitFor('Settings diagnostics category', `!!document.querySelector('[data-testid="diagnostics-startup"]')`);
      assert.equal(await evaluate(`!!document.querySelector('[data-testid="settings-data-content"]')`), false,
        'Diagnostics has a dedicated Settings category instead of appearing under Data');
      await clickTestId('settings-category-theme');
    }
    if (['/roster', '/', '/stats', '/gameday'].includes(page.route)) {
      const headerContextGap = await evaluate(`(() => {
        const header = document.querySelector('[data-testid="screen-header"]')?.getBoundingClientRect();
        const title = document.querySelector('[data-testid="screen-header-title"]')?.getBoundingClientRect();
        const contextElement = document.querySelector('[data-testid="screen-context-row"]');
        const context = contextElement?.getBoundingClientRect();
        return header && title && context ? {
          row: context.top - header.bottom,
          title: context.top - title.bottom,
        } : null;
      })()`);
      assert.ok(Math.abs(headerContextGap?.row - 9) < 1,
        `${page.route} keeps the compact 9px header-row gap (${headerContextGap?.row}px)`);
      assert.ok(Math.abs(headerContextGap?.title - 14) < 1,
        `${page.route} keeps a consistent title-to-team-selector gap (${headerContextGap?.title}px)`);
    }
    const centers = await evaluate(`(${JSON.stringify(page.buttons)}).map((id) => {
      const button = document.querySelector('[data-testid="' + id + '"]');
      const title = document.querySelector('[data-testid="' + id + '-title-group"]');
      const buttonRect = button.getBoundingClientRect();
      const titleRect = title.getBoundingClientRect();
      return { id, buttonCenter: (buttonRect.left + buttonRect.right) / 2, titleCenter: (titleRect.left + titleRect.right) / 2 };
    })`);
    for (const control of centers) {
      assert.ok(Math.abs((control.buttonCenter - 8) - control.titleCenter) < 0.5,
        `${page.route} ${control.id} icon and label are centered before the chevron at Standard button size (${JSON.stringify(control)})`);
    }
    if (page.route === '/roster') {
      sharedTopMenuCollapsedPalette = await evaluate(`(() => {
        const style = getComputedStyle(document.querySelector('[data-testid="roster-search-toggle"]'));
        return { background: style.backgroundColor, border: style.borderColor };
      })()`);
      sharedTopMenuCollapsedIconColor = await evaluate(`getComputedStyle(document.querySelector('[data-testid="roster-search-toggle-title-group"]').firstElementChild).color`);
      await clickTestId('roster-search-toggle');
      await waitFor('Roster top menu selected style', `document.querySelector('[data-testid="roster-search-toggle"]')?.getAttribute('aria-expanded') === 'true'`);
      sharedTopMenuExpandedPalette = await evaluate(`(() => {
        const style = getComputedStyle(document.querySelector('[data-testid="roster-search-toggle"]'));
        return { background: style.backgroundColor, border: style.borderColor };
      })()`);
      sharedTopMenuExpandedIconColor = await evaluate(`getComputedStyle(document.querySelector('[data-testid="roster-search-toggle-title-group"]').firstElementChild).color`);
      await clickTestId('roster-search-toggle');
      await waitFor('Roster top menu collapsed style', `document.querySelector('[data-testid="roster-search-toggle"]')?.getAttribute('aria-expanded') === 'false'`);
      assert.equal(
        await evaluate(`!!document.querySelector('[data-testid="lineup-roster-fit-position-toggle"]')`),
        false,
        'Roster no longer has a separate team-wide Position Fit panel',
      );

      const wideRosterFixture = {
        ...testData,
        players: [
          player('roster-wide-ace', 'Ace'),
          player('roster-wide-bella', 'Bella'),
          player('roster-wide-cam', 'Cam'),
          player('roster-wide-drew', 'Drew'),
          ...Array.from({ length: 12 }, (_, index) =>
            player(`roster-wide-reserve-${index + 1}`, `Reserve ${index + 1}`)),
        ],
      };
      const wideRosterFixtureScript = await cdp('Page.addScriptToEvaluateOnNewDocument', {
        source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(wideRosterFixture))});`,
      });
      await cdp('Emulation.setDeviceMetricsOverride', {
        width: 1024, height: 768, deviceScaleFactor: 1, mobile: false,
      });
      await cdp('Page.navigate', { url: `${origin}/roster` });
      await waitFor('wide Roster opens in selected-player details mode',
        `!!document.querySelector('[data-testid="roster-details-layout"]') && !!document.querySelector('[data-testid="roster-player-details-roster-wide-ace"]')`);
      await cdp('Page.removeScriptToEvaluateOnNewDocument', {
        identifier: wideRosterFixtureScript.identifier,
      });
      const wideRosterSplitMetrics = await evaluate(`(() => {
        const workspace = document.querySelector('[data-testid="roster-details-layout"]')?.getBoundingClientRect();
        const picker = document.querySelector('[data-testid="roster-player-picker-list"]')?.parentElement?.getBoundingClientRect();
        const details = document.querySelector('[data-testid="roster-player-details-roster-wide-ace"]')?.getBoundingClientRect();
        return workspace && picker && details
          ? {
              workspaceWidth: workspace.width,
              pickerWidth: picker.width,
              detailsWidth: details.width,
            }
          : null;
      })()`);
      assert.ok(wideRosterSplitMetrics &&
        wideRosterSplitMetrics.pickerWidth > wideRosterSplitMetrics.workspaceWidth * 0.40 &&
        wideRosterSplitMetrics.detailsWidth > 400,
      `wide roster gives the player picker more room while preserving details space (${JSON.stringify(wideRosterSplitMetrics)})`);
      assert.equal(
        await evaluate(`document.querySelector('[data-testid="roster-player-picker-list"]')?.firstElementChild?.getAttribute('data-testid')`),
        'player-card-container-roster-wide-ace',
        'wide Roster selects the first sorted player by default',
      );
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="roster-rating-summary-roster-wide-ace"]') &&
          !document.querySelector('[data-testid="roster-overall-rating-roster-wide-ace"]') &&
          !!document.querySelector('[data-testid="roster-rating-summary-roster-wide-bella"]') &&
          !!document.querySelector('[data-testid="roster-details-overall-roster-wide-ace"]')`),
        true,
        'wide roster keeps the selected row compact while other players remain scannable',
      );
      assert.equal(
        await evaluate(`(() => {
          const card = document.querySelector('[data-testid="player-card-container-roster-wide-ace"]');
          const unselected = document.querySelector('[data-testid="player-card-container-roster-wide-bella"]');
          if (!card || !unselected) return false;
          const style = getComputedStyle(card);
          const unselectedStyle = getComputedStyle(unselected);
          return style.borderWidth === '1px' &&
            style.borderColor !== unselectedStyle.borderColor &&
            style.borderLeftColor === style.borderTopColor &&
            style.backgroundColor !== unselectedStyle.backgroundColor;
        })()`),
        true,
        'selected wide roster player matches the active menu outline and fill treatment',
      );
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="roster-selection-connector"]') &&
          !document.querySelector('[data-testid="roster-selection-expansion"]')`),
        true,
        'initial roster selection has no connector or selection transition',
      );
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="roster-player-picker-list"] [data-testid^="roster-details-"]') &&
          !document.querySelector('[data-testid="roster-player-picker-list"] [data-testid^="expand-player-"]')`),
        true,
        'wide selected-player mode keeps full details in one place',
      );
      assert.equal(
        await evaluate(`(() => {
          const header = document.querySelector('[data-testid="roster-profile-header-roster-wide-ace"]')?.getBoundingClientRect();
          const overall = document.querySelector('[data-testid="roster-details-overall-roster-wide-ace"]')?.getBoundingClientRect();
          return !!header && !!overall && overall.left >= header.left && overall.right <= header.right;
        })()`),
        true,
        'wide player Overall badge stays inside its profile header',
      );
      assert.equal(
        await evaluate(`(() => {
          const section = document.querySelector('[data-testid="roster-details-ratings-section-roster-wide-ace"]')?.getBoundingClientRect();
          const grid = document.querySelector('[data-testid="roster-detail-ratings-roster-wide-ace"]')?.getBoundingClientRect();
          const cells = [...document.querySelectorAll('[data-testid^="roster-detail-rating-roster-wide-ace-"]')];
          return !!section && !!grid && cells.length === 6 &&
            grid.left >= section.left && grid.right <= section.right &&
            cells.every((cell) => {
              const rect = cell.getBoundingClientRect();
              return rect.left >= grid.left && rect.right <= grid.right;
            }) &&
            cells.every((cell) => Math.abs(cell.getBoundingClientRect().top - cells[0].getBoundingClientRect().top) < 1);
        })()`),
        true,
        'wide player category ratings stay inside their section on one row',
      );
      assert.equal(
        await evaluate(`(() => {
          const rating = document.querySelector('[data-testid="roster-detail-rating-value-roster-wide-ace-physical"]');
          const ratingText = document.querySelector('[data-testid="roster-detail-rating-label-roster-wide-ace-physical"]');
          const label = document.querySelector('[data-testid="roster-detail-rating-roster-wide-ace-physical"]');
          const score = document.querySelector('[data-testid="roster-overall-rating-roster-wide-bella"]');
          const compactValue = document.querySelector('[data-testid="roster-rating-summary-value-roster-wide-bella-physical"]');
          const compactText = document.querySelector('[data-testid="roster-rating-summary-label-roster-wide-bella-physical"]');
          if (!rating || !ratingText || !label || !score || !compactValue || !compactText) return false;
          const rgb = (element) => getComputedStyle(element).backgroundColor.match(/\\d+/g).slice(0, 3).map(Number);
          const isMutedDarkFill = (element) => {
            const channels = rgb(element);
            const maximum = Math.max(...channels);
            return maximum > 85 && maximum < 175;
          };
          return isMutedDarkFill(rating) &&
            getComputedStyle(ratingText).color === 'rgb(255, 255, 255)' &&
            isMutedDarkFill(score) &&
            isMutedDarkFill(compactValue) &&
            getComputedStyle(compactText).color === 'rgb(255, 255, 255)';
        })()`),
        true,
        'dark Roster uses subdued score fills with readable light numbers in details and compact rows',
      );
      await evaluate(`(() => {
        window.__rosterTransitionTrace = [];
        window.__rosterSettledTrace = [];
        let frames = 0;
        const recordFrame = () => {
          const incoming = document.querySelector('[data-testid="roster-details-incoming"]');
          const pane = document.querySelector('[data-testid="roster-details-pane-viewport"]');
          const outgoing = document.querySelector('[data-testid="roster-details-outgoing"]');
          if (incoming && outgoing && pane) {
            const incomingRect = incoming.getBoundingClientRect();
            const paneRect = pane.getBoundingClientRect();
            const outgoingStyle = getComputedStyle(outgoing);
            const outgoingRect = outgoing.getBoundingClientRect();
            window.__rosterTransitionTrace.push({
              revealWidth: incomingRect.width,
              paneLeft: paneRect.left,
              incomingLeft: incomingRect.left,
              opacity: Number.parseFloat(getComputedStyle(incoming).opacity),
              outgoingOpacity: Number.parseFloat(outgoingStyle.opacity),
              outgoingTranslateX: outgoingRect.left - paneRect.left,
              outgoingScaleX: outgoingRect.width / paneRect.width,
              incomingPlayer: incoming.querySelector('[data-testid^="roster-player-details-roster-wide-"]:not([data-testid*="-content-"])')?.getAttribute('data-testid') ?? null,
              outgoingPlayer: outgoing.querySelector('[data-testid^="roster-player-details-roster-wide-"]:not([data-testid*="-content-"])')?.getAttribute('data-testid') ?? null,
              visibleProfileCount: pane.querySelectorAll('[data-testid^="roster-player-details-roster-wide-"]:not([data-testid*="-content-"])').length,
              overflowX: getComputedStyle(pane).overflowX,
              paneWidth: paneRect.width,
            });
          } else if (outgoing && pane) {
            window.__rosterSettledTrace.push({
              player: outgoing.querySelector('[data-testid^="roster-player-details-roster-wide-"]')?.getAttribute('data-testid'),
              opacity: Number.parseFloat(getComputedStyle(outgoing).opacity),
              left: outgoing.getBoundingClientRect().left - pane.getBoundingClientRect().left,
            });
          }
          if (++frames < 100) requestAnimationFrame(recordFrame);
        };
        requestAnimationFrame(recordFrame);
        return true;
      })()`);
      if (process.env.PC_ROSTER_MOTION_FRAMES) {
        rosterMotionFrames = [];
        await cdp('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: 1024, maxHeight: 768, everyNthFrame: 1 });
      }
      await clickTestId('player-card-roster-wide-bella');
      // Wait for the settled card instead of sampling a short animation frame.
      // The frame trace below checks the motion, so a slow poll cannot miss it.
      await waitFor('selecting a roster row updates player details without opening the editor',
        `!document.querySelector('[data-testid="roster-details-incoming"]') &&
          !!document.querySelector('[data-testid="roster-player-details-roster-wide-bella"]') &&
          !document.querySelector('[data-testid="roster-player-details-roster-wide-ace"]') &&
          !document.querySelector('[data-testid="editor-section-basic"]')`);
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="roster-rating-summary-roster-wide-bella"]') &&
          !!document.querySelector('[data-testid="roster-rating-summary-roster-wide-ace"]')`),
        true,
        'the compact summary follows the selected player',
      );
      const transitionTrace = await evaluate(`window.__rosterTransitionTrace || []`);
      await waitFor('settled player details remain fully visible after the exit animation',
        `(() => {
          const settled = document.querySelector('[data-testid="roster-details-outgoing"]');
          if (!settled || !settled.querySelector('[data-testid="roster-player-details-roster-wide-bella"]')) return false;
          const style = getComputedStyle(settled);
          const matrix = new DOMMatrix(style.transform);
          return Number.parseFloat(style.opacity) > 0.99 &&
            Math.abs(matrix.m41) < 0.1 && Math.abs(matrix.a - 1) < 0.001;
        })()`);
      assert.ok(
        transitionTrace.length > 0 &&
          transitionTrace.every(({ incomingPlayer, outgoingPlayer }) =>
            incomingPlayer === 'roster-player-details-roster-wide-bella' &&
            outgoingPlayer === 'roster-player-details-roster-wide-ace') &&
          transitionTrace.some(({ revealWidth, paneWidth, incomingLeft, paneLeft, overflowX, visibleProfileCount }) =>
          revealWidth > 0 && revealWidth < paneWidth * 0.35 &&
          Math.abs(incomingLeft - paneLeft) < 1 &&
          overflowX === 'hidden' && visibleProfileCount === 2) &&
          transitionTrace.some(({ revealWidth, paneWidth, incomingLeft, paneLeft }) =>
            revealWidth > paneWidth * 0.55 &&
            Math.abs(incomingLeft - paneLeft) < 1) &&
          transitionTrace.some(({ outgoingTranslateX, paneWidth }) =>
            outgoingTranslateX > paneWidth * 0.55) &&
          transitionTrace.every(({ revealWidth, outgoingOpacity, outgoingTranslateX, outgoingScaleX }) =>
            Math.abs(outgoingTranslateX - revealWidth) < 1 &&
            outgoingOpacity > 0.99 && Math.abs(outgoingScaleX - 1) < 0.001),
        `the new pane expands left-to-right and pushes the old pane by the same distance without fading, scaling, or overlap (${JSON.stringify(transitionTrace.slice(0, 60))})`,
      );
      assert.ok(transitionTrace.every((frame, index) =>
        index === 0 || frame.revealWidth >= transitionTrace[index - 1].revealWidth - 1),
      `the reveal never jumps backwards at the handoff (${JSON.stringify(transitionTrace)})`);
      await waitFor('settled player frames are recorded after the transition',
        `(window.__rosterSettledTrace || []).some(({ player }) => player === 'roster-player-details-roster-wide-bella')`);
      const settledTrace = await evaluate('window.__rosterSettledTrace || []');
      const firstNewFrame = settledTrace.findIndex(({ player }) => player === 'roster-player-details-roster-wide-bella');
      assert.ok(firstNewFrame >= 0 && settledTrace.slice(firstNewFrame).every(({ player, opacity, left }) =>
        player === 'roster-player-details-roster-wide-bella' && opacity > 0.99 && Math.abs(left) < 1),
      'after the handoff the new profile stays in place and the previous profile never reappears');
      if (rosterMotionFrames) {
        await cdp('Page.stopScreencast');
        fs.mkdirSync(process.env.PC_ROSTER_MOTION_FRAMES, { recursive: true });
        rosterMotionFrames.forEach((frame, index) => {
          fs.writeFileSync(path.join(process.env.PC_ROSTER_MOTION_FRAMES, `${String(index).padStart(3, '0')}.jpg`), Buffer.from(frame, 'base64'));
        });
        console.log(`Captured ${rosterMotionFrames.length} roster transition frames.`);
        rosterMotionFrames = null;
      }
      if (process.env.PC_ROSTER_TRANSITION_ONLY === '1') {
        console.log('PASS: roster push motion, non-overlapping card boundaries, monotonic reveal, and stable handoff.');
        return;
      }
      const wideDetailsSpacing = await evaluate(`(() => {
        const card = document.querySelector('[data-testid="roster-player-details-roster-wide-bella"]');
        const content = document.querySelector('[data-testid="roster-player-details-content-roster-wide-bella"]');
        const header = document.querySelector('[data-testid="roster-profile-header-roster-wide-bella"]');
        const section = document.querySelector('[data-testid="roster-details-ratings-section-roster-wide-bella"]');
        return card && content && header && section ? {
          cardPadding: getComputedStyle(card).paddingTop,
          contentGap: getComputedStyle(content).rowGap,
          headerPadding: getComputedStyle(header).paddingTop,
          sectionPadding: getComputedStyle(section).paddingTop,
        } : null;
      })()`);
      assert.deepEqual(wideDetailsSpacing, {
        cardPadding: '10px',
        contentGap: '10px',
        headerPadding: '8px',
        sectionPadding: '6px',
      }, 'wide player details use tighter spacing without changing typography');
      await clickTestId('player-card-roster-wide-reserve-12');
      await waitFor('lower selected-player fade and shift finishes',
        `!document.querySelector('[data-testid="roster-details-incoming"]') &&
          !!document.querySelector('[data-testid="roster-player-details-roster-wide-reserve-12"]') &&
          !document.querySelector('[data-testid="roster-player-details-roster-wide-bella"]')`);
      const stickyRosterDetailsMetrics = await evaluate(`(() => {
        const details = document.querySelector('[data-testid="roster-player-details-roster-wide-reserve-12"]');
        const pane = document.querySelector('[data-testid="roster-details-pane-viewport"]');
        if (!details || !pane) return null;
        let scrollContainer = pane.parentElement;
        while (scrollContainer) {
          const style = getComputedStyle(scrollContainer);
          if (scrollContainer.scrollHeight > scrollContainer.clientHeight + 1 &&
              ['auto', 'scroll'].includes(style.overflowY)) break;
          scrollContainer = scrollContainer.parentElement;
        }
        const rect = pane.getBoundingClientRect();
        return {
          position: getComputedStyle(pane).position,
          top: rect.top,
          scrollTop: scrollContainer?.scrollTop ?? window.scrollY,
          header: document.querySelector('[data-testid="roster-profile-header-roster-wide-reserve-12"]')?.getBoundingClientRect().toJSON(),
          overall: document.querySelector('[data-testid="roster-details-overall-roster-wide-reserve-12"]')?.getBoundingClientRect().toJSON(),
        };
      })()`);
      assert.ok(stickyRosterDetailsMetrics &&
        stickyRosterDetailsMetrics.position === 'sticky' &&
        stickyRosterDetailsMetrics.scrollTop > 0 &&
        stickyRosterDetailsMetrics.top >= 15 &&
        stickyRosterDetailsMetrics.top <= 17 &&
        stickyRosterDetailsMetrics.overall.left >= stickyRosterDetailsMetrics.header.left &&
        stickyRosterDetailsMetrics.overall.right <= stickyRosterDetailsMetrics.header.right,
      `selected-player details stay pinned and keep Overall contained after scrolling (${JSON.stringify(stickyRosterDetailsMetrics)})`);
      await evaluate(`(() => {
        let node = document.querySelector('[data-testid="roster-details-layout"]');
        while (node) {
          const style = getComputedStyle(node);
          if (node.scrollHeight > node.clientHeight + 1 && ['auto', 'scroll'].includes(style.overflowY)) {
            node.scrollTop = 0;
            break;
          }
          node = node.parentElement;
        }
        window.scrollTo(0, 0);
        return true;
      })()`);
      await clickTestId('player-card-roster-wide-bella');
      await waitFor('selected-player transition finishes before layout checks',
        `!document.querySelector('[data-testid="roster-details-incoming"]') &&
          !!document.querySelector('[data-testid="roster-player-details-roster-wide-bella"]') &&
          !document.querySelector('[data-testid="roster-player-details-roster-wide-reserve-12"]')`);
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="roster-controls"]')`),
        true,
        'wide roster toolbar is removed from the page top',
      );
      assert.equal(
        await evaluate(`(() => {
          const controls = ['search', 'sort', 'display'].map((tool) =>
            document.querySelector('[data-testid="roster-' + tool + '-toggle"]'));
          return controls.every((control) => !!control) &&
            controls.every((control) => !/Search|Sort|Display/.test(control.textContent || ''));
        })()`),
        true,
        'wide roster shows icon-only Search, Sort and Display controls in the left rail',
      );
      const closedRosterGeometry = await evaluate(`(() => {
        const picker = document.querySelector('[data-testid="roster-player-picker-list"]')?.parentElement?.getBoundingClientRect();
        const details = document.querySelector('[data-testid^="roster-player-details-"]:not([data-testid*="-content-"])')?.getBoundingClientRect();
        return picker && details ? {
          pickerWidth: picker.width,
          detailsWidth: details.width,
          detailsLeft: details.left,
          detailsTop: details.top,
        } : null;
      })()`);
      await clickTestId('roster-sort-toggle');
      const openingRosterSamples = await captureRosterReflowSamples();
      await waitFor('wide Sort opens without squeezing the selected-player card',
        `document.querySelector('[data-testid="roster-sort-toggle"]')?.getAttribute('aria-expanded') === 'true'`);
      const sortedRosterSplitMetrics = await evaluate(`(() => {
        const tools = document.querySelector('[data-testid="roster-tools-pane"]')?.getBoundingClientRect();
        const picker = document.querySelector('[data-testid="roster-player-picker-list"]')?.parentElement?.getBoundingClientRect();
        const details = document.querySelector('[data-testid="roster-player-details-roster-wide-bella"]')?.getBoundingClientRect();
        const workspace = document.querySelector('[data-testid="roster-details-layout"]')?.getBoundingClientRect();
        return tools && picker && details && workspace
          ? {
              toolsRight: tools.right,
              pickerLeft: picker.left,
              pickerRight: picker.right,
              pickerTop: picker.top,
              pickerBottom: picker.bottom,
              pickerWidth: picker.width,
              detailsLeft: details.left,
              detailsTop: details.top,
              detailsRight: details.right,
              detailsWidth: details.width,
              workspaceRight: workspace.right,
            }
          : null;
      })()`);
      assert.ok(sortedRosterSplitMetrics &&
        sortedRosterSplitMetrics.pickerWidth >= 300 &&
        sortedRosterSplitMetrics.detailsWidth >= 280 &&
        sortedRosterSplitMetrics.pickerLeft >= sortedRosterSplitMetrics.toolsRight - 1 &&
        sortedRosterSplitMetrics.detailsRight <= sortedRosterSplitMetrics.workspaceRight + 1 &&
        sortedRosterSplitMetrics.detailsLeft >= sortedRosterSplitMetrics.pickerRight - 1 &&
        sortedRosterSplitMetrics.detailsTop <= sortedRosterSplitMetrics.pickerTop + 1,
      `expanded controls keep the selected-player details beside the picker (${JSON.stringify(sortedRosterSplitMetrics)})`);
      assert.ok(closedRosterGeometry && openingRosterSamples.some(({ pickerWidth, detailsWidth, detailsLeft }) =>
        pickerWidth < closedRosterGeometry.pickerWidth - 2 &&
        pickerWidth > sortedRosterSplitMetrics.pickerWidth + 2 &&
        detailsWidth < closedRosterGeometry.detailsWidth - 20 &&
        detailsWidth > sortedRosterSplitMetrics.detailsWidth + 20 &&
        detailsLeft > closedRosterGeometry.detailsLeft + 2 &&
        detailsLeft < sortedRosterSplitMetrics.detailsLeft - 2),
      `opening the left menu pushes and resizes both outer roster cards (${JSON.stringify({
        start: closedRosterGeometry,
        end: sortedRosterSplitMetrics,
        samples: openingRosterSamples.slice(0, 4),
      })})`);
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="roster-player-picker-list"] [data-testid^="roster-details-"]')`),
        true,
        'expanded controls do not duplicate the selected-player details',
      );
      await clickTestId('player-card-roster-wide-reserve-12');
      await waitFor('selecting a player with the left menu open keeps both panels working',
        `!!document.querySelector('[data-testid="roster-player-details-roster-wide-reserve-12"]') &&
          document.querySelector('[data-testid="roster-sort-toggle"]')?.getAttribute('aria-expanded') === 'true'`);
      await clickTestId('player-card-roster-wide-bella');
      await waitFor('selected-player details keep working after the left menu closes',
        `!!document.querySelector('[data-testid="roster-player-details-roster-wide-bella"]') &&
          document.querySelector('[data-testid="roster-sort-toggle"]')?.getAttribute('aria-expanded') === 'true'`);
      await clickTestId('roster-sort-toggle');
      const closingRosterSamples = await captureRosterReflowSamples();
      await waitFor('wide Sort collapses back to the player view',
        `document.querySelector('[data-testid="roster-sort-toggle"]')?.getAttribute('aria-expanded') === 'false'`);
      const reopenedRosterGeometry = await evaluate(`(() => {
        const picker = document.querySelector('[data-testid="roster-player-picker-list"]')?.parentElement?.getBoundingClientRect();
        const details = document.querySelector('[data-testid^="roster-player-details-"]:not([data-testid*="-content-"])')?.getBoundingClientRect();
        return picker && details ? {
          pickerWidth: picker.width,
          detailsWidth: details.width,
          detailsLeft: details.left,
          detailsTop: details.top,
        } : null;
      })()`);
      assert.ok(reopenedRosterGeometry && closingRosterSamples.some(({ pickerWidth, detailsWidth, detailsLeft }) =>
        pickerWidth > sortedRosterSplitMetrics.pickerWidth + 2 &&
        pickerWidth < reopenedRosterGeometry.pickerWidth - 2 &&
        detailsWidth > sortedRosterSplitMetrics.detailsWidth + 20 &&
        detailsWidth < reopenedRosterGeometry.detailsWidth - 20 &&
        detailsLeft < sortedRosterSplitMetrics.detailsLeft - 2 &&
        detailsLeft > reopenedRosterGeometry.detailsLeft + 2),
      `closing the left menu restores both outer roster cards (${JSON.stringify({
        start: sortedRosterSplitMetrics,
        end: reopenedRosterGeometry,
        samples: closingRosterSamples.slice(0, 4),
      })})`);
      await clickTestId('roster-display-toggle');
      await waitFor('wide Display opens from its icon in the left rail',
        `document.querySelector('[data-testid="roster-display-toggle"]')?.getAttribute('aria-expanded') === 'true' &&
          !!document.querySelector('[data-testid="roster-display-toggle-title"]') &&
          !!document.querySelector('[data-testid="roster-tools-pane-options"]') &&
          !!document.querySelector('[data-testid="roster-display-options"]') &&
          !!document.querySelector('[data-testid="roster-display-section-wideViewMode"]')`);
      await clickTestId('roster-display-toggle');
      await waitFor('selected roster icon collapses its options while staying marked',
        `document.querySelector('[data-testid="roster-display-toggle"]')?.getAttribute('aria-expanded') === 'false' &&
          !!document.querySelector('[data-testid="roster-display-toggle-selection-mark"]')`);
      await clickTestId('roster-display-toggle');
      await waitFor('wide Display options reopen from the same icon',
        `!!document.querySelector('[data-testid="roster-display-options"]')`);
      await clickTestId('roster-display-section-wideViewMode');
      await waitFor('wide view choices appear inside Display options',
        `!!document.querySelector('[data-testid="roster-wide-view-options"]')`);
      await clickTestId('roster-wide-layout-grid');
      await waitFor('two-column roster mode opens',
        `!!document.querySelector('[data-testid="roster-two-column-list"]')`);
      await clickTestId('expand-player-roster-wide-ace');
      await waitFor('expanded roster cards use the clearer player-details layout',
        `!!document.querySelector('[data-testid="roster-details-positions-section-roster-wide-ace"]') && !!document.querySelector('[data-testid="roster-details-player-section-roster-wide-ace"]')`);
      const expandedRosterSurfaceColors = await evaluate(`(() => {
        const section = document.querySelector('[data-testid="roster-details-positions-section-roster-wide-ace"]');
        const detailPanel = section?.parentElement;
        const firstFact = section?.lastElementChild?.firstElementChild;
        return section && detailPanel && firstFact ? {
          section: getComputedStyle(section).backgroundColor,
          detailPanel: getComputedStyle(detailPanel).backgroundColor,
          fact: getComputedStyle(firstFact).backgroundColor,
        } : null;
      })()`);
      assert.ok(expandedRosterSurfaceColors &&
        expandedRosterSurfaceColors.section !== expandedRosterSurfaceColors.detailPanel &&
        expandedRosterSurfaceColors.section !== expandedRosterSurfaceColors.fact,
      `expanded player sections use restrained, distinct surfaces (${JSON.stringify(expandedRosterSurfaceColors)})`);
      assert.equal(
        await evaluate(`!!document.querySelector('[data-testid="roster-detail-stats-roster-wide-ace"]')`),
        false,
        'expanded roster card does not duplicate the stats shortcut',
      );
      await clickTestId('expand-player-roster-wide-ace');
      const wideRosterGridMetrics = await evaluate(`(() => {
        const cards = [...document.querySelectorAll('[data-testid="roster-two-column-list"] [data-testid^="player-card-container-"]')];
        const first = cards[0]?.getBoundingClientRect();
        const second = cards[1]?.getBoundingClientRect();
        const third = cards[2]?.getBoundingClientRect();
        return first && second && third ? {
          firstWidth: first.width,
          firstTop: first.top,
          secondTop: second.top,
          thirdTop: third.top,
          count: cards.length,
        } : null;
      })()`);
      assert.ok(wideRosterGridMetrics && wideRosterGridMetrics.firstWidth > 300,
        `two-column roster cards use available width (${JSON.stringify(wideRosterGridMetrics)})`);
      assert.ok(Math.abs(wideRosterGridMetrics.firstTop - wideRosterGridMetrics.secondTop) < 1 &&
        wideRosterGridMetrics.thirdTop > wideRosterGridMetrics.firstTop,
      `two-column roster cards wrap in pairs (${JSON.stringify(wideRosterGridMetrics)})`);
      await waitFor('two-column roster mode is saved to device preferences',
        `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1') || '{}').rosterDisplay?.wideViewMode === 'grid'`);
      await clickTestId('roster-wide-layout-details');
      await waitFor('wide Roster returns to details for the same selected player',
        `!!document.querySelector('[data-testid="roster-player-details-roster-wide-bella"]') && !!document.querySelector('[data-testid="roster-details-layout"]')`);

      const positionFitFixture = {
        ...testData,
        players: [
          ...testData.players,
          ...Array.from({ length: 10 }, (_, index) =>
            player(`position-fit-reserve-${index + 1}`, `Reserve ${index + 1}`)),
        ],
      };
      const positionFitFixtureScript = await cdp('Page.addScriptToEvaluateOnNewDocument', {
        source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(positionFitFixture))});`,
      });
      await cdp('Emulation.setDeviceMetricsOverride', {
        width: 360, height: 800, deviceScaleFactor: 1, mobile: true,
      });
      await cdp('Page.navigate', { url: `${origin}/roster` });
      await waitFor('Roster on a narrow phone viewport', `!!document.querySelector('[data-testid="roster-controls"]')`);
      await waitFor('the Roster Overall score frame',
        `!!document.querySelector('[data-testid="roster-overall-rating-frame-starter"]')`);
      const rosterOverallFrameMetrics = await evaluate(`(() => {
        const frame = document.querySelector('[data-testid="roster-overall-rating-frame-starter"]');
        const score = document.querySelector('[data-testid="roster-overall-rating-starter"]');
        const card = document.querySelector('[data-testid="player-card-container-starter"]');
        const rect = (element) => {
          const bounds = element.getBoundingClientRect();
          return { width: bounds.width, height: bounds.height };
        };
        return {
          frame: rect(frame),
          score: rect(score),
          frameBackground: getComputedStyle(frame).backgroundColor,
          cardBackground: getComputedStyle(card).backgroundColor,
          scoreBorderWidth: getComputedStyle(score).borderWidth,
          cardText: card.innerText,
        };
      })()`);
      assert.deepEqual(
        [rosterOverallFrameMetrics.frame.width, rosterOverallFrameMetrics.frame.height],
        [46, 34],
        'Roster Overall uses the larger badge space freed by removing its label',
      );
      assert.deepEqual(
        [rosterOverallFrameMetrics.score.width, rosterOverallFrameMetrics.score.height],
        [42, 30],
        'Roster Overall adds the inset outlined score box',
      );
      assert.equal(rosterOverallFrameMetrics.frameBackground, rosterOverallFrameMetrics.cardBackground,
        'Roster Overall frame uses the surrounding player-card color');
      assert.equal(rosterOverallFrameMetrics.scoreBorderWidth, '0px',
        'Roster Overall score has no outline');
      assert.equal(/\bOVR\b/.test(rosterOverallFrameMetrics.cardText), false,
        'Roster Overall no longer repeats the OVR label below the score');
      assert.equal(
        await evaluate(`!!document.querySelector('[data-testid="lineup-roster-fit-position-toggle"]')`),
        false,
        'The Roster page keeps Position Fit inside each player instead of showing a team-wide panel',
      );
      await clickTestId('player-card-starter');
      await waitFor('Player Details opens for the selected roster player',
        `!!document.querySelector('[data-testid="editor-section-positions"]')`);
      const collapsedEditorHeaderStyles = await evaluate(`(() => ({
        editor: getComputedStyle(document.querySelector('[data-testid="editor-section-basic"]')).backgroundColor,
        shared: getComputedStyle(document.querySelector('[data-testid="roster-search-toggle"]')).backgroundColor,
      }))()`);
      assert.equal(collapsedEditorHeaderStyles.editor, collapsedEditorHeaderStyles.shared,
        'Collapsed Player Details disclosure headers use the shared dropdown fill');
      const positionFitSummary = await evaluate(`document.querySelector('[data-testid="player-position-fit-summary"]')?.textContent ?? ''`);
      assert.ok(positionFitSummary.includes('\nTop fits:') && positionFitSummary.includes('#3'),
        `The Position Fit header moves its top three ranks to a second line (${JSON.stringify(positionFitSummary)})`);
      assert.equal(
        await evaluate(`!!document.querySelector('[data-testid="primary-position-toggle"]')`),
        false,
        'Primary position is no longer selected from a separate dropdown',
      );
      await clickTestId('editor-section-basic');
      await waitFor('Basic Info expands on the shared page background',
        `!!document.querySelector('[data-testid="player-section-basic-content"]')`);
      const basicEditorStyles = await evaluate(`(() => {
        const style = (id) => {
          const element = document.querySelector('[data-testid="' + id + '"]');
          const computed = getComputedStyle(element);
          return { background: computed.backgroundColor, borderWidth: computed.borderWidth };
        };
        return {
          section: style('player-section-basic-content'),
          header: style('editor-section-basic'),
          input: style('player-first-name'),
          cancel: style('player-editor-cancel'),
        };
      })()`);
      assert.equal(basicEditorStyles.header.background, basicEditorStyles.cancel.background,
        'Expanded Player Details headers use the same selected fill as other controls');
      assert.equal(basicEditorStyles.section.background, 'rgba(0, 0, 0, 0)',
        'Expanded Player Details content stays on the page background');
      assert.equal(basicEditorStyles.section.borderWidth, '0px',
        'Expanded Player Details content adds no nested card outline');
      assert.equal(basicEditorStyles.input.background, basicEditorStyles.cancel.background,
        'Player text fields use the same control fill as the standard secondary button');
      const playerSectionDividers = await evaluate(`(() => {
        const rect = (id) => document.querySelector('[data-testid="' + id + '"]').getBoundingClientRect();
        const basic = rect('player-section-basic-content');
        const basicDivider = rect('player-section-divider-basic');
        const positionDivider = rect('player-section-divider-positions');
        const ratingsDivider = rect('player-section-divider-ratings');
        const positionHeader = rect('editor-section-positions');
        const ratingsHeader = rect('editor-section-ratings');
        const save = rect('player-editor-cancel');
        const allDividers = Array.from(document.querySelectorAll('[data-testid^="player-section-divider-"]'));
        return {
          count: allDividers.length,
          fullWidth: allDividers.every((divider) => Math.abs(divider.getBoundingClientRect().width - basic.width) < 1),
          separateSections: basicDivider.top > basic.bottom && basicDivider.bottom < positionHeader.top
            && positionDivider.top > positionHeader.bottom && positionDivider.bottom < ratingsHeader.top
            && ratingsDivider.top > ratingsHeader.bottom && ratingsDivider.bottom < save.top,
          fieldRowDividers: document.querySelectorAll('[data-testid^="player-basic-info-divider-"]').length,
        };
      })()`);
      assert.equal(playerSectionDividers.count, 3, 'Player Details has one separator after each main section');
      assert.equal(playerSectionDividers.fullWidth, true, 'Player Details separators span the full content width');
      assert.equal(playerSectionDividers.separateSections, true,
        'Player Details separators follow Basic Info, Position Fit, and Player Ratings');
      assert.equal(playerSectionDividers.fieldRowDividers, 0, 'Basic Info field rows do not have extra dividers');
      const basicInfoSpacing = await evaluate(`(() => {
        const rect = (id) => document.querySelector('[data-testid="' + id + '"]').getBoundingClientRect();
        return {
          headerToFirstField: rect('player-first-name-label').top - rect('editor-section-basic').bottom,
          lastFieldToNextHeader: rect('editor-section-positions').top - rect('player-foot-choices').bottom,
        };
      })()`);
      assert.ok(
        basicInfoSpacing.lastFieldToNextHeader > 20
          && basicInfoSpacing.lastFieldToNextHeader < 26,
        `Basic Info has clear space around its full-width section divider (${JSON.stringify(basicInfoSpacing)})`,
      );
      await clickTestId('editor-section-positions');
      await waitFor('the selected player Position Fit section expands',
        `!!document.querySelector('[data-testid^="position-group-"]')`);
      const positionGroupIds = await evaluate(`Array.from(document.querySelectorAll('[data-testid^="position-group-"]')).map((group) => group.getAttribute('data-testid'))`);
      assert.ok(positionGroupIds.length > 0, 'Player Position Fit shows its position groups');
      const positionDividerIds = await evaluate(`Array.from(document.querySelectorAll('[data-testid^="position-divider-"]')).map((divider) => divider.getAttribute('data-testid'))`);
      assert.equal(positionDividerIds.length, 0, 'Position Fit groups do not add short divider lines');
      const collapsedPositionMetrics = await evaluate(`(() => {
        const rect = (id) => document.querySelector('[data-testid="' + id + '"]').getBoundingClientRect();
        const label = rect('position-legend-label');
        const help = rect('player-help-position-groups');
        const firstGroup = rect('position-group-goalkeeper');
        const secondGroup = rect('position-group-defense');
        return {
          helpGap: help.left - label.right,
          collapsedGroupGap: secondGroup.top - firstGroup.bottom,
          emptySelectionShown: !!document.querySelector('[data-testid="position-group-selection-defense"]'),
        };
      })()`);
      assert.ok(collapsedPositionMetrics.helpGap >= 0 && collapsedPositionMetrics.helpGap <= 5,
        `Position groups help is adjacent to its label (${JSON.stringify(collapsedPositionMetrics)})`);
      assert.ok(collapsedPositionMetrics.collapsedGroupGap >= 3 && collapsedPositionMetrics.collapsedGroupGap <= 5,
        `Position Fit groups use a compact gap without a divider (${JSON.stringify(collapsedPositionMetrics)})`);
      assert.equal(collapsedPositionMetrics.emptySelectionShown, false,
        'Empty position groups do not show a stray dash');
      for (const groupId of positionGroupIds) await clickTestId(groupId);
      await waitFor('ranked positions appear inside the selected player Position Fit',
        `document.querySelectorAll('[data-testid^="position-fit-rank-"]').length === 3`);
      const ratingCategoryGap = await evaluate(`(() => {
        const rect = (id) => document.querySelector('[data-testid="' + id + '"]').getBoundingClientRect();
        return rect('rating-category-group-offense').top - rect('rating-category-group-physical').bottom;
      })()`);
      const ratingCategoryDividerCount = await evaluate(`document.querySelectorAll('[data-testid^="rating-divider-"]').length`);
      const ratingCategoryCount = await evaluate(`document.querySelectorAll('[data-testid^="rating-category-group-"]').length`);
      assert.equal(ratingCategoryDividerCount, 0, 'Player Ratings categories do not add short divider lines');
      assert.ok(ratingCategoryCount > 1 && ratingCategoryGap >= 3 && ratingCategoryGap <= 5,
        `Player Ratings categories use a compact gap without dividers (${ratingCategoryGap})`);
      await clickTestId('rating-category-toggle-physical');
      await waitFor('Player Ratings category uses the shared expanded surface',
        `!!document.querySelector('[data-testid="rating-category-content-physical"]')`);
      const ratingSliderBounds = await evaluate(`(() => {
        const slider = document.querySelector('[data-testid="rating-slider-pace"]');
        const row = document.querySelector('[data-testid="rating-bar-pace"]');
        const sliderRect = slider.getBoundingClientRect();
        const rowRect = row.getBoundingClientRect();
        return {
          ratio: sliderRect.width / rowRect.width,
          x: sliderRect.left + sliderRect.width * 0.5,
          y: sliderRect.top + sliderRect.height * 0.5,
        };
      })()`);
      assert.ok(ratingSliderBounds.ratio > 0.7 && ratingSliderBounds.ratio < 0.74,
        `Player Details rating sliders use a narrower centered drag area (${ratingSliderBounds.ratio})`);
      const nestedEditorStyles = await evaluate(`(() => {
        const style = (id) => {
          const element = document.querySelector('[data-testid="' + id + '"]');
          const computed = getComputedStyle(element);
          return { background: computed.backgroundColor, borderWidth: computed.borderWidth };
        };
        return {
          sharedButton: style('player-editor-cancel'),
          positionContent: style('player-section-position-content'),
          positionGroupContent: style('position-group-content-attack'),
          positionRow: style('position-fit-row-ST'),
          playerChoice: style('player-position-ST'),
          ratingContent: style('rating-category-content-physical'),
        };
      })()`);
      assert.equal(nestedEditorStyles.positionContent.background, 'rgba(0, 0, 0, 0)',
        'Position Fit content has no extra background panel');
      assert.equal(nestedEditorStyles.positionGroupContent.background, 'rgba(0, 0, 0, 0)',
        'Position groups expand directly on the content surface');
      assert.equal(nestedEditorStyles.positionRow.background, 'rgba(0, 0, 0, 0)',
        'Position rows do not introduce another nested card fill');
      assert.equal(nestedEditorStyles.playerChoice.background, nestedEditorStyles.sharedButton.background,
        'Player and Coach choices use the shared secondary button fill');
      assert.equal(nestedEditorStyles.playerChoice.borderWidth, '1px',
        'Unselected Player and Coach choices retain a visible standard outline');
      assert.ok(await evaluate(`!!document.querySelector('[data-testid="primary-position-ST"]')`),
        'Each listed position has an inline primary-position control');
      assert.equal(nestedEditorStyles.ratingContent.background, 'rgba(0, 0, 0, 0)',
        'Rating categories expand on the content surface without another nested panel');
      const submenuSpacingMetrics = await evaluate(`(() => {
        const rect = (id) => document.querySelector('[data-testid="' + id + '"]').getBoundingClientRect();
        const gap = (first, second) => rect(second).top - rect(first).bottom;
        const badge = (id) => {
          const element = document.querySelector('[data-testid="' + id + '"]');
          const style = getComputedStyle(element);
          const bounds = element.getBoundingClientRect();
          return {
            width: bounds.width,
            height: bounds.height,
            borderWidth: style.borderWidth,
            borderRadius: style.borderRadius,
            background: style.backgroundColor,
            value: element.textContent.trim(),
          };
        };
        const frame = (id) => {
          const element = document.querySelector('[data-testid="' + id + '-frame"]');
          const style = getComputedStyle(element);
          const bounds = element.getBoundingClientRect();
          return {
            width: bounds.width,
            height: bounds.height,
            padding: style.padding,
            background: style.backgroundColor,
          };
        };
        const background = (id) =>
          getComputedStyle(document.querySelector('[data-testid="' + id + '"]')).backgroundColor;
        return {
          positionHeaderToRows: gap('position-group-attack', 'position-group-content-attack'),
          categoryHeaderToRows: gap('rating-category-toggle-physical', 'rating-category-content-physical'),
          firstPositionRowGap: gap('position-fit-row-LW', 'position-fit-row-CF'),
          positionOverall: badge('position-fit-group-overall-attack'),
          categoryOverall: badge('rating-category-score-physical'),
          positionOverallFrame: frame('position-fit-group-overall-attack'),
          categoryOverallFrame: frame('rating-category-score-physical'),
          positionHeaderBackground: background('position-group-attack'),
          categoryHeaderBackground: background('rating-category-toggle-physical'),
        };
      })()`);
      assert.ok(Math.abs(submenuSpacingMetrics.positionHeaderToRows - 8) < 1,
        `Position Fit group headers use the standard 8px content gap (${JSON.stringify(submenuSpacingMetrics)})`);
      assert.ok(Math.abs(submenuSpacingMetrics.categoryHeaderToRows - 8) < 1,
        `Player Ratings category headers use the same 8px content gap (${JSON.stringify(submenuSpacingMetrics)})`);
      assert.ok(Math.abs(submenuSpacingMetrics.firstPositionRowGap - 6) < 1,
        `Position rows use consistent 6px internal spacing (${JSON.stringify(submenuSpacingMetrics)})`);
      assert.deepEqual(
        ['width', 'height', 'borderWidth', 'borderRadius'].map((key) => submenuSpacingMetrics.positionOverall[key]),
        ['width', 'height', 'borderWidth', 'borderRadius'].map((key) => submenuSpacingMetrics.categoryOverall[key]),
        'Position Fit and Player Ratings sub-group overall boxes use the same dimensions and borderless style',
      );
      assert.equal(submenuSpacingMetrics.positionOverall.borderWidth, '0px',
        'Player Details Position Fit score has no outline');
      assert.equal(submenuSpacingMetrics.categoryOverall.borderWidth, '0px',
        'Player Details rating score has no outline');
      if (submenuSpacingMetrics.positionOverall.value === submenuSpacingMetrics.categoryOverall.value) {
        assert.equal(submenuSpacingMetrics.positionOverall.background, submenuSpacingMetrics.categoryOverall.background,
          'Equal sub-group overall scores use the same color');
      }
      for (const [label, frame, badge, buttonBackground] of [
        [
          'Position Fit',
          submenuSpacingMetrics.positionOverallFrame,
          submenuSpacingMetrics.positionOverall,
          submenuSpacingMetrics.positionHeaderBackground,
        ],
        [
          'Player Ratings',
          submenuSpacingMetrics.categoryOverallFrame,
          submenuSpacingMetrics.categoryOverall,
          submenuSpacingMetrics.categoryHeaderBackground,
        ],
      ]) {
        assert.equal(frame.background, buttonBackground,
          `${label} Overall frame uses the same color as its section button`);
        assert.equal(frame.padding, '2px',
          `${label} Overall frame leaves a visible button-color band around the outlined score`);
        assert.deepEqual([frame.width, frame.height], [42, 32],
          `${label} Overall frame preserves the original score-box footprint`);
        assert.deepEqual([badge.width, badge.height], [38, 28],
          `${label} outlined score leaves a button-colored margin inside the frame`);
      }
      const initialPrimarySummary = await evaluate(`document.querySelector('[data-testid="player-position-fit-summary"]')?.textContent ?? ''`);
      const currentPrimary = initialPrimarySummary.match(/Primary ([A-Z]+)/)?.[1] ?? null;
      const targetPrimary = currentPrimary === 'ST' ? 'LW' : 'ST';
      const primarySelectionBefore = await evaluate(`(() => {
        const color = (id) => getComputedStyle(document.querySelector('[data-testid="' + id + '"]')).backgroundColor;
        return {
          primary: color('primary-position-${targetPrimary}'),
          player: color('player-position-${targetPrimary}'),
          coach: color('coach-position-${targetPrimary}'),
        };
      })()`);
      await clickTestId(`primary-position-${targetPrimary}`);
      const primarySelectionAfter = await evaluate(`(() => {
        const color = (id) => getComputedStyle(document.querySelector('[data-testid="' + id + '"]')).backgroundColor;
        return {
          summary: document.querySelector('[data-testid="player-position-fit-summary"]')?.textContent ?? '',
          primary: color('primary-position-${targetPrimary}'),
          player: color('player-position-${targetPrimary}'),
          coach: color('coach-position-${targetPrimary}'),
        };
      })()`);
      assert.ok(primarySelectionAfter.summary.includes(`Primary ${targetPrimary}`),
        'Selecting a position in the matrix sets it as primary');
      assert.notEqual(primarySelectionAfter.primary, primarySelectionBefore.primary,
        'The selected primary position receives its selected button treatment');
      assert.equal(primarySelectionAfter.player, primarySelectionBefore.player,
        'Setting the primary position does not change the player preference');
      assert.equal(primarySelectionAfter.coach, primarySelectionBefore.coach,
        'Setting the primary position does not change coach approval');
      await clickTestId(`primary-position-${targetPrimary}`);
      assert.ok((await evaluate(`document.querySelector('[data-testid="player-position-fit-summary"]')?.textContent ?? ''`)).includes('Primary not set'),
        'Tapping the current primary position clears it');
      const playerDetailsStyleScreenshot = await cdp('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync('/tmp/player-details-style-preview.png', Buffer.from(playerDetailsStyleScreenshot.data, 'base64'));
      const rankedPlayerPositions = await evaluate(`(() => {
        const ranks = [...document.querySelectorAll('[data-testid^="position-fit-rank-"]')];
        return ranks.map((rank) => {
          const code = rank.getAttribute('data-testid').replace('position-fit-rank-', '');
          const fit = document.querySelector('[data-testid="attribute-fit-' + code + '"]');
          return {
            rank: rank.innerText.trim(),
            code,
            fitText: fit?.innerText.replace(/\\s+/g, ' ').trim() ?? '',
            label: fit?.getAttribute('aria-label') ?? '',
          };
        });
      })()`);
      assert.deepEqual(rankedPlayerPositions.map(({ rank }) => rank).sort(), ['#1 ·', '#2 ·', '#3 ·'],
        `Each player Position Fit identifies the top three ranked positions (${JSON.stringify(rankedPlayerPositions)})`);
      assert.equal(new Set(rankedPlayerPositions.map(({ code }) => code)).size, 3,
        'The three ranks point to different positions');
      assert.ok(rankedPlayerPositions.every(({ code, fitText, label }) =>
        fitText.includes('/100') && label.includes('attribute fit') && code.length > 0),
      `Ranked positions retain their individual score details (${JSON.stringify(rankedPlayerPositions)})`);
      const rankDetailId = `attribute-fit-${rankedPlayerPositions[0].code}`;
      await clickTestId(rankDetailId);
      await waitFor('ranked player position score details',
        `(() => { const element = document.querySelector('[data-testid="suitability-details"]'); return !!element && element.getBoundingClientRect().width > 0; })()`);
      await clickTestId('suitability-close');
      await clickTestId('player-editor-cancel');
      await waitFor('Player Details closes without changing the player',
        `!document.querySelector('[data-testid="editor-section-positions"]')`);
      await cdp('Page.removeScriptToEvaluateOnNewDocument', {
        identifier: positionFitFixtureScript.identifier,
      });
      await cdp('Emulation.setDeviceMetricsOverride', {
        width: 400, height: 720, deviceScaleFactor: 1, mobile: true,
      });
      await cdp('Page.navigate', { url: `${origin}/roster` });
      await waitFor('the restored Roster fixture', `!!document.querySelector('[data-testid="roster-controls"]')`);

      await clickTestId('roster-display-toggle');
      await waitFor('Roster Display menu opens', `!!document.querySelector('[data-testid="roster-display-options"]')`);
      assert.deepEqual(await evaluate(`['fields', 'ratings', 'mainLabel'].map((section) =>
        document.querySelector('[data-testid="roster-display-section-' + section + '"]')?.getAttribute('aria-expanded')
      )`), ['false', 'false', 'false'],
      'Roster Display sections all start collapsed');
      const rosterDisplayDividerMetrics = await evaluate(`['ratings', 'mainLabel'].map((section) => {
        const divider = document.querySelector('[data-testid="roster-display-divider-' + section + '"]');
        const header = document.querySelector('[data-testid="roster-display-section-' + section + '"]');
        return { width: divider.getBoundingClientRect().width, parent: header.getBoundingClientRect().width,
          height: divider.getBoundingClientRect().height };
      })`);
      assert.ok(rosterDisplayDividerMetrics.every(({ width, parent, height }) =>
        width < parent * 0.8 && height <= 1),
      `Roster Display uses short, thin section dividers (${JSON.stringify(rosterDisplayDividerMetrics)})`);
      await clickTestId('roster-display-section-fields');
      await clickTestId('roster-display-section-mainLabel');
      assert.deepEqual(await evaluate(`['fields', 'mainLabel'].map((section) =>
        document.querySelector('[data-testid="roster-display-section-' + section + '"]')?.getAttribute('aria-expanded')
      )`), ['true', 'true'],
      'Roster Display allows multiple sections to remain expanded');
      const playerDetailOptions = await evaluate(`(() => {
        const buttons = [...document.querySelectorAll('[data-testid^="roster-display-field-"]')]
          .filter((element) => {
            const rect = element.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0;
          });
        const rects = buttons.map((button) => button.getBoundingClientRect());
        return {
          count: buttons.length,
          labels: buttons.map((button) => button.innerText.trim()),
          top: rects.map((rect) => Math.round(rect.top)),
          widths: rects.map((rect) => rect.width),
          checkboxIcons: buttons.map((button) => !!button.querySelector('svg, [data-testid*="checkbox"]')),
        };
      })()`);
      assert.equal(playerDetailOptions.count, 3, 'Roster Player details offers three compact display choices');
      assert.equal(new Set(playerDetailOptions.top).size, 1, 'Roster Player details choices fit on one row');
      assert.deepEqual(playerDetailOptions.checkboxIcons, [false, false, false],
        'Roster Player details choices rely on selected styling instead of checkbox icons');
      await clickTestId('roster-display-section-fields');
      await clickTestId('roster-display-section-mainLabel');
      const rosterDisplayHeaderStyle = await evaluate(`(() => {
        const style = getComputedStyle(document.querySelector('[data-testid="roster-display-section-fields"]'));
        return {
          width: document.querySelector('[data-testid="roster-display-section-fields"]').getBoundingClientRect().width,
          height: document.querySelector('[data-testid="roster-display-section-fields"]').getBoundingClientRect().height,
          minHeight: style.minHeight,
          borderWidth: style.borderWidth,
          borderRadius: style.borderRadius,
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
        };
      })()`);
      await clickTestId('roster-display-section-fields');
      await clickTestId('roster-display-section-mainLabel');
      await clickTestId('roster-display-toggle');
      await clickTestId('roster-display-toggle');
      assert.deepEqual(await evaluate(`['fields', 'ratings', 'mainLabel'].map((section) =>
        document.querySelector('[data-testid="roster-display-section-' + section + '"]')?.getAttribute('aria-expanded')
      )`), ['false', 'false', 'false'],
      'Roster Display sections reset to collapsed when reopened');
      await clickTestId('roster-display-toggle');
      await clickTestId('roster-sort-toggle');
      await waitFor('Roster Sort menu opens', `!!document.querySelector('[data-testid="roster-sort-options"]')`);
      assert.deepEqual(await evaluate(`['mode', 'nameField', 'order'].map((section) =>
        document.querySelector('[data-testid="roster-sort-section-' + section + '"]')?.getAttribute('aria-expanded')
      )`), ['false', 'false', 'false'],
      'Roster Sort sections all start collapsed');
      const rosterSortDividerMetrics = await evaluate(`['nameField', 'order'].map((section) => {
        const divider = document.querySelector('[data-testid="roster-sort-divider-' + section + '"]');
        const header = document.querySelector('[data-testid="roster-sort-section-' + section + '"]');
        return { width: divider.getBoundingClientRect().width, parent: header.getBoundingClientRect().width,
          height: divider.getBoundingClientRect().height };
      })`);
      assert.ok(rosterSortDividerMetrics.every(({ width, parent, height }) =>
        width < parent * 0.8 && height <= 1),
      `Roster Sort uses short, thin section dividers (${JSON.stringify(rosterSortDividerMetrics)})`);
      await clickTestId('roster-sort-section-nameField');
      await waitFor('Roster Sort name-field choices expand', `document.querySelector('[data-testid="roster-sort-section-nameField"]')?.getAttribute('aria-expanded') === 'true'`);
      await clickTestId('roster-sort-section-order');
      assert.deepEqual(await evaluate(`['nameField', 'order'].map((section) =>
        document.querySelector('[data-testid="roster-sort-section-' + section + '"]')?.getAttribute('aria-expanded')
      )`), ['true', 'true'],
      'Roster Sort allows multiple sections to remain expanded');
      const rosterSortHeaderStyle = await evaluate(`(() => {
        const style = getComputedStyle(document.querySelector('[data-testid="roster-sort-section-nameField"]'));
        return {
          width: document.querySelector('[data-testid="roster-sort-section-nameField"]').getBoundingClientRect().width,
          height: document.querySelector('[data-testid="roster-sort-section-nameField"]').getBoundingClientRect().height,
          minHeight: style.minHeight,
          borderWidth: style.borderWidth,
          borderRadius: style.borderRadius,
          paddingLeft: style.paddingLeft,
          paddingRight: style.paddingRight,
        };
      })()`);
      assert.deepEqual(rosterSortHeaderStyle, rosterDisplayHeaderStyle,
        'Roster Sort disclosure headers match the Roster Display headers');
      assert.ok(await evaluate(`!!document.querySelector('[data-testid="roster-sort-name-first"]')`),
        'Roster Sort expands its existing name choices');
      await clickTestId('roster-sort-toggle');
      await clickTestId('roster-sort-toggle');
      assert.deepEqual(await evaluate(`['mode', 'nameField', 'order'].map((section) =>
        document.querySelector('[data-testid="roster-sort-section-' + section + '"]')?.getAttribute('aria-expanded')
      )`), ['false', 'false', 'false'],
      'Roster Sort sections reset to collapsed when reopened');
      await clickTestId('roster-sort-section-mode');
      await clickTestId('roster-sort-mode-ratings');
      await waitFor('Roster Sort rating sections appear',
        `!!document.querySelector('[data-testid="roster-sort-section-ratingGroup"]')`);
      await clickTestId('roster-sort-section-metric');
      const sortMetricWidths = await evaluate(`(() => {
        const choices = [
          ...document.querySelectorAll('[data-testid="roster-sort-metric-average"]'),
          ...document.querySelectorAll('[data-testid^="roster-sort-attribute-"]'),
        ];
        return choices.map((choice) => choice.getBoundingClientRect().width);
      })()`);
      assert.equal(sortMetricWidths.length, 7, 'Roster Sort shows the average and six physical attributes');
      assert.ok(Math.max(...sortMetricWidths) - Math.min(...sortMetricWidths) < 1,
        'Roster Sort keeps a single final-row choice the same width as the other grid choices');
    }
    if (page.route === '/') {
      const lineupCollapsedIconColor = await evaluate(`getComputedStyle(document.querySelector('[data-testid="lineup-control-formation-title-group"]').firstElementChild).color`);
      assert.equal(lineupCollapsedIconColor, sharedTopMenuCollapsedIconColor,
        'Lineup toolbar icons use the same muted default color as Roster');
      const lineupToolbarToPhaseGap = await evaluate(`(() => {
        const toolbar = document.querySelector('[data-testid="lineup-menu-row"]')?.getBoundingClientRect();
        const phaseOptions = document.querySelector('[data-testid="tactical-preview-attack"]')?.parentElement?.getBoundingClientRect();
        return toolbar && phaseOptions ? Math.round(phaseOptions.top - toolbar.bottom) : null;
      })()`);
      assert.equal(lineupToolbarToPhaseGap, 12,
        `Lineup phase controls use the shared 12px page-section gap (${lineupToolbarToPhaseGap}px)`);
      const lineupToolbarSurfaces = await evaluate(`(${JSON.stringify(page.buttons)}).map((id) => {
        const style = getComputedStyle(document.querySelector('[data-testid="' + id + '"]'));
        return { id, background: style.backgroundColor, border: style.borderColor };
      })`);
      for (const surface of lineupToolbarSurfaces) {
        assert.deepEqual(
          { background: surface.background, border: surface.border },
          sharedTopMenuCollapsedPalette,
          `${surface.id} uses the shared collapsed top-menu palette`,
        );
      }
      for (const id of page.buttons) {
        await clickTestId(id);
        await waitFor(`${id} opens with the shared selected style`, `document.querySelector('[data-testid="${id}"]')?.getAttribute('aria-expanded') === 'true'`);
        const expandedSurface = await evaluate(`(() => {
          const style = getComputedStyle(document.querySelector('[data-testid="${id}"]'));
          return { background: style.backgroundColor, border: style.borderColor };
        })()`);
        assert.deepEqual(expandedSurface, sharedTopMenuExpandedPalette, `${id} uses the shared selected top-menu palette`);
        assert.equal(
          await evaluate(`getComputedStyle(document.querySelector('[data-testid="${id}-title-group"]').firstElementChild).color`),
          sharedTopMenuExpandedIconColor,
          `${id} uses the shared selected icon color`,
        );
        await clickTestId(id);
        await waitFor(`${id} closes`, `document.querySelector('[data-testid="${id}"]')?.getAttribute('aria-expanded') === 'false'`);
      }
      await clickTestId('lineup-control-display');
      await waitFor('Lineup Display options open', `!!document.querySelector('[data-testid="lineup-display-divider-shape"]')`);
      const lineupDisplayDividerMetrics = await evaluate(`['shape', 'field'].map((section) => {
        const divider = document.querySelector('[data-testid="lineup-display-divider-' + section + '"]');
        const header = document.querySelector('[data-testid="lineup-display-section-' + section + '"]');
        return { width: divider.getBoundingClientRect().width, parent: header.getBoundingClientRect().width,
          height: divider.getBoundingClientRect().height };
      })`);
      assert.ok(lineupDisplayDividerMetrics.every(({ width, parent, height }) =>
        width < parent * 0.8 && height <= 1),
      `Lineup Display uses short, thin section dividers (${JSON.stringify(lineupDisplayDividerMetrics)})`);
      await clickTestId('lineup-control-display');
      await clickTestId('lineup-control-tactics');
      await waitFor('Lineup Adjust options open', `!!document.querySelector('[data-testid="lineup-adjust-divider-transition"]')`);
      const lineupAdjustDividerMetrics = await evaluate(`['transition', 'defense'].map((section) => {
        const divider = document.querySelector('[data-testid="lineup-adjust-divider-' + section + '"]');
        const header = document.querySelector('[data-testid="lineup-adjust-section-' + section + '"]');
        return { width: divider.getBoundingClientRect().width, parent: header.getBoundingClientRect().width,
          height: divider.getBoundingClientRect().height };
      })`);
      assert.ok(lineupAdjustDividerMetrics.every(({ width, parent, height }) =>
        width < parent * 0.8 && height <= 1),
      `Lineup Adjust uses short, thin section dividers (${JSON.stringify(lineupAdjustDividerMetrics)})`);
      await clickTestId('lineup-control-tactics');
      await clickTestId('lineup-control-formation');
      await waitFor('Lineup Formation toolbar expands', `document.querySelector('[data-testid="lineup-control-formation"]')?.getAttribute('aria-expanded') === 'true'`);
      assert.deepEqual(await evaluate(`(() => {
        const style = getComputedStyle(document.querySelector('[data-testid="lineup-expanded-menu-inset"]'));
        return [style.paddingLeft, style.paddingRight];
      })()`), ['12px', '12px'],
      'Lineup top-menu content uses the shared compact inner inset');
      const formationDividerMetrics = await evaluate(`(() => {
        const divider = document.querySelector('[data-testid="lineup-formation-menu-divider-base"]');
        const selector = document.querySelector('[data-testid="formation-base-toggle"]');
        return { width: divider.getBoundingClientRect().width,
          parent: selector.getBoundingClientRect().width, height: divider.getBoundingClientRect().height };
      })()`);
      assert.ok(formationDividerMetrics.width < formationDividerMetrics.parent * 0.8 &&
        formationDividerMetrics.height <= 1,
      `Formation Fit and Base Formation use a short, thin divider (${JSON.stringify(formationDividerMetrics)})`);
      const formationFitInitially = await evaluate(`(() => {
        const fit = document.querySelector('[data-testid="lineup-roster-fit-formation-toggle"]');
        const toolbar = document.querySelector('[data-testid="lineup-menu-row"]');
        const formationSection = document.querySelector('[data-testid="lineup-expanded-menu"]');
        const selector = document.querySelector('[data-testid="formation-base-toggle"]');
        return {
          present: !!fit,
          collapsed: fit?.getAttribute('aria-expanded') === 'false',
          outsideToolbar: !!fit && !toolbar?.contains(fit),
          insideFormation: !!fit && !!formationSection?.contains(fit),
          precedesSelector: !!fit && !!selector &&
            !!(fit.compareDocumentPosition(selector) & Node.DOCUMENT_POSITION_FOLLOWING),
          beforePitch: (() => {
            const pitch = document.querySelector('[data-testid="lineup-pitch"]') ??
              document.querySelector('[data-testid="phase-pitch-attack"]');
            return !!fit && !!pitch && !!(fit.compareDocumentPosition(pitch) & Node.DOCUMENT_POSITION_FOLLOWING);
          })(),
          header: (() => {
            const style = getComputedStyle(fit);
            const baseStyle = getComputedStyle(selector);
            return {
              background: style.backgroundColor,
              border: style.borderColor,
              iconColor: getComputedStyle(fit.firstElementChild).color,
              height: fit.getBoundingClientRect().height,
              compactControlHeight: document.querySelector('[data-testid="lineup-control-formation"]').getBoundingClientRect().height,
              lineupSelectorHeight: document.querySelector('[data-testid="team-context-switcher-bar"]').getBoundingClientRect().height,
              baseBackground: baseStyle.backgroundColor,
              baseBorder: baseStyle.borderColor,
            };
          })(),
        };
      })()`);
      assert.equal(formationFitInitially.present, true, 'Formation Fit has its own dropdown toggle');
      assert.equal(formationFitInitially.collapsed, true, 'Formation Fit starts collapsed when Lineup → Formation opens');
      assert.equal(formationFitInitially.outsideToolbar, true, 'Formation Fit is a nested dropdown, not another top-level toolbar choice');
      assert.equal(formationFitInitially.insideFormation, true, 'Formation Fit is inside the expanded Lineup → Formation section');
      assert.equal(formationFitInitially.precedesSelector, true, 'Formation Fit precedes Base Formation');
      assert.equal(formationFitInitially.beforePitch, true, 'Formation Fit appears before the pitch content');
      assert.equal(
        formationFitInitially.header.lineupSelectorHeight,
        formationFitInitially.header.compactControlHeight,
        `the saved Lineup breadcrumb shares the top-menu control height (${JSON.stringify(formationFitInitially.header)})`,
      );
      assert.ok(
        formationFitInitially.header.height > formationFitInitially.header.compactControlHeight,
        `Formation Fit remains a larger secondary selector than the compact breadcrumb (${JSON.stringify(formationFitInitially.header)})`,
      );
      assert.equal(formationFitInitially.header.iconColor, sharedTopMenuCollapsedIconColor,
        'collapsed Formation Fit uses the shared muted icon color');
      assert.deepEqual(
        {
          background: formationFitInitially.header.background,
          border: formationFitInitially.header.border,
        },
        {
          background: formationFitInitially.header.baseBackground,
          border: formationFitInitially.header.baseBorder,
        },
        'Collapsed Formation Fit matches the Base Formation disclosure fill and outline',
      );
      await clickTestId('lineup-roster-fit-formation-toggle');
      await waitFor('Formation Fit recommendations expand',
        `!!document.querySelector('[data-testid="lineup-roster-fit-formation-options"] [data-testid^="lineup-roster-fit-formation-"]')`);
      const formationFitExpanded = await evaluate(`(() => {
        const panel = document.querySelector('[data-testid="lineup-roster-fit-formation-options"]');
        const toggle = document.querySelector('[data-testid="lineup-roster-fit-formation-toggle"]');
        return {
          expanded: toggle.getAttribute('aria-expanded') === 'true',
          hasRecommendation: !!panel.querySelector('[data-testid^="lineup-roster-fit-formation-"]'),
          background: getComputedStyle(panel).backgroundColor,
          borderWidth: getComputedStyle(panel).borderWidth,
          dividerHeight: panel.lastElementChild?.getBoundingClientRect().height ?? 0,
          iconColor: getComputedStyle(toggle.firstElementChild).color,
          header: (() => {
            const style = getComputedStyle(toggle);
            return { background: style.backgroundColor, border: style.borderColor, radius: style.borderRadius };
          })(),
        };
      })()`);
      assert.equal(formationFitExpanded.expanded, true, 'Formation Fit toggle opens its recommendations');
      assert.equal(formationFitExpanded.iconColor, sharedTopMenuExpandedIconColor,
        'expanded Formation Fit uses the shared selected icon color');
      assert.equal(formationFitExpanded.hasRecommendation, true, 'Formation Fit displays recommendation options');
      assert.equal(formationFitExpanded.background, 'rgba(0, 0, 0, 0)', 'Formation Fit content stays on the page background');
      assert.equal(formationFitExpanded.borderWidth, '0px', 'Formation Fit has no extra enclosing card outline');
      assert.equal(formationFitExpanded.dividerHeight, 1, 'Formation Fit keeps the ExpandedMenuContent bottom divider');
      assert.equal(
        await evaluate(`document.body.innerText.includes('Formation changes keep assigned players')`),
        false,
        'Lineup → Formation no longer shows the formation assignment note',
      );
      await clickTestId('formation-base-toggle');
      const baseFormationChoices = await evaluate(`(() => {
        const choices = document.querySelector('[data-testid="formation-base-choices"]');
        const customize = document.querySelector('[data-testid="formation-customize"]');
        const familyChip = choices?.querySelector('[data-testid^="formation-family-"][aria-pressed="false"]');
        const customizeStyle = customize ? getComputedStyle(customize) : null;
        if (!choices) return { present: false };
        const style = getComputedStyle(choices);
        const familyStyle = familyChip ? getComputedStyle(familyChip) : null;
        return {
          present: true,
          flexWrap: style.flexWrap,
          overflowX: style.overflowX,
          scrollsHorizontally: choices.scrollWidth > choices.clientWidth + 1,
          familyChipFlexGrow: familyStyle?.flexGrow,
          familyChipFlexBasis: familyStyle?.flexBasis,
          familyChipBackground: familyStyle?.backgroundColor,
          familyChipBorder: familyStyle?.borderColor,
          customizeInside: !!customize && choices.contains(customize),
          customizeVisible: !!customize && customize.getBoundingClientRect().width > 0,
          customizeBackground: customizeStyle?.backgroundColor,
          customizeBorder: customizeStyle?.borderColor,
          customizeFillsRow: !!customize &&
            Math.abs(customize.getBoundingClientRect().width - choices.getBoundingClientRect().width) < 2,
        };
      })()`);
      assert.equal(baseFormationChoices.present, true, 'Expanded Base Formation renders its choices container');
      assert.equal(baseFormationChoices.flexWrap, 'wrap', 'Base Formation choices wrap onto multiple rows');
      assert.equal(baseFormationChoices.scrollsHorizontally, false, 'Base Formation choices do not require horizontal scrolling');
      assert.equal(baseFormationChoices.familyChipFlexGrow, '1', 'Base Formation choices expand to use row space');
      assert.equal(baseFormationChoices.customizeInside, true, 'Customize Current Formation is inside Base Formation choices');
      assert.equal(baseFormationChoices.customizeVisible, true, 'Customize Current Formation is visible while Base Formation is expanded');
      assert.equal(baseFormationChoices.familyChipBackground, baseFormationChoices.customizeBackground,
        'Unselected Base Formation options use the same fill as the other choices');
      assert.equal(baseFormationChoices.familyChipBorder, baseFormationChoices.customizeBorder,
        'Unselected Base Formation options use the same outline as the other choices');
      assert.equal(baseFormationChoices.customizeFillsRow, true, 'Customize Current Formation fills the available row');
      const expandedFitPaletteMatch = await evaluate(`(() => {
        const fit = getComputedStyle(document.querySelector('[data-testid="lineup-roster-fit-formation-toggle"]'));
        const base = getComputedStyle(document.querySelector('[data-testid="formation-base-toggle"]'));
        return {
          fit: { background: fit.backgroundColor, border: fit.borderColor },
          base: { background: base.backgroundColor, border: base.borderColor },
        };
      })()`);
      assert.deepEqual(
        expandedFitPaletteMatch.fit,
        expandedFitPaletteMatch.base,
        'Expanded Formation Fit matches the selected Base Formation disclosure fill and outline',
      );
      await clickTestId('formation-base-toggle');
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="formation-customize"]')`),
        true,
        'Collapsing Base Formation hides Customize Current Formation',
      );
      await clickTestId('formation-variation-toggle');
      await waitFor('Formation Variation choices open',
        `!!document.querySelector('[data-testid="formation-variation-4-3-3"]')`);
      const variationChipStyle = await evaluate(`(() => {
        const chips = [...document.querySelectorAll('[data-testid^="formation-variation-"]')]
          .filter((element) => !element.getAttribute('data-testid').endsWith('-toggle') &&
            element.getAttribute('aria-pressed') === 'false');
        return chips.map((chip) => {
          const style = getComputedStyle(chip);
          return { flexGrow: style.flexGrow, background: style.backgroundColor, border: style.borderColor };
        });
      })()`);
      assert.ok(variationChipStyle.length > 1 && variationChipStyle.every((value) =>
        value.flexGrow === '1' &&
        value.background === baseFormationChoices.familyChipBackground &&
        value.border === baseFormationChoices.familyChipBorder),
        'Formation Variation choices expand to use row space');
      await clickTestId('formation-variation-toggle');
      const formationBeforeComparison = await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))`);
      const alternateFormationId = await evaluate(`(() => {
        const options = [...document.querySelectorAll('[data-testid^="lineup-roster-fit-formation-"]:not([data-testid$="-toggle"])')];
        return options.find((option) => !option.getAttribute('data-testid').endsWith('4-3-3'))
          ?.getAttribute('data-testid')?.slice('lineup-roster-fit-formation-'.length) ?? null;
      })()`);
      assert.ok(alternateFormationId, 'Formation Fit includes a comparison option other than the working formation');
      await clickTestId(`lineup-roster-fit-formation-${alternateFormationId}`);
      assert.equal(
        await evaluate(`(() => {
          const before = ${JSON.stringify(formationBeforeComparison)};
          const after = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
          return before.formationId === after.formationId &&
            JSON.stringify(before.savedLineups) === JSON.stringify(after.savedLineups);
        })()`),
        true,
        'Choosing a comparison formation does not change the working formation or saved lineup',
      );
      await clickTestId('lineup-roster-fit-formation-toggle');
      await waitFor('Formation Fit collapses again',
        `document.querySelector('[data-testid="lineup-roster-fit-formation-toggle"]')?.getAttribute('aria-expanded') === 'false'`);
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="lineup-roster-fit-formation-options"]')`),
        true,
        'Collapsed Formation Fit hides its recommendations',
      );
      await clickTestId('lineup-control-formation');
      await waitFor('Closing Lineup → Formation removes the nested Formation Fit dropdown',
        `document.querySelector('[data-testid="lineup-control-formation"]')?.getAttribute('aria-expanded') === 'false' &&
          !document.querySelector('[data-testid="lineup-roster-fit-formation-toggle"]')`);
      await clickTestId('lineup-control-formation');
      await waitFor('Lineup Formation reopens with Formation Fit collapsed',
        `document.querySelector('[data-testid="lineup-control-formation"]')?.getAttribute('aria-expanded') === 'true' &&
          document.querySelector('[data-testid="lineup-roster-fit-formation-toggle"]')?.getAttribute('aria-expanded') === 'false'`);
      assert.equal(
        await evaluate(`!document.querySelector('[data-testid="lineup-roster-fit-formation-options"]')`),
        true,
        'Reopening Lineup → Formation never leaves Formation Fit permanently expanded',
      );
      await waitFor('the loaded lineup fixture finishes its startup save',
        `(() => {
          try {
            const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1') || '{}');
            return Array.isArray(saved.players) && saved.players.length > 0 &&
              saved.players.every((item) =>
                typeof item.leftFoot === 'boolean' && typeof item.rightFoot === 'boolean') &&
              !!saved.lineupDisplay;
          } catch {
            return false;
          }
        })()`);
      const savedLineupBeforeDraft = await evaluate(`localStorage.getItem('soccer-lineup.local-data.v1')`);
      const pitchBeforeDraft = await evaluate(`(() => {
        const pitch = document.querySelector('[data-testid="lineup-pitch"]') ??
          document.querySelector('[data-testid="phase-pitch-attack"]');
        const positions = [...document.querySelectorAll('[data-testid^="lineup-slot-"], [data-testid^="phase-player-"]')]
          .map((slot) => [slot.getAttribute('data-testid'), slot.style.left, slot.style.top])
          .sort((a, b) => a[0].localeCompare(b[0]));
        return { pitch: pitch?.getAttribute('data-testid'), text: pitch?.innerText, positions };
      })()`);
      await clickTestId('formation-base-toggle');
      const draftFormationOption = await evaluate(`(() => {
        const options = [...document.querySelectorAll('[data-testid^="formation-family-"]')];
        return options.find((option) => option.getAttribute('aria-pressed') !== 'true')?.getAttribute('data-testid') ?? null;
      })()`);
      assert.ok(draftFormationOption, 'Formation choices include an alternative to preview');
      await clickTestId(draftFormationOption);
      await waitFor('The changed formation previews on the real pitch',
        `!!document.querySelector('[data-testid="lineup-draft-actions"]')`);
      const pitchDuringDraft = await evaluate(`(() => {
        const pitch = document.querySelector('[data-testid="lineup-pitch"]') ??
          document.querySelector('[data-testid="phase-pitch-attack"]');
        const positions = [...document.querySelectorAll('[data-testid^="lineup-slot-"], [data-testid^="phase-player-"]')]
          .map((slot) => [slot.getAttribute('data-testid'), slot.style.left, slot.style.top])
          .sort((a, b) => a[0].localeCompare(b[0]));
        return { pitch: pitch?.getAttribute('data-testid'), text: pitch?.innerText, positions };
      })()`);
      assert.notDeepEqual(pitchDuringDraft, pitchBeforeDraft,
        'Changing formation updates the real lineup pitch during the draft');
      assert.equal(
        await evaluate(`localStorage.getItem('soccer-lineup.local-data.v1')`),
        savedLineupBeforeDraft,
        'Formation preview does not persist before Save',
      );
      await clickTestId('lineup-draft-discard');
      await waitFor('Discard restores the current lineup pitch',
        `!document.querySelector('[data-testid="lineup-draft-actions"]')`);
      assert.deepEqual(
        await evaluate(`(() => {
          const pitch = document.querySelector('[data-testid="lineup-pitch"]') ??
            document.querySelector('[data-testid="phase-pitch-attack"]');
          const positions = [...document.querySelectorAll('[data-testid^="lineup-slot-"], [data-testid^="phase-player-"]')]
            .map((slot) => [slot.getAttribute('data-testid'), slot.style.left, slot.style.top])
            .sort((a, b) => a[0].localeCompare(b[0]));
          return { pitch: pitch?.getAttribute('data-testid'), text: pitch?.innerText, positions };
        })()`),
        pitchBeforeDraft,
        'Discard restores the real pitch without changing the current lineup',
      );
    }
    if (page.route === '/stats') {
      const statsAndContextHeights = await evaluate(`({
        context: document.querySelector('[data-testid="team-context-switcher-bar"]').getBoundingClientRect().height,
        menus: ['report', 'filters'].map((id) =>
          document.querySelector('[data-testid="stats-menu-' + id + '"]').getBoundingClientRect().height
        ),
      })`);
      assert.ok(statsAndContextHeights.menus.every((height) => height === statsAndContextHeights.context),
        `Stats menu controls match the Team/Season dropdown at Standard size (${JSON.stringify(statsAndContextHeights)})`);
    }
    if (page.route === '/gameday') {
      const matchContext = await evaluate(`(() => {
        const selector = document.querySelector('[data-testid="gameday-match-picker"]');
        const team = document.querySelector('[data-testid="team-context-switcher-bar"]');
        const stats = document.querySelector('[data-testid="team-context-stats"]');
        return {
          selectedMatchVisible: selector?.innerText.includes('Browser Test FC') ?? false,
          selectorHeight: selector?.getBoundingClientRect().height ?? 0,
          barHeight: team?.getBoundingClientRect().height ?? 0,
          selectorCentered: !!selector && !!team && Math.abs(
            selector.getBoundingClientRect().top + selector.getBoundingClientRect().height / 2 -
              (team.getBoundingClientRect().top + team.getBoundingClientRect().height / 2)
          ) <= 1,
          statsCenterOffset: stats && team ? Math.abs(
            stats.getBoundingClientRect().top + stats.getBoundingClientRect().height / 2 -
              (team.getBoundingClientRect().top + team.getBoundingClientRect().height / 2)
          ) : null,
        };
      })()`);
      assert.ok(matchContext.selectedMatchVisible && matchContext.selectorHeight > 0 &&
        matchContext.barHeight === contextSelectorHeight && matchContext.selectorCentered &&
        (matchContext.statsCenterOffset === null || matchContext.statsCenterOffset <= 4),
      `Matches shows its selected match inside the shared breadcrumb bar (${JSON.stringify(matchContext)})`);
    }
    if (page.route === '/') {
      const lineupTriggerHeight = await evaluate(`document.querySelector('[data-testid="lineup-manager-toggle"]').getBoundingClientRect().height`);
      assert.equal(lineupTriggerHeight, matchPickerHeight,
        `the saved Lineups selector should match the Match picker height (${lineupTriggerHeight}px vs ${matchPickerHeight}px)`);
      await clickTestId('lineup-manager-toggle');
      await waitFor('saved lineup picker opens', `(() => {
        const sheet = document.querySelector('[data-testid="lineup-manager-sheet"]');
        const rect = sheet?.getBoundingClientRect();
        const step = document.querySelector('[data-testid="team-context-step-lineup"]');
        return !!sheet && rect.width > 0 && rect.height > 0 &&
          getComputedStyle(sheet).visibility !== 'hidden' &&
          !!step && step.getBoundingClientRect().width > 0;
      })()`);
      assert.equal(await evaluate(`document.querySelector('[data-testid="team-context-step-progress"]')?.innerText.includes('Browser Starting Lineup')`), true,
        'the saved-lineup breadcrumb appears as the final step in the shared team-selection flow');
      if (process.env.PC_LINEUP_FLOW_SCREENSHOT) {
        const image = await cdp('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(process.env.PC_LINEUP_FLOW_SCREENSHOT, Buffer.from(image.data, 'base64'));
      }
      assert.equal(await evaluate(`!!document.querySelector('[data-testid="load-lineup-saved-lineup-browser-test"]')`), true,
        'the lineup picker shows saved lineups as selectable options');
      assert.equal(await evaluate(`!!document.querySelector('[data-testid="save-new-lineup"]')`), false,
        'the Lineups selector does not include a duplicate Add lineup action');
      selectedLineupPalette = await evaluate(`(() => {
        const option = document.querySelector('[data-testid="load-lineup-saved-lineup-browser-test"]');
        const row = option?.parentElement;
        const style = row ? getComputedStyle(row) : null;
        return style ? { background: style.backgroundColor, border: style.borderColor } : null;
      })()`);
      await clickTestId('team-context-back');
      await waitFor('back returns to the season step', `(() => {
        const step = document.querySelector('[data-testid="team-context-step-season"]');
        return !!step && step.getBoundingClientRect().width > 0 &&
          !document.querySelector('[data-testid="lineup-manager-sheet"]');
      })()`);
      await clickTestId('team-context-close');
      await clickTestId('add-lineup');
      await waitFor('the dedicated Add lineup action opens creation mode',
        `!!document.querySelector('[data-testid="save-new-lineup"]') &&
          !!document.querySelector('[data-testid="team-context-step-lineup"]')`);
      await setInput('lineup-name-input', 'Unified Flow Test');
      await clickTestId('save-new-lineup');
      await waitFor('a new lineup saves inside the shared picker',
        `document.querySelector('[data-testid="lineup-manager-sheet"]')?.innerText.includes('Unified Flow Test')`);
      assert.ok(await evaluate(`document.querySelector('[data-testid="lineup-manager-sheet"]')?.innerText.includes('Unified Flow Test')`),
        'the shared Lineup step keeps the existing save action');
      await setInput('lineup-name-input', 'Unified Flow Renamed');
      await clickTestId('update-saved-lineup');
      await waitFor('the selected lineup can be renamed in the shared picker',
        `document.querySelector('[data-testid="lineup-manager-sheet"]')?.innerText.includes('Unified Flow Renamed')`);
      await clickTestId('team-context-close');
    }
  }
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 915, height: 412, deviceScaleFactor: 1, mobile: true,
  });
  await cdp('Page.navigate', { url: `${origin}/` });
  await waitFor('wide Lineup workspace', `!!document.querySelector('[data-testid="lineup-adaptive-workspace"]')`);
  if (await evaluate(`document.querySelector('[data-testid="lineup-control-formation"]')?.getAttribute('aria-expanded') !== 'true'`)) {
    await clickTestId('lineup-control-formation');
  }
  await waitFor('wide Lineup Formation title appears beside the icon rail',
    `!!document.querySelector('[data-testid="lineup-control-formation-expanded"]')`);
  await waitFor('Lineup menu expansion animation settles',
    `(() => {
      const trigger = document.querySelector('[data-testid="lineup-control-formation"]')?.getBoundingClientRect();
      const title = document.querySelector('[data-testid="lineup-control-formation-expanded"]')?.getBoundingClientRect();
      const pane = document.querySelector('[data-testid="lineup-control-workspace"]')?.getBoundingClientRect();
      const options = document.querySelector('[data-testid="lineup-control-panel"]')?.getBoundingClientRect();
      return !!trigger && !!title && !!pane && !!options && pane.width > 300 &&
        Math.abs(title.left - trigger.right) <= 1 && options.top - title.bottom >= 11.5;
    })()`);
  const lineupRailGap = await evaluate(`(() => {
    const trigger = document.querySelector('[data-testid="lineup-control-formation"]').getBoundingClientRect();
    const title = document.querySelector('[data-testid="lineup-control-formation-expanded"]').getBoundingClientRect();
    return title.left - trigger.right;
  })()`);
  assert.ok(Math.abs(lineupRailGap) <= 1,
    `the expanded Lineup menu joins its icon rail with no gap (${lineupRailGap}px)`);
  const lineupTitleOptionsGap = await evaluate(`(() => {
    const title = document.querySelector('[data-testid="lineup-control-formation-expanded"]')?.getBoundingClientRect();
    const options = document.querySelector('[data-testid="lineup-control-panel"]')?.getBoundingClientRect();
    return title && options ? options.top - title.bottom : null;
  })()`);
  assert.ok(lineupTitleOptionsGap >= 11.5,
    `Lineup options have a consistent gap below their selected menu button (${lineupTitleOptionsGap}px)`);
  await clickTestId('lineup-control-formation');
  await waitFor('wide Lineup returns to the collapsed icon rail',
    `document.querySelector('[data-testid="lineup-control-formation"]')?.getAttribute('aria-expanded') === 'false'`);
  await waitFor('wide Lineup pane finishes collapsing',
    `Math.abs(document.querySelector('[data-testid="lineup-control-workspace"]')?.getBoundingClientRect().width - 44) <= 1`);
  const lineupCollapsedSelection = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="lineup-control-formation"]');
    return {
      marker: !!document.querySelector('[data-testid="lineup-control-formation-selection-mark"]'),
      expanded: button?.getAttribute('aria-expanded'),
      childTestIds: [...(button?.querySelectorAll('[data-testid]') ?? [])].map((node) => node.getAttribute('data-testid')),
      background: button ? getComputedStyle(button).backgroundColor : null,
      iconColor: button?.querySelector('svg') ? getComputedStyle(button.querySelector('svg')).color : null,
    };
  })()`);
  assert.equal(
    lineupCollapsedSelection.marker,
    true,
    `Collapsed Lineup keeps the last-opened menu marked (${JSON.stringify(lineupCollapsedSelection)})`,
  );
  const lineupWideLayout = await evaluate(`(() => {
    const workspace = document.querySelector('[data-testid="lineup-adaptive-workspace"]');
    const controls = document.querySelector('[data-testid="lineup-control-workspace"]');
    const pitch = document.querySelector('[data-testid="lineup-pitch-workspace"]');
    const field = document.querySelector('[data-testid="phase-pitch-attack"]') ??
      document.querySelector('[data-testid="lineup-pitch"]');
    const fieldBounds = field?.getBoundingClientRect();
    const controlBounds = controls.getBoundingClientRect();
    const pitchBounds = pitch.getBoundingClientRect();
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      direction: getComputedStyle(workspace).flexDirection,
      controlRight: controlBounds.right,
      controlWidth: controlBounds.width,
      pitchLeft: pitchBounds.left,
      pitchWidth: pitchBounds.width,
      phaseToggleBounds: document.querySelector('[data-testid="phase-toggle-control"]').getBoundingClientRect().toJSON(),
      summaryCenterOffset: (() => {
        const summary = document.querySelector('[data-testid="phase-board-summary"]')?.getBoundingClientRect();
        return summary && fieldBounds
          ? Math.abs(summary.left + summary.width / 2 - (fieldBounds.left + fieldBounds.width / 2))
          : null;
      })(),
      phaseSliderTrackBounds: document.querySelector('[data-testid="phase-slider-track"]').getBoundingClientRect().toJSON(),
      phaseSliderBallBounds: document.querySelector('[data-testid="phase-slider-ball"]').getBoundingClientRect().toJSON(),
      phaseSliderValue: document.querySelector('[data-testid="phase-toggle-control"]').getAttribute('aria-label'),
      phaseSliderZones: ['attack', 'defense'].map((id) => {
        const zone = document.querySelector('[data-testid="tactical-preview-' + id + '"]');
        return {
          bounds: zone.getBoundingClientRect().toJSON(),
          selected: zone.getAttribute('aria-pressed') === 'true',
        };
      }),
      field: fieldBounds ? {
        left: fieldBounds.left,
        right: fieldBounds.right,
        top: fieldBounds.top,
        bottom: fieldBounds.bottom,
        width: fieldBounds.width,
        height: fieldBounds.height,
      } : null,
      playerMarkerBounds: [...document.querySelectorAll('[data-testid^="phase-player-"]')].map((player) =>
        player.firstElementChild.getBoundingClientRect().toJSON()
      ),
      menuDirection: getComputedStyle(document.querySelector('[data-testid="lineup-menu-row"]')).flexDirection,
      iconDirection: getComputedStyle(document.querySelector('[data-testid="lineup-menu-row-icons"]')).flexDirection,
      hasPaneMinimizeButton: !!document.querySelector('[data-testid="lineup-control-pane-toggle"]'),
      menuBounds: document.querySelector('[data-testid="lineup-menu-row"]').getBoundingClientRect().toJSON(),
      menuButtonWidths: ['formation', 'tactics', 'display'].map((id) =>
        document.querySelector('[data-testid="lineup-control-' + id + '"]').getBoundingClientRect().width
      ),
      menuButtonHeights: ['formation', 'tactics', 'display'].map((id) =>
        document.querySelector('[data-testid="lineup-control-' + id + '"]').getBoundingClientRect().height
      ),
      menuButtonBounds: ['formation', 'tactics', 'display'].map((id) =>
        document.querySelector('[data-testid="lineup-control-' + id + '"]').getBoundingClientRect().toJSON()
      ),
      managerRowBounds: document.querySelector('[data-testid="lineup-manager-row"]').getBoundingClientRect().toJSON(),
      managerWidth: document.querySelector('[data-testid="team-context-switcher-bar"]').getBoundingClientRect().width,
      managerContentWidth: document.querySelector('[data-testid="team-context-breadcrumb"]').scrollWidth,
      managerViewportWidth: document.querySelector('[data-testid="team-context-breadcrumb"]').clientWidth,
      teamContextVisible: !!document.querySelector('[data-testid="team-context-switcher"]'),
    };
  })()`);
  assert.equal(lineupWideLayout.direction, 'row',
    'wide Lineup puts controls beside the pitch');
  assert.ok(lineupWideLayout.pitchLeft >= lineupWideLayout.controlRight,
    `wide Lineup columns do not overlap (${JSON.stringify(lineupWideLayout)})`);
  assert.ok(lineupWideLayout.pitchWidth > 0,
    'wide Lineup keeps a visible pitch area');
  assert.ok(Math.abs(lineupWideLayout.controlWidth - 44) <= 1 &&
    lineupWideLayout.menuButtonWidths.every((width) => Math.abs(width - 44) <= 1) &&
    lineupWideLayout.menuButtonHeights.every((height) => Math.abs(height - 44) <= 1) &&
    !lineupWideLayout.hasPaneMinimizeButton,
  `wide Lineup starts with a compact icon rail and no separate pane handle (${JSON.stringify(lineupWideLayout)})`);
  assert.equal(lineupWideLayout.menuDirection, 'row',
    'wide Lineup keeps the icon rail and expansion panel in a horizontal split');
  assert.equal(lineupWideLayout.iconDirection, 'column',
    'wide Lineup stacks menu icons vertically');
  assert.ok(lineupWideLayout.managerWidth < lineupWideLayout.managerRowBounds.width - 100 &&
    lineupWideLayout.managerContentWidth <= lineupWideLayout.managerViewportWidth + 2 &&
    lineupWideLayout.teamContextVisible,
  `wide Lineup keeps team and lineup context together above the panes (${JSON.stringify({
    managerWidth: lineupWideLayout.managerWidth,
    managerRowBounds: lineupWideLayout.managerRowBounds,
    teamContextVisible: lineupWideLayout.teamContextVisible,
  })})`);
  for (const controlId of ['formation', 'tactics', 'display']) {
    await clickTestId(`lineup-control-${controlId}`);
    await waitFor(`wide Lineup ${controlId} expands its pane`,
      `(() => {
        const button = document.querySelector('[data-testid="lineup-control-${controlId}"]');
        const pane = document.querySelector('[data-testid="lineup-control-workspace"]')?.getBoundingClientRect();
        const title = document.querySelector('[data-testid="lineup-control-${controlId}-expanded"]')?.getBoundingClientRect();
        const panel = document.querySelector('[data-testid="lineup-expanded-menu"]')?.getBoundingClientRect();
        if (button?.getAttribute('aria-expanded') !== 'true' || !pane || !title || !panel || pane.width < 319) return false;
        const gap = panel.top - title.bottom;
        return gap >= 11 && gap <= 18 && panel.left >= pane.left && panel.right <= pane.right + 1;
      })()`);
    const expandedControlLayout = await evaluate(`(() => {
      const rail = document.querySelector('[data-testid="lineup-control-workspace"]').getBoundingClientRect();
      const title = document.querySelector('[data-testid="lineup-control-${controlId}-expanded"]').getBoundingClientRect();
      const panel = document.querySelector('[data-testid="lineup-expanded-menu"]');
      const panelBounds = panel?.getBoundingClientRect();
      const titleToPanelGap = panelBounds ? panelBounds.top - title.bottom : null;
      return {
        clearlySeparatedBelowSelectedMenu: titleToPanelGap !== null &&
          titleToPanelGap >= 11 && titleToPanelGap <= 18,
        withinControlRail: !!panelBounds && panelBounds.left >= rail.left &&
          panelBounds.right <= rail.right + 1,
        railLeft: rail.left,
        railRight: rail.right,
        titleToPanelGap,
        panelLeft: panelBounds?.left ?? null,
        panelRight: panelBounds?.right ?? null,
        paneWidth: rail.width,
        pitchLeft: document.querySelector('[data-testid="lineup-pitch-workspace"]').getBoundingClientRect().left,
      };
    })()`);
    assert.ok(expandedControlLayout.clearlySeparatedBelowSelectedMenu &&
      expandedControlLayout.withinControlRail &&
      expandedControlLayout.paneWidth > 200 &&
      expandedControlLayout.pitchLeft > lineupWideLayout.pitchLeft + 150,
    `wide Lineup ${controlId} expands its options and shifts the pitch right (${JSON.stringify(expandedControlLayout)})`);
    await clickTestId(`lineup-control-${controlId}`);
    await waitFor(`wide Lineup ${controlId} collapses back to icons`,
      `document.querySelector('[data-testid="lineup-control-${controlId}"]')?.getAttribute('aria-expanded') === 'false' &&
        document.querySelector('[data-testid="lineup-control-workspace"]')?.getBoundingClientRect().width <= 48 &&
        document.querySelector('[data-testid="lineup-pitch-workspace"]').getBoundingClientRect().left < ${expandedControlLayout.pitchLeft - 150}`);
    assert.equal(
      await evaluate(`!!document.querySelector('[data-testid="lineup-control-${controlId}-selection-mark"]')`),
      true,
      `Collapsed Lineup keeps ${controlId} marked as the last-opened menu`,
    );
  }
  assert.ok(lineupWideLayout.phaseToggleBounds.left >= lineupWideLayout.field.right &&
    lineupWideLayout.summaryCenterOffset !== null &&
    lineupWideLayout.summaryCenterOffset <= 1 &&
    lineupWideLayout.phaseToggleBounds.width <= 52 &&
    Math.abs(lineupWideLayout.phaseToggleBounds.height - lineupWideLayout.field.height) < 2 &&
    lineupWideLayout.phaseSliderTrackBounds.width >= 18 &&
    lineupWideLayout.phaseSliderTrackBounds.width <= 20 &&
    lineupWideLayout.phaseSliderTrackBounds.height < lineupWideLayout.phaseToggleBounds.height * 0.5 &&
    lineupWideLayout.phaseSliderBallBounds.top > lineupWideLayout.field.top &&
    lineupWideLayout.phaseSliderBallBounds.bottom < lineupWideLayout.field.bottom &&
    lineupWideLayout.phaseSliderBallBounds.top + lineupWideLayout.phaseSliderBallBounds.height / 2 <
      lineupWideLayout.field.top + lineupWideLayout.field.height / 2 &&
    lineupWideLayout.phaseSliderZones[0].bounds.top < lineupWideLayout.phaseSliderZones[1].bounds.top &&
    lineupWideLayout.phaseSliderZones[0].selected &&
    !lineupWideLayout.phaseSliderZones[1].selected &&
    lineupWideLayout.phaseSliderValue === 'Field phase: Offense',
  `wide Lineup uses a slim soccer-ball phase slider aligned with the field (${JSON.stringify(lineupWideLayout)})`);
  await clickTestId('tactical-preview-defense');
  await waitFor('soccer-ball slider selects Defense', `document.querySelector('[data-testid="tactical-preview-defense"]')
    ?.getAttribute('aria-pressed') === 'true'`);
  await waitFor('soccer-ball handle moves to the defensive half', `(() => {
    const slider = document.querySelector('[data-testid="phase-toggle-control"]').getBoundingClientRect();
    const ball = document.querySelector('[data-testid="phase-slider-ball"]').getBoundingClientRect();
    return ball.top + ball.height / 2 > slider.top + slider.height / 2;
  })()`);
  await clickTestId('tactical-preview-attack');
  await waitFor('soccer-ball slider returns to Offense', `document.querySelector('[data-testid="tactical-preview-attack"]')
    ?.getAttribute('aria-pressed') === 'true'`);
  await waitFor('soccer-ball handle returns to the attacking half', `(() => {
    const slider = document.querySelector('[data-testid="phase-toggle-control"]').getBoundingClientRect();
    const ball = document.querySelector('[data-testid="phase-slider-ball"]').getBoundingClientRect();
    return ball.top + ball.height / 2 < slider.top + slider.height / 2;
  })()`);
  const dragStart = await evaluate(`(() => {
    const slider = document.querySelector('[data-testid="phase-toggle-control"]').getBoundingClientRect();
    return { x: slider.left + slider.width / 2, startY: slider.top + slider.height * 0.35, endY: slider.top + slider.height * 0.58 };
  })()`);
  await evaluate(`(() => {
    const slider = document.querySelector('[data-testid="phase-toggle-control"]');
    const common = { bubbles: true, cancelable: true, clientX: ${dragStart.x} };
    slider.dispatchEvent(new MouseEvent('mousedown', { ...common, clientY: ${dragStart.startY}, buttons: 1 }));
    slider.dispatchEvent(new MouseEvent('mousemove', { ...common, clientY: ${dragStart.endY}, buttons: 1 }));
  })()`);
  await waitFor('soccer ball follows the drag before changing phase', `(() => {
    const slider = document.querySelector('[data-testid="phase-toggle-control"]').getBoundingClientRect();
    const ball = document.querySelector('[data-testid="phase-slider-ball"]').getBoundingClientRect();
    const stillOnOffense = document.querySelector('[data-testid="phase-toggle-control"]')?.getAttribute('aria-label') === 'Field phase: Offense';
    const ballCenter = ball.top + ball.height / 2;
    return stillOnOffense && ballCenter > slider.top + slider.height * 0.53;
  })()`);
  await evaluate(`(() => {
    const slider = document.querySelector('[data-testid="phase-toggle-control"]');
    slider.dispatchEvent(new MouseEvent('mouseup', {
      bubbles: true,
      cancelable: true,
      clientX: ${dragStart.x},
      clientY: ${dragStart.endY},
      buttons: 0,
    }));
  })()`);
  await waitFor('drag release selects and settles on Defense', `(() => {
    const slider = document.querySelector('[data-testid="phase-toggle-control"]').getBoundingClientRect();
    const ball = document.querySelector('[data-testid="phase-slider-ball"]').getBoundingClientRect();
    const selected = document.querySelector('[data-testid="phase-toggle-control"]')?.getAttribute('aria-label') === 'Field phase: Defense';
    const ballCenter = ball.top + ball.height / 2;
    return selected && ballCenter > slider.top + slider.height * 0.62;
  })()`);
  await clickTestId('tactical-preview-attack');
  await waitFor('test fixture returns to Offense after the drag', `document.querySelector('[data-testid="phase-toggle-control"]')
    ?.getAttribute('aria-label') === 'Field phase: Offense'`);
  assert.ok(lineupWideLayout.field &&
    lineupWideLayout.field.height > lineupWideLayout.field.width &&
    lineupWideLayout.field.height >= 200 &&
    lineupWideLayout.field.right <= lineupWideLayout.viewport.width &&
    lineupWideLayout.field.bottom <= lineupWideLayout.viewport.height - 4 &&
    lineupWideLayout.viewport.height - lineupWideLayout.field.bottom <= 24,
  `short landscape Lineup keeps the upright field inside the usable screen (${JSON.stringify(lineupWideLayout)})`);
  assert.ok(lineupWideLayout.playerMarkerBounds.length > 0 &&
    lineupWideLayout.playerMarkerBounds.every((marker) =>
      marker.left >= lineupWideLayout.field.left - 1 &&
      marker.right <= lineupWideLayout.field.right + 1 &&
      marker.width < 34
    ),
  `short landscape player markers scale down and stay within the field (${JSON.stringify(lineupWideLayout.playerMarkerBounds)})`);

  await clickTestId('lineup-control-display');
  await waitFor('wide Lineup Display exposes the field-fit setting',
    `!!document.querySelector('[data-testid="lineup-display-section-fit"]')`);
  await clickTestId('lineup-display-section-fit');
  await waitFor('field-fit choices open',
    `!!document.querySelector('[data-testid="lineup-field-fit-width"]') &&
      !!document.querySelector('[data-testid="lineup-field-fit-height"]')`);
  const heightFitFieldWidth = await evaluate(
    `document.querySelector('[data-testid="phase-pitch-attack"]').getBoundingClientRect().width`,
  );
  await clickTestId('lineup-field-fit-width');
  await waitFor('Width fit expands the upright field to the available pane width',
    `document.querySelector('[data-testid="phase-pitch-attack"]')?.getBoundingClientRect().width > ${heightFitFieldWidth + 60}`);
  await waitFor('Width fit is persisted after the coalesced save',
    `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).lineupDisplay.fieldFit === 'width'`);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).lineupDisplay.fieldFit`),
    'width', 'Width fit is saved with the device-wide lineup display preferences');
  // The page re-lays out over a few frames after a layout change, and a
  // mid-layout pitch can look correct by accident. Wait until its frame stops moving.
  const settlePitchRect = async (label) => {
    let last = '';
    let stable = 0;
    for (let attempt = 0; attempt < 40; attempt += 1) {
      const sample = await evaluate(`(() => {
        const field = document.querySelector('[data-testid="phase-pitch-attack"]')?.getBoundingClientRect();
        return field ? [field.x, field.y, field.width, field.height].map((value) => Math.round(value)).join(',') : 'none';
      })()`);
      if (sample === last && sample !== 'none') {
        stable += 1;
        if (stable >= 3) return;
      } else {
        stable = 0;
        last = sample;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`${label} did not settle`);
  };
  await clickTestId('lineup-field-fit-height');
  await waitFor('Height fit is saved again',
    `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).lineupDisplay.fieldFit === 'height'`);
  await waitFor('Height fit restores the upright field inside the screen', `(() => {
    const field = document.querySelector('[data-testid="phase-pitch-attack"]')?.getBoundingClientRect();
    return !!field && field.height > field.width &&
      Math.abs(field.width / field.height - 68 / 105) < 0.01 &&
      field.top + field.height <= window.innerHeight - 4 &&
      window.innerHeight - (field.top + field.height) <= 24;
  })()`);
  await settlePitchRect('the height-fit Lineup pitch');
  const heightFitRestored = await evaluate(`(() => ({
    width: document.querySelector('[data-testid="phase-pitch-attack"]')?.getBoundingClientRect().width,
    height: document.querySelector('[data-testid="phase-pitch-attack"]')?.getBoundingClientRect().height,
    top: document.querySelector('[data-testid="phase-pitch-attack"]')?.getBoundingClientRect().top,
    viewportHeight: window.innerHeight,
  }))()`);
  assert.ok(heightFitRestored.height > heightFitRestored.width &&
    Math.abs(heightFitRestored.width / heightFitRestored.height - 68 / 105) < 0.01 &&
    heightFitRestored.top + heightFitRestored.height <= heightFitRestored.viewportHeight - 4 &&
    heightFitRestored.viewportHeight - (heightFitRestored.top + heightFitRestored.height) <= 24,
  `Height fit keeps the upright field within the visible screen (${JSON.stringify(heightFitRestored)})`);
  await clickTestId('lineup-control-display');
  await waitFor('Lineup Display closes after checking field fit',
    `document.querySelector('[data-testid="lineup-control-display"]')?.getAttribute('aria-expanded') === 'false' &&
      document.querySelector('[data-testid="lineup-control-workspace"]')?.getBoundingClientRect().width <= 48`);

  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1024, height: 768, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('Fold multi-window Lineup layout at 1024x768',
    `!!document.querySelector('[data-testid="lineup-pitch-workspace"]')`);
  await settlePitchRect('the resized Lineup pitch');
  await waitFor('height-fit field settles inside the resized viewport',
    `(() => {
      const field = document.querySelector('[data-testid="phase-pitch-attack"]')?.getBoundingClientRect();
      return !!field && field.bottom <= window.innerHeight - 4;
    })()`);
  const foldMultiWindowPitch = await evaluate(`(() => {
    const workspace = document.querySelector('[data-testid="lineup-adaptive-workspace"]').getBoundingClientRect();
    const controls = document.querySelector('[data-testid="lineup-control-workspace"]').getBoundingClientRect();
    const pitchWorkspace = document.querySelector('[data-testid="lineup-pitch-workspace"]').getBoundingClientRect();
    const pitch = document.querySelector('[data-testid="phase-pitch-attack"]') ??
      document.querySelector('[data-testid="lineup-pitch"]');
    const field = pitch?.getBoundingClientRect();
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      workspace: { left: workspace.left, right: workspace.right, width: workspace.width },
      controls: { left: controls.left, right: controls.right, width: controls.width },
      pitchWorkspace: { left: pitchWorkspace.left, right: pitchWorkspace.right, width: pitchWorkspace.width },
      field: field ? { left: field.left, right: field.right, top: field.top, bottom: field.bottom, width: field.width, height: field.height } : null,
    };
  })()`);
  console.log(`Lineup 1024x768 field bounds: ${JSON.stringify(foldMultiWindowPitch)}`);
  assert.ok(foldMultiWindowPitch.field &&
    foldMultiWindowPitch.field.left >= 0 &&
    foldMultiWindowPitch.field.right <= foldMultiWindowPitch.viewport.width,
  `landscape Lineup keeps the full pitch inside the screen width (${JSON.stringify(foldMultiWindowPitch)})`);
  assert.ok(foldMultiWindowPitch.field &&
    foldMultiWindowPitch.field.bottom <= foldMultiWindowPitch.viewport.height - 4,
  `landscape Lineup keeps the full pitch above the bottom navigation (${JSON.stringify(foldMultiWindowPitch)})`);
  assert.ok(foldMultiWindowPitch.field &&
    foldMultiWindowPitch.field.height > foldMultiWindowPitch.field.width &&
    foldMultiWindowPitch.field.height >= 400,
  `roomy landscape Lineup keeps the pitch upright (${JSON.stringify(foldMultiWindowPitch)})`);
  assert.ok(foldMultiWindowPitch.viewport.height - foldMultiWindowPitch.field.bottom <= 80,
    `roomy landscape Lineup uses the dynamic vertical space above the bottom inset (${JSON.stringify(foldMultiWindowPitch)})`);
  await clickTestId('edit-lineup');
  await waitFor('landscape editable pitch', `!!document.querySelector('[data-testid="lineup-pitch"]')`);
  const editableLandscapePitch = await evaluate(`(() => {
    const field = document.querySelector('[data-testid="lineup-pitch"]').getBoundingClientRect();
    return { right: field.right, bottom: field.bottom, width: field.width, height: field.height };
  })()`);
  assert.ok(editableLandscapePitch.right <= 1024 &&
    editableLandscapePitch.bottom <= 768 - 4 &&
    editableLandscapePitch.height > editableLandscapePitch.width &&
    768 - editableLandscapePitch.bottom <= 80,
  `roomy landscape lineup editing keeps the upright pitch visible (${JSON.stringify(editableLandscapePitch)})`);

  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 720, height: 412, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('Fold landscape Lineup layout',
    `getComputedStyle(document.querySelector('[data-testid="lineup-adaptive-workspace"]')).flexDirection === 'row'`);
  const foldLandscapeDirection = await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="lineup-adaptive-workspace"]')).flexDirection`,
  );
  assert.equal(foldLandscapeDirection, 'row',
    'shorter Fold-sized landscape windows also use the side-by-side Lineup');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 720, height: 1000, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('Fold portrait Lineup layout',
    `getComputedStyle(document.querySelector('[data-testid="lineup-adaptive-workspace"]')).flexDirection === 'column'`);
  const foldPortraitDirection = await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="lineup-adaptive-workspace"]')).flexDirection`,
  );
  assert.equal(foldPortraitDirection, 'column',
    'the Fold inner portrait view keeps the more natural stacked Lineup');
  await cdp('Page.navigate', { url: `${origin}/roster` });
  await waitFor('Fold inner portrait Roster cards', `!!document.querySelector('[data-testid^="player-card-container-"]')`);
  const foldPortraitRosterColumns = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('[data-testid^="player-card-container-"]')]
      .filter((element) => element.getBoundingClientRect().width > 0)
      .slice(0, 4)
      .map((element) => Math.round(element.getBoundingClientRect().left));
    return [...new Set(cards)].length;
  })()`);
  assert.ok(foldPortraitRosterColumns >= 2,
    'Fold inner portrait width gives the Roster a useful two-column list');
  await cdp('Page.navigate', { url: `${origin}/settings` });
  await waitFor('Fold inner portrait Settings categories', `!!document.querySelector('[data-testid="settings-category-data"]')`);
  const foldPortraitSettingsRows = await evaluate(`(() => {
    return ['theme', 'layout', 'match', 'team', 'data'].map((id) =>
      Math.round(document.querySelector('[data-testid="settings-category-' + id + '"]').getBoundingClientRect().top)
    );
  })()`);
  assert.ok(foldPortraitSettingsRows.every((top) => top === foldPortraitSettingsRows[0]),
    'Fold inner portrait width keeps all Settings categories on one row');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 915, height: 1000, deviceScaleFactor: 1, mobile: true,
  });
  await cdp('Page.navigate', { url: `${origin}/gameday` });
  await waitFor('portrait Matches event controls',
    `!!document.querySelector('[data-testid="gameday-event-team-label-us"]')`);
  const portraitMatchUsesStackedEvents = await evaluate(
    `!document.querySelector('[data-testid="gameday-landscape-columns"]')`,
  );
  assert.equal(portraitMatchUsesStackedEvents, true,
    'portrait Matches keeps the existing stacked scoreboard and event layout');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 915, height: 412, deviceScaleFactor: 1, mobile: true,
  });

  await cdp('Page.navigate', { url: `${origin}/gameday` });
  await waitFor('wide Matches workspace', `!!document.querySelector('[data-testid="gameday-adaptive-workspace"]')`);
  const matchMenuWorkspace = await evaluate(`(() => {
    const workspace = document.querySelector('[data-testid="gameday-menu-workspace"]');
    const rail = document.querySelector('[data-testid="gameday-control-rail"]');
    const main = document.querySelector('[data-testid="gameday-main-pane"]');
    const selector = document.querySelector('[data-testid="gameday-match-picker"]').getBoundingClientRect();
    const teamSelectorElement = document.querySelector('[data-testid="team-context-switcher-bar"]');
    const teamSelector = teamSelectorElement.getBoundingClientRect();
    const breadcrumbContent = document.querySelector('[data-testid="team-context-breadcrumb"]');
    const contextRow = document.querySelector('[data-testid="gameday-context-selectors-row"]').getBoundingClientRect();
    const railBounds = rail.getBoundingClientRect();
    const buttons = [...document.querySelectorAll('[data-testid^="gameday-menu-"]')]
      .filter((element) => ['lineup', 'events', 'display'].some((id) => element.dataset.testid === 'gameday-menu-' + id))
      .map((element) => element.getBoundingClientRect());
    return {
      direction: getComputedStyle(workspace).flexDirection,
      menuDirection: getComputedStyle(document.querySelector('[data-testid="gameday-menu-row"]')).flexDirection,
      iconDirection: getComputedStyle(document.querySelector('[data-testid="gameday-menu-row-icons"]')).flexDirection,
      viewportWidth: window.innerWidth,
      railRight: railBounds.right,
      railLeft: railBounds.left,
      railWidth: railBounds.width,
      hasPaneMinimizeButton: !!document.querySelector('[data-testid="gameday-control-pane-toggle"]'),
      breadcrumbWidth: teamSelector.width,
      breadcrumbViewportWidth: breadcrumbContent.clientWidth,
      breadcrumbContentWidth: breadcrumbContent.scrollWidth,
      selectorLeft: selector.left,
      selectorWidth: selector.width,
      selectorCenterY: selector.top + selector.height / 2,
      teamSelectorCenterY: teamSelector.top + teamSelector.height / 2,
      selectorInsideBreadcrumb: selector.left >= teamSelector.left && selector.right <= teamSelector.right,
      contextRowBottom: contextRow.bottom,
      workspaceTop: workspace.getBoundingClientRect().top,
      mainLeft: main.getBoundingClientRect().left,
      buttonWidths: buttons.map((rect) => rect.width),
      buttonHeights: buttons.map((rect) => rect.height),
      buttonTops: buttons.map((rect) => rect.top),
      hasActiveTitle: !!document.querySelector('[data-testid^="gameday-menu-"][data-testid$="-expanded"]'),
    };
  })()`);
  assert.ok(matchMenuWorkspace.direction === 'row' && matchMenuWorkspace.menuDirection === 'row' &&
    matchMenuWorkspace.iconDirection === 'column' &&
    matchMenuWorkspace.railWidth >= 43 && matchMenuWorkspace.railWidth <= 45 &&
    !matchMenuWorkspace.hasPaneMinimizeButton &&
    matchMenuWorkspace.mainLeft >= matchMenuWorkspace.railRight + 8 &&
    matchMenuWorkspace.breadcrumbWidth >= 180 &&
    matchMenuWorkspace.breadcrumbWidth < matchMenuWorkspace.viewportWidth - 100 &&
    matchMenuWorkspace.breadcrumbContentWidth <= matchMenuWorkspace.breadcrumbViewportWidth + 2 &&
    matchMenuWorkspace.selectorWidth >= 80 && matchMenuWorkspace.selectorInsideBreadcrumb &&
    Math.abs(matchMenuWorkspace.selectorCenterY - matchMenuWorkspace.teamSelectorCenterY) <= 1 &&
    matchMenuWorkspace.workspaceTop >= matchMenuWorkspace.contextRowBottom + 8 &&
    matchMenuWorkspace.buttonWidths.every((width) => Math.abs(width - 44) <= 1) &&
    matchMenuWorkspace.buttonHeights.every((height) => Math.abs(height - 44) <= 1) &&
    matchMenuWorkspace.buttonTops[1] > matchMenuWorkspace.buttonTops[0] + 44 &&
    matchMenuWorkspace.buttonTops[2] > matchMenuWorkspace.buttonTops[1] + 44 &&
    !matchMenuWorkspace.hasActiveTitle,
  `wide Matches starts with icon-only controls arranged in a vertical rail (${JSON.stringify(matchMenuWorkspace)})`);
  await clickTestId('gameday-menu-display');
  await waitFor('wide Matches expands the menu pane and moves the main pane right',
    `document.querySelector('[data-testid="gameday-menu-display"]')?.getAttribute('aria-expanded') === 'true' &&
      document.querySelector('[data-testid="gameday-control-rail"]')?.getBoundingClientRect().width > 200`);
  const expandedMatchRail = await evaluate(`(() => ({
    railWidth: document.querySelector('[data-testid="gameday-control-rail"]').getBoundingClientRect().width,
    mainLeft: document.querySelector('[data-testid="gameday-main-pane"]').getBoundingClientRect().left,
    hasPaneMinimizeButton: !!document.querySelector('[data-testid="gameday-control-pane-toggle"]'),
  }))()`);
  assert.ok(expandedMatchRail.railWidth > matchMenuWorkspace.railWidth + 150 &&
    expandedMatchRail.mainLeft > matchMenuWorkspace.mainLeft + 150 &&
    !expandedMatchRail.hasPaneMinimizeButton,
  `opening a Matches menu widens the control pane and shifts the main content right (${JSON.stringify(expandedMatchRail)})`);
  await clickTestId('gameday-menu-display');
  await waitFor('wide Matches collapses the menu pane and moves the main pane left',
    `document.querySelector('[data-testid="gameday-menu-display"]')?.getAttribute('aria-expanded') === 'false' &&
      document.querySelector('[data-testid="gameday-control-rail"]')?.getBoundingClientRect().width <= 48 &&
      document.querySelector('[data-testid="gameday-main-pane"]')?.getBoundingClientRect().left < ${expandedMatchRail.mainLeft - 150}`);
  const collapsedMatchRail = await evaluate(`(() => ({
    railWidth: document.querySelector('[data-testid="gameday-control-rail"]').getBoundingClientRect().width,
    mainLeft: document.querySelector('[data-testid="gameday-main-pane"]').getBoundingClientRect().left,
  }))()`);
  assert.ok(collapsedMatchRail.railWidth <= 48 &&
    collapsedMatchRail.mainLeft < expandedMatchRail.mainLeft - 150,
  `closing the Matches menu returns the main content left (${JSON.stringify(collapsedMatchRail)})`);
  assert.equal(
    await evaluate(`!!document.querySelector('[data-testid="gameday-menu-display-selection-mark"]')`),
    true,
    'Collapsed Matches keeps the last-opened menu marked',
  );
  if (process.env.PC_MATCH_RAIL_ONLY === '1') {
    console.log('PASS: Matches menu rail expansion, collapse, and pane reflow.');
    return;
  }
  const matchWideLayout = await evaluate(`(() => {
    const workspace = document.querySelector('[data-testid="gameday-adaptive-workspace"]');
    const columns = [...document.querySelector('[data-testid="gameday-landscape-columns"]').children]
      .map((element) => element.getBoundingClientRect());
    const center = document.querySelector('[data-testid="gameday-score-center"]').getBoundingClientRect();
    const clock = document.querySelector('[data-testid="gameday-match-time"]').getBoundingClientRect();
    const scoreTeams = [...document.querySelectorAll(
      '[data-testid="gameday-score-team-them"], [data-testid="gameday-score-team-us"]',
    )]
      .map((element) => element.getBoundingClientRect())
      .sort((first, second) => first.left - second.left);
    const leftScore = scoreTeams[0];
    const rightScore = scoreTeams[1];
    const controls = document.querySelector('[data-testid="gameday-match-controls"]').getBoundingClientRect();
    const otherEventsContainer = document.querySelector('[data-testid="gameday-event-tracking"]').getBoundingClientRect();
    const editClock = document.querySelector('[data-testid="gameday-edit-clock"]').getBoundingClientRect();
    const quickSub = document.querySelector('[data-testid="gameday-plan-sub-quick"]').getBoundingClientRect();
    const otherEvents = [...document.querySelector('[data-testid="gameday-event-tracking"]').querySelectorAll('[data-testid^="gameday-add-"]')]
      .map((element) => element.getBoundingClientRect());
    const teamPanels = [...document.querySelectorAll('[data-testid^="gameday-event-team-panel-"]')].map((panel) => {
      const buttons = ['shot', 'good-save', 'goal', 'good-tackle']
        .map((type) => panel.querySelector('[data-testid$="-'+ type + '"]')?.getBoundingClientRect())
        .filter(Boolean);
      return {
        panelWidth: panel.getBoundingClientRect().width,
        panelTop: panel.getBoundingClientRect().top,
        panelHeight: panel.getBoundingClientRect().height,
        buttonWidths: buttons.map((button) => button.width),
        buttonHeights: buttons.map((button) => button.height),
        buttonLefts: buttons.map((button) => button.left),
        buttonTops: buttons.map((button) => button.top),
      };
    });
    return {
      direction: getComputedStyle(document.querySelector('[data-testid="gameday-landscape-columns"]')).flexDirection,
      workspaceWidth: workspace.getBoundingClientRect().width,
      scoreboardTop: document.querySelector('[data-testid="gameday-scoreboard"]').getBoundingClientRect().top,
      firstWidth: columns[0].width,
      centerWidth: center.width,
      lastWidth: columns[2].width,
      firstRight: columns[0].right,
      centerLeft: center.left,
      centerRight: center.right,
      lastLeft: columns[2].left,
      clock: { left: clock.left, right: clock.right, top: clock.top, bottom: clock.bottom },
      clockFontSize: Number.parseFloat(getComputedStyle(
        document.querySelector('[data-testid="gameday-match-time"]'),
      ).fontSize),
      scoreLeft: { left: leftScore.left, right: leftScore.right },
      scoreRight: { left: rightScore.left, right: rightScore.right },
      scoreFontSizes: ['gameday-score-team-value-them', 'gameday-score-team-value-us'].map((id) =>
        Number.parseFloat(getComputedStyle(document.querySelector('[data-testid="' + id + '"]')).fontSize)),
      teamNameFontSizes: ['gameday-score-team-name-them', 'gameday-score-team-name-us'].map((id) =>
        Number.parseFloat(getComputedStyle(document.querySelector('[data-testid="' + id + '"]')).fontSize)),
      controls: { top: controls.top, bottom: controls.bottom },
      otherEvents: {
        left: otherEventsContainer.left,
        right: otherEventsContainer.right,
        top: otherEventsContainer.top,
        bottom: otherEventsContainer.bottom,
      },
      quickSub: {
        left: quickSub.left,
        right: quickSub.right,
        top: quickSub.top,
        bottom: quickSub.bottom,
      },
      editClock: { left: editClock.left, right: editClock.right, top: editClock.top, bottom: editClock.bottom },
      eventWidths: otherEvents.map((button) => button.width),
      eventTops: otherEvents.map((button) => button.top),
      eventRightEdges: otherEvents.map((button) => button.right),
      eventContainerRight: otherEventsContainer.right,
      teamPanels,
    };
  })()`);
  assert.equal(matchWideLayout.direction, 'row',
    'wide Matches lines up each team’s buttons around a centered scoreboard');
  assert.ok(matchWideLayout.firstWidth > 0 && matchWideLayout.centerWidth > 0 && matchWideLayout.lastWidth > 0 &&
    matchWideLayout.firstRight <= matchWideLayout.centerLeft &&
    matchWideLayout.centerRight <= matchWideLayout.lastLeft,
  `wide Matches keeps team buttons on both sides of the centered score (${JSON.stringify(matchWideLayout)})`);
  assert.ok(matchWideLayout.teamPanels.length === 2 &&
    matchWideLayout.teamPanels.every((panel) =>
      panel.panelWidth <= 166 &&
      panel.buttonWidths.length === 4 &&
      panel.buttonWidths.every((width) => width >= 130 && width <= 142) &&
      panel.buttonHeights.every((height) => height >= 50) &&
      panel.panelTop >= matchWideLayout.scoreboardTop + 8 &&
      panel.panelTop <= matchWideLayout.scoreboardTop + 16 &&
      panel.panelHeight <= panel.buttonHeights.reduce((total, height) => total + height, 0) + 80 &&
      panel.buttonLefts.every((left) => Math.abs(left - panel.buttonLefts[0]) <= 1) &&
      panel.buttonTops.every((top, index) => index === 0 || top > panel.buttonTops[index - 1])) &&
    matchWideLayout.centerWidth > matchWideLayout.firstWidth * 1.8,
  `wide Matches gives each team's four event buttons larger tap targets and expands the center clock (${JSON.stringify(matchWideLayout.teamPanels)}, center ${matchWideLayout.centerWidth})`);
  assert.ok(matchWideLayout.editClock.right <= matchWideLayout.clock.left ||
    matchWideLayout.editClock.left >= matchWideLayout.clock.right ||
    matchWideLayout.editClock.bottom <= matchWideLayout.clock.top ||
    matchWideLayout.editClock.top >= matchWideLayout.clock.bottom,
  `wide Matches keeps Edit time outside the clock text (${JSON.stringify(matchWideLayout)})`);
  assert.ok(matchWideLayout.scoreLeft.right <= matchWideLayout.clock.left &&
    matchWideLayout.scoreRight.left >= matchWideLayout.clock.right,
  `wide Matches places each score beside the centered clock (${JSON.stringify(matchWideLayout)})`);
  assert.ok(matchWideLayout.clockFontSize >= 40 &&
    matchWideLayout.scoreFontSizes.every((size) => size >= 40) &&
    matchWideLayout.teamNameFontSizes.every((size) => size >= 14),
  `wide Matches uses larger team, score, and clock text (${JSON.stringify({
    clock: matchWideLayout.clockFontSize,
    scores: matchWideLayout.scoreFontSizes,
    teams: matchWideLayout.teamNameFontSizes,
  })})`);
  assert.ok(matchWideLayout.eventWidths.length === 3 &&
    matchWideLayout.eventWidths.every((width) => width >= 150) &&
    matchWideLayout.eventTops.every((top) => Math.abs(top - matchWideLayout.eventTops[0]) <= 1) &&
    matchWideLayout.otherEvents.left >= matchWideLayout.centerLeft &&
    matchWideLayout.otherEvents.right <= matchWideLayout.centerRight + 1 &&
    matchWideLayout.otherEvents.top >= matchWideLayout.controls.bottom &&
    matchWideLayout.otherEvents.top - matchWideLayout.controls.bottom <= 12,
  `wide Matches places Other Events directly below Start/Stop, between the team event stacks (${JSON.stringify(matchWideLayout)})`);
  assert.ok(
    matchWideLayout.quickSub.left >= matchWideLayout.centerLeft &&
    matchWideLayout.quickSub.right <= matchWideLayout.centerRight + 1 &&
    matchWideLayout.quickSub.top >= matchWideLayout.otherEvents.bottom &&
    matchWideLayout.quickSub.top - matchWideLayout.otherEvents.bottom <= 12,
  `wide Matches places Quick Sub directly beneath Other Events in the center gap (${JSON.stringify(matchWideLayout)})`);

  await cdp('Page.navigate', { url: `${origin}/settings` });
  await waitFor('wide Settings category toolbar', `!!document.querySelector('[data-testid="settings-category-data"]')`);
  const wideSettingsLayout = await evaluate(`(() => {
    const ids = ['theme', 'layout', 'match', 'team', 'data'];
    const categories = ids.map((id) => {
      const rect = document.querySelector('[data-testid="settings-category-' + id + '"]').getBoundingClientRect();
      return { left: rect.left, right: rect.right, top: rect.top, width: rect.width };
    });
    const rail = document.querySelector('[data-testid="settings-categories"]').getBoundingClientRect();
    const content = document.querySelector('[data-testid="settings-category-content"]').getBoundingClientRect();
    return { categories, rail: { left: rail.left, right: rail.right, width: rail.width }, content: { left: content.left, right: content.right, width: content.width } };
  })()`);
  assert.ok(wideSettingsLayout.categories.every((item, index) =>
    item.width > 0 &&
    Math.abs(item.left - wideSettingsLayout.categories[0].left) < 1 &&
    (index === 0 || item.top > wideSettingsLayout.categories[index - 1].top)),
  `wide Settings stacks equally sized categories in a compact rail (${JSON.stringify(wideSettingsLayout)})`);
  assert.ok(wideSettingsLayout.content.left >= wideSettingsLayout.rail.right &&
    wideSettingsLayout.content.width <= 760 &&
    wideSettingsLayout.content.width < 900,
  `wide Settings keeps the active controls beside the rail in a constrained column (${JSON.stringify(wideSettingsLayout)})`);
  const wideSettingsOptionRow = await evaluate(`(() => {
    const row = document.querySelector('[data-testid="button-shape-setting"]').getBoundingClientRect();
    const label = document.querySelector('[data-testid="button-shape-label"]').getBoundingClientRect();
    const choices = document.querySelector('[data-testid="button-shape-choices"]').getBoundingClientRect();
    return {
      row: { left: row.left, right: row.right },
      label: { left: label.left, right: label.right, top: label.top, bottom: label.bottom },
      choices: { left: choices.left, right: choices.right, top: choices.top, bottom: choices.bottom },
    };
  })()`);
  assert.ok(wideSettingsOptionRow.label.right <= wideSettingsOptionRow.choices.left + 1 &&
    wideSettingsOptionRow.label.left >= wideSettingsOptionRow.row.left &&
    wideSettingsOptionRow.choices.right <= wideSettingsOptionRow.row.right + 1 &&
    wideSettingsOptionRow.label.bottom >= wideSettingsOptionRow.choices.top &&
    wideSettingsOptionRow.label.top <= wideSettingsOptionRow.choices.bottom,
  `wide Settings places option labels beside their choices (${JSON.stringify(wideSettingsOptionRow)})`);
  const wideColorThemeRow = await evaluate(`(() => {
    const row = document.querySelector('[data-testid="color-theme-setting"]').getBoundingClientRect();
    const label = document.querySelector('[data-testid="color-theme-row-label"]').getBoundingClientRect();
    const options = document.querySelector('[data-testid="color-theme-options"]').getBoundingClientRect();
    return { row: { left: row.left, right: row.right }, label: { left: label.left, right: label.right, top: label.top, bottom: label.bottom }, options: { left: options.left, right: options.right, top: options.top, bottom: options.bottom } };
  })()`);
  assert.ok(wideColorThemeRow.label.right <= wideColorThemeRow.options.left + 1 &&
    wideColorThemeRow.options.right <= wideColorThemeRow.row.right + 1 &&
    wideColorThemeRow.label.bottom >= wideColorThemeRow.options.top &&
    wideColorThemeRow.label.top <= wideColorThemeRow.options.bottom,
  `Wide Color theme label sits beside the swatches (${JSON.stringify(wideColorThemeRow)})`);
  await assertInsetDividers([
    'settings-theme-divider-color',
    'settings-button-divider-texture',
    'settings-button-divider-outline',
    'settings-button-divider-preview',
  ], 'Wide Button appearance option separators', 'full');
  await clickTestId('settings-category-layout');
  await assertInsetDividers([
    'settings-layout-divider-scale',
    'settings-layout-divider-button-size',
    'settings-layout-divider-navigation',
    'settings-layout-divider-preview',
  ], 'Wide Layout option separators', 'full');
  let wearLayoutExpanded = await evaluate(
    `document.querySelector('[data-testid="wear-layout-settings-toggle"]')?.getAttribute('aria-expanded') === 'true'`,
  );
  if (!wearLayoutExpanded) await clickTestId('wear-layout-settings-toggle');
  await waitFor('Wear OS layout controls', `!!document.querySelector('[data-testid="wear-layout-mode-scroll"]')`);
  await clickTestId('wear-layout-mode-scroll');
  await waitFor('wide Wear OS button options', `!!document.querySelector('[data-testid="wear-layout-button-size-options"]')`);
  const wideWearOptionRows = await evaluate(`(() => {
    const measure = (labelId, optionsId) => {
      const label = document.querySelector('[data-testid="' + labelId + '"]').getBoundingClientRect();
      const options = document.querySelector('[data-testid="' + optionsId + '"]').getBoundingClientRect();
      return { labelRight: label.right, labelTop: label.top, labelBottom: label.bottom, optionsLeft: options.left, optionsTop: options.top, optionsBottom: options.bottom };
    };
    return {
      shape: measure('wear-layout-button-shape-label', 'wear-layout-button-shape-options'),
      size: measure('wear-layout-button-size-label', 'wear-layout-button-size-options'),
      optional: measure('wear-layout-optional-title', 'wear-layout-optional-sync-status'),
    };
  })()`);
  assert.ok(['shape', 'size', 'optional'].every((key) =>
    wideWearOptionRows[key].labelRight <= wideWearOptionRows[key].optionsLeft + 1 &&
    wideWearOptionRows[key].labelBottom >= wideWearOptionRows[key].optionsTop &&
    wideWearOptionRows[key].labelTop <= wideWearOptionRows[key].optionsBottom),
  `Wide Wear OS labels sit beside their options (${JSON.stringify(wideWearOptionRows)})`);
  await clickTestId('settings-category-match');
  await waitFor('wide Match settings options', `!!document.querySelector('[data-testid="event-player-view-setting"]')`);
  await assertInsetDividers([
    'settings-match-divider-side',
    'settings-match-divider-player-view',
    'settings-match-divider-date',
  ], 'Wide Match option separators', 'full');
  const wideMatchBottomGap = await evaluate(`(() => {
    const lastOption = document.querySelector('[data-testid="date-format-choices"]').getBoundingClientRect();
    const divider = document.querySelector('[data-testid="settings-match-content"]').lastElementChild.getBoundingClientRect();
    return divider.top - lastOption.bottom;
  })()`);
  assert.ok(wideMatchBottomGap <= 15,
    `Wide Match content has a compact gap after its last option (${wideMatchBottomGap}px)`);
  assert.equal(await evaluate(`document.querySelector('[data-testid="event-player-view-label"]')?.textContent?.trim()?.startsWith('Event View Type')`),
    true, 'the Match setting uses the shorter Event View Type label');
  await clickTestId('settings-category-team');
  await waitFor('wide Team settings sections', `!!document.querySelector('[data-testid="restart-rule-settings"]')`);
  await assertInsetDividers([
    'settings-team-divider-restarts',
    'settings-team-divider-weights',
  ], 'Wide Team dropdown separators', 'inset');
  await clickTestId('restart-rule-settings-toggle');
  await waitFor('wide restart-rule options', `!!document.querySelector('[data-testid="restart-rule-age-options"]')`);
  const wideRestartRuleRows = await evaluate(`(() => {
    const metrics = (rowId, labelSelector, choicesId) => {
      const row = document.querySelector('[data-testid="' + rowId + '"]').getBoundingClientRect();
      const label = document.querySelector(labelSelector).getBoundingClientRect();
      const choices = document.querySelector('[data-testid="' + choicesId + '"]').getBoundingClientRect();
      return { row: { left: row.left, right: row.right }, label: { left: label.left, right: label.right, top: label.top, bottom: label.bottom }, choices: { left: choices.left, right: choices.right, top: choices.top, bottom: choices.bottom } };
    };
    return {
      club: metrics('restart-rule-club-row', '[data-testid="restart-rule-club-label"]', 'restart-rule-club-options'),
      ages: metrics('restart-rule-age-row', '[data-testid="restart-rule-age-label"]', 'restart-rule-age-options'),
    };
  })()`);
  assert.ok(['club', 'ages'].every((key) =>
    wideRestartRuleRows[key].label.right <= wideRestartRuleRows[key].choices.left + 1 &&
    wideRestartRuleRows[key].label.left >= wideRestartRuleRows[key].row.left &&
    wideRestartRuleRows[key].choices.right <= wideRestartRuleRows[key].row.right + 1 &&
    wideRestartRuleRows[key].label.bottom >= wideRestartRuleRows[key].choices.top &&
    wideRestartRuleRows[key].label.top <= wideRestartRuleRows[key].choices.bottom),
  `Wide Club and Age Levels labels sit beside their choices (${JSON.stringify(wideRestartRuleRows)})`);
  await clickTestId('tactical-weight-settings-toggle');
  await waitFor('wide age profile options', `!!document.querySelector('[data-testid="age-profile-exports"]')`);
  const teamLabelRows = await evaluate(`(() => {
    const measure = (labelId, optionsId) => {
      const label = document.querySelector('[data-testid="' + labelId + '"]').getBoundingClientRect();
      const options = document.querySelector('[data-testid="' + optionsId + '"]').getBoundingClientRect();
      return { labelRight: label.right, optionsLeft: options.left, labelTop: label.top, labelBottom: label.bottom, optionsTop: options.top, optionsBottom: options.bottom };
    };
    return {
      scoring: measure('scoring-profile-label', 'scoring-profile-actions'),
      ageProfiles: measure('age-profile-heading', 'age-profile-rows'),
    };
  })()`);
  assert.ok(['scoring', 'ageProfiles'].every((key) =>
    teamLabelRows[key].labelRight <= teamLabelRows[key].optionsLeft + 1 &&
    teamLabelRows[key].labelBottom >= teamLabelRows[key].optionsTop &&
    teamLabelRows[key].labelTop <= teamLabelRows[key].optionsBottom),
  `Wide Team labels sit beside their options (${JSON.stringify(teamLabelRows)})`);
  const ageProfileDividerIds = await evaluate(
    `Array.from(document.querySelectorAll('[data-testid^="age-profile-divider-"]')).map((divider) => divider.getAttribute('data-testid'))`,
  );
  await assertInsetDividers([
    'age-profile-exports-divider',
    ...ageProfileDividerIds,
  ], 'Wide age-level profile separators', 'full');
  await clickTestId('settings-category-data');
  await waitFor('Data transfer sections', `!!document.querySelector('[data-testid="transfer-section-watch-import"]')`);
  await assertInsetDividers([
    'transfer-section-divider-watch-roster',
    'transfer-section-divider-roster-matches',
    'transfer-section-divider-matches-stats',
    'transfer-section-divider-stats-seasons',
    'transfer-section-divider-seasons-backup',
  ], 'Data section separators', 'full');
  await waitFor('wide Data section actions', `!!document.querySelector('[data-testid="export-roster-csv"]') &&
    !!document.querySelector('[data-testid="import-roster-csv"]')`);
  const wideDataSectionLayout = await evaluate(`(() => {
    const label = document.querySelector('[data-testid="transfer-section-roster-csv-label"]').getBoundingClientRect();
    const section = document.querySelector('[data-testid="transfer-section-roster-csv"]').getBoundingClientRect();
    const options = document.querySelector('[data-testid="transfer-section-roster-csv-content"]').getBoundingClientRect();
    const buttons = [...document.querySelectorAll('[data-testid="transfer-section-roster-csv-content"] [data-testid^="export-"], [data-testid="transfer-section-roster-csv-content"] [data-testid^="import-"]')]
      .map((element) => element.getBoundingClientRect());
    return {
      sectionLeft: section.left,
      sectionRight: section.right,
      labelRight: label.right,
      labelTop: label.top,
      labelBottom: label.bottom,
      optionsTop: options.top,
      optionsLeft: options.left,
      optionsRight: options.right,
      buttonCount: buttons.length,
      buttonTops: buttons.map((rect) => Math.round(rect.top)),
    };
  })()`);
  assert.ok(wideDataSectionLayout.labelRight <= wideDataSectionLayout.optionsLeft + 1 &&
    wideDataSectionLayout.labelBottom >= wideDataSectionLayout.optionsTop &&
    wideDataSectionLayout.labelTop <= wideDataSectionLayout.optionsTop + 44 &&
    wideDataSectionLayout.optionsRight >= wideDataSectionLayout.sectionRight - 1 &&
    wideDataSectionLayout.buttonCount === 2 &&
    wideDataSectionLayout.buttonTops[0] === wideDataSectionLayout.buttonTops[1],
  `Wide Data section keeps its label beside visible actions (${JSON.stringify(wideDataSectionLayout)})`);

  await cdp('Page.navigate', { url: `${origin}/roster` });
  await waitFor('wide Roster defaults to selected-player details',
    `!!document.querySelector('[data-testid="roster-details-layout"]') && !!document.querySelector('[data-testid^="roster-player-details-"]')`);
  assert.ok(await evaluate(`document.querySelector('[data-testid="roster-details-layout"]') !== null`),
    'wide Roster uses its details layout by default');

  await cdp('Page.navigate', { url: `${origin}/stats` });
  await waitFor('wide Stats controls', `!!document.querySelector('[data-testid="stats-menu-report"]')`);
  const statsWideBounds = await evaluate(`(() => {
    const report = document.querySelector('[data-testid="stats-menu-report"]').getBoundingClientRect();
    const filters = document.querySelector('[data-testid="stats-menu-filters"]').getBoundingClientRect();
    return {
      viewport: window.innerWidth,
      reportBottom: report.bottom,
      filtersTop: filters.top,
      filtersRight: filters.right,
      reportWidth: report.width,
      filtersWidth: filters.width,
    };
  })()`);
  assert.ok(statsWideBounds.reportBottom <= statsWideBounds.filtersTop &&
    statsWideBounds.filtersRight <= statsWideBounds.viewport &&
    Math.abs(statsWideBounds.reportWidth - 44) <= 1 &&
    Math.abs(statsWideBounds.filtersWidth - 44) <= 1,
  `wide Stats menu icons fit the current window (${JSON.stringify(statsWideBounds)})`);
  const statsCollapsedRail = await evaluate(`({
    width: document.querySelector('[data-testid="stats-control-rail"]').getBoundingClientRect().width,
    mainLeft: document.querySelector('[data-testid="stats-report-main"]').getBoundingClientRect().left,
    hasPaneToggle: !!document.querySelector('[data-testid="stats-control-pane-toggle"]'),
  })`);
  assert.ok(statsCollapsedRail.width >= 43 && statsCollapsedRail.width <= 45 &&
    !statsCollapsedRail.hasPaneToggle,
  `wide Stats starts with a compact icon rail and no separate pane handle (${JSON.stringify(statsCollapsedRail)})`);
  await clickTestId('stats-menu-report');
  await waitFor('wide Stats selects its Report menu',
    `document.querySelector('[data-testid="stats-menu-report"]')?.getAttribute('aria-expanded') === 'true'`);
  await waitFor('wide Stats expands its Report menu',
    `document.querySelector('[data-testid="stats-control-rail"]')?.getBoundingClientRect().width > 200`);
  const statsExpandedRail = await evaluate(`({
    width: document.querySelector('[data-testid="stats-control-rail"]').getBoundingClientRect().width,
    mainLeft: document.querySelector('[data-testid="stats-report-main"]').getBoundingClientRect().left,
  })`);
  assert.ok(statsExpandedRail.width > statsCollapsedRail.width + 150 &&
    statsExpandedRail.mainLeft > statsCollapsedRail.mainLeft + 150,
  `wide Stats moves its report right while Report opens (${JSON.stringify(statsExpandedRail)})`);
  await clickTestId('stats-menu-report');
  await waitFor('wide Stats collapses Report back to the icon rail',
    `document.querySelector('[data-testid="stats-menu-report"]')?.getAttribute('aria-expanded') === 'false' &&
      document.querySelector('[data-testid="stats-control-rail"]')?.getBoundingClientRect().width <= 48 &&
      document.querySelector('[data-testid="stats-report-main"]').getBoundingClientRect().left < ${statsExpandedRail.mainLeft - 150}`);
  assert.equal(
    await evaluate(`!!document.querySelector('[data-testid="stats-menu-report-selection-mark"]')`),
    true,
    'Collapsed Stats keeps the last-opened menu marked',
  );

  await cdp('Page.navigate', { url: `${origin}/teams` });
  await waitFor('wide Teams page', `!!document.querySelector('[data-testid="team-overview-empty"]')`);
  const teamsWideBounds = await evaluate(`(() => {
    const page = document.querySelector('[data-testid="screen-header"]')?.parentElement;
    const empty = document.querySelector('[data-testid="team-overview-empty"]').getBoundingClientRect();
    return { viewport: window.innerWidth, pageWidth: page?.getBoundingClientRect().width, emptyRight: empty.right };
  })()`);
  assert.ok(teamsWideBounds.pageWidth <= teamsWideBounds.viewport &&
    teamsWideBounds.emptyRight <= teamsWideBounds.viewport,
  `wide Teams content fits the active window (${JSON.stringify(teamsWideBounds)})`);

  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 360, height: 800, deviceScaleFactor: 1, mobile: true,
  });
  await cdp('Page.navigate', { url: `${origin}/` });
  await waitFor('portrait Lineup workspace', `!!document.querySelector('[data-testid="lineup-adaptive-workspace"]')`);
  const lineupPortraitDirection = await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="lineup-adaptive-workspace"]')).flexDirection`,
  );
  assert.equal(lineupPortraitDirection, 'column',
    'the existing narrow-phone Lineup stays in its portrait stack');

  await cdp('Page.navigate', { url: `${origin}/settings` });
  await waitFor('phone-width Settings categories', `!!document.querySelector('[data-testid="settings-category-theme"]')`);
  const phoneSettingsOptionRow = await evaluate(`(() => {
    const label = document.querySelector('[data-testid="button-shape-label"]').getBoundingClientRect();
    const choices = document.querySelector('[data-testid="button-shape-choices"]').getBoundingClientRect();
    return { labelBottom: label.bottom, choicesTop: choices.top };
  })()`);
  assert.ok(phoneSettingsOptionRow.labelBottom <= phoneSettingsOptionRow.choicesTop + 1,
    `phone Settings keeps option labels above their choices (${JSON.stringify(phoneSettingsOptionRow)})`);
  if (process.env.PC_RESPONSIVE_ONLY === '1') return;
  const phoneSettingsCategories = await evaluate(`(() => {
    const row = document.querySelector('[data-testid="settings-categories"]');
    const last = document.querySelector('[data-testid="settings-category-data"]').getBoundingClientRect();
    return {
      lastRight: last.right,
      lastTop: last.top,
      firstTop: document.querySelector('[data-testid="settings-category-theme"]').getBoundingClientRect().top,
      viewport: window.innerWidth,
      scrollWidth: row.scrollWidth,
      clientWidth: row.clientWidth,
    };
  })()`);
  // Categories wrap onto more rows, so the last one stays on screen without a
  // sideways scroll.
  assert.ok(phoneSettingsCategories.lastRight <= phoneSettingsCategories.viewport - 16 &&
    phoneSettingsCategories.scrollWidth <= phoneSettingsCategories.clientWidth + 1 &&
    phoneSettingsCategories.lastTop > phoneSettingsCategories.firstTop,
  `phone Settings wraps the categories so every category stays on screen (${JSON.stringify(phoneSettingsCategories)})`);
  const standardCategoryHeight = await evaluate(`document.querySelector('[data-testid="settings-category-theme"]').getBoundingClientRect().height`);
  await clickTestId('settings-category-layout');
  await clickTestId('button-spacing-spacious');
  await waitFor('Spacious button size is applied', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).buttonSpacing === 'spacious'`);
  const spaciousCategoryHeight = await evaluate(`document.querySelector('[data-testid="settings-category-theme"]').getBoundingClientRect().height`);
  assert.ok(spaciousCategoryHeight > standardCategoryHeight,
    `the global Button size setting still changes toolbar button height (${standardCategoryHeight}px → ${spaciousCategoryHeight}px)`);
  testData.buttonSpacing = 'spacious';
  const spaciousSeedScript = await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(testData))});`,
  });
  await cdp('Page.navigate', { url: `${origin}/stats` });
  await waitFor('Stats controls at Spacious button size', `!!document.querySelector('[data-testid="stats-menu-report"]')`);
  const spaciousStatsSectionGap = await evaluate(`(() => {
    const rail = document.querySelector('[data-testid="stats-control-rail"]')?.getBoundingClientRect();
    const report = document.querySelector('[data-testid="stats-report-main"]')?.getBoundingClientRect();
    return rail && report
      ? Math.round(report.top - rail.bottom)
      : null;
  })()`);
  assert.equal(spaciousStatsSectionGap, 12,
    `Stats keeps the shared 12px section gap at Spacious button size (${spaciousStatsSectionGap}px)`);
  const spaciousStatsAndContextHeights = await evaluate(`({
    context: document.querySelector('[data-testid="team-context-switcher-bar"]').getBoundingClientRect().height,
    menus: ['report', 'filters'].map((id) =>
      document.querySelector('[data-testid="stats-menu-' + id + '"]').getBoundingClientRect().height
    ),
  })`);
  assert.ok(spaciousStatsAndContextHeights.menus.every((height) => height === spaciousStatsAndContextHeights.context),
    `Stats menu controls stay matched to the Team/Season dropdown at Spacious size (${JSON.stringify(spaciousStatsAndContextHeights)})`);
  assert.ok(spaciousStatsAndContextHeights.context > contextSelectorHeight,
    `Stats controls grow with the global Button size setting (${contextSelectorHeight}px → ${spaciousStatsAndContextHeights.context}px)`);
  await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: spaciousSeedScript.identifier });
  testData.buttonSpacing = 'standard';
  await cdp('Page.navigate', { url: `${origin}/settings` });
  await waitFor('Settings after checking Stats Spacious size', `!!document.querySelector('[data-testid="settings-category-layout"]')`);
  await clickTestId('settings-category-layout');
  await clickTestId('button-spacing-standard');
  await waitFor('Standard button size is restored', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).buttonSpacing === 'standard'`);
  await cdp('Page.navigate', { url: `${origin}/` });
  await waitFor('Lineup header Add action after restoring Standard size',
    `!!document.querySelector('[data-testid="add-lineup"]')`);
  const lineupAddActionLayout = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="add-lineup"]');
    const style = button ? getComputedStyle(button) : null;
    return style ? {
      height: Math.round(button.getBoundingClientRect().height),
      paddingLeft: style.paddingLeft,
      gap: style.gap,
    } : null;
  })()`);
  await cdp('Page.navigate', { url: `${origin}/teams` });
  await waitFor('Teams page shows its hierarchy selector', `!!document.querySelector('[data-testid="team-context-switcher"]') &&
    !!document.querySelector('[data-testid="screen-context-row"]')`);
  await waitFor('the Teams empty state', `!!document.querySelector('[data-testid="team-overview-empty"]')`);
  const teamsHeaderContextGap = await evaluate(`(() => {
    const header = document.querySelector('[data-testid="screen-header"]')?.getBoundingClientRect();
    const context = document.querySelector('[data-testid="screen-context-row"]')?.getBoundingClientRect();
    return header && context ? context.top - header.bottom : null;
  })()`);
  assert.ok(Math.abs(teamsHeaderContextGap - 9) < 1,
    `Teams uses the tighter 9px header-to-context spacing (${teamsHeaderContextGap}px)`);
  const teamsSelectorStyle = await evaluate(`(() => {
    const selector = document.querySelector('[data-testid="team-context-switcher-bar"]');
    return {
      selectorHeight: selector.getBoundingClientRect().height,
      selectorRadius: getComputedStyle(selector).borderRadius,
    };
  })()`);
  assert.equal(teamsSelectorStyle.selectorHeight, topMenuHeight,
    'the Teams selector keeps the same height as the shared top menus');
  assert.ok(teamsSelectorStyle.selectorRadius,
    'the Teams selector retains its standard rounded control shape');
  const teamAddActionLayout = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="add-team"]');
    const style = button ? getComputedStyle(button) : null;
    return style ? {
      height: Math.round(button.getBoundingClientRect().height),
      paddingLeft: style.paddingLeft,
      gap: style.gap,
    } : null;
  })()`);
  assert.deepEqual(teamAddActionLayout, lineupAddActionLayout,
    'Add team and Add lineup share the same header action spacing and height');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="team-context-stats"]')`), false,
    'the Teams selector only shows its Stats shortcut when a team is selected');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="teams-menu-team"]')`), false,
    'duplicate Club & Season menu is removed because the top selector owns navigation');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="team-settings-container"]')`),
    false, 'team-specific settings are not shown until a team is selected and opened');
  assert.equal(await evaluate(`document.querySelector('[data-testid="team-overview-empty"]')?.innerText.includes('Add or select a team above')`),
    true, 'the empty state points coaches to the top selector or Add team action');
  await clickTestId('add-team');
  await waitFor('the season menu opens the create team and season form',
    `!!document.querySelector('[data-testid="season-roster-club"]')`);
  const clubFieldWidths = await evaluate(`(() => {
    const name = document.querySelector('[data-testid="season-roster-club"]').getBoundingClientRect();
    const code = document.querySelector('[data-testid="season-roster-club-code"]').getBoundingClientRect();
    return { name: name.width, code: code.width, ratio: name.width / (name.width + code.width) };
  })()`);
  assert.ok(clubFieldWidths.ratio >= 0.68,
    `Club name gets most of the row, leaving a compact code field: ${JSON.stringify(clubFieldWidths)}`);
  const clubFieldIdleBorder = await evaluate(`(() => {
    const input = document.querySelector('[data-testid="season-roster-club"]');
    const rect = input.getBoundingClientRect();
    return {
      border: getComputedStyle(input).borderColor,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
  })()`);
  await cdp('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: clubFieldIdleBorder.x,
    y: clubFieldIdleBorder.y,
    button: 'left',
    clickCount: 1,
  });
  await cdp('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: clubFieldIdleBorder.x,
    y: clubFieldIdleBorder.y,
    button: 'left',
    clickCount: 1,
  });
  await waitFor('focused club field receives the app accent',
    `getComputedStyle(document.querySelector('[data-testid="season-roster-club"]')).borderColor !== ${JSON.stringify(clubFieldIdleBorder.border)}`);
  const focusedClubField = await evaluate(`(() => {
    const input = document.querySelector('[data-testid="season-roster-club"]');
    const style = getComputedStyle(input);
    const rect = input.getBoundingClientRect();
    return {
      focusedBorder: style.borderColor,
      outlineWidth: style.outlineWidth,
      left: rect.left,
      right: rect.right,
      viewportWidth: window.innerWidth,
    };
  })()`);
  assert.equal(focusedClubField.outlineWidth, '0px',
    'focused text fields do not add an external browser outline');
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-testid="season-roster-club"]')).outlineStyle`),
    'none', 'focused text fields suppress the browser-generated white focus ring');
  assert.ok(focusedClubField.left >= 0 && focusedClubField.right <= focusedClubField.viewportWidth,
    `the focused text field stays within the viewport (${JSON.stringify(focusedClubField)})`);
  await cdp('Page.navigate', { url: `${origin}/gameday` });
  await waitFor('the Game Day screen after menu picker checks', `!!document.querySelector('[data-testid="gameday-new-match"]')`);

  await clickTestId('gameday-match-picker');
  await waitFor('the shared Match step and its options',
    `!!document.querySelector('[data-testid="team-context-step-match"]') &&
      !!document.querySelector('[data-testid="gameday-match-match-browser-test"]')`);
  assert.equal(await evaluate(`(() => {
    const match = document.querySelector('[data-testid="team-context-step-match"]');
    return match?.getAttribute('aria-label')?.includes('Browser Test FC') &&
      document.querySelectorAll('[data-testid^="team-context-step-marker-"]').length === 4 &&
      document.querySelectorAll('[data-testid^="team-context-step-connector-"]').length === 3;
  })()`), true,
  'the Match picker shows the selected match as the final connected step');
  const selectedMatchPalette = await evaluate(`(() => {
    const option = document.querySelector('[data-testid="gameday-match-match-browser-test"]');
    const style = option ? getComputedStyle(option) : null;
    return style ? { background: style.backgroundColor, border: style.borderColor } : null;
  })()`);
  assert.deepEqual(selectedLineupPalette, selectedMatchPalette,
    'selected saved-lineup and Match picker options use the same fill and outline colors');
  await clickTestId('manage-match');
  await waitFor('match detail controls', `!!document.querySelector('[data-testid="gameday-side-home"]')`);
  await clickTestId('gameday-opponent-details-toggle');
  await waitFor('opponent formation and roster grouped together', `!!document.querySelector('[data-testid="opponent-roster-input"]') &&
    !!document.querySelector('[data-testid^="opponent-formation-"]')`);
  await clickTestId('gameday-opponent-details-toggle');
  const matchManagerLayout = await evaluate(`(() => {
    const date = document.querySelector('[data-testid="gameday-date-column"]').getBoundingClientRect();
    const time = document.querySelector('[data-testid="gameday-time-column"]').getBoundingClientRect();
    const home = document.querySelector('[data-testid="gameday-side-home"]').getBoundingClientRect();
    const away = document.querySelector('[data-testid="gameday-side-away"]').getBoundingClientRect();
    return {
      timeDateRatio: time.width / date.width,
      homeWidth: home.width,
      awayWidth: away.width,
      sameRow: Math.abs(home.top - away.top) < 1,
    };
  })()`);
  assert.ok(matchManagerLayout.timeDateRatio >= 0.88 && matchManagerLayout.timeDateRatio <= 0.90,
    `Date and Time should use a 53/47 split: ${JSON.stringify(matchManagerLayout)}`);
  assert.ok(matchManagerLayout.homeWidth >= 120 && matchManagerLayout.awayWidth >= 120 &&
    matchManagerLayout.sameRow,
  `Home and Away should fit side by side without wrapping: ${JSON.stringify(matchManagerLayout)}`);
  await clickTestId('gameday-side-away');
  await waitFor('away side and away kit defaults', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return match.teamSide === 'away' && match.kitChoice === 'away';
  })()`);
  await clickTestId('gameday-side-home');
  await waitFor('home side and home kit defaults', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return match.teamSide === 'home' && match.kitChoice === 'home';
  })()`);
  await clickTestId('gameday-opponents');
  await clickTestId('opponent-add');
  await waitFor('optional Maps address search action', `!!document.querySelector('[data-testid="opponent-venue-find-map"]')`);
  await setInput('opponent-name-input', 'Northland United');
  await setInput('opponent-abbreviation-input', 'NUSC');
  await setInput('opponent-venue-input', 'Northland Sports Park');
  await setInput('opponent-maps-input', 'https://maps.app.goo.gl/northland');
  await clickTestId('opponent-save');
  await waitFor('the new opponent to save and be selected', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const match = data.matches.find((item) => item.id === 'match-browser-test');
    return data.opponents?.length === 1 && match.opponentId === data.opponents[0].id;
  })()`);
  await clickTestId('gameday-side-away');
  await waitFor('the away venue and map link to autofill', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const match = data.matches.find((item) => item.id === 'match-browser-test');
    return match.teamSide === 'away' &&
      match.kitChoice === 'away' &&
      match.location === 'Northland Sports Park' &&
      match.locationMapsUrl === 'https://maps.app.goo.gl/northland';
  })()`);
  await clickTestId('gameday-side-home');
  await waitFor('the home venue to replace the opponent venue', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return match.teamSide === 'home' && match.location === '' && match.locationMapsUrl === '';
  })()`);
  await setInput('gameday-time', '6:15 PM');
  await waitFor('manual kickoff time entry', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return match.time === '6:15 PM';
  })()`);
  await clickTestId('gameday-time-picker');
  await waitFor('the native browser time input', `!!document.querySelector('input[type="time"]')`);
  await evaluate(`(() => {
    const input = document.querySelector('input[type="time"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, '17:30');
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await waitFor('the selected kickoff time to save', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return match.time === '5:30 PM';
  })()`);
  await clickTestId('gameday-match-details-done');

  await clickTestId('gameday-pregame-kickoff');
  await waitForVisibleTestId('gameday-date', 'the kickoff summary opens editable match details');
  await waitForVisibleTestId('gameday-time', 'the kickoff summary expands the kickoff time field');
  await clickTestId('gameday-match-details-done');

  await clickTestId('gameday-menu-lineup');
  await waitFor('opening Lineup shows its status without opening the picker', `(() => {
    const status = document.querySelector('[data-testid="gameday-starting-lineup-toggle"]')?.innerText ?? '';
    const warning = document.querySelector('[data-testid="gameday-required-lineup"]')?.innerText ?? '';
    return !!document.querySelector('[data-testid="gameday-pregame-readiness"]') &&
      !!document.querySelector('[data-testid="gameday-pregame-goalkeeper"]') &&
      !!document.querySelector('[data-testid="gameday-pregame-format"]') &&
      status.includes('Not applied') &&
      warning.includes('Apply the current lineup or choose a saved lineup') &&
      !!document.querySelector('[data-testid="gameday-fix-required-lineup"]') &&
      !document.querySelector('[data-testid="gameday-starting-lineup-picker"]');
  })()`);
  const scheduledLineupDividerMetrics = await evaluate(`(() => {
    const divider = document.querySelector('[data-testid="gameday-lineup-divider-starting"]');
    const selector = document.querySelector('[data-testid="gameday-starting-lineup-toggle"]');
    return { width: divider.getBoundingClientRect().width,
      parent: selector.getBoundingClientRect().width, height: divider.getBoundingClientRect().height };
  })()`);
  assert.ok(scheduledLineupDividerMetrics.width < scheduledLineupDividerMetrics.parent * 0.8 &&
    scheduledLineupDividerMetrics.height <= 1,
  `Match Lineup uses a short, thin divider between availability and kickoff lineup (${JSON.stringify(scheduledLineupDividerMetrics)})`);
  await clickTestId('gameday-clock-action');
  await waitFor('kickoff is blocked until a match lineup is applied', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return match.status === 'scheduled' &&
      match.clockStartedAt === null &&
      !!document.querySelector('[data-testid="gameday-starting-lineup-picker"]');
  })()`);
  await clickAccessibleLabel('Close starting lineup picker');

  await clickTestId('gameday-menu-display');
  await waitFor('the selected menu expands beside its icon',
    `(() => {
      const wide = getComputedStyle(document.querySelector('[data-testid="gameday-menu-workspace"]')).flexDirection === 'row';
      return document.querySelector('[data-testid="gameday-menu-display"]')?.getAttribute('aria-expanded') === 'true' &&
        (wide
          ? !!document.querySelector('[data-testid="gameday-menu-display-expanded"]') &&
            !!document.querySelector('[data-testid="gameday-menu-options"]') &&
            document.querySelector('[data-testid="gameday-menu-panel"]')?.getBoundingClientRect().width > 80
          : !!document.querySelector('[data-testid="gameday-menu-panel"]'));
    })()`);
  await waitFor('Display categories open directly under Display', `(() => {
    const wide = getComputedStyle(document.querySelector('[data-testid="gameday-menu-workspace"]')).flexDirection === 'row';
    const menu = document.querySelector(wide
      ? '[data-testid="gameday-menu-display-expanded"]'
      : '[data-testid="gameday-menu-display"]');
    const panel = document.querySelector(wide
      ? '[data-testid="gameday-menu-options"]'
      : '[data-testid="gameday-menu-panel"]');
    const scoreboard = document.querySelector('[data-testid="gameday-scoreboard"]');
    return !!document.querySelector('[data-testid="gameday-display-scoreboard-category"]') &&
      !!document.querySelector('[data-testid="gameday-display-track-events-category"]') &&
      !!document.querySelector('[data-testid="gameday-display-substitutions-category"]') &&
      !document.querySelector('[data-testid="gameday-scoreboard-layout-standard"]') &&
      !!menu && !!panel && !!scoreboard &&
      (wide
        ? panel.getBoundingClientRect().top >= menu.getBoundingClientRect().bottom &&
          panel.getBoundingClientRect().top - menu.getBoundingClientRect().bottom <= 2 &&
          scoreboard.getBoundingClientRect().left >= document.querySelector('[data-testid="gameday-control-rail"]').getBoundingClientRect().right + 8
        : panel.getBoundingClientRect().bottom < scoreboard.getBoundingClientRect().top);
  })()`);
  assert.deepEqual(await evaluate(`(() => {
    const wide = getComputedStyle(document.querySelector('[data-testid="gameday-menu-workspace"]')).flexDirection === 'row';
    const style = getComputedStyle(document.querySelector(wide
      ? '[data-testid="gameday-menu-options-inset"]'
      : '[data-testid="gameday-menu-panel-inset"]'));
    return [style.paddingLeft, style.paddingRight];
  })()`), ['12px', '12px'],
  'Match menu content uses the shared compact inner inset');
  await clickTestId('gameday-display-scoreboard-category');
  await clickTestId('gameday-display-track-events-category');
  await clickTestId('gameday-display-substitutions-category');
  await waitFor('Display categories expand independently', `(() => {
    const expanded = ['scoreboard', 'track-events', 'substitutions'].map((category) =>
      document.querySelector('[data-testid="gameday-display-' + category + '-category"]')?.getAttribute('aria-expanded'));
    const scoreboard = document.querySelector('[data-testid="gameday-display-scoreboard"]');
    const trackEvents = document.querySelector('[data-testid="gameday-display-track-events"]');
    const substitutions = document.querySelector('[data-testid="gameday-display-substitutions"]');
    return expanded.every((value) => value === 'true') &&
      !!scoreboard?.querySelector('[data-testid="gameday-scoreboard-layout-standard"]') &&
      !!trackEvents?.querySelector('[data-testid="gameday-event-header-hide"]') &&
      !!substitutions?.querySelector('[data-testid="gameday-display-plan-by-minute-show"]');
  })()`);
  await waitFor('Display settings are grouped by what they change', `(() => {
    const scoreboard = document.querySelector('[data-testid="gameday-display-scoreboard"]');
    const trackEvents = document.querySelector('[data-testid="gameday-display-track-events"]');
    return !!scoreboard?.querySelector('[data-testid="gameday-scoreboard-layout-standard"]') &&
      !!scoreboard?.querySelector('[data-testid="gameday-scoreboard-period-toggle"]') &&
      !!scoreboard?.querySelector('[data-testid="gameday-display-scoreboard-heading"]') &&
      !!trackEvents?.querySelector('[data-testid="gameday-event-header-hide"]') &&
      !!trackEvents?.querySelector('[data-testid="gameday-event-labels-left"]') &&
      !!trackEvents?.querySelector('[data-testid="gameday-display-track-events-heading"]');
  })()`);
  assert.equal(await evaluate(`Math.round(document.querySelector('[data-testid="gameday-scoreboard-layout-standard"]').getBoundingClientRect().height)`),
    32, 'Match Display choices follow the standard button-spacing preference');
  await waitFor('Display category titles share the disclosure style', `(() => {
    const headings = [
      'gameday-display-scoreboard-heading',
      'gameday-display-track-events-heading',
      'gameday-display-substitutions-heading',
    ].map((id) => document.querySelector('[data-testid="' + id + '"]'));
    if (headings.some((heading) => !heading)) return false;
    const headingStyles = headings.map((heading) => getComputedStyle(heading));
    const first = headingStyles[0];
    return headingStyles.every((style) =>
      style.fontSize === first.fontSize &&
      style.fontWeight === first.fontWeight &&
      style.textAlign === 'left' &&
      style.color === first.color &&
      style.backgroundColor === 'rgba(0, 0, 0, 0)') &&
      parseInt(first.fontWeight, 10) >= 700;
  })()`);
  await waitFor('Display subsection dividers are shorter than the outer menu divider', `(() => {
    const sectionWidth = document.querySelector('[data-testid="gameday-display-scoreboard"]')?.getBoundingClientRect().width ?? 0;
    const dividerWidths = [
      'gameday-display-divider-track-events',
      'gameday-display-divider-substitutions',
    ].map((id) => document.querySelector('[data-testid="' + id + '"]')?.getBoundingClientRect().width ?? 0);
    return sectionWidth > 0 && dividerWidths.every((width) => width > 0 && width < sectionWidth * 0.8);
  })()`);
  await waitFor('Match Display uses category separators without extra lines between options', `(() => {
    const internalDividerIds = [
      'gameday-display-scoreboard-divider-labels',
      'gameday-display-scoreboard-divider-side',
      'gameday-display-scoreboard-divider-period',
      'gameday-display-scoreboard-divider-counters',
      'gameday-display-track-events-divider-other',
      'gameday-display-track-events-divider-alignment',
    ];
    return internalDividerIds.every((id) => !document.querySelector('[data-testid="' + id + '"]'));
  })()`);
  await waitFor('Display choices fill their rows evenly', `(() => {
    const widths = (ids) => ids.map((id) =>
      document.querySelector('[data-testid="' + id + '"]')?.getBoundingClientRect().width ?? 0);
    const even = (values) => values.length > 1 &&
      Math.max(...values) - Math.min(...values) < 2;
    const layouts = widths([
      'gameday-scoreboard-layout-scores-up',
      'gameday-scoreboard-layout-standard',
      'gameday-scoreboard-layout-compact',
    ]);
    const counters = widths([
      'gameday-scoreboard-stat-shots',
      'gameday-scoreboard-stat-saves',
      'gameday-scoreboard-stat-turnoversLost',
    ]);
    const periodChoices = widths([
      'gameday-scoreboard-period-toggle',
      'gameday-scoreboard-period-none',
    ]);
    const headerChoices = widths(['gameday-event-header-show', 'gameday-event-header-hide']);
    const alignmentChoices = widths(['gameday-event-labels-center', 'gameday-event-labels-left']);
    const period = document.querySelector('[data-testid="gameday-scoreboard-period-toggle"]');
    const layoutButton = document.querySelector('[data-testid="gameday-scoreboard-layout-scores-up"]');
    return even(layouts) && even(counters) && even(periodChoices) && even(headerChoices) && even(alignmentChoices) &&
      !!period && !!layoutButton &&
      Math.abs(period.getBoundingClientRect().height - layoutButton.getBoundingClientRect().height) < 2;
  })()`);
  await waitFor('event heading and centered team labels default on', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return data.showEventTrackingHeader === true &&
      data.centerEventTeamLabels === true &&
      data.otherEventsHeaderMode === 'left' &&
      !!document.querySelector('[data-testid="gameday-track-events-heading"]') &&
      getComputedStyle(document.querySelector('[data-testid="gameday-other-events-heading"]')).textAlign === 'left' &&
      getComputedStyle(document.querySelector('[data-testid="gameday-event-team-label-us"]')).textAlign === 'center';
  })()`);
  await clickTestId('gameday-event-header-hide');
  await clickTestId('gameday-event-labels-left');
  await waitFor('event heading can be hidden and team labels aligned left', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return data.showEventTrackingHeader === false &&
      data.centerEventTeamLabels === false &&
      !document.querySelector('[data-testid="gameday-track-events-heading"]') &&
      !document.querySelector('[data-testid="gameday-other-events-heading"]') &&
      getComputedStyle(document.querySelector('[data-testid="gameday-event-team-label-us"]')).textAlign === 'left';
  })()`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 915, height: 412, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('hidden event headings stay hidden in landscape', `(() =>
    !document.querySelector('[data-testid="gameday-track-events-heading"]') &&
    !document.querySelector('[data-testid="gameday-other-events-heading"]') &&
    !!document.querySelector('[data-testid="gameday-landscape-columns"]')
  )()`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 400, height: 720, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('the phone Game Day layout returns after the landscape event check',
    `window.innerWidth <= 400 &&
      !document.querySelector('[data-testid="gameday-landscape-columns"]')`);
  await clickTestId('gameday-event-header-show');
  await clickTestId('gameday-event-labels-center');
  await clickTestId('gameday-other-events-heading-center');
  await waitFor('Other Events heading can be centered', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const heading = document.querySelector('[data-testid="gameday-other-events-heading"]');
    return data.otherEventsHeaderMode === 'center' &&
      !!heading &&
      getComputedStyle(heading).textAlign === 'center';
  })()`);
  await clickTestId('gameday-other-events-heading-hide');
  await waitFor('Other Events heading can be hidden', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return data.otherEventsHeaderMode === 'hidden' &&
      !document.querySelector('[data-testid="gameday-other-events-heading"]');
  })()`);
  await clickTestId('gameday-other-events-heading-left');
  await waitFor('Other Events heading can be restored left-aligned', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const heading = document.querySelector('[data-testid="gameday-other-events-heading"]');
    return data.otherEventsHeaderMode === 'left' &&
      !!heading &&
      getComputedStyle(heading).textAlign === 'left';
  })()`);
  await waitFor('period label is off by default', `!document.querySelector('[data-testid="gameday-scoreboard-period"]')`);
  await clickTestId('gameday-scoreboard-period-toggle');
  await waitFor('period label can be enabled', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return data.scoreboardShowPeriod === true &&
      !!document.querySelector('[data-testid="gameday-scoreboard-period"]');
  })()`);
  await clickTestId('gameday-scoreboard-period-none');
  await clickTestId('gameday-scoreboard-layout-scores-up');
  await waitFor('scores-up view hides the period label while keeping the clock and scores', `(() => {
    const scoreboard = document.querySelector('[data-testid="gameday-scoreboard"]');
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return data.scoreboardLayout === 'scores-up' &&
      !!scoreboard?.querySelector('[data-testid="gameday-match-time"]') &&
      !!scoreboard?.querySelector('[data-testid="gameday-clock-action"]') &&
      data.scoreboardShowPeriod === false &&
      !/\\b(Half|Quarter)\\b/.test(scoreboard?.innerText ?? '');
  })()`);
  await clickTestId('gameday-scoreboard-period-toggle');
  await waitFor('period label stays plain text in the scores-up view', `(() => {
    const label = document.querySelector('[data-testid="gameday-scoreboard-period"]');
    if (!label) return false;
    const style = getComputedStyle(label);
    return /^(Half|Quarter) 1$/.test(label.innerText.trim()) &&
      label.getAttribute('role') !== 'button' &&
      Number.parseFloat(style.borderTopWidth) === 0 &&
      style.backgroundColor === 'rgba(0, 0, 0, 0)';
  })()`);
  await clickTestId('gameday-scoreboard-period-none');
  await clickTestId('gameday-scoreboard-layout-standard');
  await waitFor('Large retains the clock and scores', `(() => {
    const scoreboard = document.querySelector('[data-testid="gameday-scoreboard"]');
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const largeOption = document.querySelector('[data-testid="gameday-scoreboard-layout-standard"]');
    return data.scoreboardLayout === 'standard' &&
      largeOption?.innerText.includes('Large') &&
      !!scoreboard?.querySelector('[data-testid="gameday-match-time"]') &&
      !/\\b(Half|Quarter)\\b/.test(scoreboard?.innerText ?? '');
  })()`);
  await waitFor('no optional scoreboard counters by default', `!document.querySelector('[data-testid="gameday-scoreboard-quick-stats"]')`);
  await clickTestId('gameday-scoreboard-stat-shots');
  await waitFor('optional shots counter and saved preference', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const rows = document.querySelector('[data-testid="gameday-scoreboard-quick-stats"]')?.children;
    return !!rows?.length && rows[0].children.length === 3 &&
      data.scoreboardQuickStats?.includes('shots');
  })()`);
  await clickTestId('gameday-scoreboard-stat-shots');
  await waitFor('shots counter hidden when deselected', `(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return !document.querySelector('[data-testid="gameday-scoreboard-quick-stats"]') &&
      data.scoreboardQuickStats?.length === 0;
  })()`);
  await clickTestId('gameday-menu-lineup');
  await waitFor('Lineup opens directly into the unified match lineup section', `(() => {
    const panel = document.querySelector('[data-testid="gameday-menu-panel"]');
    const section = panel?.querySelector('[data-testid="gameday-lineup-section"]');
    return !!section?.querySelector('[data-testid="gameday-starting-lineup-toggle"]') &&
      !!panel?.querySelector('[data-testid="gameday-starting-lineup-toggle"]') &&
      !!panel?.querySelector('[data-testid="gameday-set-lineup"]') &&
      !panel?.querySelector('[data-testid="gameday-starting-lineup-options"]') &&
      !document.querySelector('[data-testid="gameday-starting-lineup-picker"]') &&
      !section?.querySelector('[data-testid="gameday-lineup-minutes-toggle"]') &&
      !panel?.querySelector('[data-testid="gameday-starter-slot-st"]') &&
      !panel?.querySelector('[data-testid="gameday-lineup-toggle"]') &&
      !panel?.querySelector('[data-testid="gameday-start-game"]') &&
      !!document.querySelector('[data-testid="gameday-clock-toggle"]') &&
      !document.querySelector('[data-testid="gameday-lineup-details-toggle"]');
  })()`);
  await waitFor('the expanded Matches pane finishes settling',
    `document.querySelector('[data-testid="gameday-control-rail"]')?.getBoundingClientRect().width > 200`);
  const expandedMatchRailDetails = await evaluate(`(() => {
    const rail = document.querySelector('[data-testid="gameday-control-rail"]');
    const menu = document.querySelector('[data-testid="gameday-menu-lineup"]');
    return {
      width: rail?.getBoundingClientRect().width ?? null,
      styleWidth: rail ? getComputedStyle(rail).width : null,
      menuExpanded: menu?.getAttribute('aria-expanded') ?? null,
    };
  })()`);
  assert.ok(expandedMatchRailDetails.width > 200,
    `the expanded Matches pane has its full width (${JSON.stringify(expandedMatchRailDetails)})`);
  const lineupExpandedStyles = await evaluate(`(() => {
    const read = (testId) => {
      const node = document.querySelector('[data-testid="' + testId + '"]');
      const style = node ? getComputedStyle(node) : null;
      return style ? { background: style.backgroundColor, border: style.borderTopColor } : null;
    };
    return {
      menu: read('gameday-menu-lineup'),
      startingLineup: read('gameday-starting-lineup-toggle'),
      eventButton: read('gameday-us-shot'),
      unavailable: read('gameday-unavailable-player-starter'),
    };
  })()`);
  const lineupMenuSelectionStyles = await evaluate(`(() => {
    const read = (testId) => {
      const node = document.querySelector('[data-testid="' + testId + '"]');
      return node ? getComputedStyle(node).borderTopColor : null;
    };
    return {
      lineup: read('gameday-menu-lineup'),
      events: read('gameday-menu-events'),
    };
  })()`);
  assert.ok(lineupMenuSelectionStyles.lineup &&
    lineupMenuSelectionStyles.lineup !== lineupMenuSelectionStyles.events,
  `The selected Lineup dropdown must keep its outlined selected state, got ${JSON.stringify(lineupMenuSelectionStyles)}`);
  assert.ok(lineupExpandedStyles.menu &&
    lineupExpandedStyles.eventButton &&
    lineupExpandedStyles.menu.background === lineupExpandedStyles.eventButton.background &&
    lineupExpandedStyles.unavailable?.background === lineupExpandedStyles.eventButton.background &&
    lineupExpandedStyles.startingLineup?.background === lineupExpandedStyles.eventButton.background,
  `Lineup controls should use the shared nested palette and event-button fill, got ${JSON.stringify(lineupExpandedStyles)}`);
  const lineupSectionSurface = await evaluate(`(() => {
    const section = document.querySelector('[data-testid="gameday-lineup-section"]');
    const style = section ? getComputedStyle(section) : null;
    return style ? { background: style.backgroundColor, borderWidth: style.borderWidth } : null;
  })()`);
  assert.ok(lineupSectionSurface &&
    lineupSectionSurface.background === 'rgba(0, 0, 0, 0)' &&
    lineupSectionSurface.borderWidth === '0px',
  `Expanded Lineup content should not add a second card layer (${JSON.stringify(lineupSectionSurface)})`);
  const unavailableHeights = await evaluate(`(() => {
    const unavailable = document.querySelector('[data-testid^="gameday-unavailable-player-"]');
    const reference = document.querySelector('[data-testid="gameday-starting-lineup-toggle"]');
    return {
      unavailable: unavailable?.getBoundingClientRect().height ?? null,
      reference: reference?.getBoundingClientRect().height ?? null,
    };
  })()`);
  assert.ok(unavailableHeights.unavailable >= 30 &&
    Math.abs(unavailableHeights.unavailable - unavailableHeights.reference) <= 4,
  `Unavailable player control should match the shared button scale, got ${JSON.stringify(unavailableHeights)}`);
  const startingLineupPickerViewport = await evaluate(`({ width: window.innerWidth, height: window.innerHeight })`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 360, height: 780, deviceScaleFactor: 1, mobile: true,
  });
  await clickTestId('gameday-menu-lineup');
  await waitFor('narrow Lineup menu closes without opening the picker', `!document.querySelector('[data-testid="gameday-menu-panel"]') &&
    !document.querySelector('[data-testid="gameday-starting-lineup-picker"]')`);
  await clickTestId('gameday-menu-lineup');
  await waitFor('narrow Lineup menu expands without opening the picker', `!!document.querySelector('[data-testid="gameday-lineup-section"]') &&
    !!document.querySelector('[data-testid="gameday-starting-lineup-toggle"]') &&
    !document.querySelector('[data-testid="gameday-starting-lineup-picker"]')`);
  await clickTestId('gameday-starting-lineup-toggle');
  await waitFor('the starting-lineup row opens a separate lineup picker', `!!document.querySelector('[data-testid="gameday-starting-lineup-picker"]') &&
    !!document.querySelector('[data-testid="gameday-starting-lineup-options"]') &&
    !!document.querySelector('[data-testid="gameday-starting-lineup-option-saved-lineup-browser-test"]')`);
  const startingLineupPickerLayout = await evaluate(`(() => {
    const sheet = document.querySelector('[data-testid="gameday-starting-lineup-picker"]').getBoundingClientRect();
    const rows = [...document.querySelectorAll('[data-testid^="gameday-starting-lineup-option-"]')]
      .map((element) => element.getBoundingClientRect());
    return {
      leftInset: sheet.left,
      rightInset: window.innerWidth - sheet.right,
      rowGap: rows.length > 1 ? rows[1].top - rows[0].bottom : null,
      rowHeights: rows.map((row) => row.height),
    };
  })()`);
  assert.ok(startingLineupPickerLayout.leftInset >= 12 &&
    startingLineupPickerLayout.rightInset >= 12 &&
    (startingLineupPickerLayout.rowGap === null || startingLineupPickerLayout.rowGap >= 7) &&
    startingLineupPickerLayout.rowHeights.every((height) => height >= 40),
  `the starting-lineup picker fits the screen and separates usable-height choices (${JSON.stringify(startingLineupPickerLayout)})`);
  await clickTestId('gameday-starting-lineup-option-saved-lineup-browser-test');
  await waitFor('the selected saved lineup is stored for this match', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    const status = document.querySelector('[data-testid="gameday-pregame-status"]')?.innerText ?? '';
    return !document.querySelector('[data-testid="gameday-starting-lineup-picker"]') &&
      match.lineupPlans?.some((plan) => plan.timing === 'start' && plan.name === 'Browser Starting Lineup') &&
      match.starterAssignments?.st === 'starter' &&
      document.querySelector('[data-testid="gameday-starting-lineup-toggle"]')?.innerText.includes('Set for kickoff') &&
      (status.includes('Lineup applied') || status.includes('Ready to start')) &&
      !!document.querySelector('[data-testid="gameday-pregame-lineup"]') &&
      !document.querySelector('[data-testid="gameday-required-lineup"]');
  })()`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: startingLineupPickerViewport.width,
    height: startingLineupPickerViewport.height,
    deviceScaleFactor: 1,
    mobile: true,
  });
  await clickTestId('gameday-assign-captains');
  await waitFor('the captain picker opens with the pitch and bench', `!!document.querySelector('[data-testid="gameday-captain-picker"]') &&
    !!document.querySelector('[data-testid="gameday-captain-slot-st"]') &&
    !!document.querySelector('[data-testid="gameday-captain-bench-captain-a"]')`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 820, height: 500, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('the captain picker uses a fitted split layout in landscape', `(() => {
    const sheet = document.querySelector('[data-testid="gameday-captain-picker"]')?.getBoundingClientRect();
    const pitch = document.querySelector('[data-testid="gameday-captain-formation"]')?.getBoundingClientRect();
    const scroll = document.querySelector('[data-testid="gameday-captain-scroll"]')?.getBoundingClientRect();
    return !!sheet && !!pitch && sheet.width <= window.innerWidth && sheet.height <= window.innerHeight &&
      pitch.left >= sheet.left && pitch.right <= sheet.right && pitch.top >= sheet.top && pitch.top < sheet.bottom &&
      !!scroll && scroll.height > 0;
  })()`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 400, height: 720, deviceScaleFactor: 1, mobile: true,
  });
  await clickTestId('gameday-captain-slot-st');
  await clickTestId('gameday-captain-bench-captain-a');
  await clickTestId('gameday-captain-bench-captain-b');
  await waitFor('three captains can be selected from starters and the bench', `(() => {
    const count = document.querySelector('[data-testid="gameday-captain-draft-count"]');
    const fourthChoice = document.querySelector('[data-testid="gameday-captain-bench-bench"]');
    return count?.innerText === '3/3' &&
      fourthChoice?.getAttribute('aria-disabled') === 'true';
  })()`);
  await clickTestId('gameday-captain-save');
  await waitFor('captain assignments save to the match and appear on the button', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return JSON.stringify(match.captainPlayerIds) === JSON.stringify(['starter', 'captain-a', 'captain-b']) &&
      document.querySelector('[data-testid="gameday-captain-count"]')?.innerText === '3/3' &&
      document.querySelector('[data-testid="gameday-captain-summary"]')?.innerText.includes('Captain A');
  })()`);
  await clickTestId('gameday-assign-captains');
  await clickTestId('gameday-captain-slot-st');
  await clickTestId('gameday-captain-cancel');
  await waitFor('Cancel discards captain-picker changes', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return JSON.stringify(match.captainPlayerIds) === JSON.stringify(['starter', 'captain-a', 'captain-b']) &&
      !document.querySelector('[data-testid="gameday-captain-picker"]');
  })()`);
  await clickTestId('gameday-unavailable-player-captain-a');
  await waitFor('an unavailable captain is flagged on the assignment button', `document.querySelector('[data-testid="gameday-captain-summary"]')?.innerText.includes('Review needed')`);
  await clickTestId('gameday-clock-action');
  await waitFor('kickoff explains when an assigned captain is unavailable', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return match.status === 'scheduled' &&
      document.querySelector('[data-testid="gameday-lineup-section"]')?.innerText.includes('available match roster');
  })()`);
  await clickTestId('gameday-assign-captains');
  await clickTestId('gameday-captain-stale-captain-a');
  await clickTestId('gameday-captain-save');
  await waitFor('the unavailable captain can be removed before kickoff', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return JSON.stringify(match.captainPlayerIds) === JSON.stringify(['starter', 'captain-b']) &&
      !document.querySelector('[data-testid="gameday-captain-stale-list"]');
  })()`);
  await clickTestId('gameday-unavailable-player-captain-a');
  const subsButtonBounds = await evaluate(`(() => {
    const rect = document.querySelector('[data-testid="gameday-plan-sub-quick"]')?.getBoundingClientRect();
    return rect ? {
      left: rect.left, width: rect.width, height: rect.height,
      viewportWidth: window.innerWidth,
    } : null;
  })()`);
  assert.ok(subsButtonBounds && !await evaluate(`!!document.querySelector('[data-testid="gameday-plan-sub-toggle"]')`) &&
    subsButtonBounds.width >= subsButtonBounds.viewportWidth * 0.8 &&
    subsButtonBounds.height <= 40,
  `With minute planning hidden, Quick Sub should be a full-width direct action: ${JSON.stringify(subsButtonBounds)}`);
  await clickTestId('gameday-plan-sub-quick');
  await waitFor('the direct Quick Sub action opens the substitution picker', `!!document.querySelector('[aria-label="Close substitution form"]')`);
  await clickAccessibleLabel('Close substitution form');
  await waitFor('the direct Quick Sub picker closes', `!document.querySelector('[aria-label="Close substitution form"]')`);
  await clickTestId('gameday-menu-display');
  await clickTestId('gameday-display-substitutions-category');
  await clickTestId('gameday-display-plan-by-minute-show');
  await waitFor('Plan by minute display preference saves', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).showMinuteSubstitutionPlanning === true`);
  await clickTestId('gameday-menu-lineup');
  await waitFor('Plan by minute enables the expandable Subs control', `!!document.querySelector('[data-testid="gameday-plan-sub-toggle"]') &&
    !document.querySelector('[data-testid="gameday-plan-sub-quick"]')`);
  await clickTestId('gameday-plan-sub-toggle');
  await waitFor('Plan by minute appears inside expanded Subs', `!!document.querySelector('[data-testid="gameday-plan-sub-schedule-toggle"]')`);
  assert.equal(
    await evaluate(`getComputedStyle(document.querySelector('[data-testid="gameday-plan-sub-panel"]')).borderTopWidth`),
    '0px',
    'expanded Subs content should not have a top border bar',
  );
  const expandedSubsStyles = await evaluate(`(() => {
    const read = (testId) => {
      const node = document.querySelector('[data-testid="' + testId + '"]');
      const style = node ? getComputedStyle(node) : null;
      return style ? { background: style.backgroundColor, border: style.borderTopColor } : null;
    };
    return { menu: read('gameday-menu-lineup'), subs: read('gameday-plan-sub-toggle') };
  })()`);
  assert.ok(expandedSubsStyles.menu &&
    expandedSubsStyles.menu.background === expandedSubsStyles.subs?.background &&
    expandedSubsStyles.menu.border === expandedSubsStyles.subs?.border,
  `Expanded Subs dropdown should share the top-menu highlight, got ${JSON.stringify(expandedSubsStyles)}`);
  const expandedSubsButtonBounds = await evaluate(`(() => {
    const rect = document.querySelector('[data-testid="gameday-plan-sub-toggle"]')?.getBoundingClientRect();
    return rect ? { width: rect.width, height: rect.height } : null;
  })()`);
  assert.ok(expandedSubsButtonBounds &&
    Math.abs(expandedSubsButtonBounds.width - subsButtonBounds.width) <= 2 &&
    Math.abs(expandedSubsButtonBounds.height - subsButtonBounds.height) <= 2,
  `Subs button should keep the same size when expanded, got collapsed=${JSON.stringify(subsButtonBounds)}, expanded=${JSON.stringify(expandedSubsButtonBounds)}`);
  await clickTestId('gameday-plan-sub-schedule-toggle');
  const expandedScheduleStyles = await evaluate(`(() => {
    const read = (testId) => {
      const node = document.querySelector('[data-testid="' + testId + '"]');
      const style = node ? getComputedStyle(node) : null;
      return style ? { background: style.backgroundColor, border: style.borderTopColor } : null;
    };
    return { menu: read('gameday-menu-lineup'), schedule: read('gameday-plan-sub-schedule-toggle') };
  })()`);
  assert.ok(expandedScheduleStyles.menu &&
    expandedScheduleStyles.menu.background === expandedScheduleStyles.schedule?.background &&
    expandedScheduleStyles.menu.border === expandedScheduleStyles.schedule?.border,
  `Expanded schedule dropdown should share the top-menu highlight, got ${JSON.stringify(expandedScheduleStyles)}`);
  await clickTestId('gameday-plan-sub-off-picker');
  const expandedPlayerPickerStyles = await evaluate(`(() => {
    const read = (testId) => {
      const node = document.querySelector('[data-testid="' + testId + '"]');
      const style = node ? getComputedStyle(node) : null;
      return style ? { background: style.backgroundColor, border: style.borderTopColor } : null;
    };
    return {
      menu: read('gameday-menu-lineup'),
      player: read('gameday-plan-sub-off-picker'),
      eventButton: read('gameday-us-shot'),
    };
  })()`);
  assert.ok(expandedPlayerPickerStyles.menu && expandedPlayerPickerStyles.eventButton &&
    expandedPlayerPickerStyles.eventButton.background === expandedPlayerPickerStyles.player?.background &&
    expandedPlayerPickerStyles.menu.border === expandedPlayerPickerStyles.player?.border,
  `Player selectors should use the event-button fill and keep their selected outline, got ${JSON.stringify(expandedPlayerPickerStyles)}`);
  await clickTestId('gameday-plan-sub-off-player-starter');
  await clickTestId('gameday-plan-sub-on-picker');
  await clickTestId('gameday-plan-sub-on-player-bench');
  await setInput('gameday-plan-sub-minute', '10');
  await clickTestId('gameday-plan-sub-save');
  await waitFor('a timed substitution plan is saved', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return match.substitutionPlans?.length === 1 &&
      match.substitutionPlans[0].playerOffId === 'starter' &&
      match.substitutionPlans[0].playerOnId === 'bench' &&
      match.substitutionPlans[0].minute === 10;
  })()`);
  const plannedSubstitutionId = await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .matches.find((item) => item.id === 'match-browser-test').substitutionPlans[0].id`);
  await clickTestId('gameday-plan-sub-toggle');
  await clickTestId('gameday-menu-display');
  await clickTestId('gameday-display-substitutions-category');
  await clickTestId('gameday-display-plan-by-minute-hide');
  await waitFor('hiding Plan by minute preserves the existing scheduled substitution', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).showMinuteSubstitutionPlanning === false &&
    JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0].substitutionPlans.length === 1`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="gameday-plan-sub-quick"]') &&
    !document.querySelector('[data-testid="gameday-plan-sub-toggle"]') &&
    !!document.querySelector('[data-testid="gameday-plan-sub-pending"]') &&
    !!document.querySelector('[data-testid="gameday-plan-sub-row-${plannedSubstitutionId}"]')`), true,
  'when minute planning is off, Quick Sub is direct while existing plans remain visible');
  await clickTestId(`gameday-plan-sub-remove-${plannedSubstitutionId}`);
  await waitFor('a hidden minute plan remains removable', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .matches[0].substitutionPlans.length === 0`);
  await clickTestId('gameday-menu-events');
  await waitFor('Events opens the event log while tracking actions remain visible', `(() => {
    const panel = document.querySelector('[data-testid="gameday-menu-panel"]');
    const log = panel?.querySelector('[data-testid="gameday-event-log"]');
    return !!log?.querySelector('[data-testid="gameday-event-log-list"]') &&
      !log?.querySelector('[data-testid="gameday-event-log-toggle"]') &&
      !!document.querySelector('[data-testid="gameday-us-shot"]') &&
      !!document.querySelector('[data-testid="gameday-them-shot"]') &&
      !panel?.querySelector('[data-testid="gameday-event-controls-menu"]') &&
      !document.querySelector('[data-testid="gameday-menu-match"]');
  })()`);
  await waitFor('clock action is integrated with the match time', `!!document.querySelector('[data-testid="gameday-clock-action"]') &&
    !!document.querySelector('[data-testid="gameday-match-time"]') &&
    !document.querySelector('[data-testid="gameday-period-format-halves"]')`);

  await clickTestId('gameday-menu-lineup');
  await clickButtonText('Unavailable');
  await clickTestId('gameday-menu-events');
  await clickTestId('gameday-clock-action');
  await waitFor('the running first half', `document.querySelector('[data-testid="gameday-clock-status"]')?.innerText.includes('LIVE')`);
  await waitFor('captains are visible in the live match context', `document.querySelector('[data-testid="gameday-match-captains-summary"]')?.innerText.includes('Starter') &&
    document.querySelector('[data-testid="gameday-match-captains-summary"]')?.innerText.includes('Captain B')`);
  if (process.env.CAPTAIN_TEST_ONLY) {
    console.log('PASS: captain selection, three-captain limit, stale-assignment recovery, kickoff validation, and live match visibility.');
    return;
  }
  await assertDisplayedMatchClockAdvances();
  await clickTestId('gameday-clock-action');
  await waitFor('the stop button pauses the clock immediately', `document.querySelector('[data-testid="gameday-clock-status"]')?.innerText.includes('CLOCK STOPPED')`);
  await clickTestId('gameday-clock-reason-injury');
  await clickTestId('gameday-clock-action');
  await waitFor('the play button resumes the clock', `document.querySelector('[data-testid="gameday-clock-status"]')?.innerText.includes('LIVE')`);

  await clickTestId('gameday-them-good-save');
  await clickAccessibleLabel('Add opponent event');
  await waitFor('an opponent save requires its paired shot entry', `!!document.querySelector('[data-testid="event-player-starter"]')`);
  await clickAccessibleLabel('Close event form');
  await waitFor('canceling the paired shot does not leave an orphan save', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    return !match.opponentEvents.some((event) => event.type === 'good-save') &&
      !match.actions.some((action) => action.type === 'shot');
  })()`);
  await clickTestId('gameday-them-good-save');
  await clickAccessibleLabel('Add opponent event');
  await waitFor('the shooter picker for a paired save', `!!document.querySelector('[data-testid="event-player-starter"]')`);
  await clickTestId('event-player-starter');
  await clickTestId('match-action-add');
  const savedShotPair = await waitFor('save and on-target shot commit together', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches
      .find((item) => item.id === 'match-browser-test');
    const save = match.opponentEvents.find((event) => event.type === 'good-save');
    const shot = match.actions.find((action) => action.type === 'shot');
    return save && shot && shot.onTarget === true && save.recordedAt === shot.recordedAt
      ? { saveId: save.id, shotId: shot.id, recordedAt: save.recordedAt }
      : false;
  })()`);
  assert.ok(await evaluate(`(() => {
    const iconMarkup = (selector) => document.querySelector(selector)?.querySelector('svg')?.innerHTML ?? null;
    return iconMarkup('[data-testid="gameday-them-good-save"]') ===
        iconMarkup('[data-testid="gameday-event-opponent:${savedShotPair.saveId}"]') &&
      iconMarkup('[data-testid="gameday-us-shot"]') ===
        iconMarkup('[data-testid="gameday-event-action:${savedShotPair.shotId}"]');
  })()`), 'event-log icons reuse the matching Save and Shot button icons');

  const recordFoul = async ({ side, category, infraction, description }) => {
    const startedAt = Date.now();
    const previousFoulCount = await evaluate(`(() => {
      const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
      const match = saved.matches.find((item) => item.id === saved.activeMatchId);
      return ${JSON.stringify(side)} === 'us'
        ? match.actions.filter((event) => event.type === 'foul').length
        : match.opponentEvents.filter((event) => event.type === 'foul').length;
    })()`);
    await evaluate(`(() => {
      window.__foulEntryTimestamps = [];
      if (!window.__originalToISOString) {
        window.__originalToISOString = Date.prototype.toISOString;
        Date.prototype.toISOString = function() {
          const value = window.__originalToISOString.call(this);
          window.__foulEntryTimestamps.push(value);
          return value;
        };
      }
    })()`);
    await clickTestId('gameday-add-foul');
    await clickTestId(`gameday-action-team-${side}`);
    if (side === 'us') {
      if (infraction === 'other') {
        await clickChoiceOption('event-choice-', 'infraction', 'other');
        if (description) await setInput('event-other-description', description);
        await clickTestId('event-choice-foul-card-toggle');
      } else {
        await clickChoiceOption('event-choice-', 'infraction', infraction);
      }
      await clickChoiceOption('event-choice-', 'foul-card', 'none');
      await clickChoiceOption('event-choice-', 'fouled-player', 'Opponent Striker');
      await clickChoiceOption('event-choice-', 'restart-awarded', 'direct-free-kick');
      await clickChoiceOption('event-choice-', 'restart-taker', 'Opponent Keeper');
      await clickTestId('event-player-starter');
      await clickTestId('match-action-add');
    } else {
      if (infraction === 'other') {
        await clickChoiceOption('opponent-', 'infraction', 'other');
        if (description) await setInput('opponent-other-description', description);
        await clickTestId('opponent-foul-card-toggle');
      } else {
        await clickChoiceOption('opponent-', 'infraction', infraction);
      }
      await clickChoiceOption('opponent-', 'foul-card', 'none');
      await waitFor('formation picker for the fouled player', `!!document.querySelector('[data-testid="opponent-fouled-player-formation-picker"]')`);
      await clickChoiceOption('opponent-', 'fouled-player', 'starter');
      await clickChoiceOption('opponent-', 'restart-awarded', 'direct-free-kick');
      await waitFor('formation picker for the restart taker', `!!document.querySelector('[data-testid="opponent-restart-taker-formation-picker"]')`);
      await clickTestId('opponent-foul-picker-bench-toggle');
      await clickChoiceOption('opponent-', 'restart-taker', 'bench');
      await clickAccessibleLabel('Add opponent event');
    }

    const storedEvent = await waitFor('the foul details saved to the match', `(() => {
      const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
      const match = saved.matches.find((item) => item.id === saved.activeMatchId);
      const events = ${JSON.stringify(side)} === 'us'
        ? match.actions.filter((event) => event.type === 'foul')
        : match.opponentEvents.filter((event) => event.type === 'foul');
      return events.length > ${previousFoulCount} ? events[events.length - 1] : false;
    })()`);
    assert.equal(storedEvent.infractionType, infraction,
      `${side} foul stores the exact ${infraction} infraction ID`);
    assert.equal(storedEvent.restartType, 'direct-free-kick');
    if (side === 'us') {
      assert.equal(storedEvent.playerName, 'Starter');
      assert.equal(storedEvent.fouledPlayerName, 'Opponent Striker');
      assert.equal(storedEvent.restartTakerName, 'Opponent Keeper');
    } else {
      assert.equal(storedEvent.fouledPlayerName, 'Starter');
      assert.equal(storedEvent.restartTakerName, 'Bench');
      assert.equal(storedEvent.minute, 0, 'submenu selection keeps the original match-clock minute');
    }
    if (description) assert.ok(storedEvent.notes.includes(description), 'the custom Other description is stored as event detail');
    const recordedAt = Date.parse(storedEvent.recordedAt);
    assert.ok(recordedAt >= startedAt - 1000 && recordedAt <= Date.now() + 1000,
      'the event timestamp stays within the initial foul-entry interaction');
    const capturedAt = await evaluate('window.__foulEntryTimestamps[0] ?? null');
    assert.ok(capturedAt, 'the initial foul tap captures a clock timestamp');
    assert.equal(storedEvent.recordedAt, capturedAt,
      'submenu selections preserve the timestamp captured when the foul was first tapped');
    return storedEvent;
  };

  await recordFoul({ side: 'us', category: 'physical', infraction: 'trip' });
  await recordFoul({ side: 'them', category: 'keeper', infraction: 'goalkeeper-back-pass' });
  await recordFoul({ side: 'us', category: 'other', infraction: 'other', description: 'Late shoulder check' });
  await recordFoul({ side: 'them', category: 'other', infraction: 'other', description: 'Repeated dissent' });
  const undoableFoul = await recordFoul({ side: 'us', category: 'technical', infraction: 'offside' });

  await waitFor('event entries show without a second Event Log tap',
    `!!document.querySelector('[data-testid="gameday-event-log-list"]')`);
  const eventLogText = await getPageText();
  assert.match(eventLogText, /Late shoulder check/, 'custom Other descriptions appear in the event log');
  assert.match(eventLogText, /Repeated dissent/, 'opponent custom Other descriptions appear in the event log');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1024, height: 768, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('the live feed shows the three newest events with the latest first', `(() => {
    const rows = [...document.querySelectorAll('[data-testid^="gameday-recent-item-"]')];
    return rows.length === 3 &&
      rows[0].getAttribute('data-testid') === 'gameday-recent-item-action:${undoableFoul.id}' &&
      !!document.querySelector('[data-testid="gameday-recent-undo-action:${undoableFoul.id}"]');
  })()`);
  const recentFeedLayout = await evaluate(`(() => {
    const quickSub = document.querySelector('[data-testid="gameday-plan-sub-quick"]').getBoundingClientRect();
    const feed = document.querySelector('[data-testid="gameday-recent-events"]').getBoundingClientRect();
    return { quickSubBottom: quickSub.bottom, feedTop: feed.top, feedBottom: feed.bottom };
  })()`);
  assert.ok(recentFeedLayout.feedTop >= recentFeedLayout.quickSubBottom &&
    recentFeedLayout.feedBottom > recentFeedLayout.feedTop,
  `the recent event feed follows Quick Sub in the wide workspace (${JSON.stringify(recentFeedLayout)})`);
  await clickTestId(`gameday-recent-undo-action:${undoableFoul.id}`);
  await waitFor('one-tap undo removes the selected event from the match', `(() => {
    const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const match = saved.matches.find((item) => item.id === saved.activeMatchId);
    return !match.actions.some((event) => event.id === '${undoableFoul.id}') &&
      !!document.querySelector('[data-testid="gameday-event-log-list"]');
  })()`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 400, height: 720, deviceScaleFactor: 1, mobile: true,
  });
  if (process.env.PC_RECENT_EVENTS_ONLY === '1') {
    console.log('PASS: wide Matches recent event feed, ordering, placement, and one-tap undo.');
    return;
  }

  await waitFor('the phone Game Day menu layout returns after the viewport change',
    `window.innerWidth <= 400 && !document.querySelector('[data-testid="gameday-menu-row-icons"]')`);
  await clickTestId('gameday-menu-lineup');
  await waitFor('the in-progress lineup panel shows direct actions', `!!document.querySelector('[data-testid="gameday-live-lineup-actions"]') &&
    !!document.querySelector('[data-testid="gameday-manage-saved-lineups"]') &&
    !!document.querySelector('[data-testid="gameday-use-saved-lineup"]') &&
    !document.querySelector('[data-testid="gameday-live-lineup-tools-toggle"]')`);
  let pageText = await getPageText();
  assert.doesNotMatch(pageText, /Lineup & Minutes/, 'the top-level Lineup menu does not repeat a nested heading');
  assert.match(pageText, /Current lineup/,
    'the live lineup shows a direct current-lineup heading');
  assert.match(pageText, /players on field/,
    'the live lineup shows its on-field player count');
  assert.doesNotMatch(pageText, /Unavailable ·/, 'an unavailable player is absent from the visible match lineup');
  await clickTestId('gameday-use-saved-lineup');
  await clickTestId('substitution-saved-lineup-saved-lineup-browser-test');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="match-lineup-history-pitch"]')`), true,
    'saved lineups can be previewed from the in-progress Match screen without applying them');
  assert.match(await getPageText(), /Queue/, 'a saved lineup must be queued before it can change the live match');
  await clickAccessibleLabel('Close substitution form');
  await waitFor('saved-lineup preview closes', `!document.querySelector('[aria-label="Close substitution form"]')`);

  await clickTestId('gameday-menu-events');
  await clickTestId('gameday-us-goal');
  await waitFor('the goal player picker', `!!document.querySelector('[data-testid="goal-modal-close"]')`);
  pageText = await getPageText();
  assert.match(pageText, /Starter/, 'the event picker includes an available field player');
  assert.match(pageText, /Bench/, 'the event picker includes an available substitute');
  assert.doesNotMatch(pageText, /Unavailable/, 'unavailable players are excluded from the event picker');
  await clickTestId('goal-modal-close');

  await clickTestId('gameday-edit-clock');
  await waitFor('the match clock editor', `!!document.querySelector('[data-testid="gameday-clock-minutes"]')`);
  await setInput('gameday-clock-minutes', '35');
  await setInput('gameday-clock-seconds', '00');
  await waitFor('clock editor suggests halftime at the team period boundary', `!!document.querySelector('[data-testid="gameday-clock-period-halftime"]') &&
    document.querySelector('[data-testid="gameday-clock-use-suggested-period"]')?.innerText.includes('Half time')`);
  await clickTestId('gameday-clock-use-suggested-period');
  await clickTestId('gameday-clock-save');
  await waitFor('manual time edit applies the suggested halftime period', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0].status === 'halftime'`);
  await clickTestId('gameday-menu-lineup');
  await waitFor('halftime', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0].status === 'halftime'`);
  assert.doesNotMatch(await getPageText(), /Start second half/i, 'the period restart is handled by the clock control');

  assert.equal(
    await evaluate(`(() => {
      const section = document.querySelector('[data-testid="gameday-lineup-section"]');
      const menuPanel = document.querySelector('[data-testid="gameday-menu-panel"]');
      const controls = document.querySelector('[data-testid="gameday-match-controls"]');
      const events = document.querySelector('[data-testid="gameday-event-tracking"]');
      const subs = document.querySelector('[data-testid="gameday-plan-sub-toggle"]');
      const subPanel = document.querySelector('[data-testid="gameday-plan-sub-panel"]');
      const quick = document.querySelector('[data-testid="gameday-plan-sub-quick"]');
      const queueAction = subs ?? quick;
      return !subs && !!quick && !subPanel &&
        !section?.contains(quick) && !menuPanel?.contains(quick) &&
        !!events && !!queueAction &&
        (controls.compareDocumentPosition(events) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
        (events.compareDocumentPosition(queueAction) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0 &&
        !!controls?.querySelector('[data-testid="gameday-next-period"]') &&
        !!controls?.querySelector('[data-testid="gameday-clock-toggle"]') &&
        !!section?.querySelector('[data-testid="gameday-manage-saved-lineups"]') &&
        !!section?.querySelector('[data-testid="gameday-use-saved-lineup"]');
    })()`),
    true,
    'clock and event controls stay together, with the complete substitution area below them',
  );
  await clickTestId('gameday-plan-sub-quick');
  await waitFor('the substitution picker', `!!document.querySelector('[data-testid="sub-out-starter"]')`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="sub-in-unavailable"]')`), false,
    'unavailable players are excluded from the substitution bench');
  await clickTestId('sub-out-starter');
  await clickTestId('sub-in-bench');
  await clickTestId('sub-out-fieldmate');
  await clickTestId('sub-out-bench');
  await clickTestId('match-substitution-save');
  await waitFor('the substitution and position swap are queued together for separate approval', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0];
    return match.lineupEditPlans?.length === 1 &&
      match.lineupEditPlans[0].edits.length === 2 &&
      match.lineupEditPlans[0].edits[0].kind === 'substitution' &&
      match.lineupEditPlans[0].edits[1].kind === 'position-swap' &&
      match.lineupEditPlans[0].edits.every((edit) => edit.id && edit.appliedAt === null) &&
      !match.lineupEditPlans[0].appliedAt;
  })()`);
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0].substitutions.length`), 0,
    'queueing the mixed batch does not change the live lineup before approval');
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0].lineupChanges.length`), 0,
    'queueing the mixed batch does not record the position swap before approval');
  const queuedEditIds = await evaluate(`JSON.stringify(JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0].lineupEditPlans[0].edits.map((edit) => edit.id))`);
  const [queuedSubId, queuedSwapId] = JSON.parse(queuedEditIds);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="gameday-lineup-edit-apply-${queuedSubId}"]') && !!document.querySelector('[data-testid="gameday-lineup-edit-apply-${queuedSwapId}"]')`), true,
    'each queued substitution and position swap has its own approval action');
  const queuedChangeActions = await evaluate(`(() => {
    const approve = document.querySelector('[data-testid="gameday-lineup-edit-apply-${queuedSubId}"]');
    const decline = document.querySelector('[data-testid="gameday-lineup-edit-remove-${queuedSubId}"]');
    return {
      approveLabel: approve?.getAttribute('aria-label') ?? null,
      declineLabel: decline?.getAttribute('aria-label') ?? null,
      approveHasNoActionText: !/approve|apply/i.test(approve?.innerText ?? ''),
      declineHasNoActionText: !/decline|remove/i.test(decline?.innerText ?? ''),
    };
  })()`);
  assert.deepEqual(queuedChangeActions, {
    approveLabel: 'Approve and apply Starter off · Bench on',
    declineLabel: 'Decline Starter off · Bench on',
    approveHasNoActionText: true,
    declineHasNoActionText: true,
  }, `queued changes should use icon-only approve and decline controls, got ${JSON.stringify(queuedChangeActions)}`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 915, height: 412, deviceScaleFactor: 1, mobile: true,
  });
  // An open Lineup menu takes 320px of the landscape row, which leaves too
  // little room for the two-column check. Wait for the landscape layout, then
  // close the menu and wait for the workspace to widen.
  await waitFor('the landscape Game Day layout is drawn',
    `window.innerWidth === 915 && !!document.querySelector('[data-testid="gameday-landscape-columns"]')`);
  if (await evaluate(`document.querySelector('[data-testid="gameday-menu-lineup"]')?.getAttribute('aria-expanded') === 'true'`)) {
    await clickTestId('gameday-menu-lineup');
    await waitFor('the Lineup menu closes before the landscape check',
      `document.querySelector('[data-testid="gameday-menu-lineup"]')?.getAttribute('aria-expanded') === 'false' &&
        document.querySelector('[data-testid="gameday-adaptive-workspace"]')?.getBoundingClientRect().width > 700`);
  } else {
    await waitFor('the landscape workspace is wide without the Lineup menu',
      `document.querySelector('[data-testid="gameday-adaptive-workspace"]')?.getBoundingClientRect().width > 700`);
  }
  await waitFor('queued substitution rows become two columns', `(() => {
    const rows = ['${queuedSubId}', '${queuedSwapId}'].map((id) =>
      document.querySelector('[data-testid="gameday-lineup-edit-' + id + '"]').getBoundingClientRect()
    );
    return rows.every((row) => row.width >= 210) && Math.abs(rows[0].top - rows[1].top) < 3;
  })()`);
  const landscapeQueuedChangeBounds = await evaluate(`(() => {
    const rows = ['${queuedSubId}', '${queuedSwapId}'].map((id) =>
      document.querySelector('[data-testid="gameday-lineup-edit-' + id + '"]').getBoundingClientRect()
    );
    return {
      first: { left: rows[0].left, right: rows[0].right, top: rows[0].top, width: rows[0].width },
      second: { left: rows[1].left, right: rows[1].right, top: rows[1].top, width: rows[1].width },
    };
  })()`);
  assert.ok(landscapeQueuedChangeBounds.first.width >= 210 &&
    landscapeQueuedChangeBounds.second.width >= 210 &&
    Math.abs(landscapeQueuedChangeBounds.first.top - landscapeQueuedChangeBounds.second.top) < 3 &&
    landscapeQueuedChangeBounds.first.right <= landscapeQueuedChangeBounds.second.left,
  `landscape substitution choices use two side-by-side columns (${JSON.stringify(landscapeQueuedChangeBounds)})`);
  // Reopen the Lineup panel for the history checks that follow.
  await clickTestId('gameday-menu-lineup');
  await waitFor('the Lineup panel reopens after the column check',
    `document.querySelector('[data-testid="gameday-menu-lineup"]')?.getAttribute('aria-expanded') === 'true'`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 400, height: 720, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('the phone Game Day layout returns after the column check',
    `window.innerWidth <= 400 &&
      !document.querySelector('[data-testid="gameday-landscape-columns"]')`);
  await clickTestId(`gameday-lineup-edit-apply-${queuedSubId}`);
  await waitFor('only the approved substitution is applied', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0];
    return match.substitutions.length === 1 &&
      match.lineupChanges.length === 0 &&
      match.lineupEditPlans[0].edits[0].appliedAt !== null &&
      match.lineupEditPlans[0].edits[1].appliedAt === null &&
      match.lineupEditPlans[0].appliedAt === null;
  })()`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="gameday-lineup-edit-apply-${queuedSwapId}"]')`), true,
    'the other queued change remains available after approving one edit');
  await clickTestId(`gameday-lineup-edit-apply-${queuedSwapId}`);
  await waitFor('the separately approved position swap is recorded', `(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0];
    return match.substitutions.length === 1 &&
      match.lineupChanges.length === 1 &&
      match.lineupEditPlans[0].edits.every((edit) => edit.appliedAt) &&
      match.lineupEditPlans[0].appliedAt !== null;
  })()`);
  assert.equal(await evaluate(`(() => {
    const match = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0];
    return match.startingLineup.length > 0 && match.substitutions[0].playerOffId === 'starter' &&
      match.substitutions[0].playerOnId === 'bench' &&
      match.lineupChanges[0].players.some((entry) => entry.playerId === 'fieldmate' && entry.positionCode === 'ST') &&
      match.lineupChanges[0].players.some((entry) => entry.playerId === 'bench' && entry.positionCode === 'LW');
  })()`), true, 'the approved batch preserves its substitution and final swapped positions');
  assert.equal(await evaluate(`JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).matches[0].lineupChanges[0].name`),
    'Fieldmate ↔ Bench', 'history logs the same player names shown in the queued position-swap action');
   await waitFor('lineup history appears without nested accordions', `(() => {
     const list = document.querySelector('[data-testid="match-lineup-history-list"]');
     const snapshots = list?.querySelectorAll('[data-testid^="match-lineup-history-snapshot-"]');
     return !!snapshots?.length && !!document.querySelector('[data-testid="match-lineup-history-preview"]') &&
       !document.querySelector('[data-testid="match-lineup-history-toggle"]') &&
       !document.querySelector('[data-testid^="view-lineup-history-"]');
   })()`);
   await clickTestId('gameday-lineup-info-minutes');
   await waitFor('the saved halftime substitution and compact minutes list', `(() => {
    const list = document.querySelector('[data-testid="gameday-lineup-minutes-list"]');
    return !!list && list.innerText.includes('Bench') && list.innerText.includes('0′');
  })()`);
  pageText = await getPageText();
  assert.equal(await evaluate(`Array.from(document.querySelectorAll('[data-testid^="gameday-lineup-minute-"]'))
    .some((row) => row.innerText.includes('Starter') && row.innerText.includes('35'))`), true,
  'ending the half advances to the team age default');
  assert.equal(await evaluate(`Array.from(document.querySelectorAll('[data-testid^="gameday-lineup-minute-"]'))
    .some((row) => row.innerText.includes('Bench') && row.innerText.includes('0'))`), true,
  'the substitute has no minutes before play resumes');
  assert.doesNotMatch(pageText, /Unavailable ·/, 'the unavailable player remains absent after substitution');

  await clickTestId('gameday-clock-toggle');
  await waitFor('the running second half', `document.querySelector('[data-testid="gameday-clock-status"]')?.innerText.includes('LIVE')`);
  await clickTestId('gameday-edit-clock');
  await waitFor('the second-half clock editor', `!!document.querySelector('[data-testid="gameday-clock-minutes"]')`);
  await setInput('gameday-clock-minutes', '60');
  await setInput('gameday-clock-seconds', '00');
  await clickTestId('gameday-clock-save');
  await waitFor('the stopped second-half clock', `document.querySelector('[data-testid="gameday-clock-status"]')?.innerText.includes('CLOCK STOPPED')`);
  await clickTestId('gameday-next-period');
  await waitFor('full time', `document.querySelector('[data-testid="gameday-clock-status"]')?.innerText.includes('FINAL')`);

  pageText = await getPageText();
  assert.equal(await evaluate(`Array.from(document.querySelectorAll('[data-testid^="gameday-lineup-minute-"]'))
    .some((row) => row.innerText.includes('Starter') && row.innerText.includes('35'))`), true,
  'final displayed minutes include the starter’s first-half interval');
  assert.equal(await evaluate(`Array.from(document.querySelectorAll('[data-testid^="gameday-lineup-minute-"]'))
    .some((row) => row.innerText.includes('Bench') && row.innerText.includes('35'))`), true,
  'final displayed minutes include the substitute’s second-half interval');
  assert.doesNotMatch(pageText, /Unavailable ·/, 'the unavailable player is absent from the final lineup');

   await clickTestId('gameday-lineup-info-history');
   await waitFor('history shows a direct timeline and formation preview', `!!document.querySelector('[data-testid="match-lineup-history-list"]') &&
     !!document.querySelector('[data-testid="match-lineup-history-pitch"]') &&
     !!document.querySelector('[data-testid="match-lineup-history-markings"]')`);
   await clickTestId('match-lineup-history-snapshot-start');
   await waitFor('selecting a timeline row shows its formation without another disclosure', `document
     .querySelector('[data-testid="match-lineup-history-snapshot-start"]')?.getAttribute('aria-pressed') === 'true' &&
     !document.querySelector('[data-testid="match-lineup-history-toggle"]') &&
     !document.querySelector('[data-testid="match-lineup-history-view-list"]')`);
    assert.equal(await evaluate(`!!document.querySelector('[data-testid="match-lineup-history-selected-start"]')`), true,
      'the selected lineup-history row uses the shared circular checkmark');
    assert.equal(await evaluate(`(() => {
      const row = document.querySelector('[data-testid="match-lineup-history-snapshot-start"]');
      if (!row) return false;
      const style = getComputedStyle(row);
      return style.backgroundColor !== 'transparent' &&
        style.borderTopColor !== 'transparent' &&
        style.borderTopColor !== getComputedStyle(document.body).backgroundColor;
    })()`), true, 'the selected lineup-history row keeps a tinted fill and visible outline');

  // The store saves on a short delay, so wait for the ended status to land.
  await waitFor('the ended match status is saved', `(() => {
    const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const match = saved.matches.find((item) => item.id === saved.activeMatchId);
    return match?.status === 'ended';
  })()`);
  const savedMatch = await evaluate(`(() => {
    const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const match = saved.matches.find((item) => item.id === saved.activeMatchId);
    return {
      status: match?.status,
      substitution: match?.substitutions[0] ?? null,
      onField: match?.startingLineup.map((entry) => entry.playerId) ?? [],
    };
  })()`);
  assert.equal(savedMatch.status, 'ended');
  assert.equal(savedMatch.substitution?.playerOffId, 'starter');
  assert.equal(savedMatch.substitution?.playerOnId, 'bench');
  assert.equal(savedMatch.substitution?.minute, 35, 'the halftime substitution uses the configured half boundary');
  assert.equal(savedMatch.substitution?.elapsedSeconds, 2100);
  assert.ok(!savedMatch.onField.includes('unavailable'));

  await openSettingsFromMenu();
  await waitFor('the Settings category buttons', `!!document.querySelector('[data-testid="settings-categories"]')`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="appearance-settings"]')`),
    'Settings opens in Theme');
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="button-appearance-settings"]')`),
    'Theme includes button shape, texture, and outline settings');
  assert.equal(await evaluate(`document.querySelector('[data-testid="button-appearance-settings-toggle"]')?.getAttribute('aria-expanded')`),
    'true', 'Theme settings are expanded by default');
  assert.equal(await evaluate(`(() => {
    const style = getComputedStyle(document.querySelector('[data-testid="appearance-settings-toggle"]'));
    const corners = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius];
    return corners.every((radius) => radius === corners[0]) && parseFloat(corners[0]) >= 8;
  })()`), true, 'Color & theme header has evenly rounded corners');
  assert.equal(await evaluate(`(() => {
    const style = getComputedStyle(document.querySelector('[data-testid="button-appearance-settings-toggle"]'));
    const corners = [style.borderTopLeftRadius, style.borderTopRightRadius, style.borderBottomLeftRadius, style.borderBottomRightRadius];
    return corners.every((radius) => radius === corners[0]) && parseFloat(corners[0]) >= 8;
  })()`), true, 'Button appearance header has evenly rounded corners');
  await assertInsetDividers([
    'settings-theme-divider-color',
    'settings-theme-divider-button-appearance',
  ], 'Theme section separators');
  await assertInsetDividers([
    'settings-button-divider-texture',
    'settings-button-divider-outline',
    'settings-button-divider-preview',
  ], 'Button appearance option separators');
  await clickTestId('settings-category-layout');
  await assertInsetDividers([
    'settings-layout-divider-scale',
    'settings-layout-divider-button-size',
    'settings-layout-divider-navigation',
    'settings-layout-divider-preview',
  ], 'Layout option separators');
  await assertInsetDividers([
    'settings-layout-divider-wear',
  ], 'Layout section separator');
  await clickTestId('interface-scale-small');
  await waitFor('90% interface scale is applied', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).interfaceScale === 'small'`);
  await clickTestId('settings-category-theme');
  assert.deepEqual(await evaluate(`(() => {
    const section = getComputedStyle(document.querySelector('[data-testid="appearance-settings"]'));
    const header = getComputedStyle(document.querySelector('[data-testid="appearance-settings-toggle"]'));
    return {
      sectionRadius: section.borderTopLeftRadius,
      headerRadius: header.borderTopLeftRadius,
      headerInset: [header.marginTop, header.marginLeft],
    };
  })()`), {
    sectionRadius: '0px',
    headerRadius: '9px',
    headerInset: ['0px', '0px'],
  }, 'Theme accordion keeps its current unclipped 90% scale geometry');
  await clickTestId('settings-category-layout');
  await clickTestId('interface-scale-standard');
  await waitFor('interface scale is restored', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).interfaceScale === 'standard'`);
  await clickTestId('settings-category-theme');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="data-transfer-settings"]')`), false,
    'Data and backup controls have their own category');

  const previewBoundsBeforeBubble = await evaluate(`(() => {
    const rect = document.querySelector('[data-testid="button-appearance-preview"]').getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  })()`);
  await clickTestId('button-texture-raised');
  await waitFor('the raised gloss texture', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).buttonTexture === 'raised'`);
  const raisedPreview = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="button-appearance-preview"]');
    const gloss = button.querySelector('[data-testid="raised-button-gloss"]');
    const buttonRect = button.getBoundingClientRect();
    const glossRect = gloss.getBoundingClientRect();
    const style = getComputedStyle(gloss);
    const buttonStyle = getComputedStyle(button);
    return {
      shadow: buttonStyle.boxShadow,
      gloss: !!gloss,
      glossPosition: style.position,
      leftInset: glossRect.left - buttonRect.left,
      topInset: glossRect.top - buttonRect.top,
      parentRadius: parseFloat(buttonStyle.borderTopLeftRadius),
      glossRadius: parseFloat(style.borderTopLeftRadius),
      width: buttonRect.width,
      height: buttonRect.height,
    };
  })()`);
  assert.notEqual(raisedPreview.shadow, 'none', 'Bubble lifts the shared preview above its surface');
  assert.equal(raisedPreview.gloss, true, 'Bubble adds a non-interactive top sheen');
  assert.equal(raisedPreview.glossPosition, 'absolute', 'the sheen does not occupy layout space');
  assert.equal(raisedPreview.leftInset, 2, 'the sheen stays inside the button edge');
  assert.equal(raisedPreview.topInset, 1, 'the sheen stays inside the button edge');
  assert.equal(raisedPreview.width, previewBoundsBeforeBubble.width, 'Bubble does not change button width');
  assert.equal(raisedPreview.height, previewBoundsBeforeBubble.height, 'Bubble does not add empty vertical space');

  for (const shape of ['theme', 'rounded', 'pill', 'angular']) {
    await clickTestId(`button-shape-${shape}`);
    await waitFor(`the ${shape} shape`, `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).buttonShape === '${shape}'`);
    const shapePreview = await evaluate(`(() => {
      const button = document.querySelector('[data-testid="button-appearance-preview"]');
      const gloss = button.querySelector('[data-testid="raised-button-gloss"]');
      return {
        parentRadius: parseFloat(getComputedStyle(button).borderTopLeftRadius),
        glossRadius: parseFloat(getComputedStyle(gloss).borderTopLeftRadius),
        hasGloss: !!gloss,
      };
    })()`);
    assert.equal(shapePreview.hasGloss, true, `Bubble appears with the ${shape} shape`);
    assert.ok(Math.abs(shapePreview.parentRadius - shapePreview.glossRadius - 2) < 0.2,
      `the sheen corners match the ${shape} button without leaving corner gaps`);
  }
  await clickTestId('button-shape-pill');
  await clickTestId('button-outline-bold');
  await waitFor('the Bold outline', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).buttonOutline === 'bold'`);
  const boldPreviewWidth = await evaluate(`getComputedStyle(document.querySelector('[data-testid="button-appearance-preview"]')).borderTopWidth`);
  assert.equal(boldPreviewWidth, '2px', 'Bold outline is independently adjustable');

  await clickTestId('button-shape-theme');
  await clickTestId('button-texture-flat');
  await clickTestId('button-outline-theme');
  await clickTestId('settings-category-layout');
  await waitFor('the Layout settings section', `!!document.querySelector('[data-testid="layout-settings"]')`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="button-appearance-settings"]')`), false,
    'Button appearance belongs to Theme, not Layout');
  await clickTestId('wear-layout-settings-toggle');
  await waitFor('the round watch-face preview', `!!document.querySelector('[data-testid="wear-layout-round-preview"]') &&
    !!document.querySelector('[data-testid="wear-layout-round-scoreboard"]')`);
  assert.equal(await evaluate(`(() => {
    const clock = document.querySelector('[data-testid="wear-layout-round-clock-control"]');
    const time = [...(clock?.querySelectorAll('*') ?? [])].find((element) => element.textContent?.trim() === '18:42');
    return getComputedStyle(time).fontSize;
  })()`), '32px', 'Round preview uses a watch-proportioned clock label');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="wear-layout-button-shape-options"]')`), false,
    'Round mode does not show shape settings that the watch ignores');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="wear-layout-order-controls"]')`), false,
    'Round mode does not offer unsupported section reordering');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="wear-layout-optional-sync-status"]')`), true,
    'Round mode keeps its supported sync-status option');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="wear-layout-optional-button-mapping"]')`), false,
    'Round mode hides the Scrollable-only button-mapping option');
  await clickTestId('wear-layout-round-action-us_goal');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="wear-layout-button-size-options"]')`), true,
    'Round event buttons expose their supported size control');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="wear-layout-button-shape-options"]')`), false,
    'Round event buttons do not expose the ignored shape control');
  const standardRoundButtonHeight = Number.parseFloat(await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="wear-layout-round-action-us_goal"]')).height`,
  ));
  const standardRoundButtonTextSize = Number.parseFloat(await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="wear-layout-round-action-us_goal"]')?.firstElementChild).fontSize`,
  ));
  // Newer Chrome reports flex-start as the equal keyword flow-start.
  const roundLabelAlign = await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="wear-layout-round-action-us_goal"]')).alignItems`,
  );
  assert.ok(['flex-start', 'flow-start'].includes(roundLabelAlign),
    `the right-side event label aligns to the exposed area inside the clock circle (${roundLabelAlign})`);
  const roundActionInsetRatio = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="wear-layout-round-action-us_goal"]');
    const style = getComputedStyle(button);
    return parseFloat(style.paddingLeft) / parseFloat(style.width);
  })()`);
  assert.ok(roundActionInsetRatio > 0.5 && roundActionInsetRatio < 0.65,
    'Round preview centers side labels in the visible area outside the clock circle');
  await clickTestId('wear-layout-button-size-large');
  await waitFor('Round event size is saved', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .wearableLayout.buttonStyles?.us_goal?.size === 'large'`);
  const largeRoundButtonHeight = Number.parseFloat(await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="wear-layout-round-action-us_goal"]')).height`,
  ));
  const largeRoundButtonTextSize = Number.parseFloat(await evaluate(
    `getComputedStyle(document.querySelector('[data-testid="wear-layout-round-action-us_goal"]')?.firstElementChild).fontSize`,
  ));
  assert.ok(largeRoundButtonHeight > standardRoundButtonHeight,
    'Round preview makes the large event button visibly taller');
  assert.ok(largeRoundButtonTextSize > standardRoundButtonTextSize,
    'Round preview makes the large event-button label visibly larger');
  await clickTestId('wear-layout-mode-scroll');
  await waitFor('the scrollable watch layout preview', `!!document.querySelector('[data-testid="wear-layout-scroll-preview"]')`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="wear-layout-button-shape-options"]')`), true,
    'Scrollable mode exposes supported shape settings');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="wear-layout-optional-button-mapping"]')`), true,
    'Scrollable mode exposes its button-mapping visibility setting');
  await clickTestId('wear-layout-shape-square');
  await waitFor('Scrollable event shape is saved', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .wearableLayout.buttonStyles?.us_goal?.shape === 'square'`);
  await clickTestId('wear-layout-mode-round');
  await waitFor('the one-screen layout selection to persist', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .wearableLayout.screenMode === 'round'`);
  const roundActionRadius = await evaluate(`getComputedStyle(document.querySelector('[data-testid="wear-layout-round-action-us_goal"]')).borderRadius`);
  assert.equal(roundActionRadius, '13px',
    'Round preview keeps the same rounded event-button shape as the watch');
  await clickTestId('wear-layout-mode-scroll');
  await waitFor('Scrollable mode before restoring layout preview defaults', `!!document.querySelector('[data-testid="wear-layout-scroll-preview"]')`);
  await clickTestId('wear-layout-shape-rounded');
  await clickTestId('wear-layout-button-size-standard');
  await clickTestId('wear-layout-mode-round');
  await waitFor('Round mode is restored after Wear layout control checks', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .wearableLayout.screenMode === 'round'`);
  await clickTestId('settings-category-match');
  await waitFor('the Match settings group', `!!document.querySelector('[data-testid="match-display-settings"]')`);
  await assertInsetDividers([
    'settings-match-divider-side',
    'settings-match-divider-player-view',
    'settings-match-divider-date',
  ], 'Match option separators');
  assert.equal(await evaluate(`document.querySelector('[data-testid="event-player-view-label"]')?.textContent?.trim()?.startsWith('Event View Type')`),
    true, 'the Match setting uses the shorter Event View Type label');
  assert.equal(await evaluate(`document.querySelector('[data-testid="match-display-settings-toggle"]')?.getAttribute('aria-expanded')`),
    'true', 'the only Match settings group opens by default');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="appearance-settings"]')`), false,
    'switching categories hides the previous settings group');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="lineup-settings"]')`), false,
    'Lineup settings are not grouped under Match');
  await clickTestId('settings-category-team');
  await waitFor('the Team settings group', `!!document.querySelector('[data-testid="lineup-settings"]')`);
  await assertInsetDividers([
    'settings-team-divider-restarts',
    'settings-team-divider-weights',
  ], 'Team settings');
  const teamDividerSpacing = await evaluate(`(() => {
    const rect = (id) => document.querySelector('[data-testid="' + id + '"]').getBoundingClientRect();
    return [
      ['lineup-settings', 'settings-team-divider-restarts', 'restart-rule-settings'],
      ['restart-rule-settings', 'settings-team-divider-weights', 'tactical-weight-settings'],
    ].map(([previous, divider, next]) => ({
      before: rect(divider).top - rect(previous).bottom,
      after: rect(next).top - rect(divider).bottom,
    }));
  })()`);
  assert.ok(teamDividerSpacing.every(({ before, after }) => Math.abs(before - after) < 1),
    `Team settings dividers have balanced spacing on both sides (${JSON.stringify(teamDividerSpacing)})`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="restart-rule-settings"]')`),
    'Team includes age-level restart rules');
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="tactical-weight-settings"]')`),
    'Team includes position and formation weights');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="data-transfer-settings"]')`), false,
    'data and backups are not grouped under Team');
  await clickTestId('lineup-settings-toggle');
  await waitFor('the expanded Lineup settings', `document.querySelector('[data-testid="lineup-settings-toggle"]')?.getAttribute('aria-expanded') === 'true'`);
  const keeperAtTopSwitch = await evaluate(`(() => {
    const control = document.querySelector('[data-testid="keeper-at-top-toggle"]');
    const nodes = control ? [control, ...control.querySelectorAll('*')] : [];
    const labeledControl = nodes.find((node) => node.getAttribute('aria-label'));
    return {
      exists: !!control,
      label: labeledControl?.getAttribute('aria-label') ?? null,
    };
  })()`);
  assert.equal(keeperAtTopSwitch.exists, true, 'Field orientation uses a visible switch');
  assert.equal(keeperAtTopSwitch.label, 'Goalkeeper at top', 'the switch label explains what its on state means');
  await clickTestId('settings-category-data');
  await waitFor('the individual Data sections', `!!document.querySelector('[data-testid="transfer-section-roster-csv"]')`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="data-transfer-settings"]')`),
    false, 'Data does not add an unnecessary outer accordion');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="export-roster-csv"]')`),
    true, 'Roster CSV export is immediately visible without a dropdown');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="import-roster-csv"]')`),
    true, 'Roster CSV import is immediately visible without a dropdown');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="download-club-demo-json"]')`),
    true, 'Season roster actions are immediately visible without a dropdown');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="import-match-stats"]')`),
    false, 'Player Stats Report does not repeat the Match JSON import action');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="export-seasons-json"]')`),
    true, 'Season Rosters shows its import and export actions inline');
  const seasonActionRows = await evaluate(`(() => {
    const buttons = [...document.querySelectorAll('[data-testid="transfer-section-season-rosters-content"] [data-testid^="export-"], [data-testid="transfer-section-season-rosters-content"] [data-testid^="import-"], [data-testid="transfer-section-season-rosters-content"] [data-testid^="download-"], [data-testid="transfer-section-season-rosters-content"] [data-testid^="load-"]')]
      .map((element) => Math.round(element.getBoundingClientRect().top));
    return {
      count: buttons.length,
      rows: Object.values(buttons.reduce((groups, top) => {
        groups[top] = (groups[top] ?? 0) + 1;
        return groups;
      }, {})),
    };
  })()`);
  assert.ok(seasonActionRows.count >= 3 && Math.max(...seasonActionRows.rows) >= 2,
    `Season actions keep at least two buttons in each occupied row (${JSON.stringify(seasonActionRows)})`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="import-games-json"]')`),
    true, 'Matches & Stats shows its import and export actions inline');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="export-games-json"]')`),
    true, 'Matches & Stats shows its match actions inline');
  const matchTransferHelp = 'transfer-section-help-matches-stats';
  const matchTransferHelpMessage = `${matchTransferHelp}-message`;
  const hiddenTransferHelp = await evaluate(`(() => {
    const message = document.querySelector('[data-testid="${matchTransferHelpMessage}"]');
    const rect = message?.getBoundingClientRect();
    return !!rect && rect.width > 0 && rect.height > 0 && getComputedStyle(message).visibility !== 'hidden';
  })()`);
  assert.equal(hiddenTransferHelp, false,
    'data transfer explanations stay out of the default Settings view');
  await clickTestId(matchTransferHelp);
  await waitFor('the Match & stats transfer tooltip', `(() => {
    const message = document.querySelector('[data-testid="${matchTransferHelpMessage}"]');
    const rect = message?.getBoundingClientRect();
    return !!rect && rect.width > 0 && rect.height > 0 && getComputedStyle(message).visibility !== 'hidden';
  })()`);
  assert.ok(await evaluate(`document.querySelector('[data-testid="${matchTransferHelpMessage}"]')?.textContent.includes('Match files include')`),
    'the Match & stats tooltip retains the detailed transfer instructions');
  await clickTestId(`${matchTransferHelp}-close`);

  const keeperReviewSeed = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const match = data.matches.find((item) => item.id === data.activeMatchId);
    const recordedAt = '2026-10-17T19:01:00.000Z';
    match.opponentEvents.push(
      { id: 'review-goal', type: 'goal', minute: 59, recordedAt },
      { id: 'paired-review-shot', type: 'shot', onTarget: true, minute: 59, recordedAt },
    );
    match.actions.push({
      id: 'review-save',
      type: 'good-save',
      playerId: null,
      playerName: 'Unknown keeper',
      recordedAt: '2026-10-17T19:04:00.000Z',
    });
    const original = {
      goalAt: match.opponentEvents.find((event) => event.id === 'review-goal').recordedAt,
      saveAt: match.actions.find((event) => event.id === 'review-save').recordedAt,
      startingLineup: JSON.stringify(match.startingLineup),
      substitutions: JSON.stringify(match.substitutions),
    };
    data.clubs = [{
      id: 'stats-club',
      name: 'Browser Test Soccer Club Association',
      abbreviation: 'BTC',
      affiliation: 'State Youth Soccer',
      contactName: 'Jordan Coach',
      contactPhone: '555-010-2026',
      contactEmail: 'jordan@example.org',
    }];
    data.teams = [{
      id: 'stats-team',
      clubId: 'stats-club',
      name: 'Browser Test Team',
      abbreviation: 'BTT',
      coachName: 'Riley Coach',
      coachPhone: '555-010-3030',
      coachEmail: 'riley@example.org',
      warmupPlan: {
        calisthenics: ['Jogging', 'High knees'],
        stretches: ['Dynamic leg swings'],
        warmupDrills: ['Passing gates'],
      },
    }, {
      id: 'stats-team-reserve',
      clubId: 'stats-club',
      name: 'Browser Test Reserve',
      abbreviation: 'BTR',
    }];
    data.seasons = [
      { id: 'stats-season-next', name: 'Spring 2027', startDate: '2027-03-01', endDate: '2027-06-30' },
      { id: 'stats-season', name: 'Browser Test Season', startDate: '2026-10-01', endDate: '2026-10-31' },
    ];
    data.dateFormat = 'MDY';
    const secondMatch = JSON.parse(JSON.stringify(match));
    secondMatch.id = 'match-browser-test-second';
    secondMatch.gameNumber = 2;
    secondMatch.opponentName = 'Second Browser Test FC';
    secondMatch.date = '2026-10-19';
    secondMatch.goals = [];
    secondMatch.actions = [];
    secondMatch.opponentEvents = [];
    const nextSeasonMatch = JSON.parse(JSON.stringify(match));
    nextSeasonMatch.id = 'match-browser-test-next-season';
    nextSeasonMatch.gameNumber = 1;
    nextSeasonMatch.opponentName = 'Spring Test FC';
    nextSeasonMatch.date = '2027-03-15';
    nextSeasonMatch.goals = [{
      id: 'next-season-test-goal',
      scorerPlayerId: data.players[0].id,
      scorerName: data.players[0].nickname || data.players[0].firstName,
      assisterPlayerId: null,
      assisterName: null,
      type: 'open-play',
      notes: '',
      recordedAt: '2027-03-15T19:01:00.000Z',
    }];
    nextSeasonMatch.actions = [];
    nextSeasonMatch.opponentEvents = [];
    const reserveStarter = {
      ...JSON.parse(JSON.stringify(data.players[0])),
      id: 'reserve-starter',
      identityId: 'reserve-starter',
      jerseyNumber: '1',
    };
    data.matches = [match, secondMatch];
    data.savedTeams = [
      {
        id: 'stats-roster',
        name: 'Browser Test Roster',
        clubId: 'stats-club',
        teamId: 'stats-team',
        seasonId: 'stats-season',
        players: data.players,
        matches: [match, secondMatch],
      },
      {
        id: 'stats-roster-next',
        name: 'Spring 2027 Roster',
        clubId: 'stats-club',
        teamId: 'stats-team',
        seasonId: 'stats-season-next',
        players: JSON.parse(JSON.stringify(data.players)),
        matches: [nextSeasonMatch],
      },
      {
        id: 'stats-roster-reserve',
        name: 'Browser Test Reserve Roster',
        clubId: 'stats-club',
        teamId: 'stats-team-reserve',
        seasonId: 'stats-season',
        players: [reserveStarter],
        matches: [],
      },
    ];
    data.activeTeamId = 'stats-roster';
    return { data, original };
  })()`);
  const teamFixtureScript = await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(keeperReviewSeed.data))});`,
  });
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 360, height: 800, deviceScaleFactor: 1, mobile: true,
  });
  await cdp('Page.navigate', { url: `${origin}/teams` });
  await waitFor('the Teams top menu and overview',
    `!!document.querySelector('[data-testid="teams-detail-menus"]') &&
    !!document.querySelector('[data-testid="team-overview"]')`);
  const teamsPortraitMenuDirection = await evaluate(`getComputedStyle(document.querySelector('[data-testid="teams-detail-menus"]')).flexDirection`);
  assert.equal(teamsPortraitMenuDirection, 'row',
    'portrait Teams keeps the Club, Team, and Season menus in one row');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 1024, height: 768, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('wide Teams left rail',
    `getComputedStyle(document.querySelector('[data-testid="teams-adaptive-layout"]')).flexDirection === 'row' &&
    getComputedStyle(document.querySelector('[data-testid="teams-detail-menus"]')).flexDirection === 'row'`);
  assert.equal(await evaluate(`(() => {
    const menus = ['club', 'team', 'season'].map((key) => document.querySelector('[data-testid="teams-menu-' + key + '"]'));
    return menus.every((menu) => menu?.getAttribute('aria-expanded') === 'false') &&
      !!document.querySelector('[data-testid="team-overview"]') &&
      !document.querySelector('[data-testid="team-club-section"]') &&
      !document.querySelector('[data-testid="team-coach-contact-section"]') &&
      !document.querySelector('[data-testid="team-season-details"]');
  })()`), true, 'entity menus start closed and show the team overview by default');
  const teamsMenuRowMetrics = await evaluate(`(() => {
    const row = document.querySelector('[data-testid="teams-detail-menus"]').getBoundingClientRect();
    const layout = document.querySelector('[data-testid="teams-adaptive-layout"]').getBoundingClientRect();
    const controlRail = document.querySelector('[data-testid="teams-control-rail"]').getBoundingClientRect();
    const overviewPanel = document.querySelector('[data-testid="teams-overview-panel"]').getBoundingClientRect();
    const overview = document.querySelector('[data-testid="team-overview"]').getBoundingClientRect();
    const buttons = ['club', 'team', 'season'].map((key) =>
      document.querySelector('[data-testid="teams-menu-' + key + '"]').getBoundingClientRect());
    return {
      viewport: window.innerWidth,
      layoutDirection: getComputedStyle(document.querySelector('[data-testid="teams-adaptive-layout"]')).flexDirection,
      menuDirection: getComputedStyle(document.querySelector('[data-testid="teams-detail-menus"]')).flexDirection,
      iconDirection: getComputedStyle(document.querySelector('[data-testid="teams-detail-menus-icons"]')).flexDirection,
      rowWidth: row.width,
      buttonWidths: buttons.map((rect) => rect.width),
      buttonHeights: buttons.map((rect) => rect.height),
      buttonTops: buttons.map((rect) => rect.top),
      hasPaneToggle: !!document.querySelector('[data-testid="teams-control-pane-toggle"]'),
      controlRailRight: controlRail.right,
      overviewLeft: overviewPanel.left,
      overviewRight: overviewPanel.right,
      overviewTop: overview.top,
      controlTop: controlRail.top,
      layoutRight: layout.right,
      inRow: buttons.every((rect) => rect.left >= row.left && rect.right <= row.right),
    };
  })()`);
  assert.ok(teamsMenuRowMetrics.layoutDirection === 'row' &&
    teamsMenuRowMetrics.menuDirection === 'row' &&
    teamsMenuRowMetrics.iconDirection === 'column' &&
    teamsMenuRowMetrics.buttonWidths.every((width) => Math.abs(width - 44) <= 1) &&
    teamsMenuRowMetrics.buttonTops[1] > teamsMenuRowMetrics.buttonTops[0] + 44 &&
    teamsMenuRowMetrics.buttonTops[2] > teamsMenuRowMetrics.buttonTops[1] + 44 &&
    !teamsMenuRowMetrics.hasPaneToggle &&
    teamsMenuRowMetrics.inRow &&
    Math.max(...teamsMenuRowMetrics.buttonWidths) - Math.min(...teamsMenuRowMetrics.buttonWidths) <= 1,
  `wide Teams starts with three vertically stacked menu icons (${JSON.stringify(teamsMenuRowMetrics)})`);
  assert.ok(Math.min(...teamsMenuRowMetrics.buttonHeights) >= 36 &&
    Math.max(...teamsMenuRowMetrics.buttonHeights) - Math.min(...teamsMenuRowMetrics.buttonHeights) <= 1,
  `wide Teams keeps matching, full-size icon controls (${JSON.stringify(teamsMenuRowMetrics)})`);
  assert.ok(teamsMenuRowMetrics.overviewLeft >= teamsMenuRowMetrics.controlRailRight + 8 &&
    teamsMenuRowMetrics.overviewRight <= teamsMenuRowMetrics.viewport &&
    Math.abs(teamsMenuRowMetrics.overviewTop - teamsMenuRowMetrics.controlTop) <= 2,
  `wide Teams keeps the overview beside the controls and within the viewport (${JSON.stringify(teamsMenuRowMetrics)})`);
  await clickTestId('teams-menu-club');
  await waitFor('wide Teams expands the Club menu and shifts the overview right',
    `document.querySelector('[data-testid="teams-menu-club"]')?.getAttribute('aria-expanded') === 'true' &&
      document.querySelector('[data-testid="teams-control-rail"]')?.getBoundingClientRect().width > 200`);
  const expandedTeamsOverviewLeft = await evaluate(`document.querySelector('[data-testid="teams-overview-panel"]').getBoundingClientRect().left`);
  assert.ok(expandedTeamsOverviewLeft > teamsMenuRowMetrics.overviewLeft + 150,
    `opening a Team menu moves the overview right (${expandedTeamsOverviewLeft}px)`);
  await clickTestId('teams-menu-club');
  await waitFor('wide Teams collapses the Club menu back to icons',
    `document.querySelector('[data-testid="teams-menu-club"]')?.getAttribute('aria-expanded') === 'false' &&
      document.querySelector('[data-testid="teams-control-rail"]')?.getBoundingClientRect().width <= 48 &&
      document.querySelector('[data-testid="teams-overview-panel"]').getBoundingClientRect().left < ${expandedTeamsOverviewLeft - 150}`);
  assert.equal(
    await evaluate(`!!document.querySelector('[data-testid="teams-menu-club-selection-mark"]')`),
    true,
    'Collapsed Teams keeps the last-opened menu marked',
  );
  for (const [menuId, detailId, otherIds] of [
    ['teams-menu-club', 'team-club-section', ['team-coach-contact-section', 'team-season-details']],
    ['teams-menu-team', 'team-coach-contact-section', ['team-club-section', 'team-season-details']],
    ['teams-menu-season', 'team-season-details', ['team-club-section', 'team-coach-contact-section']],
  ]) {
    const menu = menuId.replace('teams-menu-', '');
    await setTeamMenuOpen(menu, true);
    await waitFor(`${detailId} opens from its top menu`,
      `!!document.querySelector('[data-testid="${detailId}"]')`);
    await waitFor(`${detailId} settles beside the selected menu`,
      `(() => {
        const detail = document.querySelector('[data-testid="${detailId}"]')?.getBoundingClientRect();
        const selected = document.querySelector('[data-testid="${menuId}"]')?.getBoundingClientRect();
        const icons = document.querySelector('[data-testid="teams-detail-menus-icons"]')?.getBoundingClientRect();
        const rail = document.querySelector('[data-testid="teams-control-rail"]')?.getBoundingClientRect();
        return !!detail && !!selected && !!icons && !!rail && rail.width > 200 &&
          detail.left >= icons.right + 7 && detail.top >= selected.bottom + 11;
      })()`);
    assert.equal(await evaluate(`(() => {
      const detail = document.querySelector('[data-testid="${detailId}"]');
      const overview = document.querySelector('[data-testid="${menu === 'team' ? 'team-overview-position-groups' : 'team-overview-identity'}"]');
      const layout = document.querySelector('[data-testid="teams-adaptive-layout"]');
      const wide = getComputedStyle(layout).flexDirection === 'row';
      if (!overview) return false;
      const detailBounds = detail.getBoundingClientRect();
      const overviewBounds = overview.getBoundingClientRect();
      const iconRailBounds = document.querySelector('[data-testid="teams-detail-menus-icons"]').getBoundingClientRect();
      const selectedButtonBounds = document.querySelector('[data-testid="${menuId}"]').getBoundingClientRect();
      return wide
        ? detailBounds.left >= iconRailBounds.right + 7 &&
          detailBounds.top >= selectedButtonBounds.bottom + 11 &&
          detailBounds.right <= overviewBounds.left
        : detailBounds.top < overviewBounds.top;
    })()`), true, `${detailId} stays beside or above the persistent Team overview`);
    assert.equal(await evaluate(`!!document.querySelector('[data-testid="team-overview"]')`), true,
      'the default Team overview remains visible while a menu is open');
    assert.equal(await evaluate(`!!document.querySelector('[data-testid="team-overview-identity"]')`), true,
      'the Team overview identity card stays visible for every selected menu');
    if (menu === 'team') {
      assert.equal(await evaluate(`(() => {
        const name = document.querySelector('[data-testid="team-overview-team"]')?.textContent?.trim();
        const contact = document.querySelector('[data-testid="team-coach-contact-section"]')?.textContent ?? '';
        return !!name && !!contact && !contact.includes(name);
      })()`), true, 'Team details do not repeat the persistent overview identity');
    }
    assert.equal(await evaluate(`(${JSON.stringify(otherIds)}).every((id) =>
      !document.querySelector('[data-testid="' + id + '"]'))`), true,
      `${detailId} is shown without the other entity cards`);
    await setTeamMenuOpen(menu, false);
    await waitFor(`${menu} panel collapses before the next Team menu`,
      `document.querySelector('[data-testid="teams-control-rail"]')?.getBoundingClientRect().width <= 48 &&
        !document.querySelector('[data-testid="teams-detail-menus-expanded-content"]')`);
  }
  await setTeamMenuOpen('club', true);
  await setTeamMenuOpen('season', true);
  assert.equal(await evaluate(`(() => {
    const states = ['club', 'team', 'season'].map((key) =>
      document.querySelector('[data-testid="teams-menu-' + key + '"]')?.getAttribute('aria-expanded'));
    return states.join(',') === 'false,false,true' &&
      !document.querySelector('[data-testid="team-club-section"]') &&
      !!document.querySelector('[data-testid="team-season-details"]') &&
      !!document.querySelector('[data-testid="team-overview"]');
  })()`), true, 'opening a top menu closes the previous selection');
  await setTeamMenuOpen('season', false);
  assert.equal(await evaluate(`!document.querySelector('[data-testid="team-club-team-picker"]') &&
    !document.querySelector('[data-testid="team-season-picker"]')`), true,
    'details do not duplicate the shared top context picker');
  await setTeamMenuOpen('team', true);
  await waitFor('Team settings appear directly in the Team menu',
    `location.pathname === '/teams' &&
    !!document.querySelector('[data-testid="team-settings"]') &&
    !!document.querySelector('[data-testid="team-settings-section-match"]') &&
    !!document.querySelector('[data-testid="team-settings-section-players"]') &&
    !!document.querySelector('[data-testid="team-settings-section-warmups"]')`);
  assert.equal(await evaluate(`[
    'match', 'players', 'warmups'
  ].every((section) => document.querySelector('[data-testid="team-settings-section-' + section + '"]')
    ?.getAttribute('aria-expanded') === 'false')`), true,
    'Match timing and Player evaluation start closed as peer dropdowns');
  await setTeamMenuOpen('club', true);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="team-club-section"]') &&
    !document.querySelector('[data-testid="team-settings"]') &&
      !document.querySelector('[data-testid="team-coach-contact-section"]')`), true,
    'switching to Club closes the Team menu and its nested content');
  await setTeamMenuOpen('club', false);
  await setTeamMenuOpen('team', true);
  await waitFor('Team menu shows coach contact, kit, and venue details',
    `!!document.querySelector('[data-testid="team-coach-contact-section"]') &&
    !!document.querySelector('[data-testid="team-venue-card"]')`);
  await clickTestId('team-settings-section-warmups');
  await waitFor('team warmup defaults open for editing', `!!document.querySelector('[data-testid="team-warmup-editor"]')`);
  assert.deepEqual(await evaluate(`['calisthenics', 'stretches', 'warmupDrills'].map((category) =>
    document.querySelector('[data-testid="team-warmup-' + category + '"]')?.value)`),
  ['Jogging\nHigh knees', 'Dynamic leg swings', 'Passing gates'],
  'team settings load the saved warmup categories');
  if (process.env.PC_TEAMS_TOP_MENU_SCREENSHOT) {
    const image = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(process.env.PC_TEAMS_TOP_MENU_SCREENSHOT, Buffer.from(image.data, 'base64'));
  }
  assert.equal(await evaluate(`!/\\b(Edit|Done)\\b/.test(
    document.querySelector('[data-testid="team-kits-card-toggle"]')?.textContent ?? ''
  )`), true, 'Team Kits is labeled as a dropdown, not an Edit action');
  for (const [testId, contentId] of [
    ['team-settings-section-match', 'team-age-profile'],
    ['team-settings-section-players', 'team-position-fit-preferences'],
  ]) {
    await clickTestId(testId);
    await waitFor(`${testId} opens its controls directly`, `!!document.querySelector('[data-testid="${contentId}"]')`);
    await clickTestId(testId);
  }
  for (const [testId, section, editorTestId] of [
    ['team-venue-card-toggle', 'venue', 'team-home-venue-address'],
    ['team-kits-card-toggle', 'kits', 'team-kits-setting'],
  ]) {
    await clickTestId(testId);
    await waitFor(`${section} card opens its own editor`,
      `!!document.querySelector('[data-testid="${editorTestId}"]')`);
    assert.equal(await evaluate(`location.pathname === '/teams'`), true,
      `${section} editor keeps the user on Teams`);
    await clickTestId(testId);
    await waitFor(`closing the ${section} editor`,
      `!document.querySelector('[data-testid="${editorTestId}"]')`);
  }
  for (const [menuId, editorId, expectedInput, label] of [
    ['teams-menu-club', 'team-club-edit', 'season-roster-club', 'Club'],
    ['teams-menu-team', 'team-coach-contact-edit', 'season-roster-team', 'Team'],
    ['teams-menu-season', 'team-season-edit-active', 'season-roster-start-date', 'Season'],
  ]) {
    await setTeamMenuOpen(menuId.replace('teams-menu-', ''), true);
    await clickTestId(editorId);
    await waitFor(`${label} edit form opens from its details`,
      `!!document.querySelector('[data-testid="${expectedInput}"]')`);
    await clickTestId('season-roster-close');
  }
  await clickTestId('team-add-season');
  await waitFor('Add season opens from the Season details',
    `document.querySelector('[data-testid="season-roster-title"]')?.innerText.includes('Add season')`);
  await clickTestId('season-roster-close');
  const duplicateKeyWarnings = browserErrors.filter(({ text }) =>
    /Encountered two children with the same key/i.test(text ?? ''),
  );
  assert.equal(duplicateKeyWarnings.length, 0,
    'opening Team submenus does not render duplicate React children');
  if (process.env.PC_TEAM_MANAGER_ONLY === '1') {
    console.log('Captured browser errors:', JSON.stringify(browserErrors.slice(-12)));
    return;
  }
  await cdp('Page.navigate', { url: `${origin}/stats` });
  await waitFor('the Stats controls', `!!document.querySelector('[data-testid="stats-controls"]')`);
  await waitFor('the initial Stats report card', `!!document.querySelector('[data-testid="player-summary-table"]')`);
  const statsWorkspaceLayout = await evaluate(`(() => {
    const workspace = document.querySelector('[data-testid="stats-adaptive-workspace"]');
    const rail = document.querySelector('[data-testid="stats-controls"]')?.closest('[data-testid="stats-control-rail"]');
    const report = document.querySelector('[data-testid="player-summary-table"]')?.getBoundingClientRect();
    const buttons = ['report', 'filters'].map((id) =>
      document.querySelector('[data-testid="stats-menu-' + id + '"]').getBoundingClientRect());
    return {
      direction: getComputedStyle(workspace).flexDirection,
      menuDirection: getComputedStyle(document.querySelector('[data-testid="stats-controls"]')).flexDirection,
      iconDirection: getComputedStyle(document.querySelector('[data-testid="stats-controls-icons"]')).flexDirection,
      railRight: rail.getBoundingClientRect().right,
      railTop: rail.getBoundingClientRect().top,
      reportLeft: report.left,
      reportTop: report.top,
      buttonWidths: buttons.map((rect) => rect.width),
      buttonHeights: buttons.map((rect) => rect.height),
      buttonTops: buttons.map((rect) => rect.top),
    };
  })()`);
  assert.ok(statsWorkspaceLayout.direction === 'row' && statsWorkspaceLayout.menuDirection === 'row' &&
    statsWorkspaceLayout.iconDirection === 'column' &&
    statsWorkspaceLayout.reportLeft >= statsWorkspaceLayout.railRight + 8 &&
    Math.abs(statsWorkspaceLayout.reportTop - statsWorkspaceLayout.railTop) <= 2 &&
    statsWorkspaceLayout.buttonWidths.every((width) => Math.abs(width - 44) <= 1) &&
    statsWorkspaceLayout.buttonHeights.every((height) => Math.abs(height - 44) <= 1) &&
    statsWorkspaceLayout.buttonTops[1] > statsWorkspaceLayout.buttonTops[0] + 44,
  `wide Stats uses a compact vertical icon rail beside the report (${JSON.stringify(statsWorkspaceLayout)})`);
  const playerSummaryTableLayout = await evaluate(`(() => {
    const card = document.querySelector('[data-testid="player-summary-table"]');
    const table = card?.querySelector('[data-testid="player-summary-table-grid"]');
    const rows = [...(card?.querySelectorAll('[data-testid^="player-summary-row-"]') ?? [])];
    const cardRect = card?.getBoundingClientRect();
    const tableRect = table?.getBoundingClientRect();
    return {
      cardRight: Math.round(cardRect?.right ?? 0),
      tableRight: Math.round(tableRect?.right ?? 0),
      rowHeights: rows.slice(0, 3).map((row) => Math.round(row.getBoundingClientRect().height)),
    };
  })()`);
  assert.ok(playerSummaryTableLayout.tableRight <= playerSummaryTableLayout.cardRight &&
    playerSummaryTableLayout.rowHeights.every((height) => height <= 34),
  `wide Player Summary keeps its table inside the card with compact rows (${JSON.stringify(playerSummaryTableLayout)})`);
  const statsToolbarToReportGap = await evaluate(`(() => {
    const toolbarBlock = document.querySelector('[data-testid="stats-control-rail"]')?.getBoundingClientRect();
    const report = document.querySelector('[data-testid="player-summary-table"]')?.getBoundingClientRect();
    return toolbarBlock && report ? Math.round(report.left - toolbarBlock.right) : null;
  })()`);
  assert.ok(statsToolbarToReportGap >= 8,
    `Stats keeps a clear gap between its control rail and report (${statsToolbarToReportGap}px)`);
  assert.ok(
    await evaluate(`!!document.querySelector('[data-testid="player-summary-table"] [data-testid="stats-help"]')`),
    'Stats help sits beside the Player Summary report heading',
  );
  const initialStatsReportLabels = await evaluate(`(() => {
      const report = document.querySelector('[data-testid="stats-report-heading"]')?.innerText;
      const context = document.querySelector('[data-testid="stats-report-context"]')?.innerText;
      return { report, context };
    })()`);
  assert.deepEqual(initialStatsReportLabels, {
    report: 'Player Summary By Team',
    context: 'BTC · Browser Test Team',
  }, `the short Player Summary heading sits above its smaller club and team context (${JSON.stringify(initialStatsReportLabels)})`);
  assert.ok(
    await evaluate(`!!document.querySelector('[data-testid="screen-header-title"]') && !document.querySelector('[data-testid="screen-header-actions"] [data-testid="stats-help"]')`),
    'Stats help is not detached in the top-right page actions',
  );
  assert.deepEqual(
    await evaluate(`['report', 'filters'].map((id) =>
      document.querySelector('[data-testid="stats-menu-' + id + '"]')?.getAttribute('aria-label')?.split(',')[0])`),
    ['Report', 'Filters'],
    'Stats keeps both icon-only controls clearly named',
  );
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-menu-report"]').getAttribute('aria-label')`),
    /Report, Player Summary/,
    'the Team report opens on Player Summary by default',
  );
  const statsMenuWidths = await evaluate(`Array.from(document.querySelectorAll('[data-testid^="stats-menu-"]'))
    .filter((button) => ['report', 'filters'].some((id) => button.dataset.testid === 'stats-menu-' + id))
    .map((button) => button.getBoundingClientRect().width)`);
  assert.ok(Math.max(...statsMenuWidths) - Math.min(...statsMenuWidths) < 1,
    'Stats Report and Filters controls have equal widths');
  await clickTestId('stats-menu-filters');
  await waitFor('Stats Filters opens beside the icon rail',
    `(() => {
      const rail = document.querySelector('[data-testid="stats-control-rail"]')?.getBoundingClientRect();
      const icons = document.querySelector('[data-testid="stats-controls-icons"]')?.getBoundingClientRect();
      const title = document.querySelector('[data-testid="stats-menu-filters-expanded"]')?.getBoundingClientRect();
      const section = document.querySelector('[data-testid="stats-filter-options"]')?.getBoundingClientRect();
      const targetWidth = Math.min(420, Math.max(320, (window.innerWidth - 32) * 0.36));
      return rail && icons && title && section &&
        rail.width >= targetWidth - 1 &&
        section.left >= icons.right + 5 &&
        section.top >= title.bottom + 11 &&
        section.right <= rail.right + 1 &&
        section.width > 120;
    })()`);
  const statsFilterSectionWidth = await evaluate(`(() => {
    const icons = document.querySelector('[data-testid="stats-controls-icons"]').getBoundingClientRect();
    const title = document.querySelector('[data-testid="stats-menu-filters-expanded"]').getBoundingClientRect();
    const rail = document.querySelector('[data-testid="stats-control-rail"]').getBoundingClientRect();
    const section = document.querySelector('[data-testid="stats-filter-options"]').getBoundingClientRect();
    const insetStyle = getComputedStyle(document.querySelector('[data-testid="stats-filter-options-inset"]'));
    return { sectionLeft: section.left, sectionRight: section.right, sectionTop: section.top,
      iconsRight: icons.right, titleBottom: title.bottom, railRight: rail.right,
      inset: [insetStyle.paddingLeft, insetStyle.paddingRight],
      background: getComputedStyle(document.querySelector('[data-testid="stats-filter-options"]')).backgroundColor };
  })()`);
  assert.ok(statsFilterSectionWidth.sectionLeft >= statsFilterSectionWidth.iconsRight + 5 &&
    statsFilterSectionWidth.sectionTop >= statsFilterSectionWidth.titleBottom + 11 &&
    statsFilterSectionWidth.sectionRight <= statsFilterSectionWidth.railRight + 1,
  `Stats Filters stays beside the buttons under its selected menu (${JSON.stringify(statsFilterSectionWidth)})`);
  assert.equal(statsFilterSectionWidth.background, 'rgba(0, 0, 0, 0)',
    'Stats Filters uses the page background instead of a nested panel fill');
  assert.deepEqual(statsFilterSectionWidth.inset, ['0px', '0px'],
    'Stats Filters content uses the shared menu panel inset without a second inner inset');
  const statsFilterDividerMetrics = await evaluate(`Array.from(
    document.querySelectorAll('[data-testid^="stats-filter-divider-"]')
  ).map((divider) => ({
    width: divider.getBoundingClientRect().width,
    parent: divider.parentElement.getBoundingClientRect().width,
    height: divider.getBoundingClientRect().height,
  }))`);
  assert.ok(statsFilterDividerMetrics.every(({ width, parent, height }) => width < parent * 0.8 && height <= 1),
  `Stats Filters uses short, thin section dividers (${JSON.stringify(statsFilterDividerMetrics)})`);
  const statsMenuVerticalOffset = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="stats-menu-filters"]')?.getBoundingClientRect();
    const label = document.querySelector('[data-testid="stats-menu-filters-title"]')?.getBoundingClientRect();
    return button && label
      ? Math.abs((label.top + label.height / 2) - (button.top + button.height / 2))
      : null;
  })()`);
  assert.ok(statsMenuVerticalOffset !== null && statsMenuVerticalOffset <= 2,
    `Stats aligns the expanded label with its selected icon (${statsMenuVerticalOffset}px)`);
  await clickTestId('stats-menu-report');
  await waitFor('Stats report choices expand directly from Report',
    `!!document.querySelector('[data-testid="stats-report-options"]') &&
      document.querySelector('[data-testid="stats-menu-report"]')?.getAttribute('aria-expanded') === 'true'`);
  assert.ok(
    await evaluate(`(() => {
      const panel = document.querySelector('[data-testid="stats-report-options"]');
      const rail = document.querySelector('[data-testid="stats-control-rail"]');
      return !!rail && !!panel && rail.contains(panel) &&
        !document.querySelector('[data-testid="team-context-selector-sheet"]') &&
        !document.querySelector('[data-testid="team-context-step-report"]');
    })()`),
    'Report choices stay separate from the Club/Team/Season picker',
  );
  assert.deepEqual(
    await evaluate(`['summary', 'match', 'card'].map((id) =>
      document.querySelector('[data-testid="stats-report-' + id + '"]').innerText.trim()
    )`),
    ['Player Summary', 'Match Stats', 'Player Card'],
    'the Report menu consistently offers only the three supported destinations',
  );
  const statsReportChoiceWidths = await evaluate(`['summary', 'match', 'card'].map((id) =>
    document.querySelector('[data-testid="stats-report-' + id + '"]').getBoundingClientRect().width
  )`);
  assert.ok(Math.max(...statsReportChoiceWidths) - Math.min(...statsReportChoiceWidths) < 1,
    `Stats report choices have equal widths (${statsReportChoiceWidths.join(', ')}px)`);
  const statsReportDividerMetrics = await evaluate(`(() => {
    const divider = document.querySelector('[data-testid="stats-report-scope-divider"]');
    const scope = document.querySelector('[data-testid="stats-report-scope"]');
    return { width: divider.getBoundingClientRect().width,
      parent: scope.getBoundingClientRect().width, height: divider.getBoundingClientRect().height };
  })()`);
  assert.ok(statsReportDividerMetrics.width < statsReportDividerMetrics.parent * 0.8 &&
    statsReportDividerMetrics.height <= 1,
  `Stats Report uses a short, thin divider before context choices (${JSON.stringify(statsReportDividerMetrics)})`);
  await clickTestId('stats-report-match');
  await waitFor('the match report goalkeeper review', `!!document.querySelector('[data-testid="match-goalkeeper-edit-opponent-review-goal"]')`);
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="stats-menu-report"]')?.getAttribute('aria-expanded')`),
    'true',
    'the Report choices remain expanded for quick switching',
  );
  assert.deepEqual(
    await evaluate(`({
      title: document.querySelector('[data-testid="stats-menu-report-title"]')?.textContent.trim(),
      label: document.querySelector('[data-testid="stats-menu-report"]')?.getAttribute('aria-label'),
      filtersVisible: !!document.querySelector('[data-testid="stats-menu-filters"]'),
    })`),
    { title: 'Report', label: 'Report, Match Stats', filtersVisible: true },
    'Stats keeps its selected label and other icon control available after changing reports',
  );
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-menu-report"]').getAttribute('aria-label')`),
    /Report, Match Stats/,
    'the Report control exposes the selected report to assistive technology',
  );
  const statsHeaderContextLayout = await evaluate(`(() => {
    const headerElement = document.querySelector('[data-testid="screen-header"]');
    const contextElement = document.querySelector('[data-testid="screen-context-row"]');
    const header = headerElement?.getBoundingClientRect();
    const context = contextElement?.getBoundingClientRect();
    return header && context ? {
      inline: headerElement.contains(contextElement),
      withinHeader: context.top >= header.top - 1 && context.bottom <= header.bottom + 1 &&
        context.left >= header.left - 1 && context.right <= header.right + 1,
    } : null;
  })()`);
  assert.deepEqual(statsHeaderContextLayout, { inline: true, withinHeader: true },
    'wide landscape Stats places its context row inline inside the header');
  await clickTestId('stats-menu-filters');
  await waitFor('the Stats Filters match context', `!!document.querySelector('[data-testid="stats-context-match"]')`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="stats-context-match"]')`),
    'the selected match is shown directly below the Stats controls');
  assert.equal(
    await evaluate(`!!document.querySelector('[data-testid="stats-context-match"]')?.closest('[data-testid="stats-filter-options"]')`),
    false,
    'match selection is not hidden inside Filters',
  );
  await clickTestId('stats-context-match');
  await waitFor('multi-row Stats match choices', `!!document.querySelector('[data-testid="stats-match-options-grid"]')`);
  assert.equal(
    await evaluate(`getComputedStyle(document.querySelector('[data-testid="stats-match-options-grid"]')).flexWrap`),
    'wrap',
    'Stats match choices wrap into as many rows as needed',
  );
  assert.equal(
    await evaluate(`document.querySelectorAll('[data-testid^="stats-match-option-"]').length`),
    2,
    'the expanded match selector shows every match option',
  );
  const matchSelectorGaps = await evaluate(`(() => {
    const trigger = document.querySelector('[data-testid="stats-context-match"]');
    const grid = document.querySelector('[data-testid="stats-match-options-grid"]');
    const rail = document.querySelector('[data-testid="stats-control-rail"]').getBoundingClientRect();
    const report = document.querySelector('[data-testid="stats-report-main"]').getBoundingClientRect();
    return {
      top: grid.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom,
      reportGap: report.left - rail.right,
    };
  })()`);
  assert.ok(Math.abs(matchSelectorGaps.top - 8) < 1,
    `the Match choices use the standard gap below their selector (actual: ${matchSelectorGaps.top}px)`);
  assert.ok(matchSelectorGaps.reportGap >= 8,
    `the Match choices keep a clear gap before the adjacent report (${matchSelectorGaps.reportGap}px)`);
  await clickTestId('stats-context-match');
  await waitFor('the team-by-team match comparison', `!!document.querySelector('[data-testid="stats-match-comparison"]')`);
  await waitFor('the match highlights panel', `!!document.querySelector('[data-testid="stats-match-highlights"]')`);
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-match-highlights"]').innerText`),
    /Match Highlights/,
    'Match Stats places logged events and contributors in a dedicated highlights panel',
  );
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="stats-match-minutes-title"]')`), true,
    'player minutes remain available as a standalone report section');
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="stats-match-minutes-title"]').innerText`),
    'Minutes Played',
    'the minutes section has a direct title instead of a nested disclosure',
  );
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="stats-match-report-layout"]').innerText.includes('Starting lineup')`),
    false,
    'Match Stats no longer repeats the starting lineup details',
  );
  const matchScoreRowWidth = await evaluate(
    `document.querySelector('[data-testid="stats-match-score-row"]')?.getBoundingClientRect().width ?? 0`,
  );
  assert.ok(matchScoreRowWidth > 0 && matchScoreRowWidth <= 460,
    `the scoreboard keeps its two team scores in a compact centered row (${matchScoreRowWidth}px)`);
  const matchReportColumnLayout = await evaluate(`(() => {
    const report = document.querySelector('[data-testid="stats-match-report-layout"]').getBoundingClientRect();
    const columns = document.querySelector('[data-testid="stats-match-report-columns"]');
    const comparison = document.querySelector('[data-testid="stats-match-comparison"]').getBoundingClientRect();
    const highlights = document.querySelector('[data-testid="stats-match-highlights"]').getBoundingClientRect();
    return {
      width: report.width,
      direction: getComputedStyle(columns).flexDirection,
      comparisonRight: comparison.right,
      highlightsLeft: highlights.left,
    };
  })()`);
  assert.ok(
    matchReportColumnLayout.width >= 760
      ? matchReportColumnLayout.direction === 'row' &&
        matchReportColumnLayout.highlightsLeft >= matchReportColumnLayout.comparisonRight
      : matchReportColumnLayout.direction === 'column',
    `Match Stats uses a right-side highlights column only when there is enough width (${JSON.stringify(matchReportColumnLayout)})`,
  );
  const matchComparisonText = await evaluate(`document.querySelector('[data-testid="stats-match-comparison"]').innerText`);
  assert.match(matchComparisonText, /Team Comparison[\s\S]*Shooting Accuracy[\s\S]*Goal Conversion/,
    'the Match Total report compares both teams in aligned stat rows');
  const matchComparisonShell = await evaluate(`(() => {
    const style = getComputedStyle(document.querySelector('[data-testid="stats-match-comparison"]'));
    return {
      background: style.backgroundColor,
      border: style.borderTopColor,
      borderWidth: style.borderTopWidth,
      radius: style.borderTopLeftRadius,
      padding: style.padding,
      gap: style.gap,
    };
  })()`);
  assert.equal(
    await evaluate(`document.querySelectorAll('[data-testid^="stats-match-side-"]').length`),
    2,
    'the comparison has a separate column for each team',
  );
  const keeperReviewText = await getPageText();
  assert.equal(
    await evaluate(`!!document.querySelector('[data-testid="match-total-stats"]')`),
    false,
    'the Match Total report no longer renders the old single-team totals card',
  );
  assert.match(keeperReviewText, /Opponent goal · Minute 59/,
    'Stats shows an unassigned opponent goal in its keeper correction list');
  assert.doesNotMatch(keeperReviewText, /Paired shot/,
    'the keeper correction list does not show a second copy of a goal shot');
  await clickTestId('match-goalkeeper-edit-opponent-review-goal');
  await waitFor('goalkeeper choices for a goal', `!!document.querySelector('[data-testid="match-goalkeeper-choice-unassigned"]')`);
  await clickTestId('match-goalkeeper-choice-starter');
  await waitFor('the goal keeper correction to persist', `(() => {
    const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return saved.matches[0].opponentEvents.find((event) => event.id === 'review-goal')?.goalkeeperPlayerId === 'starter';
  })()`);
  await clickTestId('match-goalkeeper-edit-action-review-save');
  await waitFor('save goalkeeper choices', `!!document.querySelector('[data-testid="match-goalkeeper-choice-unassigned"]')`);
  await clickTestId('match-goalkeeper-choice-unassigned');
  await waitFor('the save stays explicitly unassigned', `(() => {
    const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    return Object.hasOwn(saved.matches[0].actions.find((event) => event.id === 'review-save'), 'goalkeeperPlayerId') &&
      saved.matches[0].actions.find((event) => event.id === 'review-save').goalkeeperPlayerId === null;
  })()`);
  const keeperReviewIntegrity = await evaluate(`(() => {
    const saved = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const match = saved.matches.find((item) => item.id === saved.activeMatchId);
    return {
      goalAt: match.opponentEvents.find((event) => event.id === 'review-goal').recordedAt,
      saveAt: match.actions.find((event) => event.id === 'review-save').recordedAt,
      startingLineup: JSON.stringify(match.startingLineup),
      substitutions: JSON.stringify(match.substitutions),
      pairedShotKeeper: match.opponentEvents.find((event) => event.id === 'paired-review-shot')?.goalkeeperPlayerId,
    };
  })()`);
  assert.equal(keeperReviewIntegrity.goalAt, keeperReviewSeed.original.goalAt,
    'keeper correction does not change a goal timestamp');
  assert.equal(keeperReviewIntegrity.saveAt, keeperReviewSeed.original.saveAt,
    'keeper correction does not change a save timestamp');
  assert.equal(keeperReviewIntegrity.startingLineup, keeperReviewSeed.original.startingLineup,
    'keeper correction does not rewrite the starting lineup');
  assert.equal(keeperReviewIntegrity.substitutions, keeperReviewSeed.original.substitutions,
    'keeper correction does not rewrite substitution history');
  assert.equal(keeperReviewIntegrity.pairedShotKeeper, undefined,
    'assigning a goal leaves its paired shot record untouched');

  await clickTestId('stats-menu-report');
  await waitFor('Report choices remain available for switching',
    `!!document.querySelector('[data-testid="stats-report-options"]')`);
  assert.deepEqual(
    await evaluate(`['summary', 'match', 'card'].map((id) =>
      document.querySelector('[data-testid="stats-report-' + id + '"]').innerText.trim()
    )`),
    ['Player Summary', 'Match Stats', 'Player Card'],
    'the Report menu offers Player Summary, Match Stats, and Player Card without scope-dependent menus',
  );
  await clickTestId('stats-report-summary');
  await waitFor('the player summary table', `!!document.querySelector('[data-testid="player-summary-table"]')`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="stats-report-scope"]')`),
    'Player Summary exposes Club/Team/Season context directly below the report controls');
  assert.deepEqual(await evaluate(`(() => {
    const choices = document.querySelector('[data-testid="stats-report-scope"]');
    return {
      heights: [...choices.querySelectorAll('button')].map((button) => Math.round(button.getBoundingClientRect().height)),
      gap: getComputedStyle(choices.querySelector('[data-testid="stats-report-scope-club"]').parentElement).gap,
    };
  })()`), { heights: [32, 32, 32], gap: '6px' },
  'Club, Team, and Season choices match the standard rendered height and gap');
  assert.deepEqual(
    await evaluate(`['club', 'team', 'season'].map((id) =>
      document.querySelector('[data-testid="stats-report-scope-' + id + '"]')?.getAttribute('data-testid')
    )`),
    ['stats-report-scope-club', 'stats-report-scope-team', 'stats-report-scope-season'],
    'Player Summary scope choices are ordered Club, Team, Season',
  );
  assert.equal(
    await evaluate(`['club', 'team', 'season'].filter((id) =>
      document.querySelector('[data-testid="stats-report-scope-' + id + '"]')?.getAttribute('aria-pressed') === 'true'
    ).join(',')`),
    'team',
    'exactly one report scope is selected by default',
  );
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-report-heading"]').innerText`),
    /^Player Summary By Team$/,
    'the report heading stays short and names the report',
  );
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-report-context"]').innerText`),
    /^BTC · Browser Test Team$/,
    'the smaller context line identifies the current club and team',
  );
  const reportToTeamContextGap = await evaluate(`(() => {
    const reportChoice = document.querySelector('[data-testid="stats-report-summary"]');
    const teamChoice = document.querySelector('[data-testid="stats-report-scope-team"]');
    return Math.round(teamChoice.getBoundingClientRect().top - reportChoice.getBoundingClientRect().bottom);
  })()`);
  if (process.env.PC_PLAYER_CARD_COMPARE_ONLY !== '1') {
    assert.ok(reportToTeamContextGap <= 40,
      `the Team/Club row follows the report choices and divider (measured ${reportToTeamContextGap}px)`);
  }
  assert.doesNotMatch(
    await evaluate(`document.querySelector('[data-testid="stats-report-scope"]').innerText`),
    /\\bFor\\b/,
    'the Team/Club choices do not have a redundant For heading',
  );
  await clickTestId('stats-report-scope-club');
  await waitFor('Club context for Player Summary', `document.querySelector('[data-testid="stats-report-scope-club"]')?.getAttribute('aria-pressed') === 'true'`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="stats-context-club"]')`), false,
    'Club scope uses the shared top context picker instead of a duplicate in-page Club selector');
  assert.equal(
    await evaluate(`['club', 'team', 'season'].filter((id) =>
      document.querySelector('[data-testid="stats-report-scope-' + id + '"]')?.getAttribute('aria-pressed') === 'true'
    ).join(',')`),
    'club',
    'selecting Club deselects the other scope choices',
  );
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-report-heading"]').innerText`),
    /^Player Summary By Club$/,
    'switching scope leaves the report heading unchanged',
  );
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-report-context"]').innerText`),
    /^BTC$/,
    'the Club scope shows only the club name in the context line',
  );
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="player-summary-table"]')`),
    'switching Player Summary to Club keeps the same report and changes only its context');
  if (process.env.PC_CONTEXT_BREADCRUMB_ONLY === '1') {
    await cdp('Page.navigate', { url: `${origin}/roster` });
    await waitFor('Roster route loads', `location.pathname.endsWith('/roster')`);
    await waitForVisibleTestId('team-context-season', 'Roster page shows the Season breadcrumb');
    await clickVisibleTestId('team-context-season');
    await waitForVisibleTestId('team-context-option-stats-roster',
      'the Season breadcrumb opens directly to saved season rosters');
    await clickVisibleTestId('team-context-option-stats-roster');
    await waitForHiddenTestId('team-context-option-stats-roster',
      'choosing the current season closes the picker');
    await clickVisibleTestId('team-context-team');
    await waitForVisibleTestId('team-context-team-option-stats-team',
      'the Team breadcrumb opens directly to teams');
    await clickVisibleTestId('team-context-team-option-stats-team');
    await waitForVisibleTestId('team-context-option-stats-roster',
      'the selected team opens its season choices');
    await clickVisibleTestId('team-context-option-stats-roster');
    await waitForHiddenTestId('team-context-option-stats-roster',
      'choosing a season closes the team picker');
    assert.ok(await evaluate(`!!document.querySelector('[data-testid="team-context-stats"]')`),
      'the Stats shortcut remains beside the shared breadcrumbs when a team is selected');
    return;
  }
  await clickTestId('stats-report-card');
  await clickTestId('stats-menu-filters');
  await waitFor('Club Player Card with same-name players on separate teams',
    `!!document.querySelector('[data-testid="stats-player-primary-picker"]')`);
  await clickTestId('stats-player-primary-picker');
  await waitFor('Club Player Card choices show both same-name players',
    `!!document.querySelector('[data-testid="stats-player-option-reserve-starter"]')`);
  assert.deepEqual(
    await evaluate(`['starter', 'reserve-starter'].map((id) =>
      document.querySelector('[data-testid="stats-player-option-' + id + '"]')?.getAttribute('aria-label')
    )`),
    ['Starter, Browser Test Team', 'Starter, Browser Test Reserve'],
    'Club player choices distinguish same-name players by team',
  );
  const clubRosterPlayersBeforeComparison = await evaluate(`JSON.stringify(
    JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).savedTeams
      .map((roster) => [roster.id, roster.players.map((player) => player.id)])
  )`);
  await clickTestId('stats-player-option-reserve-starter');
  await waitFor('the selected reserve-team Player Card',
    `document.querySelector('[data-testid="player-card-view"]')?.innerText.includes('BTR · Across all seasons')`);
  assert.match(
    await evaluate(`document.querySelector('[data-testid="player-card-view"]').innerText`),
    /BTR · Across all seasons/,
    'the selected Player Card identifies which team the player belongs to',
  );
  assert.equal(
    await evaluate(`JSON.stringify(
      JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).savedTeams
        .map((roster) => [roster.id, roster.players.map((player) => player.id)])
    )`),
    clubRosterPlayersBeforeComparison,
    'choosing a second player for comparison does not add players to any roster',
  );
  await clickTestId('stats-menu-report');
  await waitFor('Report choices for restoring Player Summary',
    `!!document.querySelector('[data-testid="stats-report-summary"]')`);
  await clickTestId('stats-report-summary');
  await waitFor('Club Player Summary restored before Team comparison',
    `!!document.querySelector('[data-testid="player-summary-table"]')`);
  await clickTestId('stats-report-scope-team');
  await waitFor('Team context restored for Player Summary', `document.querySelector('[data-testid="stats-report-scope-team"]')?.getAttribute('aria-pressed') === 'true'`);
  const teamAcrossSeasonsSummary = await evaluate(`document.querySelector('[data-testid="player-summary-table"]').innerText`);
  await clickTestId('stats-report-card');
  await waitFor('the landscape comparison test Player Card', `!!document.querySelector('[data-testid="player-card-view"]')`);
  await clickTestId('stats-menu-filters');
  await waitFor('the landscape Player Card player pickers',
    `!!document.querySelector('[data-testid="stats-player-primary-picker"]')`);
  await clickTestId('stats-player-primary-picker');
  await waitFor('Player Card player choices for comparison', `!!document.querySelector('[data-testid="stats-player-option-starter"]')`);
  await clickTestId('stats-player-option-starter');
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 915, height: 412, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('landscape Player Performance comparison controls',
    `!!document.querySelector('[data-testid="stats-player-compare-controls"]')`);
  await clickTestId('stats-player-compare-picker');
  await waitFor('landscape second-player choices',
    `!!document.querySelector('[data-testid="stats-player-option-fieldmate"]')`);
  assert.equal(
    await evaluate(`!!document.querySelector('[data-testid="stats-player-compare-controls"]')`),
    true,
    'opening Player 2 keeps the comparison controls visible while choices are open',
  );
  await clickTestId('stats-player-option-fieldmate');
  await waitFor('two selected players shown side by side',
    `document.querySelectorAll('[data-testid^="stats-player-card-item-"]').length === 2`);
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-player-compare-picker"]').innerText`),
    /Fieldmate/,
    'the Player 2 picker shows the newly selected player',
  );
  const comparisonBounds = await evaluate(`(() => {
    const cards = [...document.querySelectorAll('[data-testid^="stats-player-card-item-"]')]
      .map((element) => element.getBoundingClientRect());
    return { count: cards.length, gap: cards[1].left - cards[0].right, firstWidth: cards[0].width, secondWidth: cards[1].width };
  })()`);
  assert.equal(comparisonBounds.count, 2, 'landscape Player Performance shows both selected players');
  assert.ok(comparisonBounds.firstWidth > 0 && comparisonBounds.secondWidth > 0 && comparisonBounds.gap >= 0,
    `the landscape player cards fit side by side without overlap (${JSON.stringify(comparisonBounds)})`);
  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 360, height: 800, deviceScaleFactor: 1, mobile: true,
  });
  await waitFor('portrait Player Performance returns to one player',
    `!document.querySelector('[data-testid="stats-player-compare-controls"]')`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="stats-player-card-comparison"]')`), false,
    'portrait Player Performance keeps the existing single-player card');
  await clickTestId('stats-menu-report');
  await waitFor('Report choices remain available after player selection',
    `!!document.querySelector('[data-testid="stats-report-summary"]')`);
  await clickTestId('stats-report-summary');
  await waitFor('Player Summary restored after landscape comparison',
    `!!document.querySelector('[data-testid="player-summary-table"]')`);
  if (process.env.PC_PLAYER_CARD_COMPARE_ONLY === '1') return;
  await clickTestId('stats-report-scope-season');
  await waitFor('Season scope selected', `document.querySelector('[data-testid="stats-report-scope-season"]')?.getAttribute('aria-pressed') === 'true'`);
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="stats-report-heading"]').innerText`),
    'Player Summary By Season',
    'the Summary heading names the selected Season scope',
  );
  assert.equal(
    await evaluate(`['club', 'team', 'season'].filter((id) =>
      document.querySelector('[data-testid="stats-report-scope-' + id + '"]')?.getAttribute('aria-pressed') === 'true'
    ).join(',')`),
    'season',
    'selecting Season deselects Club and Team',
  );
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="stats-report-context"]').innerText`),
    'BTC · Browser Test Team · Fall 2026',
    'the Season scope adds the selected season after the club and team',
  );
  const selectedSeasonSummary = await evaluate(`document.querySelector('[data-testid="player-summary-table"]').innerText`);
  assert.notEqual(selectedSeasonSummary, teamAcrossSeasonsSummary,
    'Season scope excludes stats from the team’s other seasons');
  const teamSummaryShell = await evaluate(`(() => {
    const style = getComputedStyle(document.querySelector('[data-testid="player-summary-table"]'));
    return {
      background: style.backgroundColor,
      border: style.borderTopColor,
      borderWidth: style.borderTopWidth,
      radius: style.borderTopLeftRadius,
      padding: style.padding,
      gap: style.gap,
    };
  })()`);
  assert.deepEqual(teamSummaryShell, matchComparisonShell,
    'Team Summary and Match Comparison use the same report-card colors, corners, padding, and spacing');
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="player-summary-category-options"]')`),
    'summary categories appear in the Player Summary card');
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="player-summary-table"] [data-testid="player-summary-category-options"]')`),
    'summary categories are grouped with the table they control');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="stats-report-options"]')`), true,
    'choosing Player Summary keeps the Report menu open for quick switching');
  assert.ok(await evaluate(`(() => {
    const panel = document.querySelector('[data-testid="stats-report-options"]');
    const context = document.querySelector('[data-testid="stats-report-scope"]');
    const content = document.querySelector('[data-testid="stats-report-options-inset"]');
    const divider = panel?.lastElementChild;
    return !!panel && !!context && !!content && content.contains(context) && !!divider &&
      divider.getBoundingClientRect().top >= context.getBoundingClientRect().bottom;
  })()`), 'the Report divider sits below the Team/Club choices');
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="player-summary-sort-goals"]')`),
    'the Summary table provides sortable stat columns');
  assert.ok(await evaluate(`document.querySelectorAll('[data-testid^="player-summary-row-"]').length > 0`),
    'the Summary table includes players from the selected team season');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="player-summary-category-choices"]')`), false,
    'the Summary category dropdown starts collapsed');
  const categoryContrast = await evaluate(`(() => {
    const dropdown = document.querySelector('[data-testid="player-summary-category-dropdown"]');
    const card = document.querySelector('[data-testid="player-summary-table"]');
    const channels = (element) => getComputedStyle(element).backgroundColor.match(/\\d+/g).slice(0, 3).map(Number);
    return {
      dropdown: channels(dropdown).reduce((sum, channel) => sum + channel, 0),
      card: channels(card).reduce((sum, channel) => sum + channel, 0),
    };
  })()`);
  assert.ok(categoryContrast.dropdown > categoryContrast.card,
    'the collapsed Category control is visibly lighter than its report card');
  await clickTestId('player-summary-category-dropdown');
  await waitFor('Summary category choices', `!!document.querySelector('[data-testid="player-summary-category-choices"]')`);
  assert.deepEqual(
    await evaluate(`Array.from(document.querySelectorAll('[data-testid="player-summary-category-choices"] button')).map((option) => option.innerText.trim())`),
    ['Overview', 'Def.', 'Off.', 'Pass', 'GK', 'All'],
    'category choices use compact labels',
  );
  const categoryChoiceLayout = await evaluate(`(() => {
    const choices = document.querySelector('[data-testid="player-summary-category-choices"]');
    const divider = document.querySelector('[data-testid="player-summary-category-divider"]');
    const firstChoice = choices?.querySelector('button');
    const reportChoice = document.querySelector('[data-testid="stats-report-scope-club"]');
    const choiceHeight = firstChoice?.getBoundingClientRect().height ?? 0;
    const reportChoiceHeight = reportChoice?.getBoundingClientRect().height ?? 0;
    return {
      hasChoices: !!choices,
      hasDivider: !!divider,
      dividerBelowChoices: !!choices && !!divider &&
        divider.getBoundingClientRect().top >= choices.getBoundingClientRect().bottom,
      choiceHeight,
      reportChoiceHeight,
    };
  })()`);
  assert.ok(categoryChoiceLayout.hasChoices && categoryChoiceLayout.hasDivider &&
    categoryChoiceLayout.dividerBelowChoices && categoryChoiceLayout.choiceHeight > 0 &&
    Math.abs(categoryChoiceLayout.choiceHeight - categoryChoiceLayout.reportChoiceHeight) <= 1,
  `category choices use shared dropdown button sizing and end with a short divider (${JSON.stringify(categoryChoiceLayout)})`);
  await clickTestId('player-summary-category-defensive');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="player-summary-category-choices"]')`), false,
    'choosing a category closes its dropdown');
  assert.match(
    await evaluate(`document.querySelector('[data-testid="stats-menu-report"]').getAttribute('aria-label')`),
    /Report, Player Summary/,
    'the Report control remains on Player Summary rather than showing its category',
  );
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="stats-menu-label-report"]').textContent.trim()`),
    'Report',
    'the Report control keeps a fixed label when Player Summary is selected',
  );
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="player-summary-category-dropdown"]').getAttribute('aria-label')`),
    'Category: Defense',
    'the category dropdown shows the selected category',
  );
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="player-summary-category-label"]').textContent.trim()`),
    'Category',
    'the collapsed category control uses a static label',
  );
  await clickTestId('player-summary-category-dropdown');
  await waitFor('the selected category highlight', `!!document.querySelector('[data-testid="player-summary-category-defensive"]')`);
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="player-summary-category-defensive"]').getAttribute('aria-pressed')`),
    'true',
    'the selected category remains highlighted in the choices',
  );
  await clickTestId('player-summary-category-dropdown');
  assert.doesNotMatch(
    await evaluate(`document.querySelector('[data-testid="player-summary-category-dropdown"]').innerText`),
    /Def\./,
    'the collapsed category control does not repeat the selected category',
  );
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="player-summary-sort-tackles"]')`),
    'the Defensive category switches the table to defensive stats');
  await clickTestId('stats-menu-filters');
  assert.ok(await evaluate(`(() => {
    const panel = document.querySelector('[data-testid="player-summary-filter-controls"]');
    return panel?.innerText.includes('Minimum Appearances') &&
      panel?.innerText.includes('Include zero-stat players');
  })()`), 'summary filter controls use clear, stable labels');
  await assertInsetDividers(['stats-filter-divider-minimum'], 'Stats Summary Filters');
  assert.equal(
    await evaluate(`getComputedStyle(document.querySelector('[data-testid="player-summary-side-overall"]').firstElementChild).fontSize`),
    '14px',
    'summary filter choices use the shared choice font size',
  );
  await clickTestId('player-summary-side-away');
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="player-summary-side-away"]').getAttribute('aria-pressed')`),
    'true',
    'the Summary supports filtering matches by home or away side',
  );
  await clickTestId('player-summary-min-apps-1');
  const playerInclusionLabel = await evaluate(`document.querySelector('[data-testid="player-summary-all-players"]').innerText`);
  await clickTestId('player-summary-all-players');
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="player-summary-all-players"]').innerText`),
    playerInclusionLabel,
    'the player inclusion toggle keeps its label stable when selected',
  );
  await clickTestId('stats-menu-report');
  await waitFor('Report choices before the Player Card report',
    `!!document.querySelector('[data-testid="stats-report-card"]')`);
  await clickTestId('stats-report-card');
  await waitFor('the FIFA-inspired season player card', `!!document.querySelector('[data-testid="player-card-view"]')`);
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="stats-report-heading"]').innerText`),
    'Player Performance',
    'the Player Card report uses a distinct heading rather than repeating its menu label',
  );
  const playerCardText = await evaluate(`document.querySelector('[data-testid="player-card-view"]').innerText`);
  assert.match(playerCardText, /SEASON PLAYER CARD[\s\S]*Apps[\s\S]*Goals[\s\S]*Assists/,
    'the player card emphasizes real season totals rather than an invented overall rating');
  assert.match(playerCardText, /Selected season totals/,
    'the Player Card hero shows coverage rather than repeating the context line above');
  await clickTestId('stats-menu-filters');
  await waitFor('the Player Card player selector in Filters',
    `!!document.querySelector('[data-testid="stats-context-player"]')`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="stats-context-player"]')`),
    'the Player Card view provides a player selector in Team scope');
  await clickTestId('stats-context-player');
  await waitFor('the Team Player Card player options', `!!document.querySelector('[data-testid="stats-player-option-starter"]')`);
  await clickTestId('stats-player-option-starter');
  assert.match(
    await evaluate(`document.querySelector('[data-testid="player-card-view"]').innerText`),
    /Starter/,
    'choosing a player updates the Player Card to that player',
  );
  if (process.env.PC_PLAYER_CARD_SCREENSHOT) {
    const image = await cdp('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(process.env.PC_PLAYER_CARD_SCREENSHOT, Buffer.from(image.data, 'base64'));
  }
  await clickTestId('stats-menu-report');
  await waitFor('Report choices before Match Stats',
    `!!document.querySelector('[data-testid="stats-report-match"]')`);
  await clickTestId('stats-report-match');
  await waitFor('Match Stats report', `!!document.querySelector('[data-testid="stats-match-comparison"]')`);
  await clickTestId('stats-menu-filters');
  await waitFor('the Match Stats match selector in Filters',
    `!!document.querySelector('[data-testid="stats-context-match"]')`);
  assert.ok(await evaluate(`!!document.querySelector('[data-testid="stats-context-match"]')`),
    'Match Stats lets the user choose which match to review');
  await clickTestId('stats-menu-report');
  await waitFor('Report choices after Match Stats',
    `!!document.querySelector('[data-testid="stats-report-card"]')`);
  await clickTestId('stats-report-card');
  await waitFor('the Player Card report after switching from Match Stats',
    `!!document.querySelector('[data-testid="player-card-view"]')`);
  await clickTestId('stats-menu-filters');
  await waitFor('the Player Card player selector after Match Stats',
    `!!document.querySelector('[data-testid="stats-context-player"]')`);
  await clickTestId('stats-context-player');
  await waitFor('multi-row Stats player choices', `!!document.querySelector('[data-testid="stats-player-options-grid"]')`);
  assert.equal(
    await evaluate(`getComputedStyle(document.querySelector('[data-testid="stats-player-options-grid"]')).flexWrap`),
    'wrap',
    'Stats player choices wrap into as many rows as needed',
  );
  assert.equal(
    await evaluate(`document.querySelectorAll('[data-testid^="stats-player-option-"]').length`),
    keeperReviewSeed.data.players.length,
    'the expanded player selector shows every player option',
  );
  const playerSelectorTopGap = await evaluate(`(() => {
    const trigger = document.querySelector('[data-testid="stats-context-player"]');
    const grid = document.querySelector('[data-testid="stats-player-options-grid"]');
    return grid.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom;
  })()`);
  assert.ok(Math.abs(playerSelectorTopGap - 8) < 1,
    'the Player choices use the same gap below their selector as Match choices');

  await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(keeperReviewSeed.data))});`,
  });
  await cdp('Page.navigate', { url: `${origin}/teams` });
  await waitFor('Team menu and selector Stats shortcut are available',
    `!!document.querySelector('[data-testid="teams-menu-team"]') &&
    !!document.querySelector('[data-testid="team-context-stats"]')`);
  await setTeamMenuOpen('team', true);
  await waitFor('Team-specific settings are available under the Team menu',
    `!!document.querySelector('[data-testid="team-settings"]')`);
  await clickTestId('team-context-switcher');
  await waitFor('Teams page opens the first step of the shared Team and Season picker',
    `!!document.querySelector('[data-testid="team-context-step-club"]') &&
    !!document.querySelector('[data-testid="team-context-club-option-stats-club"]') &&
    document.querySelector('[data-testid="team-context-switcher"]')?.getAttribute('aria-label')?.includes('Switch season roster')`);
  assert.equal(await evaluate(`(() => {
    const club = document.querySelector('[data-testid="team-context-step-club"]');
    const team = document.querySelector('[data-testid="team-context-step-team"]');
    const season = document.querySelector('[data-testid="team-context-step-season"]');
    const markers = document.querySelectorAll('[data-testid^="team-context-step-marker-"]');
    const connectors = document.querySelectorAll('[data-testid^="team-context-step-connector-"]');
    return club?.getAttribute('aria-label')?.includes('Browser Test Soccer Club Association') &&
      team?.getAttribute('aria-label')?.includes('Browser Test Team') &&
      season?.getAttribute('aria-label')?.includes('Fall 2026') &&
      markers.length === 3 && connectors.length === 2;
  })()`), true,
  'the shared picker shows selected club, team, and season values with connected dot markers');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid^="team-context-team-option-"]')`),
    false, 'team choices are not mixed into the initial club step');
  await clickTestId('team-context-club-option-stats-club');
  await waitFor('choosing a club opens only its teams',
    `!!document.querySelector('[data-testid="team-context-step-team"]') &&
    !!document.querySelector('[data-testid="team-context-team-option-stats-team"]')`);
  assert.equal(await evaluate(`!!document.querySelector('[data-testid^="team-context-option-"]')`),
    false, 'season rosters are not mixed into the team step');
  await clickTestId('team-context-back');
  await waitFor('the selector can return from teams to clubs',
    `!!document.querySelector('[data-testid="team-context-club-option-stats-club"]')`);
  await clickTestId('team-context-club-option-stats-club');
  await waitFor('the selected club reopens its teams',
    `!!document.querySelector('[data-testid="team-context-team-option-stats-team"]')`);
  await clickTestId('team-context-team-option-stats-team');
  await waitFor('choosing a team opens only its season rosters',
    `!!document.querySelector('[data-testid="team-context-step-season"]') &&
    !!document.querySelector('[data-testid="team-context-option-stats-roster"]')`);
  await clickTestId('team-context-back');
  await waitFor('the selector can return from seasons to teams',
    `!!document.querySelector('[data-testid="team-context-team-option-stats-team"]')`);
  await clickTestId('team-context-team-option-stats-team');
  await waitFor('the selected team reopens its season choices',
    `!!document.querySelector('[data-testid="team-context-option-stats-roster"]')`);
  const currentRosterOption = await evaluate(`document.querySelector('[data-testid^="team-context-option-"]')?.getAttribute('data-testid')`);
  assert.ok(currentRosterOption, 'the final picker step lists the exact season roster');
  assert.equal(await evaluate(`document.body.innerText.includes('TEAM & SEASON')`), true,
    'the Teams picker uses the shared three-step Team and Season modal');
  await clickTestId(currentRosterOption);
  await waitFor('roster picker closes after choosing its current roster',
    `!document.querySelector('[data-testid="manage-teams"]')`);
  await clickTestId('team-context-season');
  await waitFor('the Season breadcrumb opens directly to season choices',
    `!!document.querySelector('[data-testid="team-context-option-stats-roster"]') &&
    !document.querySelector('[data-testid^="team-context-club-option-"]') &&
    !document.querySelector('[data-testid^="team-context-team-option-"]')`);
  await clickTestId('team-context-option-stats-roster');
  await waitFor('choosing the current season closes its picker',
    `!document.querySelector('[data-testid="manage-teams"]')`);
  await clickTestId('team-context-team');
  await waitFor('the Team breadcrumb opens directly to team choices',
    `!!document.querySelector('[data-testid="team-context-team-option-stats-team"]') &&
    !document.querySelector('[data-testid^="team-context-club-option-"]') &&
    !document.querySelector('[data-testid^="team-context-option-"]')`);
  await clickTestId('team-context-team-option-stats-team');
  await waitFor('choosing the current team opens its season choices',
    `!!document.querySelector('[data-testid="team-context-option-stats-roster"]')`);
  await clickTestId('team-context-option-stats-roster');
  await waitFor('the Team breadcrumb picker closes after choosing its season',
    `!document.querySelector('[data-testid="manage-teams"]')`);
  const teamStatsSelectorLayout = await evaluate(`(() => {
    const selector = document.querySelector('[data-testid="team-context-switcher-bar"]').getBoundingClientRect();
    const stats = document.querySelector('[data-testid="team-context-stats"]').getBoundingClientRect();
    return {
      sameRow: Math.abs(selector.top - stats.top) < 1 && Math.abs(selector.height - stats.height) < 1,
      gap: stats.left - selector.right,
      headerHasStats: !!document.querySelector('[data-testid="teams-stats-shortcut"]'),
    };
  })()`);
  assert.equal(teamStatsSelectorLayout.sameRow, true,
    'the team Stats shortcut aligns with the Team selector like it does on other pages');
  assert.equal(teamStatsSelectorLayout.gap, 6,
    'the Team selector and Stats shortcut use the shared context-row gap');
  assert.equal(teamStatsSelectorLayout.headerHasStats, false,
    'team Stats is no longer a separate button in the page header');
  await clickTestId('team-context-stats');
  await waitFor('Teams selector Stats shortcut opens the Stats page',
    `!!document.querySelector('[data-testid="stats-controls"]')`);
  const teamStatsRoute = await evaluate(`({
    path: window.location.pathname,
    search: window.location.search,
    report: document.querySelector('[data-testid="stats-menu-report"]')?.getAttribute('aria-label'),
  })`);
  assert.match(teamStatsRoute.report ?? '', /Player Summary/,
    `the Teams selector Stats shortcut opens the selected team's Player Summary (${JSON.stringify(teamStatsRoute)})`);
  await cdp('Page.navigate', { url: `${origin}/teams` });
  await waitFor('Teams page reloads for the Club identity checks',
    `!!document.querySelector('[data-testid="team-overview-roster-count"]')`);
  await waitFor('the selected team overview after page reload',
    `!!document.querySelector('[data-testid="team-overview-roster-count"]') &&
    !!document.querySelector('[data-testid="team-overview-match-count"]')`);
  const selectedTeamOverview = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const roster = data.savedTeams.find((item) => item.id === data.activeTeamId);
    const team = data.teams.find((item) => item.id === roster.teamId);
    const club = data.clubs.find((item) => item.id === team.clubId);
    const completed = roster.matches.filter((item) => item.status === 'ended');
    const scores = completed.map((item) => ({
      team: item.goals.length,
      opponent: item.opponentEvents.filter((event) => event.type === 'goal').length,
    }));
    const record = scores.reduce((current, score) => {
      if (score.team > score.opponent) current.wins += 1;
      else if (score.team < score.opponent) current.losses += 1;
      else current.ties += 1;
      return current;
    }, { wins: 0, losses: 0, ties: 0 });
    const groupForPosition = (position) => {
      if (position === 'GK') return 'goalkeeper';
      if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(position)) return 'defense';
      if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(position)) return 'midfield';
      if (['LW', 'RW', 'CF', 'ST'].includes(position)) return 'attack';
      return null;
    };
    const expectedGroups = { goalkeeper: 0, defense: 0, midfield: 0, attack: 0 };
    roster.players.forEach((player) => {
      const group = groupForPosition(player.primaryPosition);
      if (group) expectedGroups[group] += 1;
    });
    return {
      teamName: document.querySelector('[data-testid="team-overview-team"]').innerText,
      rosterCount: Number(document.querySelector('[data-testid="team-overview-roster-count"]').innerText),
      matchCount: Number.parseInt(document.querySelector('[data-testid="team-overview-match-count"]').innerText, 10),
      record: document.querySelector('[data-testid="team-overview-record-value"]').innerText,
      groupCounts: Object.fromEntries(Object.keys(expectedGroups).map((group) => [
        group,
        Number(document.querySelector('[data-testid="team-overview-group-count-' + group + '"]').innerText),
      ])),
      scores: Array.from(document.querySelectorAll('[data-testid^="team-overview-match-score-"]'))
        .map((node) => node.innerText.trim()).sort(),
      expected: {
        teamName: team.name,
        clubName: club?.name ?? '',
        rosterCount: roster.players.length,
        matchCount: roster.matches.length,
        record: record.wins + '–' + record.losses + '–' + record.ties,
        groupCounts: expectedGroups,
        scores: scores.map((score) => score.team + '–' + score.opponent).sort(),
      },
    };
  })()`);
  assert.equal(selectedTeamOverview.teamName, selectedTeamOverview.expected.teamName,
    'the default overview uses the selected team name');
  assert.equal(selectedTeamOverview.rosterCount, selectedTeamOverview.expected.rosterCount,
    'the default overview uses the selected season roster player count');
  assert.equal(selectedTeamOverview.matchCount, selectedTeamOverview.expected.matchCount,
    'the default overview uses the selected season match count');
  assert.equal(selectedTeamOverview.record, selectedTeamOverview.expected.record,
    'the default overview derives the W-L-T record from completed match goals');
  assert.deepEqual(selectedTeamOverview.groupCounts, selectedTeamOverview.expected.groupCounts,
    'the default overview counts roster players by their primary position groups');
  assert.deepEqual(selectedTeamOverview.scores, selectedTeamOverview.expected.scores,
    'the default overview shows the team-opponent score for each completed match');
  const overviewSurface = await evaluate(`(() => {
    const style = getComputedStyle(document.querySelector('[data-testid="team-overview-identity"]'));
    return {
      background: style.backgroundColor,
      borderWidth: style.borderTopWidth,
      radius: parseFloat(style.borderTopLeftRadius),
    };
  })()`);
  assert.notEqual(overviewSurface.background, 'rgba(0, 0, 0, 0)',
    'the default team overview uses a visible card surface');
  assert.equal(overviewSurface.borderWidth, '1px',
    'the default team overview uses the shared card outline');
  assert.ok(overviewSurface.radius >= 12,
    'the default team overview uses the rounded card shape');
  await setTeamMenuOpen('club', true);
  await waitFor('Club menu shows the selected club details',
    `document.querySelector('[data-testid="team-club-name"]')?.innerText.includes(${JSON.stringify(selectedTeamOverview.expected.clubName)})`);
  await setTeamMenuOpen('team', true);
  await waitFor('Team menu shows coach contact and detail cards',
    `!!document.querySelector('[data-testid="team-coach-contact-section"]') &&
    !!document.querySelector('[data-testid="team-kits-card"]') &&
    !!document.querySelector('[data-testid="team-venue-card"]')`);
  const coachToKitsGap = await evaluate(`(() => {
    const coach = document.querySelector('[data-testid="team-coach-contact-section"]')?.getBoundingClientRect();
    const kits = document.querySelector('[data-testid="team-kits-card"]')?.getBoundingClientRect();
    return coach && kits ? kits.top - coach.bottom : null;
  })()`);
  assert.ok(coachToKitsGap >= 8,
    `Team Kits has clear separation from Coach Contact (${coachToKitsGap}px)`);
  await clickTestId('team-venue-card-toggle');
  await waitFor('the Team Venue card opens its own editor',
    `!!document.querySelector('[data-testid="team-home-venue-address"]')`);
  await setInput('team-home-venue-address', '');
  await setInput('team-home-venue-map-link',
    'https://www.google.com/maps/place/1100+Main+St,+Grand+Rapids,+MI+49503/');
  await clickTestId('team-home-venue-save');
  await waitFor('a Google Maps place link fills and saves its readable address', `(() => {
    const address = document.querySelector('[data-testid="team-home-venue-address"]');
    return address?.value === '1100 Main St, Grand Rapids, MI 49503' &&
      !!document.querySelector('[data-testid="team-home-venue-save"]');
  })()`);
  await clickTestId('team-venue-card-toggle');
  await waitFor('the saved venue appears in its single summary card', `(() => {
    const card = document.querySelector('[data-testid="team-venue-card"]');
    return card?.innerText.includes('1100 Main St, Grand Rapids, MI 49503') &&
      !document.querySelector('[data-testid="team-home-venue-address"]');
  })()`);
  assert.equal(await evaluate(`(() => {
    const teamCard = document.querySelector('[data-testid="team-coach-contact-section"]');
    const venueCard = document.querySelector('[data-testid="team-venue-card"]');
    return !teamCard?.innerText.includes('1100 Main St, Grand Rapids, MI 49503') &&
      venueCard?.innerText.includes('1100 Main St, Grand Rapids, MI 49503');
  })()`), true, 'venue details are not repeated in coach contact details');
  await waitFor('Team settings sit directly below Team details',
    `location.pathname === '/teams' &&
    !!document.querySelector('[data-testid="team-settings"]') &&
    !!document.querySelector('[data-testid="team-settings-section-match"]') &&
    !!document.querySelector('[data-testid="team-settings-section-players"]')`);
  const teamSettingsSectionWidth = await evaluate(`(() => {
    const sectionNode = document.querySelector('[data-testid="team-settings"]');
    const section = sectionNode.getBoundingClientRect();
    return {
      section: section.width,
      left: section.left,
      right: section.right,
      viewport: window.innerWidth,
      background: getComputedStyle(sectionNode).backgroundColor,
    };
  })()`);
  assert.ok(teamSettingsSectionWidth.left >= 0 &&
    teamSettingsSectionWidth.right <= teamSettingsSectionWidth.viewport,
    `Team Settings fits within the viewport (${JSON.stringify(teamSettingsSectionWidth)})`);
  assert.equal(teamSettingsSectionWidth.background, 'rgba(0, 0, 0, 0)',
    'Team Settings controls sit on the page background rather than inside the navigation row');
  const detailCardWidths = await evaluate(`[
    document.querySelector('[data-testid="team-kits-card"]').getBoundingClientRect().width,
    document.querySelector('[data-testid="team-venue-card"]').getBoundingClientRect().width,
  ]`);
  assert.ok(detailCardWidths.every((width) => width > 0) && detailCardWidths[0] === detailCardWidths[1],
    `Team Kits and Team Venue have the same full-width card sizing (${JSON.stringify(detailCardWidths)})`);
  await setTeamMenuOpen('team', false);
  await waitFor('closing Team returns to the Teams overview',
    `!!document.querySelector('[data-testid="team-overview"]') &&
    !document.querySelector('[data-testid="team-coach-contact-section"]') &&
    !document.querySelector('[data-testid="team-settings"]')`);
  await cdp('Page.navigate', { url: `${origin}/teams` });
  await waitFor('Teams page reloads to the default overview',
    `!!document.querySelector('[data-testid="team-overview"]') &&
    !!document.querySelector('[data-testid="teams-detail-menus"]')`);
  for (const [menuId, detailId] of [
    ['teams-menu-club', 'team-club-section'],
    ['teams-menu-team', 'team-coach-contact-section'],
    ['teams-menu-season', 'team-season-details'],
  ]) {
    const menu = menuId.replace('teams-menu-', '');
    await setTeamMenuOpen(menu, true);
    await waitFor(`${detailId} is available from its menu`,
      `!!document.querySelector('[data-testid="${detailId}"]')`);
    await setTeamMenuOpen(menu, false);
  }
  assert.equal(await evaluate(`!document.querySelector('[data-testid="team-club-team-picker"]') &&
    !document.querySelector('[data-testid="team-season-picker"]')`), true,
    'the detail cards do not repeat selectors already available in the top picker');
  if (false) {
    await waitFor('legacy team selector menu', `!!document.querySelector('[data-testid="teams-menu-team"]')`);
  assert.equal(await evaluate(`(() => {
    const club = document.querySelector('[data-testid="team-club-identity"]');
    const team = document.querySelector('[data-testid="team-club-team-picker"]');
    const season = document.querySelector('[data-testid="team-season-section"]');
    return !!club && !!team && !!season &&
      club.getBoundingClientRect().top < team.getBoundingClientRect().top &&
      team.getBoundingClientRect().top < season.getBoundingClientRect().top;
  })()`), true, 'Club & Season follows the Club → Team → Season hierarchy');
  const collapsedManagementPickers = await evaluate(`(() => {
    const teamPicker = document.querySelector('[data-testid="team-club-team-picker"]');
    const seasonPicker = document.querySelector('[data-testid="team-season-picker"]');
    return {
      teamPicker: !!teamPicker,
      seasonPicker: !!seasonPicker,
      teamExpanded: teamPicker?.getAttribute('aria-expanded'),
      seasonExpanded: seasonPicker?.getAttribute('aria-expanded'),
      teamText: teamPicker?.textContent,
      seasonText: seasonPicker?.textContent,
      teamOptions: !!document.querySelector('[data-testid="team-club-team-options"]'),
      seasonOptions: !!document.querySelector('[data-testid="team-season-options"]'),
    };
  })()`);
  assert.ok(collapsedManagementPickers.teamPicker && collapsedManagementPickers.seasonPicker
    && collapsedManagementPickers.teamExpanded === 'false'
    && collapsedManagementPickers.seasonExpanded === 'false'
    && collapsedManagementPickers.teamText.includes('Browser Test Team')
    && collapsedManagementPickers.seasonText.includes('Fall 2026')
    && !collapsedManagementPickers.teamOptions
    && !collapsedManagementPickers.seasonOptions,
  `collapsed pickers show the current team and season: ${JSON.stringify(collapsedManagementPickers)}`);
  assert.equal(await evaluate(`(() => {
    const teamGroup = document.querySelector('[data-testid="team-club-team-picker-group"]');
    const seasonHeading = document.querySelector('[data-testid="team-season-heading"]');
    const seasonPicker = document.querySelector('[data-testid="team-season-picker"]');
    const addSeason = document.querySelector('[data-testid="team-add-season"]');
    const pickerRect = seasonPicker.getBoundingClientRect();
    const addRect = addSeason.getBoundingClientRect();
    return !!teamGroup &&
      teamGroup.children.length === 1 &&
      teamGroup.firstElementChild?.getAttribute('data-testid') === 'team-club-team-picker' &&
      !seasonHeading &&
      Math.abs(pickerRect.top - addRect.top) < 1 &&
      Math.abs(pickerRect.height - addRect.height) < 1 &&
      addRect.left > pickerRect.left &&
      addRect.right <= document.querySelector('[data-testid="team-season-picker-row"]').getBoundingClientRect().right;
  })()`), true, 'redundant headings are removed and Add season aligns beside its picker');
  await clickTestId('team-club-team-picker');
  await waitFor('the club team picker options', `!!document.querySelector('[data-testid="team-club-team-stats-team"]')`);
  const clubMenuShape = await evaluate(`(() => {
    const section = document.querySelector('[data-testid="team-club-section"]');
    const club = section.querySelector('[data-testid="team-club-identity"]');
    const overview = document.querySelector('[data-testid="team-overview-identity"]');
    const teamDivider = section.querySelector('[data-testid="team-club-teams-divider"]');
    const managementDivider = document.querySelector('[data-testid="team-management-section-divider"]');
    const clubHeading = document.querySelector('[data-testid="team-club-heading"]');
    const clubName = section.querySelector('[data-testid="team-club-name"]');
    const overviewName = document.querySelector('[data-testid="team-overview-team"]');
    const clubEdit = section.querySelector('[data-testid="team-club-edit"]');
    const team = section.querySelector('[data-testid="team-club-team-stats-team"]');
    const copy = team.querySelector('[data-testid="team-club-copy-stats-team"]');
    const check = team.querySelector('[data-testid="team-club-selected-stats-team"]');
    const pencil = team.querySelector('[data-testid="team-edit-team-stats-team"]');
    const checkRect = check.getBoundingClientRect();
    const copyRect = copy.getBoundingClientRect();
    const pencilRect = pencil.getBoundingClientRect();
    const clubEditRect = clubEdit.getBoundingClientRect();
    const rowStyle = getComputedStyle(team);
    const teamDividerRect = teamDivider.getBoundingClientRect();
    const managementDividerRect = managementDivider.getBoundingClientRect();
    return {
      sectionRadius: parseFloat(getComputedStyle(section).borderTopLeftRadius),
      sectionBackground: getComputedStyle(section).backgroundColor,
      clubRadius: parseFloat(getComputedStyle(club).borderTopLeftRadius),
      clubBackground: getComputedStyle(club).backgroundColor,
      clubBorderWidth: getComputedStyle(club).borderTopWidth,
      overviewRadius: parseFloat(getComputedStyle(overview).borderTopLeftRadius),
      overviewBackground: getComputedStyle(overview).backgroundColor,
      clubHeight: club.getBoundingClientRect().height,
      clubTitleMatchesOverview: getComputedStyle(clubName).fontSize === getComputedStyle(overviewName).fontSize
        && getComputedStyle(clubName).fontWeight === getComputedStyle(overviewName).fontWeight,
      clubEyebrowIsSecondary: parseFloat(getComputedStyle(clubHeading).fontSize)
        < parseFloat(getComputedStyle(clubName).fontSize),
      teamDividerWidth: teamDividerRect.width,
      sectionWidth: section.getBoundingClientRect().width,
      managementDividerWidth: managementDividerRect.width,
      teamRadius: parseFloat(getComputedStyle(team).borderTopLeftRadius),
      teamEdit: !!pencil,
      clubEdit: !!clubEdit,
      clubEditSize: [clubEditRect.width, clubEditRect.height],
      clubEditHasVisibleLabel: clubEdit.textContent.includes('Edit club'),
      selectedCheck: !!check,
      checkAfterDetails: checkRect.left >= copyRect.right,
      checkBeforePencil: checkRect.right <= pencilRect.left,
      pencilSize: [pencilRect.width, pencilRect.height],
      rowInsets: [rowStyle.paddingLeft, rowStyle.paddingRight, rowStyle.gap],
      activeLabel: team.textContent.includes('Active'),
    };
  })()`);
  assert.equal(clubMenuShape.sectionRadius, 0,
    `The expanded Club menu sits directly on the page background (${JSON.stringify(clubMenuShape)})`);
  assert.equal(clubMenuShape.sectionBackground, 'rgba(0, 0, 0, 0)',
    'The expanded Club menu has no extra filled surface behind its contents');
  assert.equal(clubMenuShape.clubRadius, clubMenuShape.overviewRadius,
    'the Club identity card uses the same corner radius as the default team overview');
  assert.equal(clubMenuShape.clubBackground, clubMenuShape.overviewBackground,
    'the Club identity card uses the same surface color as the default team overview');
  assert.equal(clubMenuShape.clubBorderWidth, '1px',
    'the Club identity card uses the standard outlined card surface');
  assert.ok(clubMenuShape.clubHeight > 52,
    `club identity has room for its card hierarchy (${clubMenuShape.clubHeight}px)`);
  assert.equal(clubMenuShape.clubTitleMatchesOverview, true,
    'the Club name uses the same title size and weight as the default team overview');
  assert.equal(clubMenuShape.clubEyebrowIsSecondary, true,
    'the Club label is visually secondary to the club name');
  assert.ok(clubMenuShape.teamRadius > 0,
    'individual team rows retain their selectable record surfaces');
  assert.ok(clubMenuShape.teamDividerWidth < clubMenuShape.sectionWidth * 0.8,
    'the club identity and team list use a short inset divider');
  assert.ok(clubMenuShape.managementDividerWidth < clubMenuShape.sectionWidth * 0.8,
    'the season and club groups use a short inset divider');
  assert.equal(clubMenuShape.teamEdit, true, 'each team row has a direct edit action');
  assert.equal(clubMenuShape.clubEdit, true, 'the club has an edit action');
  assert.deepEqual(clubMenuShape.clubEditSize, [40, 40], 'club edit uses the same icon-only action size as team edit');
  assert.equal(clubMenuShape.clubEditHasVisibleLabel, false,
    'club edit is a compact icon action, not a separate filled label button');
  assert.equal(clubMenuShape.selectedCheck, true, 'the selected team uses a green checkmark');
  assert.equal(clubMenuShape.checkAfterDetails, true, 'the checkmark sits in the trailing selection slot');
  assert.equal(clubMenuShape.checkBeforePencil, true, 'the checkmark comes immediately before the pencil action');
  assert.deepEqual(clubMenuShape.pencilSize, [40, 40], 'team edit uses the same 40px icon slot as season edit');
  assert.deepEqual(clubMenuShape.rowInsets, ['11px', '3px', '3px'],
    'team rows use the same horizontal insets and action spacing as season rows');
  assert.equal(clubMenuShape.activeLabel, false, 'the Club menu does not use an Active text badge');
  await clickTestId('team-club-team-picker');
  await clickTestId('team-season-picker');
  await waitFor('the season roster picker options', `!!document.querySelector('[data-testid="team-season-option-stats-roster"]')`);
  const seasonOptionHeight = await evaluate(
    `document.querySelector('[data-testid="team-season-option-stats-roster"]').getBoundingClientRect().height`,
  );
  assert.ok(seasonOptionHeight >= 40 && seasonOptionHeight <= 54,
    `season rows stay compact at the configured UI scale (${seasonOptionHeight}px)`);
  assert.equal(await evaluate(`document.querySelector('[data-testid="team-season-picker"]')?.textContent.includes('Fall 2026')`),
    true, 'the season dropdown trigger displays the selected season');
  }
  if (process.env.PC_CLUB_SEASON_SCREENSHOT) {
    const image = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(process.env.PC_CLUB_SEASON_SCREENSHOT, Buffer.from(image.data, 'base64'));
  }
  await setTeamMenuOpen('club', true);
  await waitFor('the Club edit action is available',
    `!!document.querySelector('[data-testid="team-club-section"]') &&
    !!document.querySelector('[data-testid="team-club-edit"]')`);
  await clickTestId('team-club-edit');
  await waitFor('Club and team identity editor',
    `!!document.querySelector('[data-testid="season-roster-club"]') &&
    !document.querySelector('[data-testid="season-roster-team"]') &&
    !document.querySelector('[data-testid="season-roster-start-date"]')`);
  const clubFormBounds = await evaluate(`(() => {
    const sheet = document.querySelector('[data-testid="season-roster-sheet"]').getBoundingClientRect();
    const ids = [
      'season-roster-club',
      'season-roster-club-code',
      'season-roster-club-affiliation',
      'season-roster-club-contact-name',
      'season-roster-club-contact-phone-container',
      'season-roster-club-contact-email',
    ];
    return ids.map((id) => {
      const element = document.querySelector('[data-testid="' + id + '"]');
      const rect = element.getBoundingClientRect();
      return {
        id,
        leftInset: rect.left - sheet.left,
        rightInset: sheet.right - rect.right,
        withinViewport: rect.left >= 0 && rect.right <= window.innerWidth,
      };
    });
  })()`);
  assert.ok(clubFormBounds.every((field) =>
    field.leftInset >= 10 && field.rightInset >= 10 && field.withinViewport),
  `club form fields stay inside the modal on a phone screen: ${JSON.stringify(clubFormBounds)}`);
  if (process.env.PC_CLUB_MODAL_SCREENSHOT) {
    const image = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(process.env.PC_CLUB_MODAL_SCREENSHOT, Buffer.from(image.data, 'base64'));
  }
  await setTeamMenuOpen('club', true);
  const identityBeforeSave = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const roster = data.savedTeams.find((item) => item.id === 'stats-roster');
    const season = data.seasons.find((item) => item.id === roster.seasonId);
    return { clubId: roster.clubId, teamId: roster.teamId, seasonId: roster.seasonId, startDate: season.startDate, endDate: season.endDate };
  })()`);
  await evaluate(`(() => {
    const input = document.querySelector('[data-testid="season-roster-club"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'Browser Updated Club');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await waitFor('club identity field updates', `document.querySelector('[data-testid="season-roster-club"]').value === 'Browser Updated Club'`);
  await setInput('season-roster-club-affiliation', 'State Youth Soccer');
  await setInput('season-roster-club-contact-name', 'Jordan Coach');
  await setInput('season-roster-club-contact-phone', '1 (555) 010-2026');
  await setInput('season-roster-club-contact-email', 'jordan.updated@example.org');
  await waitFor('club phone uses one editable, formatted text field',
    `(() => {
      const input = document.querySelector('[data-testid="season-roster-club-contact-phone"]');
      const container = document.querySelector('[data-testid="season-roster-club-contact-phone-container"]');
      return input?.value === '1 (555) 010-2026' &&
        input?.placeholder === '1 (###) ###-####' &&
        input?.tagName === 'INPUT' &&
        container?.querySelectorAll('input').length === 1;
    })()`);
  await clickTestId('season-roster-save');
  await waitFor('club identity saves without changing season membership',
    `(() => {
      const club = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).clubs.find((item) => item.id === 'stats-club');
      return club?.name === 'Browser Updated Club' &&
        club?.affiliation === 'State Youth Soccer' &&
        club?.contactName === 'Jordan Coach' &&
        club?.contactPhone === '1 (555) 010-2026' &&
        club?.contactEmail === 'jordan.updated@example.org';
    })()`);
  const identityAfterSave = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const roster = data.savedTeams.find((item) => item.id === 'stats-roster');
    const season = data.seasons.find((item) => item.id === roster.seasonId);
    return { clubId: roster.clubId, teamId: roster.teamId, seasonId: roster.seasonId, startDate: season.startDate, endDate: season.endDate };
  })()`);
  assert.deepEqual(identityAfterSave, identityBeforeSave,
    'editing club identity preserves roster links and season dates');
  assert.equal(await evaluate(
    `document.querySelector('[data-testid="team-club-profile-details"]')?.textContent.includes('State Youth Soccer') &&
      document.querySelector('[data-testid="team-club-profile-details"]')?.textContent.includes('1 (555) 010-2026') &&
      document.querySelector('[data-testid="team-club-profile-details"]')?.textContent.includes('jordan.updated@example.org') &&
      (() => {
        const ids = ['team-club-affiliation-row', 'team-club-contact-name-row', 'team-club-contact-phone-row', 'team-club-contact-email-row'];
        const tops = ids.map((id) => document.querySelector('[data-testid="' + id + '"]')?.getBoundingClientRect().top);
        return tops.every(Number.isFinite) && tops[0] < tops[1] && tops[1] < tops[2] && tops[2] < tops[3];
      })() &&
      getComputedStyle(document.querySelector('[data-testid="team-club-profile-details"]')).backgroundColor === 'rgba(0, 0, 0, 0)'`,
  ), true, 'club contact details appear in affiliation, name, phone, email order');
  await setTeamMenuOpen('team', true);
  assert.equal(await evaluate(
    `document.querySelector('[data-testid="team-coach-contact-edit"]')?.getAttribute('aria-label')`,
  ), 'Edit coach contact', 'the Team overview exposes a direct coach-contact editor');
  await clickTestId('team-coach-contact-edit');
  await waitFor('Team-only identity editor',
    `!!document.querySelector('[data-testid="season-roster-team"]') &&
    !!document.querySelector('[data-testid="season-roster-team-coach-profile"]') &&
    !document.querySelector('[data-testid="season-roster-club"]') &&
    !document.querySelector('[data-testid="season-roster-start-date"]')`);
  await evaluate(`(() => {
    const input = document.querySelector('[data-testid="season-roster-team"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(input, 'Browser Updated Team');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  await waitFor('team identity field updates',
    `document.querySelector('[data-testid="season-roster-team"]').value === 'Browser Updated Team'`);
  await setInput('season-roster-team-coach-name', 'Casey Coach');
  await setInput('season-roster-team-coach-phone', '1 (555) 010-3030');
  await setInput('season-roster-team-coach-email', 'casey@example.org');
  await waitFor('team coach phone is one editable, formatted field',
    `(() => {
      const input = document.querySelector('[data-testid="season-roster-team-coach-phone"]');
      const container = document.querySelector('[data-testid="season-roster-team-coach-phone-container"]');
      return input?.value === '1 (555) 010-3030' &&
        input?.tagName === 'INPUT' &&
        container?.querySelectorAll('input').length === 1;
    })()`);
  await evaluate(`(() => {
    const input = document.querySelector('[data-testid="season-roster-team-coach-phone"]');
    input.focus();
    input.setSelectionRange(9, 9);
    input.dispatchEvent(new Event('select', { bubbles: true }));
    return input.selectionStart === 9;
  })()`);
  await cdp('Input.insertText', { text: '9' });
  await waitFor('a digit can be inserted at an interior phone cursor',
    `document.querySelector('[data-testid="season-roster-team-coach-phone"]')?.value === '1 (555) 091-0303'`);
  await setInput('season-roster-team-coach-phone', '1 (555) 010-3030');
  await clickTestId('season-roster-save');
  await waitFor('team identity saves to its team record',
    `(() => {
      const team = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).teams.find((item) => item.id === 'stats-team');
      return team?.name === 'Browser Updated Team' &&
        team?.coachName === 'Casey Coach' &&
        team?.coachPhone === '1 (555) 010-3030' &&
        team?.coachEmail === 'casey@example.org';
    })()`);
  assert.equal(await evaluate(
    `(() => {
      const ids = ['team-coach-contact-name', 'team-coach-contact-phone', 'team-coach-contact-email'];
      const tops = ids.map((id) => document.querySelector('[data-testid="' + id + '"]')?.getBoundingClientRect().top);
      const text = document.querySelector('[data-testid="team-coach-contact-details"]')?.textContent ?? '';
      return tops.every(Number.isFinite) && tops[0] < tops[1] && tops[1] < tops[2] &&
        text.includes('Casey Coach') && text.includes('1 (555) 010-3030') && text.includes('casey@example.org');
    })()`,
  ), true, 'the coach contact card displays name, phone, and email in order');
  if (process.env.PC_TEAM_COACH_SCREENSHOT) {
    const image = await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
    fs.writeFileSync(process.env.PC_TEAM_COACH_SCREENSHOT, Buffer.from(image.data, 'base64'));
  }
  assert.equal(await evaluate(`(() => {
    const club = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).clubs.find((item) => item.id === 'stats-club');
    return club?.affiliation === 'State Youth Soccer' &&
      club?.contactName === 'Jordan Coach' &&
      club?.contactPhone === '1 (555) 010-2026' &&
      club?.contactEmail === 'jordan.updated@example.org';
  })()`), true, 'editing a team does not erase its club profile');
  await waitFor('the overview and coach contact remain visible after editing',
    `document.querySelector('[data-testid="team-overview-team"]')?.textContent.includes('Browser Updated Team') &&
    !!document.querySelector('[data-testid="team-coach-contact-section"]')`);
  await setTeamMenuOpen('season', true);
  await clickTestId('team-season-edit-active');
  await waitFor('Season-only editor',
    `!!document.querySelector('[data-testid="season-roster-start-date"]') &&
    !document.querySelector('[data-testid="season-roster-club"]')`);
  await clickTestId('season-roster-close');
  const beforeAddSeason = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const roster = data.savedTeams.find((item) => item.id === 'stats-roster');
    const season = data.seasons.find((item) => item.id === roster.seasonId);
    return {
      rosterCount: data.savedTeams.length,
      rosterIds: data.savedTeams.map((item) => item.id),
      teamId: roster.teamId,
      clubId: roster.clubId,
      seasonId: roster.seasonId,
      startDate: season.startDate,
      endDate: season.endDate,
      matchCount: roster.matches.length,
    };
  })()`);
  await clickTestId('team-add-season');
  await waitFor('Add season form uses the selected team',
    `document.querySelector('[data-testid="season-roster-title"]')?.textContent?.includes('Add season') &&
    !!document.querySelector('[data-testid="season-roster-start-date"]') &&
    !!document.querySelector('[data-testid="season-roster-end-date"]') &&
    !document.querySelector('[data-testid="season-roster-club"]') &&
    !document.querySelector('[data-testid="season-roster-team"]') &&
    !!document.querySelector('[data-testid="season-roster-start-copy"]') &&
    !!document.querySelector('[data-testid="season-roster-start-empty"]')`);
  assert.ok(await evaluate(`document.querySelector('[data-testid="season-roster-add-season-intro"]').textContent.includes('Browser Updated Team')`),
    'the Add season form identifies the team receiving the new season roster');
  await setInput('season-roster-start-date', '07/01/2027');
  await setInput('season-roster-end-date', '06/30/2028');
  await clickTestId('season-roster-save');
  await waitFor('new season roster saves to the existing team',
    `(() => {
      const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
      return data.savedTeams.length === ${beforeAddSeason.rosterCount + 1} &&
        data.savedTeams.some((item) =>
          !${JSON.stringify(beforeAddSeason.rosterIds)}.includes(item.id) &&
          item.teamId === '${beforeAddSeason.teamId}');
    })()`);
  const afterAddSeason = await evaluate(`(() => {
    const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
    const previous = data.savedTeams.find((item) => item.id === 'stats-roster');
    const added = data.savedTeams.find((item) =>
      !${JSON.stringify(beforeAddSeason.rosterIds)}.includes(item.id));
    const previousSeason = data.seasons.find((item) => item.id === previous.seasonId);
    const addedSeason = data.seasons.find((item) => item.id === added.seasonId);
    return {
      activeTeamId: data.activeTeamId,
      addedId: added.id,
      addedClubId: added.clubId,
      addedTeamId: added.teamId,
      addedStartDate: addedSeason.startDate,
      addedEndDate: addedSeason.endDate,
      addedMatchCount: added.matches.length,
      addedPlayers: added.players.length,
      previousClubId: previous.clubId,
      previousTeamId: previous.teamId,
      previousSeasonId: previous.seasonId,
      previousStartDate: previousSeason.startDate,
      previousEndDate: previousSeason.endDate,
      previousMatchCount: previous.matches.length,
      previousPlayers: previous.players.length,
    };
  })()`);
  assert.equal(afterAddSeason.activeTeamId, afterAddSeason.addedId,
    'the newly created season roster becomes the active roster');
  assert.equal(afterAddSeason.addedClubId, beforeAddSeason.clubId,
    'the new season remains under the selected club');
  assert.equal(afterAddSeason.addedTeamId, beforeAddSeason.teamId,
    'the new season reuses the selected team');
  assert.equal(afterAddSeason.addedStartDate, '2027-07-01');
  assert.equal(afterAddSeason.addedEndDate, '2028-06-30');
  assert.equal(afterAddSeason.addedMatchCount, 0,
    'a new season starts without carrying over previous match history');
  assert.equal(afterAddSeason.addedPlayers, afterAddSeason.previousPlayers,
    'Copy current starts the new season with the current players');
  assert.equal(afterAddSeason.previousClubId, beforeAddSeason.clubId);
  assert.equal(afterAddSeason.previousTeamId, beforeAddSeason.teamId);
  assert.equal(afterAddSeason.previousSeasonId, beforeAddSeason.seasonId);
  assert.equal(afterAddSeason.previousStartDate, beforeAddSeason.startDate);
  assert.equal(afterAddSeason.previousEndDate, beforeAddSeason.endDate);
  assert.equal(afterAddSeason.previousMatchCount, beforeAddSeason.matchCount,
    'creating a season preserves the previous roster and its match history');
  await setTeamMenuOpen('team', true);
  await waitFor('Team menu exposes its settings sections',
    `location.pathname === '/teams' &&
    !!document.querySelector('[data-testid="team-settings"]')`);
  assert.equal(await evaluate(`(() => {
    const bounds = (id) => document.querySelector('[data-testid="' + id + '"]').getBoundingClientRect();
    const between = (topId, dividerId, bottomId) => {
      const top = bounds(topId);
      const divider = bounds(dividerId);
      const bottom = bounds(bottomId);
      return divider.top >= top.bottom && divider.bottom <= bottom.top;
    };
    return between('team-kits-card', 'team-settings-divider-kits-venue', 'team-venue-card') &&
      between('team-venue-card', 'team-settings-divider-venue-match', 'team-settings-section-match') &&
      between('team-settings-section-match', 'team-settings-divider-players', 'team-settings-section-players');
  })()`), true, 'inset dividers separate all adjacent Team dropdowns');
  await waitFor('Team settings sections start collapsed', `[
    'team-settings-section-match', 'team-settings-section-players'
  ].every((id) => document.querySelector('[data-testid="' + id + '"]')?.getAttribute('aria-expanded') === 'false')`);
  assert.equal(await evaluate(`(() => {
    const toggle = document.querySelector('[data-testid="team-kits-card-toggle"]');
    const preview = document.querySelector('[data-testid="team-kits-jersey-preview"]');
    return !!toggle && !!preview && toggle.contains(preview);
  })()`), true, 'the closed Team Kits dropdown shows jersey previews in its header');
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="team-kits-setting"]')`), false,
    'the Team Kits editor stays closed until its card is opened');
  await clickTestId('team-kits-card-toggle');
  await clickTestId('team-venue-card-toggle');
  await clickTestId('team-settings-section-match');
  await clickTestId('team-settings-section-players');
  await waitFor('detail controls and peer setting dropdowns open independently', `[
    'team-kits-card-toggle', 'team-venue-card-toggle'
  ].every((id) => document.querySelector('[data-testid="' + id + '"]')?.getAttribute('aria-expanded') === 'true') &&
  [
    'team-settings-section-match', 'team-settings-section-players'
  ].every((id) => document.querySelector('[data-testid="' + id + '"]')?.getAttribute('aria-expanded') === 'true') &&
  !!document.querySelector('[data-testid="team-position-fit-preferences"]')`);
  assert.equal(await evaluate(`(() =>
    !document.querySelector('[data-testid="team-kits-jersey-preview"]') &&
    !!document.querySelector('[data-testid="kit-colors-preview"]')
  )()`), true, 'the open Team Kits card shows the editor preview without duplicating its compact preview');
  await waitFor('expanded Team Kits controls',
    `!!document.querySelector('[data-testid="kit-field-count-control"]')`);
  const teamSettingsSurfaceColors = await evaluate(`(() => {
    const settings = document.querySelector('[data-testid="team-settings"]');
    const kits = document.querySelector('[data-testid="team-kits-setting"]');
    const kitToggle = document.querySelector('[data-testid="team-kits-card-toggle"]');
    const kitCard = document.querySelector('[data-testid="team-kits-card"]');
    const homeVenue = document.querySelector('[data-testid="team-home-venue"]');
    const homeVenueToggle = document.querySelector('[data-testid="team-venue-card-toggle"]');
    const homeVenueCard = document.querySelector('[data-testid="team-venue-card"]');
    const countControl = document.querySelector('[data-testid="kit-field-count-control"]');
    const age = document.querySelector('[data-testid="team-age-profile"]');
    const agePickerRow = document.querySelector('[data-testid="team-age-picker-row"]');
    const agePicker = document.querySelector('[data-testid="age-group-picker-toggle"]');
    const periodLength = document.querySelector('[data-testid="team-period-length"]');
    const periodLengthLabel = document.querySelector('[data-testid="team-period-length-label"]');
    const periodLengthInput = document.querySelector('[data-testid="team-period-length-input"]');
    const periodLengthUnit = document.querySelector('[data-testid="team-period-length-unit"]');
    const ageDefault = document.querySelector('[data-testid="team-period-length-age-default"]');
    const footFit = document.querySelector('[data-testid="team-position-fit-preferences"]');
    const playerFitDivider = document.querySelector('[data-testid="team-player-fit-divider"]');
    const footFitDivider = document.querySelector('[data-testid="team-foot-fit-divider-wideMidfielders"]');
    const unselectedFootChoice = document.querySelector('[data-testid="team-foot-fit-backs-left-opposite-side"]');
    const settingGroups = ['team-age-profile', 'team-period-length', 'team-rating-setting',
      'team-position-fit-preferences', 'team-settings-group-match', 'team-settings-group-players'];
    const settingsGroupOrder = ['team-settings-group-match', 'team-settings-group-players'].map((id) => {
      const group = document.querySelector('[data-testid="' + id + '"]');
      return group.firstElementChild.firstElementChild.textContent.trim();
    });
    return {
      settings: getComputedStyle(settings).backgroundColor,
      kits: getComputedStyle(kits).backgroundColor,
      kitCard: getComputedStyle(kitCard).backgroundColor,
      kitToggle: getComputedStyle(kitToggle).backgroundColor,
      homeVenue: getComputedStyle(homeVenue).backgroundColor,
      homeVenueToggle: getComputedStyle(homeVenueToggle).backgroundColor,
      homeVenueCard: getComputedStyle(homeVenueCard).backgroundColor,
      kitToggleRadius: parseFloat(getComputedStyle(kitToggle).borderRadius),
      homeVenueToggleRadius: parseFloat(getComputedStyle(homeVenueToggle).borderRadius),
      kitToggleHeight: kitToggle.getBoundingClientRect().height,
      homeVenueToggleHeight: homeVenueToggle.getBoundingClientRect().height,
      groupSurfaces: settingGroups.map((id) => {
        const style = getComputedStyle(document.querySelector('[data-testid="' + id + '"]'));
        return { background: style.backgroundColor, borderWidth: style.borderTopWidth };
      }),
      settingsGroupOrder,
      groupHeadingStyle: {
        fontSize: parseFloat(getComputedStyle(document.querySelector('[data-testid="team-settings-group-match"]').firstElementChild.firstElementChild).fontSize),
        color: getComputedStyle(document.querySelector('[data-testid="team-settings-group-match"]').firstElementChild.firstElementChild).color,
      },
      groupHeaderSurface: (() => {
        const style = getComputedStyle(document.querySelector('[data-testid="team-settings-section-match"]'));
        return {
          background: style.backgroundColor,
          borderWidth: style.borderTopWidth,
          radius: parseFloat(style.borderTopLeftRadius),
        };
      })(),
      controlTitleStyle: {
        fontSize: parseFloat(getComputedStyle(periodLengthLabel).fontSize),
        color: getComputedStyle(periodLengthLabel).color,
      },
      countControl: getComputedStyle(countControl).backgroundColor,
      quantityLabel: countControl.textContent,
      footFit: getComputedStyle(footFit).backgroundColor,
      footFitDivider: {
        width: footFitDivider.getBoundingClientRect().width,
        containerWidth: footFit.getBoundingClientRect().width,
        height: getComputedStyle(footFitDivider).height,
      },
      unselectedFootChoice: getComputedStyle(unselectedFootChoice).backgroundColor,
      unselectedFootChoiceHeight: Math.round(unselectedFootChoice.getBoundingClientRect().height),
      age: getComputedStyle(age).backgroundColor,
      agePickerLayout: {
        rowWidth: agePickerRow.getBoundingClientRect().width,
        controlWidth: agePicker.getBoundingClientRect().width,
        controlRight: agePicker.getBoundingClientRect().right,
        rowRight: agePickerRow.getBoundingClientRect().right,
      },
      periodLengthLabel: periodLengthLabel.textContent.trim(),
      periodLengthUnit: periodLengthUnit.textContent.trim(),
      periodLengthHasRedundantVisibleLabel: periodLength.textContent.includes('Minutes per half'),
      periodLengthLayout: {
        labelGroupRight: periodLengthLabel.parentElement.getBoundingClientRect().right,
        inputLeft: periodLengthInput.getBoundingClientRect().left,
        unitLeft: periodLengthUnit.getBoundingClientRect().left,
        unitRight: periodLengthUnit.getBoundingClientRect().right,
        inputRight: periodLengthInput.getBoundingClientRect().right,
        ageDefaultLeft: ageDefault.getBoundingClientRect().left,
        ageDefaultRight: ageDefault.getBoundingClientRect().right,
        rowRight: document.querySelector('[data-testid="team-period-length-row"]').getBoundingClientRect().right,
      },
      playerFitDivider: {
        width: playerFitDivider.getBoundingClientRect().width,
        containerWidth: footFit.parentElement.getBoundingClientRect().width,
        height: getComputedStyle(playerFitDivider).height,
      },
    };
  })()`);
  assert.ok(teamSettingsSurfaceColors.groupSurfaces.every(({ background, borderWidth }) =>
    background === 'rgba(0, 0, 0, 0)' && borderWidth === '0px'),
    `Team setting sections sit directly on the page background (${JSON.stringify(teamSettingsSurfaceColors.groupSurfaces)})`);
  assert.deepEqual(teamSettingsSurfaceColors.settingsGroupOrder,
    ['Match Timing', 'Player Evaluation'],
    'Team Settings contains only match and player settings');
  assert.ok(
    teamSettingsSurfaceColors.groupHeadingStyle.color === teamSettingsSurfaceColors.controlTitleStyle.color &&
      teamSettingsSurfaceColors.groupHeaderSurface.background !== teamSettingsSurfaceColors.settings &&
      teamSettingsSurfaceColors.groupHeaderSurface.borderWidth === '1px' &&
      teamSettingsSurfaceColors.groupHeaderSurface.radius > 0,
    `Team Settings groups use the shared, outlined disclosure header (${JSON.stringify({
      group: teamSettingsSurfaceColors.groupHeadingStyle,
      control: teamSettingsSurfaceColors.controlTitleStyle,
      header: teamSettingsSurfaceColors.groupHeaderSurface,
    })})`,
  );
  assert.ok(
    teamSettingsSurfaceColors.agePickerLayout.controlWidth > teamSettingsSurfaceColors.agePickerLayout.rowWidth * 0.55 &&
      teamSettingsSurfaceColors.agePickerLayout.controlRight <= teamSettingsSurfaceColors.agePickerLayout.rowRight + 1,
    `Age group label and selector share one aligned row (${JSON.stringify(teamSettingsSurfaceColors.agePickerLayout)})`,
  );
  assert.equal(teamSettingsSurfaceColors.periodLengthLabel, 'Half length',
    'Period length uses one concise visible label');
  assert.equal(teamSettingsSurfaceColors.periodLengthUnit, 'min',
    'The editable value shows its unit without repeating the label');
  assert.equal(teamSettingsSurfaceColors.periodLengthHasRedundantVisibleLabel, false,
    'Period length does not repeat “Minutes per half” below its heading');
  assert.ok(
    teamSettingsSurfaceColors.periodLengthLayout.inputLeft >= teamSettingsSurfaceColors.periodLengthLayout.labelGroupRight &&
      teamSettingsSurfaceColors.periodLengthLayout.inputLeft - teamSettingsSurfaceColors.periodLengthLayout.labelGroupRight < 24 &&
      teamSettingsSurfaceColors.periodLengthLayout.unitLeft >= teamSettingsSurfaceColors.periodLengthLayout.inputRight,
    `Half length input follows its label with a compact gap (${JSON.stringify(teamSettingsSurfaceColors.periodLengthLayout)})`,
  );
  assert.ok(
    teamSettingsSurfaceColors.periodLengthLayout.ageDefaultLeft >= teamSettingsSurfaceColors.periodLengthLayout.unitRight &&
      teamSettingsSurfaceColors.periodLengthLayout.ageDefaultRight >= teamSettingsSurfaceColors.periodLengthLayout.rowRight - 1,
    `Age default appears to the right of the entered time (${JSON.stringify(teamSettingsSurfaceColors.periodLengthLayout)})`,
  );
  assert.ok(
    teamSettingsSurfaceColors.playerFitDivider.width < teamSettingsSurfaceColors.playerFitDivider.containerWidth * 0.8 &&
      parseFloat(teamSettingsSurfaceColors.playerFitDivider.height) <= 1,
    `Player Ratings and Foot Preferences are separated by a short, thin divider (${JSON.stringify(teamSettingsSurfaceColors.playerFitDivider)})`,
  );
  assert.equal(teamSettingsSurfaceColors.kitCard, teamSettingsSurfaceColors.settings,
    'Team Kits content stays directly on the page background');
  assert.equal(teamSettingsSurfaceColors.homeVenueCard, teamSettingsSurfaceColors.settings,
    'Team Venue content stays directly on the page background');
  assert.notEqual(teamSettingsSurfaceColors.kitToggle, teamSettingsSurfaceColors.settings,
    'The Team Kits dropdown remains a distinct interactive control');
  assert.notEqual(teamSettingsSurfaceColors.homeVenueToggle, teamSettingsSurfaceColors.settings,
    'The Team Venue dropdown remains a distinct interactive control');
  assert.ok(teamSettingsSurfaceColors.homeVenueToggleRadius > 0 &&
    teamSettingsSurfaceColors.kitToggleRadius > 0,
    'Team Kits and Team Venue dropdowns retain rounded control shapes');
  assert.ok(
    teamSettingsSurfaceColors.homeVenueToggle === teamSettingsSurfaceColors.kitToggle &&
      teamSettingsSurfaceColors.homeVenueToggleRadius === teamSettingsSurfaceColors.kitToggleRadius &&
      teamSettingsSurfaceColors.homeVenueToggleHeight === teamSettingsSurfaceColors.kitToggleHeight,
    'Team Venue uses the same fill, outline shape, and height as Team Kits',
  );
  assert.notEqual(teamSettingsSurfaceColors.countControl, teamSettingsSurfaceColors.settings,
    'The Field Kits control group uses a distinct secondary surface');
  assert.notEqual(teamSettingsSurfaceColors.unselectedFootChoice, teamSettingsSurfaceColors.countControl,
    'Kit quantity uses a darker inset fill than the standard nested choices');
  const luminance = (color) => {
    const [red, green, blue] = color.match(/\d+/g).slice(0, 3).map((channel) => {
      const normalized = Number(channel) / 255;
      return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
    });
    return red * 0.2126 + green * 0.7152 + blue * 0.0722;
  };
  assert.ok(
    luminance(teamSettingsSurfaceColors.countControl) < luminance(teamSettingsSurfaceColors.unselectedFootChoice),
    `Kit quantity fill is darker than the standard nested choice surface (${JSON.stringify(teamSettingsSurfaceColors)})`,
  );
  assert.match(teamSettingsSurfaceColors.quantityLabel, /Kit Quantity/,
    'The field-kit count control uses the clearer Kit Quantity label');
  assert.equal(teamSettingsSurfaceColors.footFit, teamSettingsSurfaceColors.settings,
    'Position Fit preferences sit directly on the page background');
  assert.equal(teamSettingsSurfaceColors.unselectedFootChoiceHeight, 32,
    'Team Position Fit choices follow the standard button-spacing preference');
  assert.ok(
    teamSettingsSurfaceColors.footFitDivider.width < teamSettingsSurfaceColors.footFitDivider.containerWidth * 0.8 &&
      parseFloat(teamSettingsSurfaceColors.footFitDivider.height) <= 1,
    `Internal Team Settings breaks use short, thin dividers (${JSON.stringify(teamSettingsSurfaceColors.footFitDivider)})`,
  );
  await waitFor('the expanded Team Kits color choices',
    `!!document.querySelector('[data-testid="kit-more-home"]')`);
  await clickTestId('kit-more-home');
  await waitFor('the expanded Team Kits palette panel',
    `!!document.querySelector('[data-testid="kit-more-panel-home"]')`);
  const kitPalettePanelColors = await evaluate(`(() => {
    const parent = document.querySelector('[data-testid="team-kits-setting"]');
    const panel = document.querySelector('[data-testid="kit-more-panel-home"]');
    return {
      parent: getComputedStyle(parent).backgroundColor,
      panel: getComputedStyle(panel).backgroundColor,
    };
  })()`);
  assert.equal(kitPalettePanelColors.parent, 'rgba(0, 0, 0, 0)',
    'Expanded kit choices remain on the page background');
  await clickTestId('team-kits-card-toggle');
  assert.deepEqual(
    await evaluate(`[
      ...document.querySelectorAll('[data-testid^="team-foot-fit-"][aria-pressed]')
    ].map((button) => button.getAttribute('data-testid'))`),
    [
      'team-foot-fit-backs-left-same-side',
      'team-foot-fit-backs-left-opposite-side',
      'team-foot-fit-backs-left-neutral',
      'team-foot-fit-backs-right-same-side',
      'team-foot-fit-backs-right-opposite-side',
      'team-foot-fit-backs-right-neutral',
      'team-foot-fit-wideMidfielders-left-same-side',
      'team-foot-fit-wideMidfielders-left-opposite-side',
      'team-foot-fit-wideMidfielders-left-neutral',
      'team-foot-fit-wideMidfielders-right-same-side',
      'team-foot-fit-wideMidfielders-right-opposite-side',
      'team-foot-fit-wideMidfielders-right-neutral',
      'team-foot-fit-wingers-left-same-side',
      'team-foot-fit-wingers-left-opposite-side',
      'team-foot-fit-wingers-left-neutral',
      'team-foot-fit-wingers-right-same-side',
      'team-foot-fit-wingers-right-opposite-side',
      'team-foot-fit-wingers-right-neutral',
    ],
    'the Team settings screen exposes each role group and side preference',
  );
  await clickTestId('team-foot-fit-wingers-left-opposite-side');
  await waitFor('left winger fit preference persistence', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))
    .teams.find((team) => team.id === 'stats-team').footFitPreferences.wingers.left === 'opposite-side'`);
  assert.equal(
    await evaluate(`document.querySelector('[data-testid="team-foot-fit-wingers-left-opposite-side"]').getAttribute('aria-pressed')`),
    'true',
    'selected side preferences are visibly highlighted',
  );

  await cdp('Page.removeScriptToEvaluateOnNewDocument', { identifier: teamFixtureScript.identifier });
  const kitControlMetrics = [];
  for (const shape of ['theme', 'rounded', 'pill', 'angular']) {
    for (const buttonSpacing of ['compact', 'standard', 'spacious']) {
      for (const interfaceScale of ['small', 'standard', 'large']) {
        await openSettingsFromMenu();
        await waitFor('Settings categories', `!!document.querySelector('[data-testid="settings-category-theme"]')`);
        const shapeChoiceVisible = await evaluate(`(() => {
          const option = document.querySelector('[data-testid="button-shape-${shape}"]');
          if (!option) return false;
          const rect = option.getBoundingClientRect();
          return rect.width > 0 && rect.height > 0 && getComputedStyle(option).visibility !== 'hidden';
        })()`);
        if (!shapeChoiceVisible) await clickTestId('settings-category-theme');
        await waitFor('button shape and layout controls', `!!document.querySelector('[data-testid="button-shape-${shape}"]')`);
        await clickTestId(`button-shape-${shape}`);
        await clickTestId('settings-category-layout');
        await clickTestId(`button-spacing-${buttonSpacing}`);
        await clickTestId(`interface-scale-${interfaceScale}`);
        await waitFor('the selected shared button settings to persist', `(() => {
          const data = JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'));
          return data.buttonShape === '${shape}' &&
            data.buttonSpacing === '${buttonSpacing}' &&
            data.interfaceScale === '${interfaceScale}';
        })()`);

        await clickTestId('settings-back');
        await waitFor('the Team Kits card', `!!document.querySelector('[data-testid="team-kits-card-toggle"]')`);
        const metrics = await evaluate(`(() => {
          const button = document.querySelector('[data-testid="team-kits-card-toggle"]');
          const style = getComputedStyle(button);
          const rect = button.getBoundingClientRect();
          return {
            radius: parseFloat(style.borderTopLeftRadius),
            height: rect.height,
            borderWidth: parseFloat(style.borderTopWidth),
            backgroundColor: style.backgroundColor,
          };
        })()`);
        assert.ok(metrics.radius > 0, `Team Kits dropdown has rounded corners for ${shape}/${buttonSpacing}/${interfaceScale}`);
        assert.ok(metrics.height > 0 && metrics.borderWidth > 0,
          `Team Kits dropdown remains visible and outlined for ${shape}/${buttonSpacing}/${interfaceScale}`);
        kitControlMetrics.push({ shape, buttonSpacing, interfaceScale, ...metrics });
      }
    }
  }
  const standardThemeRadii = kitControlMetrics
    .filter((item) => item.shape === 'theme' && item.interfaceScale === 'standard');
  const spacingHeights = standardThemeRadii.map((item) => item.height);
  assert.ok(
    spacingHeights[0] < spacingHeights[1] && spacingHeights[1] < spacingHeights[2],
    `Team Kits responds to Compact, Standard, and Spacious button sizes: ${JSON.stringify(spacingHeights)}`,
  );
  const themeScaleRadii = kitControlMetrics
    .filter((item) => item.shape === 'theme' && item.buttonSpacing === 'standard')
    .map((item) => item.radius);
  assert.ok(
    themeScaleRadii[0] < themeScaleRadii[1] && themeScaleRadii[1] < themeScaleRadii[2],
    `Team Kits radius scales with 90%, 100%, and 110% UI settings: ${JSON.stringify(themeScaleRadii)}`,
  );

}

async function cleanup() {
  if (socket && socket.readyState === WebSocket.OPEN) socket.close();
  if (browser && browser.exitCode === null) {
    browser.kill('SIGTERM');
    await Promise.race([
      new Promise((resolve) => browser.once('exit', resolve)),
      new Promise((resolve) => setTimeout(resolve, 5000)),
    ]);
    if (browser.exitCode === null) browser.kill('SIGKILL');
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
    await runBrowserTest(origin);
    if (!process.env.CAPTAIN_TEST_ONLY && !process.env.PC_MATCH_RAIL_ONLY && !liveClockOnly) {
      console.log('PASS: browser Game Day flow, shared Player Details styles and Position Fit rankings, keeper correction persistence, player summary, team foot-fit preferences, and Settings navigation.');
    }
  } finally {
    await cleanup();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
