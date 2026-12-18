const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createBrowserHarness } = require('./browserTestHarness.cjs');

const appDir = path.resolve(__dirname, '..');
const clubArchive = JSON.parse(fs.readFileSync(path.join(appDir, 'test-data/pitch-control-club-demo.json'), 'utf8'));
const baseRoster = clubArchive.rosters.find((roster) => roster.id === 'pc-demo-roster-northstar-u12-blue-fall-2026');
assert.ok(baseRoster, 'the club demo fixture has the featured roster');

const pad = (value) => String(value).padStart(2, '0');
function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

const basePlayers = baseRoster.players;
const players = [...basePlayers];
for (let index = 0; index < 146; index += 1) {
  const source = basePlayers[index % basePlayers.length];
  players.push({
    ...source,
    id: `vl-player-${pad(index + 1)}`,
    identityId: `vl-identity-${pad(index + 1)}`,
    nickname: `${source.nickname || source.firstName} V${index + 1}`,
    jerseyNumber: '',
  });
}

const basePractices = baseRoster.practiceSessions;
const practiceSessions = [...basePractices];
for (let index = 0; index < 56; index += 1) {
  const source = basePractices[index % basePractices.length];
  practiceSessions.push({
    ...source,
    id: `vl-practice-${pad(index + 1)}`,
    title: `${source.title} · Batch ${index + 1}`,
    date: addDays(source.date, -(420 + index)),
  });
}

const baseLineups = baseRoster.savedLineups;
const savedLineups = [...baseLineups];
for (let index = 0; index < 159; index += 1) {
  const source = baseLineups[index % baseLineups.length];
  savedLineups.push({
    ...source,
    id: `vl-lineup-${pad(index + 1)}`,
    name: `Virtualized lineup ${index + 1}`,
  });
}

const baseMatch = baseRoster.matches.find((match) => match.id === 'pc-demo-match-01');
assert.ok(baseMatch, 'the club demo fixture has a match with events');
const baseGoal = baseMatch.goals[0];
const baseAction = baseMatch.actions[0];
const baseOpponentEvent = baseMatch.opponentEvents[0];
const recordedAt = (seconds) => new Date(Date.UTC(2026, 8, 19, 12, 0, 0) + seconds * 1000).toISOString();
const actions = Array.from({ length: 60 }, (_, index) => ({
  ...baseAction,
  id: `vl-action-${pad(index)}`,
  recordedAt: recordedAt(index),
}));
const goals = Array.from({ length: 30 }, (_, index) => ({
  ...baseGoal,
  id: `vl-goal-${pad(index)}`,
  recordedAt: recordedAt(600 + index),
}));
const opponentEvents = Array.from({ length: 30 }, (_, index) => ({
  ...baseOpponentEvent,
  id: `vl-opponent-${pad(index)}`,
  minute: 10 + index,
  recordedAt: recordedAt(1200 + index),
}));
const matchLog = {
  ...baseMatch,
  id: 'vl-match-log',
  opponentName: 'Virtualized FC',
  goals,
  actions,
  opponentEvents,
  status: 'ended',
};
const expandedMatches = baseRoster.matches.map((match) => match.id === baseMatch.id ? matchLog : match);
const totalEvents = goals.length + actions.length + opponentEvents.length;

const teamSnapshot = {
  ...baseRoster,
  players,
  practiceSessions,
  savedLineups,
  matches: expandedMatches,
  activeMatchId: matchLog.id,
};
const testData = {
  ...teamSnapshot,
  savedTeams: [teamSnapshot],
  activeTeamId: teamSnapshot.id,
  clubs: clubArchive.clubs,
  teams: clubArchive.teams,
  seasons: clubArchive.seasons,
  opponents: [],
  customFormations: [],
  rosterDisplay: { wideViewMode: 'grid' },
  darkMode: true,
  appearanceVersion: 1,
  kitPaletteVersion: 1,
};

const harness = createBrowserHarness({
  appDir,
  webDirPrefix: 'pitch-list-virtualization-web-',
  chromeDirPrefix: 'pitch-list-virtualization-chrome-',
  waitTimeout: 20000,
  controlLabel: 'list virtualization control',
  buildError: 'Expo web export must succeed before running list virtualization browser tests',
});
const { cdp, evaluate, waitFor, clickTestId, cleanup } = harness;

