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
const BACKUP_REMINDER_KEY = '@pitch-control/backup-reminder-v1';
const WEARABLE_PAUSED_KEY = '@pitch-control/wearable-auto-import-paused-v1';
const BACKUP_KEYS = [
  'players', 'formationId', 'tactics', 'phases', 'kit', 'ageGroup', 'modelProfile',
  'assignments', 'keeperAtTop', 'savedLineups', 'customFormations', 'activeLineupId',
  'matches', 'practiceSessions', 'opponents', 'nextGameNumber', 'activeMatchId', 'savedTeams', 'activeTeamId',
  'clubs', 'teams', 'seasons', 'darkMode', 'colorTheme', 'appearanceVersion',
  'kitPaletteVersion', 'lineupDisplay', 'rosterDisplay', 'textSize', 'buttonSpacing',
  'buttonShape', 'buttonTexture', 'buttonOutline', 'interfaceScale', 'tabBarSpacing',
  'dateFormat', 'scoreboardLabelMode', 'ourScoreSide', 'scoreboardLayout',
  'scoreboardShowPeriod', 'scoreboardQuickStats', 'showMinuteSubstitutionPlanning', 'showEventTrackingHeader',
  'centerEventTeamLabels', 'otherEventsHeaderMode', 'eventPlayerView', 'wearableLayout',
  'wearableSyncPaused', 'clubRestartRules',
];

