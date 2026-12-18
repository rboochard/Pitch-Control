const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createBrowserHarness } = require('./browserTestHarness.cjs');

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
const harness = createBrowserHarness({
  appDir,
  webDirPrefix: 'pitch-transfer-web-',
  chromeDirPrefix: 'pitch-transfer-chrome-',
  waitTimeout: 20000,
  controlLabel: 'transfer control',
  buildError: 'Expo web export must succeed before running Data Transfer browser tests',
});
const {
  cdp,
  evaluate,
  waitFor,
  clickTestId,
  clickVisibleTestId,
  isVisibleTestId,
  cleanup,
} = harness;

const READ_DATA = `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1'))`;
const BACKUP_STORAGE_KEY = '__pitchTransferTestBackup';

function summaryExpression(dataPath) {
  return `(() => {
    const data = ${dataPath};
    if (!data) return null;
    return {
      darkMode: data.darkMode,
      teamIds: (data.savedTeams ?? []).map((team) => team.id),
      playerIds: (data.players ?? []).map((player) => player.id),
      matchIds: (data.matches ?? []).map((match) => match.id),
      practiceIds: (data.practiceSessions ?? []).map((session) => session.id),
      clubIds: (data.clubs ?? []).map((club) => club.id),
      orgTeamIds: (data.teams ?? []).map((team) => team.id),
      seasonIds: (data.seasons ?? []).map((season) => season.id),
    };
  })()`;
}

async function waitForDataTransferReady() {
  await waitFor('the Data Transfer screen', `!!document.querySelector('[data-testid="export-full-backup"]') &&
    !!document.querySelector('[data-testid="import-full-backup"]')`);
  await waitFor('the backup buttons to become ready', `(() => {
    const button = document.querySelector('[data-testid="export-full-backup"]');
    return !!button && button.getAttribute('aria-disabled') !== 'true' && !button.disabled;
  })()`);
}

