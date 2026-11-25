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
const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-practices-web-'));
const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pitch-practices-chrome-'));
const chromiumPath = process.env.CHROMIUM_PATH || '/repl/tools/bin/chromium';
let server;
let browser;
let socket;
let cdpId = 0;
const pendingCommands = new Map();

function buildWebApp() {
  const result = spawnSync('pnpm', [
    'exec', 'expo', 'export', '--platform', 'web', '--output-dir', buildDir,
  ], { cwd: appDir, env: { ...process.env, CI: '1' }, stdio: 'inherit' });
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
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (fs.existsSync(activePortFile)) {
      return Number(fs.readFileSync(activePortFile, 'utf8').trim().split('\n')[0]);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('Chromium did not open its DevTools endpoint.');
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
  await waitFor('the Practices tab with a selected season', `!!document.querySelector('[data-testid="practice-new"]') &&
    !!document.querySelector('[data-testid="team-context-switcher"]')`);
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

  await clickTestId('practice-view-progress');
  await clickTestId(`practice-history-player-${firstPlayer.id}`);
  await waitFor('the saved skill progress history', `!!document.querySelector('[data-testid="practice-progress"]') &&
    document.querySelector('[data-testid="practice-progress"]').innerText.includes('Controlled touch under pressure')`);
  await saveVisualCheck('progress-phone');

  await clickTestId('practice-view-sessions');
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

  await cdp('Emulation.setDeviceMetricsOverride', {
    width: 820, height: 500, deviceScaleFactor: 1, mobile: true,
  });
  await clickTestId(`practice-session-${firstSavedPractice.id}`);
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

  const deleteId = attendanceOnlyPractice.id;
  await clickTestId(`practice-session-${deleteId}`);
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
    .practiceSessions?.length === 1`);
}

async function cleanup() {
  if (socket && socket.readyState === WebSocket.OPEN) socket.close();
  if (browser && browser.exitCode === null) {
    browser.kill('SIGTERM');
    await new Promise((resolve) => browser.once('exit', resolve));
  }
  if (server) await new Promise((resolve) => server.close(resolve));
  fs.rmSync(buildDir, { recursive: true, force: true });
  fs.rmSync(profileDir, { recursive: true, force: true });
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
    ], { stdio: 'ignore' });
    await runBrowserTest(origin);
    console.log('PASS: Practices creation, attendance-only sessions, drills, progress history, edits, deletion, and phone/landscape layouts.');
  } finally {
    await cleanup();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
