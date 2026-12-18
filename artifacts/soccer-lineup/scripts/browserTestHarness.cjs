const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const DEFAULT_CHROMIUM_PATH = '/repl/tools/bin/chromium';

function createBrowserHarness({
  appDir = path.resolve(__dirname, '..'),
  webDirPrefix = 'pitch-control-web-',
  chromeDirPrefix = 'pitch-control-chrome-',
  waitTimeout = 12000,
  waitFailurePrefix = '; last result:',
  controlLabel = 'test control',
  buildError = 'Expo web export must succeed before running the browser test',
  killGraceMs = 0,
  onEvent = null,
} = {}) {
  const buildDir = fs.mkdtempSync(path.join(os.tmpdir(), webDirPrefix));
  const profileDir = fs.mkdtempSync(path.join(os.tmpdir(), chromeDirPrefix));
  const chromiumPath = process.env.CHROMIUM_PATH || DEFAULT_CHROMIUM_PATH;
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
    assert.equal(result.status, 0, buildError);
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
        if (onEvent) onEvent(message, cdp);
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

  async function waitFor(description, expression, timeoutMs = waitTimeout) {
    const deadline = Date.now() + timeoutMs;
    let lastValue;
    while (Date.now() < deadline) {
      lastValue = await evaluate(expression);
      if (lastValue) return lastValue;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`Timed out waiting for ${description}${waitFailurePrefix} ${JSON.stringify(lastValue)}`);
  }

  async function clickTestId(testId, { errorLabel = controlLabel, requireVisible = false } = {}) {
    const escaped = testId.replaceAll('"', '\\"');
    const clicked = await evaluate(`(() => {
      const matches = [...document.querySelectorAll('[data-testid="${escaped}"]')];
      const target = matches.find((element) => {
        const rect = element.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0 || getComputedStyle(element).visibility === 'hidden') return false;
        ${requireVisible ? `for (let parent = element; parent; parent = parent.parentElement) {
          const style = getComputedStyle(parent);
          if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
        }` : ''}
        return true;
      });
      if (!target) return false;
      target.scrollIntoView({ block: 'center', inline: 'nearest' });
      target.click();
      return true;
    })()`);
    assert.equal(clicked, true, `Expected visible ${errorLabel} "${testId}"`);
  }

  async function clickVisibleTestId(testId, errorLabel = controlLabel) {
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
    assert.equal(clicked, true, `Expected visible ${errorLabel} "${testId}"`);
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

  async function addLocalStorageSeed(testData) {
    return cdp('Page.addScriptToEvaluateOnNewDocument', {
      source: `localStorage.setItem('soccer-lineup.local-data.v1', ${JSON.stringify(JSON.stringify(testData))});`,
    });
  }

  async function connectBrowserPage({
    width = 402,
    height = 874,
    deviceScaleFactor = 1,
    mobile = true,
    storageData = null,
  } = {}) {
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
      width, height, deviceScaleFactor, mobile,
    });
    if (storageData) await addLocalStorageSeed(storageData);
  }

  async function launchBrowser() {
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
    return origin;
  }

  async function cleanup() {
    if (socket && socket.readyState === WebSocket.OPEN) socket.close();
    if (browser && browser.exitCode === null) {
      browser.kill('SIGTERM');
      if (killGraceMs > 0) {
        await Promise.race([
          new Promise((resolve) => browser.once('exit', resolve)),
          new Promise((resolve) => setTimeout(resolve, killGraceMs)),
        ]);
        if (browser.exitCode === null) browser.kill('SIGKILL');
      } else {
        await new Promise((resolve) => browser.once('exit', resolve));
      }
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

  return {
    chromiumPath,
    buildDir,
    profileDir,
    buildWebApp,
    startStaticServer,
    waitForDevToolsPort,
    connectToPage,
    cdp,
    evaluate,
    waitFor,
    clickTestId,
    clickVisibleTestId,
    isVisibleTestId,
    waitForVisibleTestId,
    waitForHiddenTestId,
    setInput,
    addLocalStorageSeed,
    connectBrowserPage,
    launchBrowser,
    cleanup,
  };
}

module.exports = { createBrowserHarness, DEFAULT_CHROMIUM_PATH };