const ROSTER_ROW = '[data-testid^="player-card-container-"]';
const PRACTICE_ROW = '[data-testid^="practice-session-card-"]';
const SUMMARY_ROW = '[data-testid^="player-summary-row-"]';
const EVENT_ROW = '[data-testid^="gameday-event-action:"], [data-testid^="gameday-event-goal:"], [data-testid^="gameday-event-opponent:"]';
const LINEUP_ROW = '[data-testid^="gameday-starting-lineup-option-"]:not([data-testid="gameday-starting-lineup-option-current"])';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const FIND_SCROLLER = `(root) => {
  const candidates = [root, ...root.querySelectorAll('*')];
  for (let node = root.parentElement; node && node !== document.body; node = node.parentElement) candidates.push(node);
  return candidates.find((element) => {
    const style = getComputedStyle(element);
    return /(auto|scroll)/.test(style.overflowY) && element.scrollHeight > element.clientHeight + 4;
  }) ?? null;
}`;

async function readList(rootSelector, rowSelector) {
  return evaluate(`(() => {
    const root = document.querySelector(${JSON.stringify(rootSelector)});
    if (!root) return null;
    const rows = [...root.querySelectorAll(${JSON.stringify(rowSelector)})];
    const scroller = (${FIND_SCROLLER})(root);
    return {
      count: rows.length,
      ids: rows.map((row) => row.getAttribute('data-testid')),
      scroller: scroller ? {
        scrollTop: scroller.scrollTop,
        scrollHeight: scroller.scrollHeight,
        clientHeight: scroller.clientHeight,
      } : null,
    };
  })()`);
}

async function waitForStableList(rootSelector, rowSelector) {
  let previous = await readList(rootSelector, rowSelector);
  for (let attempt = 0; attempt < 16; attempt += 1) {
    await sleep(250);
    const next = await readList(rootSelector, rowSelector);
    if (next && previous && next.count === previous.count && next.ids.join('|') === previous.ids.join('|')) {
      return next;
    }
    previous = next;
  }
  return previous;
}

async function readOrder(rootSelector, headerSelector, rowSelector) {
  return evaluate(`(() => {
    const root = document.querySelector(${JSON.stringify(rootSelector)});
    const header = root?.querySelector(${JSON.stringify(headerSelector)});
    const row = root?.querySelector(${JSON.stringify(rowSelector)});
    if (!root || !header || !row) return { root: !!root, header: !!header, row: !!row };
    const position = header.compareDocumentPosition(row);
    return {
      root: true,
      header: true,
      row: true,
      headerBeforeRow: (position & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      headerVisible: header.getBoundingClientRect().height > 0,
      rowVisible: row.getBoundingClientRect().height > 0,
    };
  })()`);
}

async function scrollForNewRows(rootSelector, rowSelector, initialIds, description) {
  for (let step = 0; step < 16; step += 1) {
    const scrolled = await evaluate(`(() => {
      const root = document.querySelector(${JSON.stringify(rootSelector)});
      if (!root) return { found: false };
      const scroller = (${FIND_SCROLLER})(root);
      if (!scroller) return { found: false };
      const previous = scroller.scrollTop;
      scroller.scrollTop = Math.min(
        previous + Math.max(150, Math.round(scroller.clientHeight * 0.75)),
        scroller.scrollHeight,
      );
      scroller.dispatchEvent(new Event('scroll'));
      return { found: true, previous, scrollTop: scroller.scrollTop, scrollHeight: scroller.scrollHeight };
    })()`);
    assert.ok(scrolled?.found, `${description}: list has a vertical scroller (${JSON.stringify(scrolled)})`);
    await sleep(350);
    const current = await readList(rootSelector, rowSelector);
    if (current && current.ids.some((id) => !initialIds.includes(id))) return current;
  }
  throw new Error(`${description}: scrolling did not render a new row`);
}

async function assertVirtualizedList({ rootSelector, rowSelector, total, headerSelector, description }) {
  const list = await waitForStableList(rootSelector, rowSelector);
  assert.ok(list, `${description}: list exists`);
  assert.ok(list.count > 0 && list.count < total,
    `${description}: renders a window of rows instead of all ${total} (${list.count})`);
  assert.ok(list.scroller, `${description}: long list has a vertical scroller (${JSON.stringify(list.scroller)})`);
  assert.equal(new Set(list.ids).size, list.ids.length, `${description}: every rendered row has a stable unique key`);
  if (headerSelector) {
    const order = await readOrder(rootSelector, headerSelector, rowSelector);
    assert.ok(order.header && order.row && order.headerBeforeRow && order.headerVisible && order.rowVisible,
      `${description}: page controls stay above the list rows (${JSON.stringify(order)})`);
  }
  const revealed = await scrollForNewRows(rootSelector, rowSelector, list.ids, description);
  assert.ok(revealed.ids.some((id) => !list.ids.includes(id)),
    `${description}: scrolling renders rows that were not in the first window`);
  return list;
}