// Use the in-app page menu so that the browser document and its localStorage
// seed are not reloaded between steps.
async function navigateFromMenu(destinationId) {
  await clickVisibleTestId('open-navigation-menu', 'navigation control');
  await waitFor('the page navigation menu to open', `(() => {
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
  await clickVisibleTestId(`navigation-destination-${destinationId}`, 'navigation control');
}

// Capture the exported backup file and the restore confirmation without
// opening a real download or browser dialog.
async function installTransferHooks() {
  return evaluate(`(() => {
    window.__confirmMessages = [];
    window.__confirmAnswers = [];
    window.confirm = (message) => {
      window.__confirmMessages.push(String(message));
      return window.__confirmAnswers.shift() ?? false;
    };
    if (!window.__transferHooksInstalled) {
      window.__transferHooksInstalled = true;
      // Headless Chrome fires a cancel event when a file input opens the native
      // picker. Block that click so the test can set the file and keep the picker open.
      const blockPickerEvent = (event) => {
        const target = event.target;
        if (target instanceof HTMLInputElement && target.type === 'file') {
          event.stopImmediatePropagation();
          event.preventDefault();
        }
      };
      window.addEventListener('click', blockPickerEvent, true);
      window.addEventListener('cancel', blockPickerEvent, true);
      window.__transferCapture = { filename: null, text: null };
      const originalCreateObjectURL = URL.createObjectURL.bind(URL);
      URL.createObjectURL = (blob) => {
        if (blob instanceof Blob) {
          blob.text().then((text) => { window.__transferCapture.text = text; });
        }
        return originalCreateObjectURL(blob);
      };
      const originalAnchorClick = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.hasAttribute('download')) {
          window.__transferCapture.filename = this.getAttribute('download') || '';
          return;
        }
        return originalAnchorClick.call(this);
      };
    }
    return true;
  })()`);
}

async function runDataTransferBrowserTest(origin) {
  await harness.connectBrowserPage({
    width: 402, height: 874, deviceScaleFactor: 1, mobile: true, storageData: testData,
  });
  await cdp('Page.navigate', { url: `${origin}/settings?expand=data` });
  await waitForDataTransferReady();

  const baseline = await waitFor('the seeded data to persist', `${summaryExpression(READ_DATA)}`);
  assert.equal(baseline.darkMode, true, 'the fixture starts with dark mode on');
  assert.ok(baseline.teamIds.length > 0, 'the fixture has a saved team');
  assert.ok(baseline.playerIds.length > 0, 'the fixture has players');

  await installTransferHooks();
  await clickTestId('export-full-backup');
  await waitFor('the exported backup file', `window.__transferCapture.filename && window.__transferCapture.text`, 30000);
  await waitFor('the export notice',
    `document.body.innerText.includes('Full device backup exported.')`);
  const exported = await evaluate(`(() => {
    const capture = window.__transferCapture;
    sessionStorage.setItem(${JSON.stringify(BACKUP_STORAGE_KEY)}, capture.text);
    const backup = JSON.parse(capture.text);
    return {
      filename: capture.filename,
      format: backup.format,
      version: backup.version,
      data: ${summaryExpression('backup.data')},
    };
  })()`);
  assert.match(exported.filename, /^pitch-control-backup-\d{4}-\d{2}-\d{2}\.json$/,
    `the backup file has a dated name (${exported.filename})`);
  assert.equal(exported.format, 'pitch-control-backup', 'the export is a full backup package');
  assert.equal(exported.version, 1, 'the backup uses format version 1');
  assert.deepEqual(exported.data, baseline, 'the backup contains the current data');

  // Change data after the backup: turn dark mode off and add a practice.
  await clickTestId('settings-category-theme');
  await waitFor('the appearance settings', `!!document.querySelector('[data-testid="dark-mode-toggle"]')`);
  const toggled = await evaluate(`(() => {
    const input = document.querySelector('[data-testid="dark-mode-toggle"] input');
    if (!input) return false;
    input.click();
    return true;
  })()`);
  assert.equal(toggled, true, 'the dark mode switch is shown');
  await waitFor('dark mode to turn off after the backup', `${READ_DATA}.darkMode === false`, 15000);

  await navigateFromMenu('practices');
  await waitFor('the Practices screen', `location.pathname.endsWith('/practices') &&
    !!document.querySelector('[data-testid="practice-new"]') &&
    !!document.querySelector('[data-testid="practice-view-sessions"]')`);
  await waitFor('Add practice to be enabled', `(() => {
    const button = document.querySelector('[data-testid="practice-new"]');
    return !!button && button.getAttribute('aria-disabled') !== 'true' && !button.disabled;
  })()`);
  await clickTestId('practice-new');
  await waitFor('the new practice editor', `!!document.querySelector('[data-testid="practice-editor"]')`);
  await clickTestId('practice-save');
  await waitFor('the added practice to persist',
    `${READ_DATA}.practiceSessions?.length === ${baseline.practiceIds.length + 1}`, 15000);
  const changed = await evaluate(`(() => {
    const data = ${READ_DATA};
    const baselinePracticeIds = ${JSON.stringify(baseline.practiceIds)};
    return {
      darkMode: data.darkMode,
      addedPracticeId: data.practiceSessions
        .map((session) => session.id)
        .find((id) => !baselinePracticeIds.includes(id)),
    };
  })()`);
  assert.equal(changed.darkMode, false, 'the test turned dark mode off after the backup');
  assert.ok(changed.addedPracticeId, 'the test added a practice after the backup');

  // Restore the backup through the Data Transfer screen.
  await navigateFromMenu('settings');
  await waitFor('the Settings screen', `location.pathname.endsWith('/settings') &&
    !!document.querySelector('[data-testid="settings-screen"]') &&
    !!document.querySelector('[data-testid="settings-category-data"]')`);
  await clickTestId('settings-category-data');
  await waitForDataTransferReady();
  await installTransferHooks();
  await evaluate(`window.__confirmAnswers = [true]; true`);
  await clickTestId('import-full-backup');
  await waitFor('the backup file picker', `!!document.querySelector('input[type="file"]')`);
  const selected = await evaluate(`(() => {
    const input = document.querySelector('input[type="file"]');
    const text = sessionStorage.getItem(${JSON.stringify(BACKUP_STORAGE_KEY)});
    if (!input || !text) return false;
    const file = new File([text], 'pitch-control-backup.json', { type: 'application/json' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(selected, true, 'the exported backup file is selected for restore');

  const reviewDeadline = Date.now() + 20000;
  let reviewText = null;
  while (Date.now() < reviewDeadline && !reviewText) {
    reviewText = await evaluate(`(() => {
      const button = document.querySelector('[data-testid="confirm-backup-restore-review"]');
      const text = document.body.innerText;
      return button && text.includes('Review Backup Restore') && text.includes('pitch-control-backup.json')
        ? text
        : null;
    })()`);
    if (!reviewText) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!reviewText) {
    const state = await evaluate(`JSON.stringify({
      fileInput: !!document.querySelector('input[type="file"]'),
      importButtons: [...document.querySelectorAll('[data-testid="import-full-backup"]')].map((element) => {
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height, top: Math.round(rect.top), left: Math.round(rect.left) };
      }),
      reviewButtons: document.querySelectorAll('[data-testid="confirm-backup-restore-review"]').length,
      bodyHasReview: document.body.innerText.includes('Review Backup Restore'),
      body: document.body.innerText.slice(-600),
    })`);
    assert.fail(`the backup restore review did not appear: ${state}`);
  }
  const preview = await evaluate(`(() => {
    const text = document.body.innerText;
    return {
      text,
      mentionsSettingChange: text.includes('Dark mode: Off → Dark mode: On'),
      hasChangedCount: /\\b[1-9]\\d* changed\\b/.test(text),
      hasSummaryCounts: /\\b\\d+ changed · \\d+ added · \\d+ removed · \\d+ unchanged\\b/.test(text),
    };
  })()`);
  assert.equal(preview.hasSummaryCounts, true, 'the restore preview shows its summary counts');
  assert.equal(preview.hasChangedCount, true, 'the restore preview shows that some records changed');
  assert.equal(preview.mentionsSettingChange, true,
    'the restore preview shows the dark mode change will be replaced');

  await clickTestId('confirm-backup-restore-review');
  await waitFor('the restored backup notice',
    `document.body.innerText.includes('Backup restored from pitch-control-backup.json.')`, 15000);
  await waitFor('the backed-up data to persist', `(() => {
    const data = ${READ_DATA};
    return data.darkMode === true && data.practiceSessions?.length === ${baseline.practiceIds.length};
  })()`, 15000);
  const restored = await evaluate(`(() => {
    const currentData = ${READ_DATA};
    return {
      summary: ${summaryExpression('currentData')},
      confirmMessages: window.__confirmMessages,
    };
  })()`);
  assert.deepEqual(restored.summary, baseline,
    'all backed-up data is restored after confirmation');
  assert.equal(restored.summary.practiceIds.includes(changed.addedPracticeId), false,
    'the practice added after the backup is gone');
  assert.ok(restored.confirmMessages.some((message) => message.includes('Replace all Pitch Control data?')),
    `the restore asks for confirmation (${JSON.stringify(restored.confirmMessages)})`);
  assert.equal(await isVisibleTestId('confirm-backup-restore-review'), false,
    'the restore review closes after the restore');
}

async function main() {
  try {
    const origin = await harness.launchBrowser();
    await runDataTransferBrowserTest(origin);
    console.log('PASS: Data Transfer exports a full backup, previews changed data, and restores the backed-up data after confirmation.');
  } finally {
    await cleanup();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
