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
  webDirPrefix: 'pitch-smoke-web-',
  chromeDirPrefix: 'pitch-smoke-chrome-',
  waitTimeout: 20000,
  controlLabel: 'control',
  buildError: 'Expo web export must succeed before running smoke browser tests',
});
const {
  evaluate,
  waitFor,
  clickTestId: clickHarnessTestId,
  cleanup,
} = harness;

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

function clickTestId(testId) {
  return clickHarnessTestId(testId, { requireVisible: true });
}

async function openAppPage(origin, route) {
  await harness.cdp('Page.navigate', { url: `${origin}${route}` });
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

async function main() {
  try {
    const origin = await harness.launchBrowser();
    await harness.connectBrowserPage({
      width: 402, height: 874, deviceScaleFactor: 1, mobile: true, storageData: testData,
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