async function runListVirtualizationBrowserTest(origin) {
  await harness.connectBrowserPage({
    width: 402,
    height: 874,
    deviceScaleFactor: 1,
    mobile: true,
    storageData: testData,
  });

  await cdp('Page.navigate', { url: `${origin}/roster` });
  await waitFor('the phone Roster list', `location.pathname.endsWith('/roster') &&
    !!document.querySelector('[data-testid="roster-list"]') &&
    document.querySelectorAll('[data-testid="roster-list"] ${ROSTER_ROW}').length > 0`);
  await assertVirtualizedList({
    rootSelector: '[data-testid="roster-list"]',
    rowSelector: ROSTER_ROW,
    total: players.length,
    headerSelector: '[data-testid="roster-controls"]',
    description: 'phone Roster',
  });
  assert.equal(await evaluate(`!!document.querySelector('[data-testid="roster-list"] [data-testid="add-player"]')`), true,
    'phone Roster keeps the Add player control inside the list header');
  console.log('PASS: phone Roster renders a window of players with its controls above the list and reveals more rows on scroll.');

  await cdp('Emulation.setDeviceMetricsOverride', { width: 820, height: 650, deviceScaleFactor: 1, mobile: false });
  await waitFor('the wide Roster grid list', `!!document.querySelector('[data-testid="roster-two-column-list"]') &&
    document.querySelectorAll('[data-testid="roster-two-column-list"] ${ROSTER_ROW}').length > 1`);
  const gridList = await waitForStableList('[data-testid="roster-two-column-list"]', ROSTER_ROW);
  assert.ok(gridList.count > 0 && gridList.count < players.length,
    `wide Roster grid renders a window of players (${gridList.count}/${players.length})`);
  const gridGeometry = await evaluate(`(() => {
    const root = document.querySelector('[data-testid="roster-two-column-list"]');
    const rects = [...root.querySelectorAll(${JSON.stringify(ROSTER_ROW)})]
      .slice(0, 3)
      .map((card) => {
        const rect = card.getBoundingClientRect();
        return { top: rect.top, left: rect.left, width: rect.width, height: rect.height };
      });
    return rects;
  })()`);
  assert.ok(gridGeometry.length >= 3 &&
    gridGeometry[0].width > 0 && gridGeometry[0].height > 0 &&
    Math.abs(gridGeometry[0].top - gridGeometry[1].top) < 2 &&
    gridGeometry[1].left > gridGeometry[0].left + 10 &&
    gridGeometry[2].top > gridGeometry[0].top + 10,
  `wide Roster grid renders two columns of cards row by row (${JSON.stringify(gridGeometry)})`);
  const gridRevealed = await scrollForNewRows(
    '[data-testid="roster-two-column-list"]',
    ROSTER_ROW,
    gridList.ids,
    'wide Roster grid',
  );
  assert.ok(gridRevealed.ids.some((id) => !gridList.ids.includes(id)),
    'wide Roster grid renders more cards after scrolling');
  console.log('PASS: wide Roster grid uses two columns, windows its cards, and reveals more on scroll.');

  await cdp('Emulation.setDeviceMetricsOverride', { width: 402, height: 874, deviceScaleFactor: 1, mobile: true });

  await cdp('Page.navigate', { url: `${origin}/practices` });
  await waitFor('the phone Practices list', `location.pathname.endsWith('/practices') &&
    !!document.querySelector('[data-testid="practice-session-list"]') &&
    document.querySelectorAll('[data-testid="practice-session-list"] ${PRACTICE_ROW}').length > 0`);
  await assertVirtualizedList({
    rootSelector: '[data-testid="practice-session-list"]',
    rowSelector: PRACTICE_ROW,
    total: practiceSessions.length,
    headerSelector: '[data-testid="practice-view-controls"]',
    description: 'phone Practices',
  });
  console.log('PASS: phone Practices renders a window of sessions with its view controls above the list and reveals more on scroll.');

  await cdp('Page.navigate', { url: `${origin}/stats` });
  await waitFor('the Stats player summary list', `location.pathname.endsWith('/stats') &&
    !!document.querySelector('[data-testid="player-summary-table-grid"]') &&
    document.querySelectorAll('[data-testid="player-summary-table-grid"] ${SUMMARY_ROW}').length > 0`);
  await assertVirtualizedList({
    rootSelector: '[data-testid="player-summary-table-grid"]',
    rowSelector: SUMMARY_ROW,
    total: players.length,
    headerSelector: '[data-testid^="player-summary-sort-"]',
    description: 'Stats player summary',
  });
  console.log('PASS: Stats player summary renders a window of players with sort controls above the rows and reveals more on scroll.');

  await cdp('Page.navigate', { url: `${origin}/gameday` });
  await waitFor('the Game Day screen', `location.pathname.endsWith('/gameday') &&
    !!document.querySelector('[data-testid="gameday-menu-events"]')`);
  if (!(await evaluate(`!!document.querySelector('[data-testid="gameday-event-log-list"]')`))) {
    await clickTestId('gameday-menu-events');
  }
  await waitFor('the Game Day event log list', `!!document.querySelector('[data-testid="gameday-event-log-list"]') &&
    document.querySelectorAll('[data-testid="gameday-event-log-list"] ${EVENT_ROW}').length > 0`);
  const eventLogLayout = await evaluate(`(() => {
    const section = document.querySelector('[data-testid="gameday-event-log"]');
    const list = section?.querySelector('[data-testid="gameday-event-log-list"]');
    const heading = section?.firstElementChild;
    return {
      text: section?.innerText ?? '',
      headingBeforeList: heading && list
        ? (heading.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
        : false,
      trackingControls: ['gameday-us-shot', 'gameday-them-shot']
        .every((id) => !!document.querySelector('[data-testid="' + id + '"]')),
    };
  })()`);
  assert.match(eventLogLayout.text, new RegExp(`Event Log · ${totalEvents}`),
    `Game Day event log shows its heading and full event count (${JSON.stringify(eventLogLayout.text.slice(0, 120))})`);
  assert.ok(eventLogLayout.headingBeforeList, 'Game Day keeps the event log heading above the list');
  assert.ok(eventLogLayout.trackingControls, 'Game Day keeps its event tracking controls available');
  await assertVirtualizedList({
    rootSelector: '[data-testid="gameday-event-log-list"]',
    rowSelector: EVENT_ROW,
    total: totalEvents,
    description: 'Game Day event log',
  });
  console.log('PASS: Game Day event log virtualizes its events and reveals more on scroll.');

  await clickTestId('gameday-match-picker');
  await waitFor('the scheduled match option', `!!document.querySelector('[data-testid="gameday-match-pc-demo-match-04"]')`);
  await clickTestId('gameday-match-pc-demo-match-04');
  await waitFor('the scheduled match to become active', `JSON.parse(localStorage.getItem('soccer-lineup.local-data.v1')).activeMatchId === 'pc-demo-match-04'`);
  const lineupReady = async () => evaluate(`!!document.querySelector('[data-testid="gameday-starting-lineup-toggle"]')`);
  await clickTestId('gameday-menu-lineup');
  let hasLineupToggle = false;
  for (let attempt = 0; attempt < 20 && !hasLineupToggle; attempt += 1) {
    await sleep(150);
    hasLineupToggle = await lineupReady();
  }
  if (!hasLineupToggle) {
    await clickTestId('gameday-menu-lineup');
    await waitFor('the Game Day lineup controls', `!!document.querySelector('[data-testid="gameday-starting-lineup-toggle"]')`);
  }
  await clickTestId('gameday-starting-lineup-toggle');
  await waitFor('the starting lineup picker list', `!!document.querySelector('[data-testid="gameday-starting-lineup-picker"]') &&
    !!document.querySelector('[data-testid="gameday-starting-lineup-options"]') &&
    document.querySelectorAll('[data-testid="gameday-starting-lineup-options"] ${LINEUP_ROW}').length > 0`);
  await assertVirtualizedList({
    rootSelector: '[data-testid="gameday-starting-lineup-options"]',
    rowSelector: LINEUP_ROW,
    total: savedLineups.length,
    headerSelector: '[data-testid="gameday-starting-lineup-option-current"]',
    description: 'starting lineup picker',
  });
  console.log('PASS: starting lineup picker keeps Current lineup above its virtualized saved-lineup rows and reveals more on scroll.');
}

harness.launchBrowser().then(async (origin) => {
  try {
    await runListVirtualizationBrowserTest(origin);
    console.log('PASS: roster, Game Day, Stats, and Practices virtualize long lists, including the Game Day event log, starting lineup picker, and wide Roster grid.');
  } finally {
    await cleanup();
  }
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