function summaryExpression(dataPath) {
  return `(() => {
    const data = ${dataPath};
    if (!data) return null;
    return {
      darkMode: data.darkMode ?? null,
      activeTeamId: data.activeTeamId ?? null,
      teamIds: (data.savedTeams ?? []).map((team) => team.id),
      playerIds: (data.players ?? []).map((player) => player.id),
      matchIds: (data.matches ?? []).map((match) => match.id),
      practiceIds: (data.practiceSessions ?? []).map((session) => session.id),
      clubIds: (data.clubs ?? []).map((club) => club.id),
      orgTeamIds: (data.teams ?? []).map((team) => team.id),
      seasonIds: (data.seasons ?? []).map((season) => season.id),
      savedLineupIds: (data.savedLineups ?? []).map((lineup) => lineup.id),
      customFormationIds: (data.customFormations ?? []).map((formation) => formation.id),
      formationId: data.formationId ?? null,
      activeLineupId: data.activeLineupId ?? null,
      activeMatchId: data.activeMatchId ?? null,
      nextGameNumber: data.nextGameNumber ?? null,
      keeperAtTop: data.keeperAtTop ?? null,
      ageGroup: data.ageGroup ?? null,
      tactics: data.tactics ?? null,
      phases: data.phases ?? null,
      kit: data.kit ?? null,
      modelProfile: data.modelProfile ?? null,
      assignments: data.assignments ?? null,
      opponents: data.opponents ?? null,
      preferences: {
        colorTheme: data.colorTheme ?? null,
        dateFormat: data.dateFormat ?? null,
        scoreboardLabelMode: data.scoreboardLabelMode ?? null,
        ourScoreSide: data.ourScoreSide ?? null,
        scoreboardLayout: data.scoreboardLayout ?? null,
        scoreboardShowPeriod: data.scoreboardShowPeriod ?? null,
        scoreboardQuickStats: data.scoreboardQuickStats ?? null,
        showMinuteSubstitutionPlanning: data.showMinuteSubstitutionPlanning ?? null,
        showEventTrackingHeader: data.showEventTrackingHeader ?? null,
        centerEventTeamLabels: data.centerEventTeamLabels ?? null,
        otherEventsHeaderMode: data.otherEventsHeaderMode ?? null,
        eventPlayerView: data.eventPlayerView ?? null,
        wearableLayout: data.wearableLayout ?? null,
        lineupDisplay: data.lineupDisplay ?? null,
        rosterDisplay: data.rosterDisplay ?? null,
        textSize: data.textSize ?? null,
        buttonSpacing: data.buttonSpacing ?? null,
        buttonShape: data.buttonShape ?? null,
        buttonTexture: data.buttonTexture ?? null,
        buttonOutline: data.buttonOutline ?? null,
        interfaceScale: data.interfaceScale ?? null,
        tabBarSpacing: data.tabBarSpacing ?? null,
        clubRestartRules: data.clubRestartRules ?? null,
        appearanceVersion: data.appearanceVersion ?? null,
        kitPaletteVersion: data.kitPaletteVersion ?? null,
      },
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

// Capture exported files and confirmation answers without opening a real
// download or browser dialog.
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

async function exportFile(buttonId, noticeText) {
  assert.equal(await evaluate(`(() => {
    if (!window.__transferCapture) return false;
    window.__transferCapture = { filename: null, text: null };
    return true;
  })()`), true, 'the download capture hook is installed');
  await clickTestId(buttonId);
  await waitFor(`the ${buttonId} file download`,
    `window.__transferCapture.filename && window.__transferCapture.text`, 30000);
  await waitFor(`the ${buttonId} export notice`,
    `document.body.innerText.includes(${JSON.stringify(noticeText)})`, 15000);
}

async function chooseFileForPicker(textExpression, fileName) {
  await waitFor(`the file picker for ${fileName}`, `!!document.querySelector('input[type="file"]')`);
  const selected = await evaluate(`(() => {
    const input = document.querySelector('input[type="file"]');
    const text = ${textExpression};
    if (!input || !text) return false;
    const file = new File([text], ${JSON.stringify(fileName)}, { type: 'application/json' });
    const transfer = new DataTransfer();
    transfer.items.add(file);
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(selected, true, `the ${fileName} file is selected in the picker`);
}

async function toggleSwitch(testId) {
  const toggled = await evaluate(`(() => {
    const input = document.querySelector('[data-testid="${testId}"] input');
    if (!input) return false;
    input.click();
    return true;
  })()`);
  assert.equal(toggled, true, `the ${testId} switch is shown`);
}

const IDENTITY_KEYS = [
  'darkMode', 'activeTeamId', 'teamIds', 'playerIds', 'matchIds', 'practiceIds',
  'clubIds', 'orgTeamIds', 'seasonIds', 'savedLineupIds', 'customFormationIds',
  'formationId', 'activeLineupId', 'activeMatchId', 'nextGameNumber', 'keeperAtTop', 'ageGroup',
];

function pickIdentity(summary) {
  return Object.fromEntries(IDENTITY_KEYS.map((key) => [key, summary[key]]));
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
  assert.equal(await evaluate(`localStorage.getItem(${JSON.stringify(BACKUP_REMINDER_KEY)})`), null,
    'no full backup is recorded before the export');

  await waitFor('the roster, practice, and lineup transfer actions', `[
    'export-roster-csv', 'import-roster-csv',
    'export-practices-json', 'import-practices-json',
    'export-lineups-json', 'import-lineups-json',
  ].every((id) => !!document.querySelector('[data-testid="' + id + '"]'))`);
  await installTransferHooks();

  // A redacted copy must not clear the backup reminder.
  await exportFile('export-redacted-backup', 'Redacted backup exported.');
  const redacted = await evaluate(`(() => {
    const capture = window.__transferCapture;
    const payload = JSON.parse(capture.text);
    const player = payload.data?.players?.[0] ?? {};
    return {
      filename: capture.filename,
      format: payload.format,
      firstName: player.firstName,
      nickname: player.nickname,
      reminder: localStorage.getItem(${JSON.stringify(BACKUP_REMINDER_KEY)}),
    };
  })()`);
  assert.match(redacted.filename, /^pitch-control-redacted-backup-\d{4}-\d{2}-\d{2}\.json$/,
    `the redacted copy has a dated name (${redacted.filename})`);
  assert.equal(redacted.format, 'pitch-control-backup', 'the redacted copy is a backup package');
  assert.equal(redacted.firstName, '', 'the redacted copy removes player first names');
  assert.equal(redacted.nickname, '', 'the redacted copy removes player nicknames');
  assert.equal(redacted.reminder, null, 'a redacted copy does not clear the backup reminder');

  // A full backup must include every saved setting and clear the reminder.
  await exportFile('export-full-backup', 'Full device backup exported.');
  const reminderAfterFullBackup = await waitFor('the backup reminder to clear after the full backup',
    `localStorage.getItem(${JSON.stringify(BACKUP_REMINDER_KEY)})`);
  const reminderState = JSON.parse(reminderAfterFullBackup);
  assert.equal(typeof reminderState.lastBackupAt, 'string', 'a full backup records the backup time');
  assert.equal(Number.isNaN(Date.parse(reminderState.lastBackupAt)), false,
    'the recorded backup time is a valid date');
  assert.equal(reminderState.snoozedUntil, null, 'a full backup clears an active reminder snooze');
  const exported = await evaluate(`(() => {
    const capture = window.__transferCapture;
    sessionStorage.setItem(${JSON.stringify(BACKUP_STORAGE_KEY)}, capture.text);
    const backup = JSON.parse(capture.text);
    return {
      filename: capture.filename,
      format: backup.format,
      version: backup.version,
      missingKeys: ${JSON.stringify(BACKUP_KEYS)}
        .filter((key) => !Object.prototype.hasOwnProperty.call(backup.data ?? {}, key)),
      data: ${summaryExpression('backup.data')},
    };
  })()`);
  assert.match(exported.filename, /^pitch-control-backup-\d{4}-\d{2}-\d{2}\.json$/,
    `the backup file has a dated name (${exported.filename})`);
  assert.equal(exported.format, 'pitch-control-backup', 'the export is a full backup package');
  assert.equal(exported.version, 1, 'the backup uses format version 1');
  assert.deepEqual(exported.missingKeys, [], 'the full backup includes every saved setting');
  assert.deepEqual(pickIdentity(exported.data), pickIdentity(baseline),
    'the backup contains the current roster, match, practice, and lineup data');

  // Change data after the backup: dark mode, watch import pause, and a practice.
  await clickTestId('settings-category-theme');
  await waitFor('the appearance settings', `!!document.querySelector('[data-testid="dark-mode-toggle"]')`);
  await toggleSwitch('dark-mode-toggle');
  await waitFor('dark mode to turn off after the backup', `${READ_DATA}.darkMode === false`, 15000);
  await clickTestId('settings-category-data');
  await waitForDataTransferReady();
  await toggleSwitch('pause-watch-event-import-toggle');
  await waitFor('watch event import to pause after the backup',
    `localStorage.getItem(${JSON.stringify(WEARABLE_PAUSED_KEY)}) === 'true'`, 15000);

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
      practiceIds: data.practiceSessions.map((session) => session.id),
      addedPracticeId: data.practiceSessions
        .map((session) => session.id)
        .find((id) => !baselinePracticeIds.includes(id)),
    };
  })()`);
  assert.equal(changed.darkMode, false, 'the test turned dark mode off after the backup');
  assert.ok(changed.addedPracticeId, 'the test added a practice after the backup');

  // Return to Data Transfer and check the practice and lineup file actions.
  await navigateFromMenu('settings');
  await waitFor('the Settings screen', `location.pathname.endsWith('/settings') &&
    !!document.querySelector('[data-testid="settings-screen"]') &&
    !!document.querySelector('[data-testid="settings-category-data"]')`);
  if (!(await evaluate(`!!document.querySelector('[data-testid="export-full-backup"]')`))) {
    await clickTestId('settings-category-data');
  }
  await waitForDataTransferReady();

  await exportFile('export-practices-json', '1 practice session exported');
  const practicesExport = await evaluate(`(() => {
    const capture = window.__transferCapture;
    window.__practicesExportText = capture.text;
    const payload = JSON.parse(capture.text);
    return {
      filename: capture.filename,
      format: payload.format,
      rosterId: payload.roster?.id,
      sessionIds: (payload.sessions ?? []).map((session) => session.id),
    };
  })()`);
  assert.match(practicesExport.filename, /-practices-\d{4}-\d{2}-\d{2}\.json$/,
    `the practice file has a dated name (${practicesExport.filename})`);
  assert.equal(practicesExport.format, 'pitch-control-practices',
    'the practice export is a practice package');
  assert.equal(practicesExport.rosterId, baseline.activeTeamId,
    'the practice file names the active roster');
  assert.deepEqual(practicesExport.sessionIds, changed.practiceIds,
    'the practice file includes the current practice sessions');

  await evaluate(`window.__confirmAnswers = [true]; true`);
  await clickTestId('import-practices-json');
  await chooseFileForPicker('window.__practicesExportText', 'practices.json');
  await waitFor('the duplicate practice import notice',
    `document.body.innerText.includes('0 practice session(s) added; 1 duplicate session(s) skipped.')`, 15000);

  await exportFile('export-lineups-json', 'saved lineup(s) and 0 custom formation(s) exported.');
  const lineupsExport = await evaluate(`(() => {
    const capture = window.__transferCapture;
    window.__lineupsExportText = capture.text;
    const payload = JSON.parse(capture.text);
    return {
      filename: capture.filename,
      format: payload.format,
      rosterId: payload.roster?.id,
      lineupIds: (payload.savedLineups ?? []).map((lineup) => lineup.id),
    };
  })()`);
  assert.match(lineupsExport.filename, /-lineups-\d{4}-\d{2}-\d{2}\.json$/,
    `the lineup file has a dated name (${lineupsExport.filename})`);
  assert.equal(lineupsExport.format, 'pitch-control-lineups', 'the lineup export is a lineup package');
  assert.equal(lineupsExport.rosterId, baseline.activeTeamId, 'the lineup file names the active roster');
  assert.deepEqual(lineupsExport.lineupIds, baseline.savedLineupIds,
    'the lineup file includes the saved lineups');

  await evaluate(`window.__confirmAnswers = [true]; true`);
  await clickTestId('import-lineups-json');
  await chooseFileForPicker('window.__lineupsExportText', 'lineups.json');
  await waitFor('the duplicate lineup import notice',
    `document.body.innerText.includes('0 lineup(s) and 0 custom formation(s) added; 1 duplicate lineup(s) and 0 duplicate formation(s) skipped.')`, 15000);

  // Restore the backup through the Data Transfer screen.
  await evaluate(`window.__confirmAnswers = [true]; true`);
  await clickTestId('import-full-backup');
  await chooseFileForPicker(`sessionStorage.getItem(${JSON.stringify(BACKUP_STORAGE_KEY)})`,
    'pitch-control-backup.json');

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
      mentionsSettingChange: text.includes('Dark mode: Off → Dark mode: On'),
      hasChangedCount: /\\b[1-9]\\d* changed\\b/.test(text),
      hasSummaryCounts: /\\b\\d+ changed · \\d+ added · \\d+ removed · \\d+ unchanged\\b/.test(text),
    };
  })()`);
  assert.equal(preview.hasSummaryCounts, true, 'the restore preview shows its summary counts');
  assert.equal(preview.hasChangedCount, true, 'the restore preview shows that some records changed');
  assert.equal(preview.mentionsSettingChange, true,
    'the restore preview shows the dark mode change will be replaced');
  const modalAction = await evaluate(`(() => {
    const button = document.querySelector('[data-testid="confirm-backup-restore-review"]');
    const rect = button.getBoundingClientRect();
    const dialogRect = button.parentElement.getBoundingClientRect();
    return {
      flexGrow: getComputedStyle(button).flexGrow,
      width: rect.width,
      height: rect.height,
      dialogWidth: dialogRect.width,
      dialogHeight: dialogRect.height,
    };
  })()`);
  assert.equal(modalAction.flexGrow, '0',
    'confirmation actions in dialogs do not expand to fill the dialog vertically');
  assert.ok(modalAction.height > 0 && modalAction.height < modalAction.dialogHeight / 2,
    `confirmation actions keep a compact height (${JSON.stringify(modalAction)})`);
  assert.ok(modalAction.width > modalAction.dialogWidth * 0.7,
    `confirmation actions span the dialog width (${JSON.stringify(modalAction)})`);

  await clickTestId('confirm-backup-restore-review');
  await waitFor('the restored backup notice',
    `document.body.innerText.includes('Backup restored from pitch-control-backup.json.')`, 15000);
  await waitFor('the backed-up data to persist', `(() => {
    const data = ${READ_DATA};
    return data.darkMode === true &&
      data.practiceSessions?.length === ${baseline.practiceIds.length} &&
      localStorage.getItem(${JSON.stringify(WEARABLE_PAUSED_KEY)}) === 'false';
  })()`, 15000);
  const restored = await evaluate(`(() => {
    const currentData = ${READ_DATA};
    return {
      summary: ${summaryExpression('currentData')},
      wearablePaused: localStorage.getItem(${JSON.stringify(WEARABLE_PAUSED_KEY)}),
      confirmMessages: window.__confirmMessages,
    };
  })()`);
  assert.deepEqual(restored.summary, exported.data,
    'all backed-up data and settings are restored after confirmation');
  assert.deepEqual(pickIdentity(restored.summary), pickIdentity(baseline),
    'the restored roster, match, practice, and lineup data match the starting data');
  assert.equal(restored.summary.practiceIds.includes(changed.addedPracticeId), false,
    'the practice added after the backup is gone');
  assert.equal(restored.wearablePaused, 'false',
    'the restore turns the backed-up watch import pause setting back off');
  for (const promptText of [
    'Add practice sessions?',
    'Add saved lineups?',
    'Replace all Pitch Control data?',
  ]) {
    assert.ok(restored.confirmMessages.some((message) => message.includes(promptText)),
      `the transfer action asks for confirmation: ${promptText}`);
  }
  assert.equal(await isVisibleTestId('confirm-backup-restore-review'), false,
    'the restore review closes after the restore');
}

async function main() {
  try {
    const origin = await harness.launchBrowser();
    await runDataTransferBrowserTest(origin);
    console.log('PASS: Data Transfer exports backups and data files, imports them, and restores the backed-up data after confirmation.');
  } finally {
    await cleanup();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
