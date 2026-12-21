const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Run the actual pure TypeScript helpers without adding a test framework.
const cache = new Map();
function loadTypeScript(file) {
  const requested = path.resolve(__dirname, '..', file);
  const candidates = path.extname(requested) === '.ts'
    ? [requested, requested.slice(0, -3) + '.tsx']
    : path.extname(requested)
      ? [requested]
      : [`${requested}.ts`, `${requested}.tsx`];
  const absolute = candidates.find((candidate) => fs.existsSync(candidate));
  if (!absolute) throw new Error(`Could not find TypeScript module: ${file}`);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const module = { exports: {} };
  cache.set(absolute, module);
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require: (name) => {
      if (name.startsWith('@/')) return loadTypeScript(`${name.slice(2)}.ts`);
      if (name.startsWith('.')) {
        return loadTypeScript(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(absolute), `${name}.ts`)));
      }
      return require(name);
    },
  }, { filename: absolute });
  return module.exports;
}

const { getRosterColumnCount } = loadTypeScript('constants/responsive.ts');
assert.equal(getRosterColumnCount(402), 1, 'phone-width layouts retain one roster column');
assert.equal(getRosterColumnCount(700), 1, 'Fold inner-width roster keeps full-width player rows readable');
assert.equal(getRosterColumnCount(800), 2, 'wide windows use two roster columns');
assert.equal(getRosterColumnCount(1179), 2, 'two-column roster layout remains stable below extra-wide widths');
assert.equal(getRosterColumnCount(1180), 3, 'extra-wide windows can use three roster columns');
const expoAppConfig = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'app.json'), 'utf8'));
assert.equal(expoAppConfig.expo.orientation, 'default', 'Expo allows Android landscape and foldable rotation');
assert.deepEqual(
  JSON.parse(JSON.stringify(expoAppConfig.expo.ios.infoPlist.UISupportedInterfaceOrientations)),
  ['UIInterfaceOrientationPortrait', 'UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight'],
  'iOS supports its configured portrait and landscape orientations',
);
const androidManifest = fs.readFileSync(
  path.resolve(__dirname, '..', 'android/app/src/main/AndroidManifest.xml'),
  'utf8',
);
assert.match(androidManifest, /android:resizeableActivity="true"/, 'Android activity can be resized for split screen');
assert.match(androidManifest, /android:screenOrientation="unspecified"/, 'Android activity is no longer portrait-locked');

const {
  FORMATIONS, FORMATION_FAMILIES, POSITION_GROUPS, EMPTY_RATINGS, createPlayer, getAutoFitScore,
  formationFamilyFor, withPositionEligibility, normalizeCustomFormations, registerCustomFormations,
} = loadTypeScript('data/squad.ts');
const {
  normalizeLineup,
  normalizeSavedLineups,
  pruneSavedLineups,
  lineupMatches,
  replaceLineupPlayer,
} = loadTypeScript('data/lineups.ts');
const { sortRosterPlayers } = loadTypeScript('data/rosterSorting.ts');
const { sortBenchPlayersFirst } = loadTypeScript('data/lineupPlayerSorting.ts');
const { exportRosterCsv, parseRosterCsv } = loadTypeScript('data/rosterCsv.ts');
const {
  createMatchEventId,
  createGameDayMatch,
  getDefaultHalfLengthMinutes,
  setMatchGoalkeeperAttribution,
  MATCH_ACTION_OPTIONS,
  FOUL_INFRACTION_OPTIONS,
  RESTART_OPTIONS,
  normalizeFoulInfractionId,
  GOAL_TYPE_OPTIONS,
  ASSIST_TYPE_OPTIONS,
  SAVE_STANCE_OPTIONS,
  TACKLE_TYPE_OPTIONS,
  getAvailableMatchPlayers,
  getMatchElapsedSeconds,
  getMatchClockTickDelayMs,
  getMatchOnField,
  getMatchPeriodNumber,
  getMatchPlayerMinutes,
  getMatchPeriodLabel,
  getMatchStartingLineup,
  getNextGameNumber,
  isMatchClockPeriod,
  isMatchInProgress,
  normalizeGameDayMatches,
  normalizeActiveMatchId,
  pauseMatchClock,
  resumeMatchClock,
  startMatchClock,
  transitionMatchStatus,
} = loadTypeScript('data/gameday.ts');
const {
  DEFAULT_RESTART_RULES,
  getRestartRule,
  normalizeClubRestartRules,
} = loadTypeScript('data/restartRules.ts');
const matchActionIds = MATCH_ACTION_OPTIONS.map(({ id }) => id);
assert.equal(new Set(matchActionIds).size, matchActionIds.length, 'match action types stay unique');
assert.equal(MATCH_ACTION_OPTIONS.find(({ id }) => id === 'foul').label, 'Foul / violation');
assert.equal(FOUL_INFRACTION_OPTIONS.find(({ id }) => id === 'dangerous-play-no-contact').description.includes('No-contact'), true);
assert.equal(FOUL_INFRACTION_OPTIONS.find(({ id }) => id === 'studs-up-challenge').label, 'Studs-up challenge');
assert.equal(FOUL_INFRACTION_OPTIONS.find(({ id }) => id === 'offside').description.includes('second-last opponent'), true);
assert.equal(DEFAULT_RESTART_RULES['dangerous-play-no-contact'], 'indirect-free-kick');
assert.equal(DEFAULT_RESTART_RULES['studs-up-challenge'], 'direct-free-kick');
assert.equal(DEFAULT_RESTART_RULES['goalkeeper-eight-seconds'], 'corner');
assert.equal(FOUL_INFRACTION_OPTIONS.find(({ id }) => id === 'goalkeeper-eight-seconds').label, 'Goalkeeper 8-second violation');
assert.equal(RESTART_OPTIONS.find(({ id }) => id === 'corner').label, 'Corner kick');
assert.equal(RESTART_OPTIONS.find(({ id }) => id === 'penalty').label, 'Penalty kick');
assert.equal(normalizeFoulInfractionId('keeper-six-seconds'), 'goalkeeper-eight-seconds');
assert.equal(normalizeFoulInfractionId('bad-throw-in'), 'illegal-throw-in');
assert.equal(normalizeFoulInfractionId('keeper-back-pass'), 'goalkeeper-back-pass');
assert.equal(normalizeFoulInfractionId('dangerous-play'), 'dangerous-play-no-contact');
const existingKeeperRule = normalizeClubRestartRules({
  'club-a': { '8U': {
    'keeper-six-seconds': 'indirect-free-kick',
    'dangerous-play': 'direct-free-kick',
  } },
});
assert.equal(getRestartRule(existingKeeperRule, 'club-a', '8U', 'goalkeeper-eight-seconds'), 'indirect-free-kick',
  'legacy age-level restart overrides migrate to canonical event IDs');
assert.equal(getRestartRule(existingKeeperRule, 'club-a', '8U', 'dangerous-play-no-contact'), 'direct-free-kick',
  'legacy dangerous-play overrides follow the confirmed no-contact migration');
assert.equal(MATCH_ACTION_OPTIONS.filter(({ id }) => id === 'good-save').length, 1);
assert.equal(MATCH_ACTION_OPTIONS.find(({ id }) => id === 'good-save').label, 'Save',
  'the Save button and event log use one display label');
assert.equal(MATCH_ACTION_OPTIONS.find(({ id }) => id === 'good-pass').label, 'Key pass');
assert.match(MATCH_ACTION_OPTIONS.find(({ id }) => id === 'good-pass').description, /leads directly to a shot/i);
assert.equal(
  GOAL_TYPE_OPTIONS.map(({ label }) => label).join('|'),
  [...GOAL_TYPE_OPTIONS].map(({ label }) => label).sort((a, b) => a.localeCompare(b)).join('|'),
  'goal types are alphabetized',
);
assert.equal(
  ASSIST_TYPE_OPTIONS.map(({ label }) => label).join('|'),
  [...ASSIST_TYPE_OPTIONS].map(({ label }) => label).sort((a, b) => a.localeCompare(b)).join('|'),
  'assist types are alphabetized',
);
const { formatIsoDate, parseDisplayDate, normalizeDateFormat } = loadTypeScript('data/dateFormat.ts');
const { titleCaseHeader } = loadTypeScript('constants/typography.ts');
assert.equal(titleCaseHeader('Age group'), 'Age Group');
assert.equal(titleCaseHeader('Team’s formation—defense'), 'Team’s Formation—Defense');
const { normalizeEventPlayerView } = loadTypeScript('data/eventPlayerView.ts');
const { normalizeOtherEventsHeaderMode } = loadTypeScript('data/otherEventsHeader.ts');
assert.equal(normalizeOtherEventsHeaderMode('left'), 'left');
assert.equal(normalizeOtherEventsHeaderMode('center'), 'center');
assert.equal(normalizeOtherEventsHeaderMode('hidden'), 'hidden');
assert.equal(normalizeOtherEventsHeaderMode('invalid'), 'left');
const {
  normalizeOrganizationData, normalizeOpponents, normalizeGoogleMapsUrl,
  getGoogleMapsAddress, getTeamVenueAddress, compactVenueAddress,
  googleMapsUrlForVenue, googleMapsSearchUrl, mergeOpponentDirectory,
  isValidDateValue, generateTeamAbbreviation, normalizeTeamAbbreviation,
  seasonNameForStartDate, getTeamSeasons, formatUsPhoneNumber, isValidUsPhoneNumber,
  normalizeClubContactEmail, isValidClubContactEmail,
} = loadTypeScript('data/organizations.ts');
const { DEFAULT_FOOT_FIT_PREFERENCES } = loadTypeScript('data/footFitPreferences.ts');
const {
  getScoreboardSides, normalizeScoreboardLabelMode, normalizeOurScoreSide,
  normalizeScoreboardLayout, normalizeScoreboardQuickStats,
} = loadTypeScript('data/scoreboardDisplay.ts');
const {
  getMatchShotStatsByPlayer,
  getMatchGoalkeepingStats,
  getMatchGoalkeepingEvents,
  getMatchGoalsConcededByPlayer,
  getMatchTeamStats,
  getPlayerSeasonGroupStats,
  getPlayerSeasonMatchRecords,
  getPlayerSeasonStats,
  getSeasonMatchRecords,
  getSeasonPlayerIdentityOptions,
  getPlayerStatsSeasonId,
  PLAYER_STAT_GROUPS,
  PLAYER_STAT_METRICS,
  formatPlayerStatMetricValue,
  getPlayerStatMetricAttempts,
  getPlayerStatMetricValue,
} = loadTypeScript('data/playerStats.ts');
const statMetricKeys = PLAYER_STAT_METRICS.map(({ key }) => key);
const groupedStatMetricKeys = PLAYER_STAT_GROUPS.flatMap(({ keys }) => keys);
assert.equal(new Set(statMetricKeys).size, statMetricKeys.length, 'the Totals metric catalog has no duplicate entries');
assert.equal(new Set(groupedStatMetricKeys).size, groupedStatMetricKeys.length,
  'each Totals metric belongs to exactly one expandable group');
assert.deepEqual(
  JSON.parse(JSON.stringify([...groupedStatMetricKeys].sort())),
  JSON.parse(JSON.stringify([...statMetricKeys].sort())),
  'every report metric appears in one of the five Totals groups',
);
assert.deepEqual(
  JSON.parse(JSON.stringify(PLAYER_STAT_GROUPS.map(({ label }) => label))),
  ['Scoring', 'Passing', 'Defense', 'Goalkeeping', 'Playing time'],
  'Totals keep the expected groups in a stable order',
);
assert.equal(formatPlayerStatMetricValue(0, 'goals'), '0', 'zero count stats stay explicit');
assert.equal(formatPlayerStatMetricValue(0, 'shootingAccuracy'), '—',
  'shooting accuracy stays blank when there were no attempts');
assert.equal(formatPlayerStatMetricValue(0, 'savePercentage'), '—',
  'save percentage stays blank when there were no attempts');
assert.equal(formatPlayerStatMetricValue(0, 'shootingAccuracy', 2), '0.0%',
  'a real zero-percent result is distinct from no attempts');
assert.equal(formatPlayerStatMetricValue(66.666, 'savePercentage', 3), '66.7%',
  'calculated percentages use one decimal place');
assert.equal(getPlayerStatMetricValue({
  goals: 0, goalsConceded: 1, assists: 0, shots: 0, shotsOnTarget: 0, shotsFaced: 4,
  goodPassesMade: 0, goodPassesReceived: 0, tackles: 0, saves: 1, minutesPlayed: 0,
}, 'savePercentage'), 25, 'save percentage uses saves divided by shots on target against');
assert.equal(getPlayerStatMetricAttempts({
  goals: 0, goalsConceded: 1, assists: 0, shots: 0, shotsOnTarget: 0, shotsFaced: 4,
  goodPassesMade: 0, goodPassesReceived: 0, tackles: 0, saves: 1, minutesPlayed: 0,
}, 'savePercentage'), 4, 'save percentage uses shots on target against as its attempt count');
assert.equal(formatPlayerStatMetricValue(0, 'goalConversion'), '—',
  'goal conversion stays blank when no shots were recorded');
assert.equal(formatPlayerStatMetricValue(50, 'goalsPerShotOnTarget', 2), '50.0%',
  'goals per shot on target is formatted as a percentage');
const {
  createGamesTransferFile,
  parseGamesTransferFile,
  createLineupsTransferFile,
  parseLineupsTransferFile,
  createSeasonsTransferFile,
  parseSeasonsTransferFile,
  createBackupTransferFile,
  createRedactedBackupTransferFile,
  parseBackupTransferFile,
  buildBackupRestorePreview,
  createPlayerStatsCsv,
  mapImportedMatchPlayers,
} = loadTypeScript('data/dataTransfer.ts');
const restorePreview = buildBackupRestorePreview(
  {
    savedTeams: [{
      id: 'roster-a',
      name: 'Fall 2025',
      players: [{ id: 'player-a', firstName: 'Alex', lastName: 'Lee' }],
      savedLineups: [{ id: 'lineup-a', name: '4-3-3' }],
      matches: [{
        id: 'match-a',
        date: '2025-10-01',
        opponentName: 'Tigers',
        actions: [{ id: 'event-a', type: 'shot', playerName: 'Alex', onTarget: false }],
      }],
    }],
    clubs: [{ id: 'club-a', name: 'Northside' }],
    darkMode: true,
    scoreboardLayout: 'standard',
    scoreboardQuickStats: [],
    buttonShape: 'rounded',
    buttonTexture: 'flat',
    buttonOutline: 'theme',
  },
  {
    savedTeams: [{
      id: 'roster-a',
      name: 'Fall 2026',
      players: [
        { id: 'player-a', firstName: 'Alexandra', lastName: 'Lee' },
        { id: 'player-b', firstName: 'New', lastName: 'Player' },
      ],
      savedLineups: [{ id: 'lineup-a', name: '4-3-3' }],
      matches: [
        {
          id: 'match-a',
          date: '2025-10-02',
          opponentName: 'Tigers',
          actions: [
            { id: 'event-a', type: 'shot', playerName: 'Alex', onTarget: true },
            { id: 'event-b', type: 'good-pass', fromPlayerName: 'Alex', toPlayerName: 'New Player' },
          ],
        },
        { id: 'match-b', date: '2025-10-03', opponentName: 'Eagles' },
      ],
    }],
    clubs: [
      { id: 'club-a', name: 'Northside FC' },
      { id: 'club-b', name: 'Southside' },
    ],
    darkMode: false,
    scoreboardLayout: 'compact',
    scoreboardQuickStats: ['shots'],
    buttonShape: 'rounded',
    buttonTexture: 'raised',
    buttonOutline: 'bold',
  },
);
const previewSection = (name) => restorePreview.sections.find(({ label }) => label === name);
assert.equal(previewSection('Season rosters').replaced[0].before, 'Fall 2025');
assert.equal(previewSection('Season rosters').replaced[0].after, 'Fall 2026');
assert.equal(previewSection('Players').replaced.length, 1, 'same-ID players with changed details are called out');
assert.equal(previewSection('Players').added.length, 1, 'backup-only players are called out');
assert.equal(previewSection('Saved lineups').unchanged, 1, 'unchanged same-ID lineups are counted separately');
assert.equal(previewSection('Matches').replaced.length, 1, 'same-ID matches with changed details are called out');
assert.equal(previewSection('Matches').added.length, 1, 'backup-only matches are called out');
assert.equal(previewSection('Team events').replaced.length, 1, 'same-ID match events with changed details are called out');
assert.equal(previewSection('Team events').added.length, 1, 'backup-only match events are called out');
assert.equal(previewSection('Clubs').replaced.length, 1);
assert.equal(previewSection('Clubs').added.length, 1);
assert.equal(previewSection('App settings').replaced.some(({ id }) => id === 'darkMode'), true);
assert.equal(previewSection('App settings').replaced.some(({ id }) => id === 'buttonTexture'), true,
  'button appearance preference is included in backup conflict review');
assert.equal(previewSection('App settings').replaced.some(({ id }) => id === 'scoreboardLayout'), true,
  'scoreboard layout preference is included in backup conflict review');
assert.equal(previewSection('App settings').replaced.some(({ id }) => id === 'scoreboardQuickStats'), true,
  'optional scoreboard counters are included in backup conflict review');
assert.equal(restorePreview.replaced > 0 && restorePreview.added > 0 && restorePreview.unchanged > 0, true);
console.log('PASS: full-backup conflict preview distinguishes changed, new, removed and unchanged records by stable IDs.');
const formation = FORMATIONS.find((item) => item.id === '4-3-3');
const slots = formation.rows.flatMap((row) => row.slots.map((slot) => slot.id));
const players = [{ id: 'a' }, { id: 'b' }];
const lineupSlots = formation.rows.flatMap((row) => row.slots);
const goalkeeperSlot = lineupSlots.find((slot) => slot.code === 'GK');
const leftWingSlot = lineupSlots.find((slot) => slot.code === 'LW');
const rightWingSlot = lineupSlots.find((slot) => slot.code === 'RW');
const replacementPlayers = [
  { id: 'field-a', goalkeeper: false },
  { id: 'field-b', goalkeeper: false },
  { id: 'keeper-a', goalkeeper: true },
  { id: 'keeper-b', goalkeeper: true },
];
const fieldSwap = replaceLineupPlayer(
  { [leftWingSlot.id]: 'field-a', [rightWingSlot.id]: 'field-b' },
  leftWingSlot,
  'field-b',
  lineupSlots,
  replacementPlayers,
);
assert.equal(fieldSwap[leftWingSlot.id], 'field-b', 'choosing an on-field player fills the selected position');
assert.equal(fieldSwap[rightWingSlot.id], 'field-a', 'choosing an on-field player swaps the displaced player into their former position');
const benchReplacement = replaceLineupPlayer(
  { [leftWingSlot.id]: 'field-a' },
  leftWingSlot,
  'field-b',
  lineupSlots,
  replacementPlayers,
);
assert.equal(benchReplacement[leftWingSlot.id], 'field-b');
assert.equal(Object.values(benchReplacement).includes('field-a'), false,
  'a bench replacement sends the player being replaced back to the bench');
const keeperToField = replaceLineupPlayer(
  { [goalkeeperSlot.id]: 'keeper-a', [leftWingSlot.id]: 'field-a' },
  leftWingSlot,
  'keeper-a',
  lineupSlots,
  replacementPlayers,
);
assert.equal(keeperToField[leftWingSlot.id], 'keeper-a');
assert.equal(keeperToField[goalkeeperSlot.id], null,
  'moving a goalkeeper to an outfield position does not move an ineligible outfielder into goal');
const invalidKeeperPick = replaceLineupPlayer(
  { [goalkeeperSlot.id]: 'keeper-a' },
  goalkeeperSlot,
  'field-a',
  lineupSlots,
  replacementPlayers,
);
assert.equal(invalidKeeperPick[goalkeeperSlot.id], 'keeper-a',
  'a non-goalkeeper cannot be assigned to the goalkeeper position');

assert.equal(generateTeamAbbreviation('North United Soccer'), 'NUS');
assert.equal(generateTeamAbbreviation('14U Simon'), '14US');
assert.equal(normalizeTeamAbbreviation('nusc'), 'NUSC');
assert.equal(normalizeTeamAbbreviation('NU', 'North United Soccer'), 'NUS');
assert.equal(seasonNameForStartDate('2026-01-15'), 'Winter 2026');
assert.equal(seasonNameForStartDate('2026-03-01'), 'Spring 2026');
assert.equal(seasonNameForStartDate('2026-07-01'), 'Summer 2026');
assert.equal(seasonNameForStartDate('2026-08-01'), 'Fall 2026');
assert.equal(seasonNameForStartDate('2026-10-01'), 'Fall 2026');
assert.equal(seasonNameForStartDate('2026-02-30'), null);
const teamScopedSeasons = getTeamSeasons('team-a', [
  { teamId: 'team-a', seasonId: 'fall-a' },
  { teamId: 'team-a', seasonId: 'spring-a' },
  { teamId: 'team-b', seasonId: 'winter-b' },
], [
  { id: 'fall-a', name: 'Fall 2026', startDate: '2026-08-01', endDate: '2026-11-30' },
  { id: 'spring-a', name: 'Spring 2026', startDate: '2026-03-01', endDate: '2026-06-30' },
  { id: 'winter-b', name: 'Winter 2026', startDate: '2026-01-01', endDate: '2026-02-28' },
]);
assert.deepEqual(
  JSON.parse(JSON.stringify(teamScopedSeasons.map(({ id }) => id))),
  ['fall-a', 'spring-a'],
  'season choices follow the selected team and sort newest first',
);
const mapLink = 'https://maps.app.goo.gl/example';
assert.equal(normalizeGoogleMapsUrl(mapLink), mapLink);
assert.equal(normalizeGoogleMapsUrl('http://maps.google.com/example'), '');
assert.equal(
  getGoogleMapsAddress('https://www.google.com/maps/place/1100+Main+St,+Grand+Rapids,+MI+49503/'),
  '1100 Main St, Grand Rapids, MI 49503',
  'Google Maps place links expose their readable address',
);
assert.equal(
  getGoogleMapsAddress('https://www.google.com/maps/search/?api=1&query=1100+Main+St,+Grand+Rapids,+MI+49503'),
  '1100 Main St, Grand Rapids, MI 49503',
  'Google Maps search links expose their query address',
);
assert.equal(getGoogleMapsAddress('https://maps.app.goo.gl/example'), '',
  'shortened Google Maps links do not pretend to contain a readable address');
assert.equal(getGoogleMapsAddress('https://www.google.com/maps/@42.9634,-85.6681,15z'), '',
  'coordinate-only Google Maps links are not presented as street addresses');
assert.equal(
  getTeamVenueAddress('', 'https://www.google.com/maps/place/1100+Main+St,+Grand+Rapids,+MI+49503/'),
  '1100 Main St, Grand Rapids, MI 49503',
  'venue labels fall back to addresses embedded in Maps links',
);
assert.equal(
  compactVenueAddress('1100 Main Street, North Grand Rapids Road'),
  '1100 Main St, North Grand Rapids Rd',
  'venue menu summaries abbreviate common street suffixes without rewriting place names',
);
assert.equal(
  googleMapsUrlForVenue('Northland Home Field'),
  'https://www.google.com/maps/search/?api=1&query=Northland%20Home%20Field',
);
assert.equal(
  googleMapsSearchUrl('Northland Home Field'),
  'https://www.google.com/maps/search/?api=1&query=Northland%20Home%20Field',
  'the optional Maps lookup opens a keyless search using the current venue text',
);
const normalizedOpponent = normalizeOpponents([{
  id: 'opponent-a',
  name: 'Northland United',
  abbreviation: 'NUSC',
  venueAddress: 'Northland Field',
  mapsUrl: mapLink,
}])[0];
assert.equal(normalizedOpponent.id, 'opponent-a');
assert.equal(normalizedOpponent.name, 'Northland United');
assert.equal(normalizedOpponent.abbreviation, 'NUSC');
assert.equal(normalizedOpponent.venueAddress, 'Northland Field');
assert.equal(normalizedOpponent.mapsUrl, mapLink);
const mergedOpponentDirectory = mergeOpponentDirectory(
  [{ id: 'saved-northland', name: 'Northland United', abbreviation: 'NUSC', venueAddress: '', mapsUrl: '' }],
  [normalizedOpponent],
);
assert.equal(mergedOpponentDirectory.idMap.get(normalizedOpponent.id), 'saved-northland',
  'imports relink a same-name opponent to the local directory entry');
assert.equal(mergedOpponentDirectory.opponents[0].venueAddress, normalizedOpponent.venueAddress,
  'imports fill missing venue details without replacing the local opponent identity');
const conflictingOpponentDirectory = mergeOpponentDirectory(
  [{ id: normalizedOpponent.id, name: 'Different Club', abbreviation: 'DIF', venueAddress: '', mapsUrl: '' }],
  [normalizedOpponent],
);
assert.notEqual(conflictingOpponentDirectory.idMap.get(normalizedOpponent.id), normalizedOpponent.id,
  'imports remap a conflicting opponent ID instead of linking the match to the wrong club');
const venueOrganizations = normalizeOrganizationData({
  clubs: [{ id: 'club-venue', name: 'Northland', abbreviation: 'NUSC' }],
  teams: [{
    id: 'team-venue',
    clubId: 'club-venue',
    name: 'U14 Blue',
    abbreviation: 'U14B',
    includeRatings: true,
    preferOppositeFootForBacks: true,
    homeVenueAddress: 'Northland Home Field',
    homeVenueMapsUrl: mapLink,
    halfLengthMinutes: 38,
    coachName: 'Riley Coach',
    coachPhone: '555-010-3030',
    coachEmail: 'riley@example.org',
  }],
  seasons: [],
}, []);
assert.equal(venueOrganizations.teams[0].homeVenueAddress, 'Northland Home Field');
assert.equal(venueOrganizations.teams[0].homeVenueMapsUrl, mapLink);
assert.equal(venueOrganizations.teams[0].halfLengthMinutes, 38,
  'team-specific period length survives organization normalization and backup import');
assert.equal(venueOrganizations.teams[0].coachName, 'Riley Coach',
  'team coach names survive organization normalization and backup import');
assert.equal(venueOrganizations.teams[0].coachPhone, '1 (555) 010-3030',
  'team coach phones are normalized with the U.S. country code');
assert.equal(venueOrganizations.teams[0].coachEmail, 'riley@example.org',
  'team coach emails survive organization normalization and backup import');
assert.equal(venueOrganizations.teams[0].preferOppositeFootForBacks, true,
  'team auto-fill preferences survive organization normalization and backup import');
assert.equal(venueOrganizations.teams[0].footFitPreferences.backs.left, 'opposite-side',
  'legacy inverted-back preference migrates to the left-back setting');
assert.equal(venueOrganizations.teams[0].footFitPreferences.backs.right, 'opposite-side',
  'legacy inverted-back preference migrates to the right-back setting');
assert.equal(venueOrganizations.teams[0].footFitPreferences.wingers.left, 'same-side',
  'legacy inverted-back preference does not change winger preferences');
const customFootFitOrganizations = normalizeOrganizationData({
  clubs: [{ id: 'club-foot-fit', name: 'Northland', abbreviation: 'NUSC' }],
  teams: [{
    id: 'team-foot-fit',
    clubId: 'club-foot-fit',
    name: 'U14 Blue',
    abbreviation: 'U14B',
    footFitPreferences: {
      ...DEFAULT_FOOT_FIT_PREFERENCES,
      backs: { left: 'opposite-side', right: 'same-side' },
      wideMidfielders: { left: 'neutral', right: 'opposite-side' },
    },
  }],
  seasons: [],
}, []);
assert.equal(customFootFitOrganizations.teams[0].footFitPreferences.backs.left, 'opposite-side');
assert.equal(customFootFitOrganizations.teams[0].footFitPreferences.backs.right, 'same-side');
assert.equal(customFootFitOrganizations.teams[0].footFitPreferences.wideMidfielders.left, 'neutral');
assert.equal(customFootFitOrganizations.teams[0].footFitPreferences.wideMidfielders.right, 'opposite-side');
assert.equal(normalizeScoreboardLabelMode('abbreviation'), 'abbreviation');
assert.equal(normalizeScoreboardLabelMode('unknown'), 'home-away');
assert.equal(normalizeOurScoreSide('left'), 'left');
assert.equal(normalizeOurScoreSide('unknown'), 'right');
assert.equal(normalizeScoreboardLayout('compact'), 'compact');
assert.equal(normalizeScoreboardLayout('unknown'), 'scores-up');
assert.equal(getDefaultHalfLengthMinutes('8U'), 20);
assert.equal(getDefaultHalfLengthMinutes('14U'), 35);
assert.equal(getDefaultHalfLengthMinutes(null), 35);
assert.deepEqual(Array.from(normalizeScoreboardQuickStats(['shots', 'saves', 'shots', 'unknown'])), ['shots', 'saves']);
assert.deepEqual(Array.from(normalizeScoreboardQuickStats(undefined)), []);
assert.equal(normalizeEventPlayerView('formation'), 'formation');
assert.equal(normalizeEventPlayerView('list'), 'list');
assert.equal(normalizeEventPlayerView(undefined), 'formation');
assert.equal(normalizeEventPlayerView('unknown'), 'formation');
const scoreboardInput = {
  ourAbbreviation: 'NUSC', opponentAbbreviation: 'CMFC', ourScore: 3, opponentScore: 2,
};
const scoreboardSignature = (labelMode, ourSide) =>
  getScoreboardSides({ ...scoreboardInput, labelMode, ourSide })
    .map(({ side, label, score }) => `${side}:${label}:${score}`)
    .join('|');
assert.equal(scoreboardSignature('home-away', 'right'), 'them:AWAY:2|us:HOME:3');
assert.equal(
  getScoreboardSides({
    ...scoreboardInput,
    labelMode: 'home-away',
    ourSide: 'right',
    ourTeamSide: 'away',
  }).map(({ side, label }) => `${side}:${label}`).join('|'),
  'them:HOME|us:AWAY',
);
assert.equal(scoreboardSignature('us-them', 'right'), 'them:THEM:2|us:US:3');
assert.equal(scoreboardSignature('us-them', 'left'), 'us:US:3|them:THEM:2');
assert.equal(scoreboardSignature('abbreviation', 'right'), 'them:CMFC:2|us:NUSC:3');
assert.equal(scoreboardSignature('abbreviation', 'left'), 'us:NUSC:3|them:CMFC:2');
const legacyTeamCode = normalizeOrganizationData({
  clubs: [{ id: 'club', name: 'Club' }],
  teams: [{ id: 'team', clubId: 'club', name: 'North United Soccer' }],
}, []);
assert.equal(legacyTeamCode.teams[0].abbreviation, 'NUS');
const legacyMatchCode = normalizeGameDayMatches([{
  ...createGameDayMatch(),
  opponentName: 'North United Soccer',
  opponentAbbreviation: '',
}])[0];
assert.equal(legacyMatchCode.opponentAbbreviation, 'NUS');
const pickerPlayers = [
  { id: 'starter', score: 99 },
  { id: 'bench-low', score: 55 },
  { id: 'bench-high', score: 82 },
  { id: 'other-starter', score: 70 },
];
const pickerAssignments = { forward: 'starter', midfield: 'other-starter' };
const pickerSlots = ['forward', 'midfield'];
const sortedPickerPlayers = sortBenchPlayersFirst(
  pickerPlayers,
  pickerSlots,
  pickerAssignments,
  (a, b) => b.score - a.score,
);
assert.equal(
  sortedPickerPlayers.map((player) => player.id).join(','),
  'bench-high,bench-low,starter,other-starter',
  'bench players come before assigned players while preserving suitability ranking within each group',
);
assert.deepEqual(
  pickerPlayers.map((player) => player.id),
  ['starter', 'bench-low', 'bench-high', 'other-starter'],
  'sorting the picker does not mutate the roster order',
);
const draft = {
  formationId: formation.id, keeperAtTop: true,
  assignments: { [slots[0]]: 'a', [slots[1]]: 'b' },
};
const migrated = normalizeSavedLineups(undefined, players, draft);
assert.equal(migrated.length, 1);
assert.equal(migrated[0].name, 'Current lineup');
assert.ok(lineupMatches(migrated[0], draft), 'legacy lineup must survive migration');
assert.equal(normalizeSavedLineups([], players, draft).length, 0, 'empty lists stay empty');

const cleaned = normalizeLineup({
  ...draft,
  assignments: {
    [slots[0]]: 'a', [slots[1]]: 'a', [slots[2]]: 'missing',
    [slots[3]]: null, invalid: 'b',
  },
}, players);
assert.equal(cleaned.assignments[slots[0]], 'a');
assert.equal(cleaned.assignments[slots[1]], undefined, 'duplicate player not assigned twice');
assert.equal(cleaned.assignments[slots[2]], undefined, 'missing player not retained');
assert.equal(cleaned.assignments.invalid, undefined, 'invalid slot not retained');
assert.equal(cleaned.assignments[slots[3]], null);
assert.equal(normalizeLineup({ formationId: 'invalid' }, players).formationId, FORMATIONS[0].id);

const saved = normalizeSavedLineups([
  { ...draft, id: 'first', name: ' First half ' },
  { ...draft, id: 'second', name: 'Second half', formationId: '4-4-2' },
  { ...draft, id: 'first', name: 'Duplicate ID' },
  { ...draft, id: 'bad', name: ' ' }, null,
], players, draft);
assert.equal(saved.length, 2);
assert.equal(saved[0].name, 'First half');
const pruned = pruneSavedLineups(saved, [{ id: 'b' }]);
assert.ok(pruned.every((lineup) => !Object.values(lineup.assignments).includes('a')));
assert.equal(saved[0].assignments[slots[0]], 'a', 'snapshot cleanup must not mutate other teams');
assert.equal(pruned[1].formationId, '4-4-2', 'each saved formation stays independent');
assert.ok(lineupMatches({ ...draft, assignments: {} }, { ...draft, assignments: { [slots[0]]: null } }));
assert.ok(!lineupMatches(draft, { ...draft, keeperAtTop: false }));
assert.ok(!lineupMatches(draft, { ...draft, formationId: '4-4-2' }));
assert.ok(!lineupMatches(draft, { ...draft, assignments: {} }));
console.log('PASS: legacy migration, validation, cleanup across saved lineups, immutable snapshots, and draft comparison.');

const {
  getPositionFit, getPositionGroupFit, rankPositionFits, suggestPositions, suggestFormations, POSITION_WEIGHTS,
} = loadTypeScript('data/recommendations.ts');
const { getDynamicWeights, evaluateSuitability, normalizeTactics } = loadTypeScript('data/tactics.ts');
const unrated = createPlayer('unrated');
assert.equal(suggestPositions(unrated).length, 0);
assert.equal(rankPositionFits(unrated).length, 0, 'unknown ratings do not produce position recommendations');
assert.equal(getPositionGroupFit(unrated, ['CB', 'LB', 'RB']).score, null,
  'position-group summaries stay empty when there is no rated evidence');
assert.equal(suggestFormations([]).length, 0);
assert.equal(suggestFormations([unrated]).length, 0, 'unknown ratings must not become default average scores');
const sparse = { ...unrated, ratings: { ...EMPTY_RATINGS, pace: 99, finishing: 99 } };
assert.equal(suggestPositions(sparse).length, 0, 'two ratings are insufficient for a role');
const goalkeeper = {
  ...createPlayer('keeper'), goalkeeper: true,
  ratings: { ...EMPTY_RATINGS, diving: 99, handling: 99, reflexes: 99, positioning: 99, oneOnOne: 99, kicking: 99 },
};
assert.equal(suggestPositions(goalkeeper)[0].code, 'GK');
assert.equal(getPositionFit({ ...goalkeeper, goalkeeper: false }, 'GK'), null);
const partial = { ...unrated, ratings: { ...EMPTY_RATINGS, finishing: 90, attackingPositioning: 80, shotPower: 70 } };
const partialFit = getPositionFit(partial, 'ST');
assert.ok(partialFit);
assert.equal(partialFit.known, 3);
assert.equal(Math.round(partialFit.score), 82, 'known attributes use their specific weights');
assert.ok(partialFit.coverage < 1, 'unknown skills lower coverage, not the weighted average');
assert.equal(getPositionFit({ ...partial, coachPositions: ['CB'], preferredPositions: ['GK'] }, 'ST').score, partialFit.score);
const incomplete = suggestFormations([partial]);
assert.ok(incomplete.every((item) => item.filled === 1 && item.score < 10), 'empty slots reduce formation fit');

function specialist(id, code) {
  const player = createPlayer(id);
  player.goalkeeper = code === 'GK';
  player.ratings = Object.fromEntries(Object.keys(EMPTY_RATINGS).map((key) => [key, 5]));
  for (const key of Object.keys(getDynamicWeights(code, { formationId: '4-3-3' }).weights)) player.ratings[key] = 99;
  return player;
}
const idealTeam = ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'CM', 'CM', 'LW', 'ST', 'RW']
  .map((code, index) => specialist(`specialist-${index}`, code));
const before = JSON.stringify(idealTeam);
const ranked = suggestFormations(idealTeam);
assert.equal(ranked[0].formation.id, '4-3-3', 'three central midfielders and two wingers favor 4-3-3');
assert.equal(ranked[0].filled, 11);
assert.equal(Math.round(ranked[0].score), 99);
const standardFamilies = FORMATION_FAMILIES.filter((family) => !family.legacy);
assert.equal(new Set(standardFamilies.map((family) => family.id)).size, standardFamilies.length,
  'each base formation is shown exactly once');
for (const family of standardFamilies) {
  for (const variation of family.variations) {
    assert.equal(FORMATIONS.some((item) => item.id === variation.id), true,
      `${family.label} variation ${variation.label} has a supported formation`);
  }
}
const rankedFamilies = ranked.map((item) => formationFamilyFor(item.formation.id)?.id);
assert.equal(new Set(rankedFamilies).size, rankedFamilies.length,
  'formation recommendations include only the top variant for each base shape');
assert.equal(JSON.stringify(idealTeam), before, 'recommendations must not modify players or their selections');
for (const item of ranked) {
  const assigned = item.placements.filter((placement) => placement.player).map((placement) => placement.player.id);
  assert.equal(new Set(assigned).size, assigned.length, 'a player cannot fill two slots');
  assert.ok(item.score >= 0 && item.score <= 100);
  assert.ok(item.placements.find((placement) => placement.code === 'GK').player.goalkeeper);
}
const wide = suggestPositions(specialist('wide', 'LW'));
assert.ok(wide.some((fit) => fit.codes.includes('LW') && fit.codes.includes('RW')), 'equivalent left/right roles are grouped');
const evenlyRated = {
  ...createPlayer('evenly-rated'),
  ratings: Object.fromEntries(Object.keys(EMPTY_RATINGS).map((key) => [key, 70])),
};
const rightFooted = { ...evenlyRated, rightFoot: true };
const topFive = rankPositionFits(evenlyRated, { formationId: '4-3-3' }).slice(0, 5);
assert.equal(topFive.length, 5, 'the selected formation can return five individual role suggestions');
assert.equal(new Set(topFive.map((fit) => fit.code)).size, 5);
assert.ok(topFive.every((fit, index) => index === 0 || topFive[index - 1].score >= fit.score),
  'individual position recommendations are sorted by fit score');
const wingAverage = getPositionGroupFit(evenlyRated, ['LW', 'RW'], { formationId: '4-3-3' });
assert.equal(wingAverage.score, Math.round(
  (getPositionFit(evenlyRated, 'LW', { formationId: '4-3-3' }).score
    + getPositionFit(evenlyRated, 'RW', { formationId: '4-3-3' }).score) / 2,
));
assert.equal(wingAverage.ratedPositions, 2);
const rightSideFit = getPositionFit(rightFooted, 'RW');
const leftSideFit = getPositionFit(rightFooted, 'LW');
assert.equal(rightSideFit.score, 74, 'right-foot preference boosts matching-side roles');
assert.equal(leftSideFit.score, 66, 'right-foot preference lowers opposite-side roles');
assert.equal(getPositionFit(rightFooted, 'CM').score, 70, 'central roles are not foot-adjusted');
const invertedLeftWingerPreferences = {
  ...DEFAULT_FOOT_FIT_PREFERENCES,
  wingers: { left: 'opposite-side', right: 'same-side' },
};
assert.equal(getPositionFit(rightFooted, 'LW', { footFitPreferences: invertedLeftWingerPreferences }).score, 74,
  'left and right winger foot preferences can be set independently');
assert.equal(getPositionFit(rightFooted, 'RW', { footFitPreferences: invertedLeftWingerPreferences }).score, 74,
  'the right-wing preference remains same-side when the left wing is inverted');
assert.equal(getPositionFit(rightFooted, 'LW', {
  footFitPreferences: { ...DEFAULT_FOOT_FIT_PREFERENCES, wingers: { left: 'neutral', right: 'same-side' } },
}).score, 70, 'neutral wide-role preference does not reward or penalize one foot');
assert.equal(getPositionFit({ ...evenlyRated, leftFoot: true, rightFoot: true }, 'LW').score, 72,
  'both preferred feet provide a small adaptability bonus');
assert.equal(getPositionFit(evenlyRated, 'LW').score, 70, 'no entered foot preference remains neutral');
const footedWinger = suggestPositions(rightFooted, { formationId: '4-3-3' })
  .find((fit) => fit.label === 'Winger');
assert.equal(footedWinger.codes.join(','), 'RW', 'role suggestions choose the better-rated side');
assert.ok(!suggestFormations(idealTeam.filter((player) => !player.goalkeeper))
  .some((item) => item.placements.find((placement) => placement.code === 'GK').player), 'goalkeeper eligibility is preserved');
const bench = [...idealTeam, specialist('bench-1', 'CM'), specialist('bench-2', 'ST')];
assert.ok(suggestFormations(bench).every((item) => item.filled === 11), 'larger rosters select eleven without duplicate assignments');
console.log('PASS: attribute weighting, missing data, keeper eligibility, role grouping, formation ranking, matching, and read-only analysis.');

for (const item of FORMATIONS) {
  const allSlots = item.rows.flatMap((row) => row.slots);
  assert.equal(allSlots.length, 11, `${item.name} has eleven slots`);
  assert.equal(new Set(allSlots.map((slot) => slot.id)).size, 11);
  assert.equal(allSlots.filter((slot) => slot.code === 'GK').length, 1);
}
for (const id of ['4-3-3', '4-3-3-attack', '4-3-3-holding', '4-4-2', '4-4-2-diamond', '4-2-3-1', '4-2-3-1-narrow', '3-5-2', '3-4-3', '5-3-2', '5-4-1']) {
  assert.ok(FORMATIONS.some((formation) => formation.id === id), `${id} supported`);
}
const holding = getDynamicWeights('CDM', { formationId: '4-3-3-holding' }).weights;
assert.ok(holding.decisions > POSITION_WEIGHTS.CDM.decisions);
assert.ok(holding.interceptions > POSITION_WEIGHTS.CDM.interceptions);
const creator = getDynamicWeights('CAM', { formationId: '4-2-3-1' }).weights;
assert.ok(creator.vision > POSITION_WEIGHTS.CAM.vision);
assert.ok(creator.shortPassing > POSITION_WEIGHTS.CAM.shortPassing);
assert.ok(creator.attackingPositioning > POSITION_WEIGHTS.CAM.attackingPositioning);
const balancedWeightsBefore = JSON.stringify(POSITION_WEIGHTS);
const inverted = { formationId: '4-3-3', tactics: { highPressing: true } };
const invertedWeights = getDynamicWeights('LB', { formationId: '4-3-3', tactics: { highPressing: false } }).weights;
const standardWeights = getDynamicWeights('LB', { formationId: '4-3-3', tactics: { highPressing: false } }).weights;
assert.equal(JSON.stringify(invertedWeights), JSON.stringify(standardWeights),
  'inverted-back preference changes neither attribute weights nor ratings');
assert.equal(JSON.stringify(POSITION_WEIGHTS), balancedWeightsBefore, 'modifiers never mutate base profiles');
const fast = specialist('fast', 'LB');
const intelligent = { ...specialist('intelligent', 'LB'), ratings: { ...specialist('intelligent', 'LB').ratings } };
for (const key of ['workRate', 'teamwork', 'decisions', 'vision', 'shortPassing', 'ballControl', 'longPassing']) {
  fast.ratings[key] = 20; intelligent.ratings[key] = 95;
}
fast.ratings.pace = 99; intelligent.ratings.pace = 30;
assert.ok(getPositionFit(fast, 'LB').score > getPositionFit(intelligent, 'LB').score);
assert.equal(getPositionFit(fast, 'LB').score, getPositionFit(fast, 'LB', {
  formationId: '4-3-3', preferOppositeFootForBacks: true,
}).score, 'the foot-fit preference does not alter attribute-based suitability');
const leftFootBack = { ...fast, leftFoot: true, rightFoot: false };
const rightFootBack = { ...fast, leftFoot: false, rightFoot: true };
assert.ok(getPositionFit(leftFootBack, 'LB').score > getPositionFit(rightFootBack, 'LB').score,
  'standard fullback fit prefers the same-side foot');
assert.ok(getPositionFit(rightFootBack, 'LB', {
  formationId: '4-3-3', preferOppositeFootForBacks: true,
}).score > getPositionFit(leftFootBack, 'LB', {
  formationId: '4-3-3', preferOppositeFootForBacks: true,
}).score, 'inverted-back fit prefers the opposite foot');
assert.equal(
  getAutoFitScore(rightFootBack, 'LB', { preferOppositeFootForBacks: true }, false),
  getAutoFitScore(leftFootBack, 'LB', { preferOppositeFootForBacks: true }, false) + 8,
  'opposite-foot preference influences auto-fill even when attribute ratings are disabled',
);
const low = { ...unrated, ratings: Object.fromEntries(Object.keys(EMPTY_RATINGS).map((key) => [key, 1])) };
const high = { ...low, ratings: Object.fromEntries(Object.keys(EMPTY_RATINGS).map((key) => [key, 100])) };
assert.equal(evaluateSuitability(low, 'ST', inverted).score, 1);
assert.equal(evaluateSuitability(high, 'ST', inverted).score, 100);
const fitDetails = getPositionFit(fast, 'LB', inverted);
assert.ok(fitDetails.weaknesses.some((label) => label.includes('Short passing')));
assert.ok(Math.abs(fitDetails.contributions.reduce((sum, item) => sum + item.weight, 0) - 1) < 0.00001);
assert.equal(evaluateSuitability(unrated, 'CM', inverted), null);
assert.equal(evaluateSuitability({ ...goalkeeper, goalkeeper: false }, 'GK', inverted), null);
const tacticsSaved = normalizeLineup({ ...draft, tactics: inverted.tactics }, players);
assert.equal(tacticsSaved.tactics.highPressing, true);
assert.ok(!lineupMatches(draft, tacticsSaved), 'tactic changes mark named snapshots dirty');
assert.equal(normalizeLineup(draft, players).tactics.highPressing, false, 'legacy lineups default to balanced');
assert.equal(normalizeTactics({ highPressing: 'yes', invertedFullbacks: true }).highPressing, false);
assert.equal(normalizeTactics({ highPressing: false, invertedFullbacks: true }).invertedFullbacks, undefined,
  'legacy foot-fit preferences are no longer stored on tactical plans');
console.log('PASS: formation variants, tactical modifiers, explanation weights, bounds, legacy migration, and saved tactics.');

const {
  DEFAULT_WEIGHT_PROFILE, TACTICAL_AGE_GROUPS,
  normalizeTacticalWeightProfile, parseTacticalWeightProfile,
} = loadTypeScript('data/weightProfiles.ts');
const profileRoundTrip = normalizeTacticalWeightProfile(JSON.parse(JSON.stringify(DEFAULT_WEIGHT_PROFILE)));
assert.deepEqual(JSON.parse(JSON.stringify(profileRoundTrip)), JSON.parse(JSON.stringify(DEFAULT_WEIGHT_PROFILE)));
const legacyInvertedWeightProfile = normalizeTacticalWeightProfile({
  ...JSON.parse(JSON.stringify(DEFAULT_WEIGHT_PROFILE)),
  tacticalModifiers: {
    ...JSON.parse(JSON.stringify(DEFAULT_WEIGHT_PROFILE.tacticalModifiers)),
    invertedFullbacks: { LB: { add: { pace: 99 } } },
  },
});
assert.equal(Object.hasOwn(legacyInvertedWeightProfile.tacticalModifiers, 'invertedFullbacks'), false,
  'old exported inverted-back weight modifiers are ignored while their files remain importable');
const {
  AGE_WEIGHT_PROFILE_OPTIONS, AGE_WEIGHT_PROFILES, getAgeWeightProfile,
} = loadTypeScript('data/ageWeightProfiles.ts');
assert.equal(AGE_WEIGHT_PROFILE_OPTIONS.map((option) => option.id).join(','), TACTICAL_AGE_GROUPS.join(','));
assert.equal(new Set(Object.values(AGE_WEIGHT_PROFILES).map((profile) => profile.modelVersion)).size, TACTICAL_AGE_GROUPS.length,
  'every age preset has its own versioned JSON profile');
for (const ageGroup of TACTICAL_AGE_GROUPS) {
  const profile = getAgeWeightProfile(ageGroup);
  assert.equal(profile.ageGroup, ageGroup);
  assert.equal(profile.name, `${ageGroup} Developmental`);
  assert.deepEqual(
    JSON.parse(JSON.stringify(parseTacticalWeightProfile(JSON.stringify(profile)))),
    JSON.parse(JSON.stringify(profile)),
    `${ageGroup} preset exports and validates as JSON`,
  );
}
assert.ok(
  getDynamicWeights('CM', { modelProfile: getAgeWeightProfile('8U') }).weights.firstTouch >
    (getDynamicWeights('CM', { modelProfile: getAgeWeightProfile('18U') }).weights.firstTouch ?? 0),
  'younger profiles emphasize broad fundamentals over role specialization',
);
assert.ok(
  getDynamicWeights('CDM', { formationId: '4-3-3-holding', modelProfile: getAgeWeightProfile('8U') }).weights.decisions <
    getDynamicWeights('CDM', { formationId: '4-3-3-holding', modelProfile: getAgeWeightProfile('18U') }).weights.decisions,
  'formation-specific weights increase with the selected age profile',
);
assert.throws(
  () => normalizeTacticalWeightProfile({ ...DEFAULT_WEIGHT_PROFILE, ageGroup: '9U' }),
  /Unsupported profile age group/,
);
const customProfileData = JSON.parse(JSON.stringify(DEFAULT_WEIGHT_PROFILE));
customProfileData.name = 'Local custom profile';
customProfileData.modelVersion = '2.1';
customProfileData.positions.ST.finishing = 8;
customProfileData.formationModifiers['4-4-2'] = { ST: { add: { workRate: 2 } } };
const customProfile = normalizeTacticalWeightProfile(customProfileData);
const customStrikerWeights = getDynamicWeights('ST', {
  formationId: '4-4-2',
  modelProfile: customProfile,
}).weights;
assert.equal(customStrikerWeights.finishing, 8);
assert.equal(customStrikerWeights.workRate, 2);
assert.throws(
  () => normalizeTacticalWeightProfile({ ...customProfileData, schemaVersion: 9 }),
  /Unsupported weight profile version/,
);
assert.throws(
  () => normalizeTacticalWeightProfile({
    ...customProfileData,
    positions: { ...customProfileData.positions, ST: { unknownAttribute: 5 } },
  }),
  /unknown attribute/,
);
console.log('PASS: versioned weight-profile validation, roundtrip, and custom position/formation weights.');

const {
  getPhasePositions, normalizePhases, ATTACK_SHAPES, TRANSITION_STYLES, DEFENSE_STYLES,
  BLOCK_SQUEEZE, TACTIC_CHANGE_SUMMARIES, DEFENSE_GRID,
} = loadTypeScript('data/phases.ts');
const {
  getFormationSlotCoordinates,
  remapFormationAssignments,
  toPitchScreenPoint,
  fromLegacyCustomScreenPoint,
  toLegacyCustomScreenPoint,
} = loadTypeScript('data/formationLayout.ts');
const keeperBottomPoint = toPitchScreenPoint({ longitudinal: 6, lateral: 30 });
assert.equal(keeperBottomPoint.left, 50);
assert.equal(keeperBottomPoint.top, 94,
  'canonical own-goal coordinates place a centered goalkeeper near the bottom by default');
const keeperTopPoint = toPitchScreenPoint({ longitudinal: 6, lateral: 30 }, true);
assert.equal(keeperTopPoint.left, 50);
assert.equal(keeperTopPoint.top, 6,
  'pitch-end flip mirrors longitudinal position only and preserves lateral position');
const customLegacyPoint = { x: 24, y: 72 };
const customRoundTrip = toLegacyCustomScreenPoint(
  fromLegacyCustomScreenPoint(customLegacyPoint.x, customLegacyPoint.y),
);
assert.ok(Math.abs(customRoundTrip.left - customLegacyPoint.x) < 1e-9);
assert.ok(Math.abs(customRoundTrip.top - customLegacyPoint.y) < 1e-9,
  'saved custom formation screen coordinates round-trip without changing old exports');
const {
  normalizeKit,
  DEFAULT_KIT,
  getKitForChoice,
  getFieldKitOptions,
  normalizeKitChoice,
} = loadTypeScript('data/kit.ts');
const { DEFAULT_LINEUP_DISPLAY, normalizeLineupDisplay, lineupPlayerName } = loadTypeScript('data/lineupDisplay.ts');
const { COLOR_THEME_OPTIONS, normalizeColorTheme, getThemePalette } = loadTypeScript('constants/colors.ts');
const { DEFAULT_ROSTER_DISPLAY, normalizeRosterDisplay, rosterPlayerName } = loadTypeScript('data/rosterDisplay.ts');
assert.equal(DEFAULT_ROSTER_DISPLAY.wideViewMode, 'details', 'wide rosters default to selected-player details');
assert.equal(normalizeRosterDisplay(null).wideViewMode, 'details', 'legacy roster display preferences gain the details layout default');
assert.equal(normalizeRosterDisplay({ wideViewMode: 'grid' }).wideViewMode, 'grid', 'the two-column roster mode is restored from preferences');
assert.equal(normalizeRosterDisplay({ wideViewMode: 'invalid' }).wideViewMode, 'details', 'invalid roster modes safely return to the details default');
const { ratingScale, getRatingColor, getRatingBadgeColor, getRatingTrackColor, getRosterDarkRatingColor } = loadTypeScript('constants/ratingScale.ts');
assert.deepEqual(JSON.parse(JSON.stringify(normalizeLineupDisplay(null))), JSON.parse(JSON.stringify(DEFAULT_LINEUP_DISPLAY)));
assert.equal(DEFAULT_LINEUP_DISPLAY.markerShape, 'jersey');
assert.equal(normalizeLineupDisplay({ markerShape: 'circle' }).markerShape, 'circle');
assert.equal(normalizeLineupDisplay({ markerShape: 'triangle' }).markerShape, 'jersey');
assert.equal(normalizeLineupDisplay({}).fieldAppearance, 'grass', 'older display preferences preserve grass');
assert.equal(normalizeLineupDisplay({ fieldAppearance: 'invalid' }).fieldAppearance, 'grass');
const { FIELD_APPEARANCES, fieldAppearanceColors } = loadTypeScript('data/lineupDisplay.ts');
for (const option of FIELD_APPEARANCES) {
  assert.equal(normalizeLineupDisplay(JSON.parse(JSON.stringify({ fieldAppearance: option.id }))).fieldAppearance, option.id);
}
const fieldPalette = { primary: '#81c997', foreground: '#f0f4ed', pitch: '#214c34', pitchLine: '#79a984', pitchText: '#f6faed' };
assert.equal(fieldAppearanceColors('theme', fieldPalette).pitch, '#81c99718');
assert.equal(fieldAppearanceColors('theme', fieldPalette).pitchText, fieldPalette.foreground);
assert.equal(fieldAppearanceColors('grass', fieldPalette).pitch, fieldPalette.pitch);
assert.equal(fieldAppearanceColors('blue', fieldPalette).pitch, '#203f5a');
assert.equal(normalizeColorTheme('ocean'), 'ocean');
assert.equal(normalizeColorTheme('gray'), 'gray');
assert.equal(normalizeColorTheme('unknown'), 'field');
assert.equal(COLOR_THEME_OPTIONS.map((option) => option.id).join(','), 'field,ocean,carbon,gray');
assert.equal(getThemePalette('ocean', true).pitch, getThemePalette('field', true).pitch);
assert.notEqual(getThemePalette('ocean', true).primary, getThemePalette('field', true).primary);
assert.equal(getThemePalette('gray', false).background, '#f0f1f2');
assert.equal(getThemePalette('gray', true).background, '#171a1c');
assert.notEqual(getThemePalette('gray', false).primary, getThemePalette('field', false).primary);
const namedPlayer = { firstName: 'Alex', lastName: 'Jones', nickname: 'Ace' };
assert.equal(lineupPlayerName(namedPlayer, DEFAULT_LINEUP_DISPLAY), 'Ace');
assert.equal(lineupPlayerName({ ...namedPlayer, nickname: ' ' }, DEFAULT_LINEUP_DISPLAY), 'Alex');
assert.equal(lineupPlayerName(namedPlayer, { ...DEFAULT_LINEUP_DISPLAY, lastName: true }), 'Ace Jones');
assert.equal(lineupPlayerName(namedPlayer, { ...DEFAULT_LINEUP_DISPLAY, firstName: false, lastName: true }), 'Jones');
assert.equal(lineupPlayerName(namedPlayer, { firstName: false, lastName: false, number: false, position: false }), '');
assert.equal(normalizeLineupDisplay({ firstName: false, lastName: true, number: true, position: true }).firstName, false);
assert.equal(normalizeLineupDisplay({ number: 'false', position: false }).number, false);
{
  const displayModule = { exports: {} };
  let hookIndex = 0;
  const hookValues = [];
  let display = { ...DEFAULT_LINEUP_DISPLAY };
  let menuPhases = { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' };
  let menuTactics = { highPressing: false };
  let componentRequire;
  const react = require('react');
  vm.runInNewContext(ts.transpileModule(
    fs.readFileSync(path.resolve(__dirname, '../components/LineupDisplayControls.tsx'), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true } },
  ).outputText, {
    module: displayModule, exports: displayModule.exports,
    require: componentRequire = (name) => {
      if (name === 'react') return { ...react, useState: (initial) => {
        const index = hookIndex++;
        if (!(index in hookValues)) hookValues[index] = initial;
        return [hookValues[index], (next) => { hookValues[index] = next; }];
      } };
      if (name === 'react-native') return { View: 'View', Modal: 'Modal', StyleSheet: { create: (styles) => styles } };
      if (name === '@expo/vector-icons') return { Feather: 'Icon' };
      if (name === '@/components/AppControls') return { AppPressable: 'Button', AppText: 'Text' };
      if (name === '@/components/HelpTooltip') return { HelpTooltip: 'HelpTooltip' };
      if (name === '@/components/SubsectionHeader') return { SubsectionHeader: 'SubsectionHeader' };
      if (name === '@/components/InsetDivider') return { InsetDivider: 'InsetDivider' };
      if (name === '@/hooks/useCompactCardStyle') return { useCompactCardStyle: () => (style) => style };
      if (name === '@/hooks/useColors') return { useColors: () => ({
        background: 'background', primary: 'primary', secondary: 'secondary', primaryForeground: 'onPrimary',
        primarySoft: 'primarySoft', border: 'border',
      }) };
      if (name === '@/store/SquadContext') return { useSquad: () => ({
        lineupDisplay: display, setLineupDisplay: (next) => { display = next; }, kit: { outfield: '#963b3b' },
        formation: FORMATIONS[0], phases: menuPhases, tactics: menuTactics,
        setPhases: (next) => { menuPhases = next; menuTactics = { ...menuTactics, highPressing: next.defense === 'high-press' }; },
        setTactics: (next) => { menuTactics = next; },
      }) };
      if (name === '@/components/FormationSelector') return { FormationSelector: 'FormationSelector' };
      if (name === './KitColors') return { PlayerMarker: 'Marker' };
      if (name.startsWith('@/')) return loadTypeScript(`${name.slice(2)}.ts`);
      return require(name);
    },
  });
  const render = () => {
    hookIndex = 0;
    return displayModule.exports.LineupDisplayControls({ initiallyOpen: true, embedded: true });
  };
  const find = (node, id) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const child of node) { const result = find(child, id); if (result) return result; }
      return null;
    }
    return node.props?.testID === id ? node : find(node.props?.children, id);
  };
  const findType = (node, type) => {
    if (!node || typeof node !== 'object') return null;
    if (Array.isArray(node)) {
      for (const child of node) { const result = findType(child, type); if (result) return result; }
      return null;
    }
    return node.type === type ? node : findType(node.props?.children, type);
  };
  assert.equal(find(render(), 'lineup-display-number'), null, 'options start collapsed');
  assert.equal(find(render(), 'lineup-display-toggle'), null, 'toolbar panels do not add another top-level collapse');
  find(render(), 'lineup-display-section-labels').props.onPress();
  assert.equal(find(render(), 'lineup-display-number').props.accessibilityState.selected, false);
  const unselectedDisplayStyle = find(render(), 'lineup-display-lastName').props.style[1];
  assert.equal(unselectedDisplayStyle.backgroundColor, 'secondary', 'unselected display buttons use the filled formation-choice surface');
  assert.equal(unselectedDisplayStyle.borderColor, 'border', 'unselected display buttons use the same neutral outline as formation choices');
  find(render(), 'lineup-display-number').props.onPress();
  assert.equal(display.number, true, 'label button updates saved display state');
  assert.equal(find(render(), 'lineup-display-number').props.style[1].backgroundColor, 'primary');
  const labelStyle = find(render(), 'lineup-display-number').props.style[0];
  const labelChildren = find(render(), 'lineup-display-number').props.children.type;
  assert.equal(labelChildren, 'Text', 'options match formation text-only choice chips');
  const compactOptionStyle = find(render(), 'lineup-display-number').props.style[0];
  assert.equal(compactOptionStyle.flex, 1, 'display choices divide the row evenly');
  assert.equal(compactOptionStyle.minWidth, 0, 'compact display choices can shrink to fit one row');
  assert.equal(compactOptionStyle.alignItems, 'center', 'display choice labels remain centered');
  assert.notEqual(find(render(), 'lineup-display-help-labels'), null, 'section help uses a dedicated, consistent trigger row');
  assert.equal(find(render(), 'lineup-display-section-labels').props.accessibilityState.expanded, true, 'help does not change the open section');
  find(render(), 'lineup-display-section-field').props.onPress();
  assert.notEqual(find(render(), 'lineup-display-number'), null, 'sections expand independently, like formation and variation');
  find(render(), 'lineup-field-theme').props.onPress();
  assert.equal(find(render(), 'lineup-field-theme').props.style[0], labelStyle, 'field and label buttons share geometry');
  assert.equal(find(render(), 'lineup-field-theme').props.children.type, labelChildren,
    'field options use the same contents as label options, without color swatches');
  assert.equal(display.fieldAppearance, 'theme');
  assert.equal(display.number, true, 'field changes preserve label settings');
  find(render(), 'lineup-display-section-shape').props.onPress();
  find(render(), 'lineup-marker-circle').props.onPress();
  assert.equal(find(render(), 'lineup-marker-circle').props.style[0], labelStyle, 'shape and label buttons share geometry');
  assert.equal(find(render(), 'lineup-marker-circle').props.children.type, labelChildren,
    'shape options use the same contents as label options, without jersey previews');
  assert.equal(display.markerShape, 'circle');
  assert.equal(display.fieldAppearance, 'theme');
  assert.notEqual(find(render(), 'lineup-display-help-field'), null, 'field help uses the same trigger pattern');
  find(render(), 'lineup-display-section-shape').props.onPress();
  assert.equal(find(render(), 'lineup-marker-circle'), null, 'sections can close again');
  const displayRowStyle = find(render(), 'lineup-display-section-labels').props.style;
  hookValues.length = 0;
  const tacticalModule = { exports: {} };
  vm.runInNewContext(ts.transpileModule(
    fs.readFileSync(path.resolve(__dirname, '../components/TacticalControls.tsx'), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true } },
  ).outputText, { module: tacticalModule, exports: tacticalModule.exports, require: componentRequire });
  let editedPhase = null;
  const renderTactics = () => {
    hookIndex = 0;
    return tacticalModule.exports.TacticalControls({ embedded: true, showFormation: false, onEdit: (phase) => { editedPhase = phase; } });
  };
  const renderTacticalMode = () => {
    hookIndex = 0;
    return tacticalModule.exports.TacticalControls({ initiallyOpen: true, showFormation: false });
  };
  assert.equal(find(renderTacticalMode(), 'lineup-tactic-attack-shape-heading').props.title,
    'Attacking shape', 'tactical mode names the attacking-width choice');
  assert.equal(find(renderTacticalMode(), 'lineup-tactic-transition-heading').props.title,
    'Transition', 'tactical mode separates transition from attacking width');
  assert.equal(find(renderTacticalMode(), 'lineup-tactic-defense-heading').props.title,
    'Defensive block', 'tactical mode names the defensive block choice');
  assert.equal(find(renderTactics(), 'tactical-controls-toggle'), null, 'adjust opens directly to formation-style rows');
  assert.equal(find(renderTactics(), 'tactic-attack-shape-wide'), null, 'attacking choices start collapsed');
  find(renderTactics(), 'lineup-adjust-section-attackShape').props.onPress();
  find(renderTactics(), 'tactic-attack-shape-wide').props.onPress();
  assert.equal(menuPhases.attackShape, 'wide', 'attacking width updates the actual pitch setting');
  assert.equal(editedPhase, 'attack', 'offense selection previews the attacking shape');
  const tacticalChoiceStyle = find(renderTactics(), 'tactic-attack-shape-wide').props.style[0];
  assert.equal(tacticalChoiceStyle.flex, 1, 'adjust choices divide the row evenly');
  assert.equal(tacticalChoiceStyle.minWidth, 0, 'adjust choices can shrink to fit one row');
  assert.equal(tacticalChoiceStyle.alignItems, 'center', 'adjust choice labels remain centered');
  const unselectedTacticalStyle = find(renderTactics(), 'tactic-attack-shape-balanced').props.style[1];
  assert.equal(unselectedTacticalStyle.backgroundColor, 'secondary', 'unselected adjustment buttons use the filled formation-choice surface');
  assert.equal(unselectedTacticalStyle.borderColor, 'border', 'unselected adjustment buttons use the same neutral outline as formation choices');
  assert.equal(JSON.stringify(find(renderTactics(), 'lineup-adjust-section-attackShape').props.style), JSON.stringify(displayRowStyle),
    'adjust and display use matching disclosure layouts');
  find(renderTactics(), 'lineup-adjust-section-transition').props.onPress();
  find(renderTactics(), 'tactic-transition-quick-counter').props.onPress();
  assert.equal(menuPhases.transition, 'quick-counter', 'transition is selected independently from width');
  assert.equal(menuPhases.attackShape, 'wide', 'transition preserves attacking shape');
  find(renderTactics(), 'lineup-adjust-section-defense').props.onPress();
  assert.match(find(renderTactics(), 'lineup-tactic-summary-attackShape').props.children, /Wide/,
    'expanded attacking-shape section explains what the current choice changes');
  find(renderTactics(), 'tactic-defense-high-press').props.onPress();
  assert.equal(menuPhases.defense, 'high-press');
  assert.match(find(renderTactics(), 'lineup-tactic-summary-defense').props.children, /High press/,
    'expanded defense section explains what the current block changes');
  assert.equal(menuTactics.highPressing, true, 'defense still synchronizes tactical scoring');
  assert.equal(menuPhases.attackShape, 'wide', 'changing defense preserves attacking shape');
  assert.equal(menuPhases.transition, 'quick-counter', 'changing defense preserves transition');
  assert.equal(editedPhase, 'defense');
  assert.equal(find(renderTactics(), 'lineup-adjust-section-playerFit'), null,
    'player-fit controls no longer appear among formation tactics');
  assert.notEqual(find(renderTactics(), 'lineup-adjust-help-defense'), null,
    'expanded tactical sections render help in their own row');
  console.log('PASS: compact lineup display accordions, themed toggle buttons, and independent saved choices.');
}
assert.deepEqual(JSON.parse(JSON.stringify(normalizeRosterDisplay(null))), JSON.parse(JSON.stringify(DEFAULT_ROSTER_DISPLAY)));
assert.equal(DEFAULT_ROSTER_DISPLAY.attributeColorMode, 'gradient');
assert.equal(DEFAULT_ROSTER_DISPLAY.overall, true);
assert.equal(DEFAULT_ROSTER_DISPLAY.groupRatings, true);
assert.equal(normalizeRosterDisplay({ overall: false }).overall, false, 'overall visibility is independently persisted');
assert.equal(normalizeRosterDisplay({ overall: false }).groupRatings, true, 'legacy overall-off preference keeps attribute groups visible');
assert.equal(normalizeRosterDisplay({ overall: true, groupRatings: false }).overall, true, 'overall can be shown without group ratings');
assert.equal(normalizeRosterDisplay({ overall: true, groupRatings: false }).groupRatings, false);
assert.equal(normalizeRosterDisplay({ overall: false, ratingMode: 'all' }).overall, false, 'explicit modern overall preference takes priority over legacy rating mode');
assert.equal(normalizeRosterDisplay({ overall: false, attributeGroups: Object.fromEntries(
  Object.keys(DEFAULT_ROSTER_DISPLAY.attributeGroups).map((group) => [group, false]),
) }).groupRatings, false, 'legacy hidden ratings stay hidden');
assert.equal(normalizeRosterDisplay({ ratingMode: 'groups' }).overall, false);
assert.equal(normalizeRosterDisplay({ ratingMode: 'groups' }).groupRatings, true);
assert.equal(normalizeRosterDisplay({ ratingMode: 'none' }).overall, false);
assert.equal(normalizeRosterDisplay({ ratingMode: 'none' }).groupRatings, false);
assert.equal(normalizeRosterDisplay({ mainLabel: 'overall', overall: false }).overall, true, 'overall main label implies the rating is enabled');
assert.equal(normalizeRosterDisplay({ attributeColorMode: 'theme' }).attributeColorMode, 'theme');
assert.equal(normalizeRosterDisplay({ attributeColorMode: 'invalid' }).attributeColorMode, 'gradient');
assert.equal(rosterPlayerName(namedPlayer), 'Ace');
assert.equal(rosterPlayerName({ ...namedPlayer, nickname: ' ' }), 'Alex');
assert.equal(rosterPlayerName({ firstName: ' ', nickname: ' ' }), 'New player');
const customizedRosterDisplay = normalizeRosterDisplay({
  number: false,
  overall: true,
  positions: true,
  attributeGroups: { physical: false, goalkeeper: 'yes' },
});
assert.equal(customizedRosterDisplay.number, false);
assert.equal(customizedRosterDisplay.positions, true);
assert.equal(customizedRosterDisplay.attributeGroups.physical, false);
assert.equal(customizedRosterDisplay.attributeGroups.goalkeeper, true, 'invalid stored display flags retain safe defaults');
assert.equal(normalizeKit({ outfield: '#2563eb', keeper: '#f97316' }, true).outfield, '#2055ca');
assert.equal(normalizeKit({ outfield: '#2563eb', keeper: '#f97316' }, true).keeper, '#d96213');
assert.equal(normalizeKit({ outfield: '#123abc', keeper: '#f97316' }, true).outfield, '#123abc', 'custom colors stay exact');
assert.equal(normalizeKit({ outfield: '#2563eb' }).outfield, '#2563eb', 'explicit custom colors remain exact after migration');
assert.equal(normalizeKit(normalizeKit({ outfield: '#2563eb', keeper: '#f97316' }, true), true).outfield, '#2055ca');
assert.deepEqual(JSON.parse(JSON.stringify(normalizeKit({ home: '#123abc', customColors: ['#654321', 'invalid'] }).customColors)), ['#654321', '#123abc']);
const legacyKitVariants = normalizeKit({ outfield: '#123abc', keeper: '#f97316' });
assert.equal(legacyKitVariants.home, '#123abc');
assert.equal(legacyKitVariants.away, '#123abc', 'old teams retain their existing jersey appearance until edited');
assert.equal(legacyKitVariants.alternate, '#123abc', 'old teams retain their existing jersey appearance until edited');
const kitVariants = normalizeKit({ home: '#112233', away: '#223344', alternate: '#334455', keeper: '#445566' });
assert.deepEqual(JSON.parse(JSON.stringify(getKitForChoice(kitVariants, 'away'))), { outfield: '#223344', keeper: '#445566' });
assert.deepEqual(JSON.parse(JSON.stringify(getKitForChoice(kitVariants, 'alternate'))), { outfield: '#334455', keeper: '#445566' });
assert.equal(kitVariants.fieldKitCount, 3, 'existing teams start with Home, Away, and kit 3');
assert.deepEqual(JSON.parse(JSON.stringify(getFieldKitOptions(kitVariants).map(({ label }) => label))), ['Home (H)', 'Away (A)', 'Alternate 1']);
assert.equal(getFieldKitOptions(kitVariants)[2].abbreviation, 'A1');
const expandedKit = normalizeKit({
  ...kitVariants,
  fieldKitCount: 5,
  numberedFieldKits: ['#556677', '#667788'],
});
assert.deepEqual(JSON.parse(JSON.stringify(getFieldKitOptions(expandedKit).map(({ label }) => label))), ['Home (H)', 'Away (A)', 'Alternate 1', 'Alternate 2', 'Alternate 3']);
assert.deepEqual(JSON.parse(JSON.stringify(getFieldKitOptions({ ...expandedKit, fieldKitCount: 8 }).slice(2).map(({ label, abbreviation }) => [label, abbreviation]))),
  [['Alternate 1', 'A1'], ['Alternate 2', 'A2'], ['Alternate 3', 'A3'], ['Alternate 4', 'A4'], ['Alternate 5', 'A5'], ['Alternate 6', 'A6']]);
assert.deepEqual(JSON.parse(JSON.stringify(getKitForChoice(expandedKit, 'numbered-4'))), { outfield: '#556677', keeper: '#445566' });
assert.equal(normalizeKitChoice('numbered-5'), 'numbered-5');
assert.equal(normalizeKitChoice('numbered-11'), 'home', 'kit choices stay within the supported range');
assert.equal(normalizeKit({ ...expandedKit, fieldKitCount: 1 }).fieldKitCount, 1, 'a team may use one field kit plus the separate goalkeeper kit');
assert.equal(normalizeKit({ ...expandedKit, fieldKitCount: 99 }).fieldKitCount, 8, 'team kit count has an eight-kit upper bound, excluding the separate goalkeeper kit');
assert.deepEqual(JSON.parse(JSON.stringify(getFieldKitOptions(normalizeKit({ ...expandedKit, fieldKitCount: 1 })).map(({ label }) => label))), ['Home (H)'], 'a one-kit team has only the Home field kit');
ratingScale.stops.forEach((stop, index) => assert.equal(getRatingColor(stop), ratingScale.colors[index]));
assert.equal(ratingScale.badgeText, '#000000');
assert.notEqual(getRatingBadgeColor(0), getRatingColor(0));
assert.notEqual(getRatingBadgeColor(100), getRatingColor(100));
const ratingColorMagnitude = (color) => parseInt(color.slice(1), 16);
assert.ok(ratingColorMagnitude(getRosterDarkRatingColor(70)) > ratingColorMagnitude(getRatingTrackColor(70)));
assert.ok(ratingColorMagnitude(getRosterDarkRatingColor(70)) < ratingColorMagnitude(getRatingColor(70)));
assert.equal(getRatingBadgeColor(-5), getRatingBadgeColor(0));
assert.equal(getRatingColor(-5), ratingScale.colors[0]);
assert.equal(getRatingColor(110), ratingScale.colors[3]);
console.log('PASS: compact lineup labels, independent display options, darker palette migration and rating endpoints.');
const groupedCodes = POSITION_GROUPS.flatMap((group) => group.codes);
assert.equal(groupedCodes.length, 15);
assert.equal(new Set(groupedCodes).size, 15, 'every position belongs to exactly one group');
assert.equal(withPositionEligibility({ ...unrated, goalkeeper: false, preferredPositions: ['GK'] }).goalkeeper, true);
const legacyKeeper = withPositionEligibility({ ...unrated, goalkeeper: true });
assert.ok(legacyKeeper.coachPositions.includes('GK'), 'legacy keeper flags remain editable in position controls');
assert.equal(withPositionEligibility({ ...legacyKeeper, goalkeeper: false, preferredPositions: [], coachPositions: [] }).goalkeeper, false);
assert.equal(normalizeKit({ outfield: '#ABCDEF', keeper: 'bad' }).outfield, '#abcdef');
assert.equal(normalizeKit({ outfield: 'invalid' }).outfield, DEFAULT_KIT.outfield);
assert.equal(normalizePhases(undefined, { highPressing: true }).defense, 'high-press');
for (const item of FORMATIONS) for (const attack of ATTACK_SHAPES)
  for (const transition of TRANSITION_STYLES) for (const defense of DEFENSE_STYLES) {
  const settings = { attackShape: attack.id, transition: transition.id, defense: defense.id };
  for (const phase of ['attack', 'defense']) {
    const tactics = { highPressing: defense.id === 'high-press' };
    const diagram = getPhasePositions(item, phase, settings, tactics, false);
    const flipped = getPhasePositions(item, phase, settings, tactics, true);
    assert.equal(diagram.length, 11);
    assert.equal(new Set(diagram.map((position) => position.slot.id)).size, 11);
    for (let index = 0; index < diagram.length; index++) {
      const position = diagram[index];
      assert.ok(position.longitudinal >= 4 && position.longitudinal <= 96,
        `${item.id} ${position.slot.id}: longitudinal coordinate within field`);
      assert.ok(position.lateral >= 3 && position.lateral <= 57,
        `${item.id} ${position.slot.id}: lateral coordinate within field`);
      assert.ok(position.instruction.length > 40);
      assert.equal(position.longitudinal, flipped[index].longitudinal,
        'keeper-side display preference does not mutate canonical coordinates');
      assert.equal(position.lateral, flipped[index].lateral,
        'keeper-side display preference preserves left/right roles');
    }
  }
}
for (const formation of FORMATIONS) {
  const lineupCoordinates = getFormationSlotCoordinates(formation);
  assert.equal(lineupCoordinates.length, 11, `${formation.id} has all eleven field positions`);
  assert.ok(lineupCoordinates.every(({ longitudinal, lateral }) =>
    longitudinal >= 4 && longitudinal <= 96 && lateral >= 3 && lateral <= 57,
  ), `${formation.id} coordinates stay inside the playable pitch area`);
  assert.equal(
    new Set(lineupCoordinates.map(({ longitudinal, lateral }) => `${longitudinal}:${lateral}`)).size,
    11,
    `${formation.id} gives every role its own pitch point`,
  );
  const attackReference = getPhasePositions(
    formation,
    'attack',
    { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' },
    { highPressing: false },
    false,
  );
  assert.deepEqual(
    attackReference.map(({ slot, longitudinal, lateral }) => [slot.id, longitudinal, lateral]),
    lineupCoordinates.map(({ slot, longitudinal, lateral }) => [slot.id, longitudinal, lateral]),
    `${formation.id} lineup and balanced attacking reference share coordinates`,
  );
}
const placementPitchWidth = 328;
const placementPitchHeight = placementPitchWidth * 105 / 68;
function assertPlacement(diagram, tag) {
  const byId = new Map(diagram.map(({ slot, longitudinal, lateral }) => [slot.id, { longitudinal, lateral }]));
  assert.equal(byId.size, 11, `${tag} has eleven placement points`);
  for (const [slotId, point] of byId) {
    assert.ok(point.longitudinal >= 4 && point.longitudinal <= 96 && point.lateral >= 3 && point.lateral <= 57,
      `${tag}: ${slotId} stays inside the playable pitch`);
    const mirrorId = slotId.startsWith('l')
      ? `r${slotId.slice(1)}`
      : slotId.startsWith('r') ? `l${slotId.slice(1)}` : null;
    if (!mirrorId) {
      assert.equal(point.lateral, 30, `${tag}: central ${slotId} stays on the pitch center line`);
      continue;
    }
    const mirror = byId.get(mirrorId);
    assert.ok(mirror, `${tag}: ${slotId} has a ${mirrorId} partner`);
    assert.equal(point.longitudinal, mirror.longitudinal, `${tag}: ${slotId} and ${mirrorId} sit on the same line`);
    assert.equal(point.lateral + mirror.lateral, 60, `${tag}: ${slotId} and ${mirrorId} mirror around the center line`);
  }
  const points = diagram.map(({ slot, longitudinal, lateral }) => ({ slotId: slot.id, longitudinal, lateral }));
  for (let left = 0; left < points.length; left++) {
    for (let right = left + 1; right < points.length; right++) {
      const dx = Math.abs(points[left].lateral - points[right].lateral) / 60 * placementPitchWidth;
      const dy = Math.abs(points[left].longitudinal - points[right].longitudinal) / 100 * placementPitchHeight;
      assert.ok(dx < 44 ? dy >= 46 : Math.hypot(dx, dy) >= 46,
        `${tag}: ${points[left].slotId} and ${points[right].slotId} keep minimum marker spacing`);
    }
  }
}
for (const formation of FORMATIONS) {
  assertPlacement(getFormationSlotCoordinates(formation), `${formation.id} base`);
  const blocks = DEFENSE_GRID[formation.id];
  assert.ok(blocks, `${formation.id} has defensive block grids`);
  for (const block of DEFENSE_STYLES) {
    const grid = blocks[block.id];
    assert.ok(grid, `${formation.id} has a ${block.id} grid`);
    const diagram = getPhasePositions(
      formation,
      'defense',
      { attackShape: 'balanced', transition: 'hold-shape', defense: block.id },
      { highPressing: block.id === 'high-press' },
      false,
    );
    for (const position of diagram) {
      assert.ok(grid[position.slot.id], `${formation.id} ${block.id} places every role on its grid`);
    }
    assertPlacement(diagram, `${formation.id} ${block.id}`);
  }
}
const attack433 = FORMATIONS.find((item) => item.id === '4-3-3-attack');
const holding433 = FORMATIONS.find((item) => item.id === '4-3-3-holding');
const flat433 = FORMATIONS.find((item) => item.id === '4-3-3');
const attack433Coords = Object.fromEntries(getFormationSlotCoordinates(attack433).map(({ slot, longitudinal }) => [slot.id, longitudinal]));
const holding433Coords = Object.fromEntries(getFormationSlotCoordinates(holding433).map(({ slot, longitudinal }) => [slot.id, longitudinal]));
const flat433Coords = Object.fromEntries(getFormationSlotCoordinates(flat433).map(({ slot, longitudinal }) => [slot.id, longitudinal]));
assert.ok(attack433Coords.cam > attack433Coords.lcm, '4-3-3 Attack places its CAM ahead of the central midfielders');
assert.ok(holding433Coords.cdm < holding433Coords.lcm, '4-3-3 Holding places its pivot behind the central midfielders');
assert.ok(flat433Coords.cm > holding433Coords.cdm && flat433Coords.cm < attack433Coords.cam,
  '4-3-3 Flat uses a central midfield line between Attack and Holding');
const wide4231 = getFormationSlotCoordinates(FORMATIONS.find((item) => item.id === '4-2-3-1'));
const narrow4231 = getFormationSlotCoordinates(FORMATIONS.find((item) => item.id === '4-2-3-1-narrow'));
const narrowMidfieldX = narrow4231.filter(({ slot }) => ['lcam', 'cam', 'rcam'].includes(slot.id)).map(({ lateral }) => lateral);
const wideAttackX = wide4231.filter(({ slot }) => ['lw', 'cam', 'rw'].includes(slot.id)).map(({ lateral }) => lateral);
assert.ok(
  Math.max(...narrowMidfieldX) - Math.min(...narrowMidfieldX) <
    Math.max(...wideAttackX) - Math.min(...wideAttackX),
  '4-2-3-1 Narrow has a tighter attacking midfield line than the Wide variation',
);
for (const [previousId, nextId] of [
  ['4-3-3', '4-3-3-attack'],
  ['4-3-3-attack', '4-3-3-holding'],
  ['4-4-2', '4-4-2-diamond'],
  ['4-2-3-1', '4-2-3-1-narrow'],
]) {
  const previousFormation = FORMATIONS.find((item) => item.id === previousId);
  const nextFormation = FORMATIONS.find((item) => item.id === nextId);
  const assignments = Object.fromEntries(
    previousFormation.rows.flatMap(({ slots }) => slots.map((slot) => [slot.id, `player-${slot.id}`])),
  );
  const remapped = remapFormationAssignments(previousFormation, nextFormation, assignments);
  assert.equal(Object.keys(remapped).length, nextFormation.rows.flatMap(({ slots }) => slots).length,
    `${previousId} to ${nextId} retains every assignment`);
  assert.equal(new Set(Object.values(remapped)).size, Object.values(remapped).length,
    `${previousId} to ${nextId} does not assign one player twice`);
}
const baseTactics = { highPressing: false, invertedFullbacks: false };
const coordsBySlot = (diagram, slotId) => diagram.find((item) => item.slot.id === slotId);
const guideBySlot = (diagram, slotId) => coordsBySlot(diagram, slotId).instruction;
const shape433 = getPhasePositions(FORMATIONS.find((item) => item.id === '4-3-3'), 'attack',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.ok(coordsBySlot(shape433, 'lw').lateral < coordsBySlot(shape433, 'st').lateral);
assert.ok(coordsBySlot(shape433, 'st').lateral < coordsBySlot(shape433, 'rw').lateral);
assert.ok(coordsBySlot(shape433, 'lb').lateral < coordsBySlot(shape433, 'lcb').lateral);
assert.ok(coordsBySlot(shape433, 'rcb').lateral < coordsBySlot(shape433, 'rb').lateral);
const shape442Diamond = getPhasePositions(FORMATIONS.find((item) => item.id === '4-4-2-diamond'), 'attack',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(shape442Diamond, 'cdm').lateral, 30);
assert.equal(coordsBySlot(shape442Diamond, 'cam').lateral, 30);
assert.ok(coordsBySlot(shape442Diamond, 'lcm').lateral < coordsBySlot(shape442Diamond, 'rcm').lateral);
const shape4231Narrow = getPhasePositions(FORMATIONS.find((item) => item.id === '4-2-3-1-narrow'), 'attack',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.ok(coordsBySlot(shape4231Narrow, 'lcam').lateral < coordsBySlot(shape4231Narrow, 'cam').lateral);
assert.ok(coordsBySlot(shape4231Narrow, 'cam').lateral < coordsBySlot(shape4231Narrow, 'rcam').lateral);
const shape343Attack = getPhasePositions(FORMATIONS.find((item) => item.id === '3-4-3'), 'attack',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.match(guideBySlot(shape343Attack, 'lm'), /nearby midfielder or forward/);
assert.doesNotMatch(guideBySlot(shape343Attack, 'lm'), /fullback/,
  '3-4-3 wide midfielders are not instructed to combine with a nonexistent fullback');
const shape4231Defense = getPhasePositions(FORMATIONS.find((item) => item.id === '4-2-3-1'), 'defense',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(shape4231Defense, 'lw').longitudinal, coordsBySlot(shape4231Defense, 'ldm').longitudinal,
  'wide attackers recover to the double-pivot line in a 4-2-3-1 mid block');
const shape343Block = getPhasePositions(FORMATIONS.find((item) => item.id === '3-4-3'), 'defense',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(shape343Block, 'lm').longitudinal, coordsBySlot(shape343Block, 'lcb').longitudinal,
  '3-4-3 wide midfielders drop to create a five-player back line in a block');
assert.equal(coordsBySlot(shape343Block, 'rm').longitudinal, coordsBySlot(shape343Block, 'rcb').longitudinal);
assert.match(guideBySlot(shape343Block, 'lm'), /five-player back line/);
assert.equal(coordsBySlot(shape343Block, 'lw').longitudinal, coordsBySlot(shape343Block, 'lcm').longitudinal,
  '3-4-3 wide forwards recover to the midfield line in a mid block');
assert.equal(coordsBySlot(shape343Block, 'rw').longitudinal, coordsBySlot(shape343Block, 'rcm').longitudinal);
const shape343LowBlock = getPhasePositions(FORMATIONS.find((item) => item.id === '3-4-3'), 'defense',
  { attack: 'balanced', defense: 'low-block' }, baseTactics, false);
assert.equal(coordsBySlot(shape343LowBlock, 'lw').longitudinal, coordsBySlot(shape343LowBlock, 'lcm').longitudinal,
  '3-4-3 wide forwards recover onto the central midfield line in a low block');
assert.equal(coordsBySlot(shape343LowBlock, 'rw').longitudinal, coordsBySlot(shape343LowBlock, 'rcm').longitudinal);
const shape343Press = getPhasePositions(FORMATIONS.find((item) => item.id === '3-4-3'), 'defense',
  { attack: 'balanced', defense: 'high-press' }, { ...baseTactics, highPressing: true }, false);
assert.ok(coordsBySlot(shape343Press, 'lm').longitudinal > coordsBySlot(shape343Press, 'lcb').longitudinal,
  '3-4-3 wide midfielders stay higher to press instead of dropping into the back five');
assert.match(guideBySlot(shape343Press, 'lm'), /opposing wide defender/);
assert.doesNotMatch(guideBySlot(shape343Press, 'lm'), /fullback|five-player back line/,
  '3-4-3 wide midfielders are not incorrectly told to protect a fullback or drop in a high press');
assert.ok(coordsBySlot(shape343Press, 'lw').longitudinal > coordsBySlot(shape343Press, 'lcm').longitudinal,
  '3-4-3 wide forwards remain ahead of midfield to support a high press');
const shape433AttackBlock = getPhasePositions(attack433, 'defense',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(shape433AttackBlock, 'cam').longitudinal, 46,
  '4-3-3 Attack keeps its advanced midfielder between the midfield line and striker in a block');
assert.equal(coordsBySlot(shape433AttackBlock, 'lw').longitudinal, coordsBySlot(shape433AttackBlock, 'lcm').longitudinal,
  '4-3-3 Attack wingers recover to the midfield line');
const shape433HoldingBlock = getPhasePositions(holding433, 'defense',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.ok(coordsBySlot(shape433HoldingBlock, 'cdm').longitudinal < coordsBySlot(shape433HoldingBlock, 'lcm').longitudinal,
  '4-3-3 Holding keeps its pivot behind the two central midfielders in a block');
for (const formation433 of [flat433, attack433, holding433]) {
  const attackDiagnostics = Object.fromEntries(DEFENSE_STYLES.map((defense) => [
    defense.id,
    getPhasePositions(formation433, 'attack',
      { attackShape: 'balanced', transition: 'hold-shape', defense: defense.id },
      { ...baseTactics, highPressing: defense.id === 'high-press' }, false),
  ]));
  const backLine = (defenseId) => coordsBySlot(attackDiagnostics[defenseId], 'lcb').longitudinal;
  assert.ok(backLine('low-block') < backLine('mid-block') && backLine('mid-block') < backLine('high-press'),
    `${formation433.id} attack moves the back line higher from low block to mid block to high press`);
  assert.ok(coordsBySlot(attackDiagnostics['high-press'], 'lcm').longitudinal >
    coordsBySlot(attackDiagnostics['mid-block'], 'lcm').longitudinal,
    `${formation433.id} attack keeps midfield higher with a high press`);
  assert.ok(backLine('high-press') >= 40,
    `${formation433.id} attack holds a high back line near halfway with a high press`);
}
const attackBlockShifts = {
  'low-block': { keeper: -1, defense: -4, midfield: -3, attack: -1 },
  'high-press': { keeper: 2, defense: 16, midfield: 13, attack: 5 },
};
const attackBlockGroup = (code) => {
  if (code === 'GK') return 'keeper';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(code)) return 'defense';
  if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(code)) return 'midfield';
  return 'attack';
};
for (const formation of FORMATIONS) {
  const midBlock = Object.fromEntries(getPhasePositions(formation, 'attack',
    { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' },
    baseTactics, false).map(({ slot, longitudinal }) => [slot.id, longitudinal]));
  for (const [defenseId, shift] of Object.entries(attackBlockShifts)) {
    const diagram = getPhasePositions(formation, 'attack',
      { attackShape: 'balanced', transition: 'hold-shape', defense: defenseId },
      { ...baseTactics, highPressing: defenseId === 'high-press' }, false);
    for (const { slot, longitudinal } of diagram) {
      const group = attackBlockGroup(slot.code);
      assert.equal(longitudinal, midBlock[slot.id] + shift[group],
        `${formation.id} attack ${defenseId} applies the ${group} block shift to ${slot.id}`);
      if (defenseId === 'low-block') {
        assert.ok(longitudinal < midBlock[slot.id],
          `${formation.id} attack low block drops ${slot.id}`);
      } else {
        assert.ok(longitudinal > midBlock[slot.id],
          `${formation.id} attack high press raises ${slot.id}`);
      }
    }
  }
}
for (const formation of FORMATIONS) {
  const midBlockDefense = Object.fromEntries(getPhasePositions(formation, 'defense',
    { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' },
    baseTactics, false).map(({ slot, longitudinal, lateral }) => [slot.id, { longitudinal, lateral }]));
  const lowBlockDefense = getPhasePositions(formation, 'defense',
    { attackShape: 'balanced', transition: 'hold-shape', defense: 'low-block' },
    baseTactics, false);
  for (const { slot, lateral } of lowBlockDefense) {
    assert.ok(Math.abs(lateral - 30) <= Math.abs(midBlockDefense[slot.id].lateral - 30),
      `${formation.id} low block keeps ${slot.id} at least as narrow as the mid block`);
    assert.ok(lateral >= 10 && lateral <= 50,
      `${formation.id} low block keeps ${slot.id} inside the penalty-box width`);
  }
  if (formation.id === '4-3-3' || formation.id === '4-3-3-attack' || formation.id === '4-3-3-holding') {
    for (const slotId of ['lb', 'lcb', 'rcb', 'rb']) {
      const mid = midBlockDefense[slotId].lateral;
      const low = lowBlockDefense.find((entry) => entry.slot.id === slotId).lateral;
      assert.ok(Math.abs(low - 30) < Math.abs(mid - 30),
        `${formation.id} low-block back line tucks ${slotId} inside the mid-block width`);
    }
  }
  for (const { slot, longitudinal } of getPhasePositions(formation, 'defense',
    { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false)) {
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(slot.code)) {
      assert.equal(longitudinal, 33, `${formation.id} mid-block ${slot.id} shares the 33 back line`);
    }
  }
  for (const { slot, longitudinal } of lowBlockDefense) {
    if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(slot.code)) {
      assert.equal(longitudinal, 18, `${formation.id} low-block ${slot.id} shares the 18 back line`);
    }
    if (slot.code === 'ST') {
      assert.ok(longitudinal >= 46 && longitudinal <= 48,
        `${formation.id} low-block ${slot.id} holds a halfway outlet instead of sitting deep`);
    }
  }
  const balancedDiagram = getPhasePositions(formation, 'attack',
    { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
  const wideDiagram = getPhasePositions(formation, 'attack',
    { attackShape: 'wide', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
  for (const slotId of ['lb', 'lcb', 'lcm', 'lw', 'lm', 'lwb', 'lcam']) {
    const before = coordsBySlot(balancedDiagram, slotId);
    const after = coordsBySlot(wideDiagram, slotId);
    if (!before || !after) continue;
    assert.ok(after.lateral <= before.lateral,
      `${formation.id} wide attack does not pull left-side ${slotId} inward`);
    assert.ok(after.longitudinal >= before.longitudinal,
      `${formation.id} wide attack does not drop left-side ${slotId} deeper`);
  }
  for (const slotId of ['rb', 'rcb', 'rcm', 'rw', 'rm', 'rwb', 'rcam']) {
    const before = coordsBySlot(balancedDiagram, slotId);
    const after = coordsBySlot(wideDiagram, slotId);
    if (!before || !after) continue;
    assert.ok(after.lateral >= before.lateral,
      `${formation.id} wide attack does not pull right-side ${slotId} inward`);
    assert.ok(after.longitudinal >= before.longitudinal,
      `${formation.id} wide attack does not drop right-side ${slotId} deeper`);
  }
}
const shape442Wide = getPhasePositions(FORMATIONS.find((item) => item.id === '4-4-2'), 'attack',
  { attackShape: 'wide', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(shape442Wide, 'lm').lateral, 4,
  '4-4-2 wide attack keeps the left midfielder on the touchline');
assert.equal(coordsBySlot(shape442Wide, 'rm').lateral, 56,
  '4-4-2 wide attack keeps the right midfielder on the touchline');
const shape352MidBlock = getPhasePositions(FORMATIONS.find((item) => item.id === '3-5-2'), 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(shape352MidBlock, 'lwb').longitudinal,
  coordsBySlot(shape352MidBlock, 'lcb').longitudinal,
  '3-5-2 left wingback drops into the back five in a mid block');
assert.equal(coordsBySlot(shape352MidBlock, 'rwb').longitudinal,
  coordsBySlot(shape352MidBlock, 'rcb').longitudinal,
  '3-5-2 right wingback drops into the back five in a mid block');
assert.ok(coordsBySlot(shape352MidBlock, 'lwb').longitudinal <
  coordsBySlot(shape352MidBlock, 'lcm').longitudinal,
  '3-5-2 wingbacks sit behind the central midfielders in a mid block');
const shape442DiamondMidBlock = getPhasePositions(FORMATIONS.find((item) => item.id === '4-4-2-diamond'), 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
const shape442DiamondLowBlock = getPhasePositions(FORMATIONS.find((item) => item.id === '4-4-2-diamond'), 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'low-block' }, baseTactics, false);
assert.ok(coordsBySlot(shape442DiamondMidBlock, 'cam').longitudinal >
  coordsBySlot(shape442DiamondMidBlock, 'lcm').longitudinal,
  'mid-block 4-4-2 diamond keeps its attacking midfielder ahead of the central midfielders');
assert.ok(coordsBySlot(shape442DiamondLowBlock, 'cam').longitudinal >
  coordsBySlot(shape442DiamondLowBlock, 'lcm').longitudinal,
  'low-block 4-4-2 diamond keeps its attacking midfielder ahead of the central midfielders');
for (const shapeFormation of FORMATIONS) {
  for (const phase of ['attack', 'defense'])
    for (const attack of ATTACK_SHAPES)
      for (const transition of TRANSITION_STYLES)
        for (const defense of DEFENSE_STYLES) {
          const tag = `${shapeFormation.id} ${phase} ${attack.id}/${transition.id}/${defense.id}`;
          const diagram = getPhasePositions(
            shapeFormation,
            phase,
            { attackShape: attack.id, transition: transition.id, defense: defense.id },
            { ...baseTactics, highPressing: defense.id === 'high-press' },
            false,
          );
          const points = diagram.map(({ slot, longitudinal, lateral }) => ({
            slotId: slot.id, longitudinal, lateral,
          }));
          const bySlot = Object.fromEntries(points.map((point) => [point.slotId, point]));
          for (const slotId of ['lb', 'lcb', 'lcm', 'lw']) {
            if (bySlot[slotId]) assert.ok(bySlot[slotId].lateral < 30, `${tag}: ${slotId} stays in the left lane`);
          }
          for (const slotId of ['rb', 'rcb', 'rcm', 'rw']) {
            if (bySlot[slotId]) assert.ok(bySlot[slotId].lateral > 30, `${tag}: ${slotId} stays in the right lane`);
          }
          for (const slotId of ['gk', 'st', 'cm', 'cam', 'cdm']) {
            if (bySlot[slotId]) assert.equal(bySlot[slotId].lateral, 30, `${tag}: ${slotId} stays in the central lane`);
          }
          // Check marker and name spacing at a 360px phone pitch width (328px field).
          const referenceWidth = 328;
          const referenceHeight = referenceWidth * 105 / 68;
          for (let left = 0; left < points.length; left++) {
            for (let right = left + 1; right < points.length; right++) {
              const dx = Math.abs(points[left].lateral - points[right].lateral) / 60 * referenceWidth;
              const dy = Math.abs(points[left].longitudinal - points[right].longitudinal) / 100 * referenceHeight;
              assert.ok(dx < 44 ? dy >= 46 : Math.hypot(dx, dy) >= 46,
                `${tag}: ${points[left].slotId} and ${points[right].slotId} markers and names stay apart ` +
                `(dx ${dx.toFixed(1)}px, dy ${dy.toFixed(1)}px)`);
            }
          }
        }
}
const shape4231NarrowBlock = getPhasePositions(FORMATIONS.find((item) => item.id === '4-2-3-1-narrow'), 'defense',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.ok(coordsBySlot(shape4231NarrowBlock, 'lcam').lateral < coordsBySlot(shape4231NarrowBlock, 'ldm').lateral,
  '4-2-3-1 Narrow attacking midfielders fan out to help cover the flanks when defending');
assert.ok(coordsBySlot(shape4231NarrowBlock, 'rcam').lateral > coordsBySlot(shape4231NarrowBlock, 'rdm').lateral);
assert.equal(coordsBySlot(shape4231NarrowBlock, 'cam').longitudinal, 46,
  '4-2-3-1 Narrow retains its central attacking midfielder behind the striker');
assert.match(guideBySlot(shape4231NarrowBlock, 'lcam'), /left midfield lane/,
  '4-2-3-1 Narrow wide attacking-midfield guide describes its defensive lane');
const shape442 = getPhasePositions(FORMATIONS.find((item) => item.id === '4-4-2'), 'defense',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.ok(coordsBySlot(shape442, 'lm').longitudinal > coordsBySlot(shape442, 'lb').longitudinal);
assert.equal(coordsBySlot(shape442, 'lst').longitudinal, 55,
  '4-4-2 keeps two forward outlets while its four midfielders recover into a compact line');
const shape532 = getPhasePositions(FORMATIONS.find((item) => item.id === '5-3-2'), 'defense',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
for (const slot of ['lwb', 'lcb', 'cb', 'rcb', 'rwb']) {
  assert.equal(coordsBySlot(shape532, slot).longitudinal, 33, `5-3-2 ${slot} belongs to its defensive five`);
}
for (const ageGroup of ['8U', '10U']) {
  const age343Press = getPhasePositions(FORMATIONS.find((item) => item.id === '3-4-3'), 'defense',
    { attack: 'balanced', defense: 'high-press' }, { ...baseTactics, highPressing: true }, false, ageGroup);
  assert.match(guideBySlot(age343Press, 'lm'), /opposing wide defender/,
    `${ageGroup} 3-4-3 high-press guidance matches the selected role`);
}
const shape352Press = getPhasePositions(FORMATIONS.find((item) => item.id === '3-5-2'), 'defense',
  { attack: 'balanced', defense: 'high-press' }, { ...baseTactics, highPressing: true }, false);
assert.ok(coordsBySlot(shape352Press, 'lwb').longitudinal > coordsBySlot(shape352Press, 'lcb').longitudinal,
  '3-5-2 wingbacks press higher than the center backs');
assert.match(guideBySlot(shape352Press, 'lwb'), /Press the opposing wide player/);
const shape541Attack = getPhasePositions(FORMATIONS.find((item) => item.id === '5-4-1'), 'attack',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(shape541Attack, 'lm').lateral, 5);
assert.equal(coordsBySlot(shape541Attack, 'rm').lateral, 55);
assert.equal(coordsBySlot(shape541Attack, 'lm').longitudinal, 47,
  '5-4-1 wide midfielders move into support space ahead of the wingbacks in attack');
for (const ageGroup of TACTICAL_AGE_GROUPS) {
  for (const item of FORMATIONS) for (const phase of ['attack', 'defense']) {
    const ageGuide = getPhasePositions(item, phase,
      { attack: 'balanced', defense: 'mid-block' }, baseTactics, false, ageGroup);
    assert.ok(ageGuide.every((position) => position.instruction.includes(`${ageGroup} focus:`)),
      `${ageGroup} instructions are applied to every ${phase} role in ${item.id}`);
  }
}
const u8Guide = getPhasePositions(FORMATIONS.find((item) => item.id === '4-3-3'), 'attack',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false, '8U');
const u10Guide = getPhasePositions(FORMATIONS.find((item) => item.id === '4-3-3'), 'attack',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false, '10U');
assert.notEqual(guideBySlot(u8Guide, 'lw'), guideBySlot(u10Guide, 'lw'),
  'younger age presets change both the language and the amount of instruction');
const defaultAgeGuide = getPhasePositions(FORMATIONS.find((item) => item.id === '4-3-3'), 'attack',
  { attack: 'balanced', defense: 'mid-block' }, baseTactics, false);
assert.doesNotMatch(guideBySlot(defaultAgeGuide, 'lw'), /U focus:/,
  'teams without an age selection keep the general role guide');
const baseForTacticalComparison = FORMATIONS.find((item) => item.id === '4-3-3');
const balancedShape = getPhasePositions(baseForTacticalComparison, 'attack',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
const wideShape = getPhasePositions(baseForTacticalComparison, 'attack',
  { attackShape: 'wide', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
const narrowShape = getPhasePositions(baseForTacticalComparison, 'attack',
  { attackShape: 'narrow', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
const counterShape = getPhasePositions(baseForTacticalComparison, 'attack',
  { attackShape: 'balanced', transition: 'quick-counter', defense: 'mid-block' }, baseTactics, false);
const midBlockShape = getPhasePositions(baseForTacticalComparison, 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
const lowBlockShape = getPhasePositions(baseForTacticalComparison, 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'low-block' }, baseTactics, false);
const highPressShape = getPhasePositions(baseForTacticalComparison, 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'high-press' }, { ...baseTactics, highPressing: true }, false);
assert.equal(coordsBySlot(midBlockShape, 'lcb').longitudinal, 33,
  'mid-block center-backs sit outside the penalty area at the agreed reference height');
assert.equal(coordsBySlot(midBlockShape, 'st').longitudinal, 55,
  'mid-block striker drops near halfway');
assert.ok(coordsBySlot(midBlockShape, 'lw').lateral < 15,
  'mid-block 4-3-3 wingers tuck in to protect central lanes');
assert.equal(coordsBySlot(lowBlockShape, 'lcb').longitudinal, 18,
  'low-block center-backs sit on the penalty-area edge reference');
assert.equal(coordsBySlot(lowBlockShape, 'st').longitudinal, 46,
  'low-block striker holds a halfway outlet instead of sitting deep in the block');
const midBlock4231 = getPhasePositions(FORMATIONS.find((item) => item.id === '4-2-3-1'), 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(midBlock4231, 'lcb').longitudinal, 33,
  '4-2-3-1 mid-block back line sits on the same back line as the other formations');
assert.equal(coordsBySlot(midBlock4231, 'st').longitudinal, 55,
  '4-2-3-1 mid-block striker sits on the shared striker line');
assert.ok(coordsBySlot(midBlock4231, 'st').longitudinal - coordsBySlot(midBlock4231, 'cam').longitudinal >= 8,
  'mid-block 4-2-3-1 staggers the striker and attacking midfielder enough to read as separate lines');
const lowBlockDiamond = getPhasePositions(FORMATIONS.find((item) => item.id === '4-4-2-diamond'), 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'low-block' }, baseTactics, false);
assert.ok(coordsBySlot(lowBlockDiamond, 'lst').longitudinal - coordsBySlot(lowBlockDiamond, 'cam').longitudinal >= 8,
  'low-block diamond keeps the forwards visibly ahead of the attacking midfielder');
assert.equal(coordsBySlot(highPressShape, 'lcb').longitudinal, 48,
  'high-press center-backs step near halfway');
assert.equal(coordsBySlot(highPressShape, 'lcm').longitudinal, 64,
  'high-press central midfielders step up to keep the lines connected');
assert.equal(coordsBySlot(highPressShape, 'st').longitudinal, 84,
  'high-press striker leads the press in the opponent half');
assert.ok(coordsBySlot(highPressShape, 'st').longitudinal - coordsBySlot(highPressShape, 'lcm').longitudinal <= 20,
  'high press keeps the front and midfield lines within a compact reference distance');
assert.ok(coordsBySlot(highPressShape, 'lcm').longitudinal - coordsBySlot(highPressShape, 'lcb').longitudinal <= 20,
  'high press keeps midfield connected to the stepped-up defensive line');
assert.equal(normalizePhases({ defense: 'high-press' }, baseTactics).defense, 'high-press',
  'an explicit high press block stays high press when the team tactic is not high press');
assert.equal(normalizePhases({ defense: 'mid-block' }, { ...baseTactics, highPressing: true }).defense, 'mid-block',
  'an explicit defensive block is not replaced by the team tactic flag');
const editorHighPress4231 = getPhasePositions(FORMATIONS.find((item) => item.id === '4-2-3-1'), 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'high-press' }, baseTactics, false);
assert.equal(coordsBySlot(editorHighPress4231, 'lcb').longitudinal, 48,
  'the 4-2-3-1 high press tab shows the high press back line without the team high press flag');
assert.equal(coordsBySlot(editorHighPress4231, 'st').longitudinal, 84,
  'the 4-2-3-1 high press tab shows the high press striker line without the team high press flag');
const editorLowBlock4231 = getPhasePositions(FORMATIONS.find((item) => item.id === '4-2-3-1'), 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'low-block' }, baseTactics, false);
assert.ok(Math.abs(coordsBySlot(editorLowBlock4231, 'ldm').lateral - 24.56) < 0.01,
  'the 4-2-3-1 low block tab uses the built-in grid lane, not the generic fallback');
const editorHighPressDiamond = getPhasePositions(FORMATIONS.find((item) => item.id === '4-4-2-diamond'), 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'high-press' }, baseTactics, false);
assert.equal(coordsBySlot(editorHighPressDiamond, 'lcb').longitudinal, 48,
  'the diamond high press tab shows the high press back line without the team high press flag');
assert.equal(coordsBySlot(editorHighPressDiamond, 'lst').longitudinal, 84,
  'the diamond high press tab shows the high press striker line without the team high press flag');
const invertedShape = getPhasePositions(baseForTacticalComparison, 'attack',
  { attack: 'balanced', defense: 'mid-block' }, { ...baseTactics, invertedFullbacks: true }, false);
function changesPlayerLocations(a, b) {
  return a.some((item, index) =>
    item.longitudinal !== b[index].longitudinal || item.lateral !== b[index].lateral,
  );
}
assert.ok(changesPlayerLocations(balancedShape, wideShape), 'wide attacking style changes the pitch shape');
assert.ok(changesPlayerLocations(balancedShape, narrowShape), 'narrow attacking shape changes the pitch shape');
assert.ok(changesPlayerLocations(balancedShape, counterShape), 'quick counter changes the pitch shape');
assert.equal(coordsBySlot(wideShape, 'lw').lateral, 4.8, 'wide attacking shape stretches the winger toward the touchline');
assert.equal(coordsBySlot(wideShape, 'lb').lateral, 4,
  'wide shape preserves the fullback outlet instead of pinning it on the winger track');
assert.ok(Math.abs(coordsBySlot(narrowShape, 'lw').lateral - 13.44) < 0.001,
  'narrow attack brings the winger into the inside channel');
assert.equal(coordsBySlot(narrowShape, 'lb').lateral, 4,
  'narrow attack keeps the fullback wide to provide an outside option');
assert.equal(coordsBySlot(counterShape, 'lw').longitudinal, coordsBySlot(balancedShape, 'lw').longitudinal + 6,
  'quick counter sends the wide forward into depth');
assert.equal(coordsBySlot(counterShape, 'lcm').longitudinal, coordsBySlot(balancedShape, 'lcm').longitudinal + 4,
  'quick counter moves central midfielders forward as support instead of dropping them away from play');
assert.equal(coordsBySlot(counterShape, 'lb').longitudinal, coordsBySlot(balancedShape, 'lb').longitudinal,
  'quick counter retains fullbacks as rest-defense cover');
assert.equal(changesPlayerLocations(midBlockShape, getPhasePositions(baseForTacticalComparison, 'defense',
  { attackShape: 'balanced', transition: 'quick-counter', defense: 'mid-block' }, baseTactics, false)), false,
  'transition preference does not change the defensive block diagram');
assert.ok(changesPlayerLocations(midBlockShape, lowBlockShape), 'low block changes the pitch shape');
assert.ok(changesPlayerLocations(midBlockShape, highPressShape), 'high press changes the pitch shape');
assert.equal(changesPlayerLocations(balancedShape, invertedShape), false,
  'inverted-back foot preference does not change pitch coordinates');
const wideSnapshot = normalizeLineup({ ...draft, phases: { attack: 'wide', defense: 'low-block' } }, players);
assert.equal(wideSnapshot.phases.attackShape, 'wide', 'legacy wide setting migrates to attacking shape');
assert.equal(wideSnapshot.phases.transition, 'hold-shape');
assert.equal(wideSnapshot.phases.defense, 'low-block');
assert.ok(!lineupMatches(draft, wideSnapshot), 'phase style edits mark the snapshot dirty');
const quickSnapshot = normalizeLineup({ ...draft, phases: { attack: 'counter', defense: 'mid-block' } }, players);
assert.equal(quickSnapshot.phases.attackShape, 'balanced');
assert.equal(quickSnapshot.phases.transition, 'quick-counter', 'legacy counter setting migrates to transition');
assert.equal(pruneSavedLineups([{ ...wideSnapshot, id: 'wide', name: 'Wide', updatedAt: '' }], players)[0].phases.attackShape, 'wide');
const flat442 = FORMATIONS.find((item) => item.id === '4-4-2');
const flat433LowBlock = getPhasePositions(flat433, 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'low-block' }, baseTactics, false);
const flat442LowBlock = getPhasePositions(flat442, 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'low-block' }, baseTactics, false);
assert.equal(coordsBySlot(flat433LowBlock, 'lb').lateral, coordsBySlot(flat442LowBlock, 'lb').lateral,
  '4-3-3 low-block grid uses the same shared squeeze value as the other formations');
assert.ok(coordsBySlot(flat433LowBlock, 'lb').lateral > coordsBySlot(midBlockShape, 'lb').lateral,
  '4-3-3 low-block back line tucks inside the mid-block back line once the grid takes the squeeze');
assert.ok(coordsBySlot(wideShape, 'lcb').lateral < coordsBySlot(balancedShape, 'lcb').lateral,
  'wide attack splits the center backs');
assert.ok(coordsBySlot(narrowShape, 'lcb').lateral > coordsBySlot(balancedShape, 'lcb').lateral,
  'narrow attack brings the center backs closer together');
assert.ok(coordsBySlot(wideShape, 'lcm').lateral < coordsBySlot(balancedShape, 'lcm').lateral,
  'wide attack spreads the central midfielders');
assert.ok(coordsBySlot(narrowShape, 'lcm').lateral > coordsBySlot(balancedShape, 'lcm').lateral,
  'narrow attack keeps the central midfielders closer together');
assert.equal(coordsBySlot(counterShape, 'lcb').longitudinal,
  coordsBySlot(balancedShape, 'lcb').longitudinal - 3,
  'quick counter drops the center backs into a deeper cover line');
const shape442Press = getPhasePositions(flat442, 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'high-press' },
  { ...baseTactics, highPressing: true }, false);
assert.ok(coordsBySlot(shape442Press, 'lst').lateral < coordsBySlot(shape442, 'lst').lateral,
  '4-4-2 high press splits the left striker wider than the mid block');
assert.ok(coordsBySlot(shape442Press, 'rst').lateral > coordsBySlot(shape442, 'rst').lateral,
  '4-4-2 high press splits the right striker wider than the mid block');
assert.ok(coordsBySlot(shape352Press, 'lwb').longitudinal > 51,
  '3-5-2 high press steps the wingbacks higher than the base press line');
assert.ok(coordsBySlot(shape352Press, 'lwb').lateral < coordsBySlot(shape352Press, 'lcb').lateral,
  '3-5-2 high-press left wingback stays outside the left center back');
assert.ok(coordsBySlot(shape352Press, 'rwb').lateral > coordsBySlot(shape352Press, 'rcb').lateral,
  '3-5-2 high-press right wingback stays outside the right center back');
for (const shape of ATTACK_SHAPES) {
  assert.ok(TACTIC_CHANGE_SUMMARIES.attackShape[shape.id].length > 20,
    `attacking shape ${shape.id} has an on-screen summary`);
}
for (const style of TRANSITION_STYLES) {
  assert.ok(TACTIC_CHANGE_SUMMARIES.transition[style.id].length > 20,
    `transition ${style.id} has an on-screen summary`);
}
for (const style of DEFENSE_STYLES) {
  assert.ok(TACTIC_CHANGE_SUMMARIES.defense[style.id].length > 20,
    `defensive block ${style.id} has an on-screen summary`);
}
const customBaseCoordinates = getFormationSlotCoordinates(flat433);
const customBlockFormation = normalizeCustomFormations([{
  id: 'custom-block-test',
  name: 'Custom block test',
  custom: true,
  sourceFormationId: flat433.id,
  rows: flat433.rows.map((row) => ({
    ...row,
    slots: row.slots.map((slot) => {
      const coordinate = customBaseCoordinates.find((entry) => entry.slot.id === slot.id);
      const point = toLegacyCustomScreenPoint({
        longitudinal: coordinate.longitudinal,
        lateral: coordinate.lateral,
      });
      return {
        ...slot,
        x: point.left,
        y: point.top,
        ...(slot.id === 'lcb' ? { defense: { 'low-block': { x: 50, y: 80 } } } : {}),
      };
    }),
  })),
}])[0];
assert.deepEqual(
  JSON.parse(JSON.stringify(customBlockFormation.rows.flatMap((row) => row.slots)
    .find((slot) => slot.id === 'lcb').defense)),
  { 'low-block': { x: 50, y: 80 } },
  'custom formations keep per-block defensive positions',
);
const customBlockLow = getPhasePositions(customBlockFormation, 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'low-block' }, baseTactics, false);
const customBlockMid = getPhasePositions(customBlockFormation, 'defense',
  { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' }, baseTactics, false);
assert.equal(coordsBySlot(customBlockLow, 'lcb').longitudinal, 20,
  'custom formation uses the saved low-block point for its slot');
assert.equal(coordsBySlot(customBlockLow, 'lcb').lateral, 30,
  'custom formation converts saved low-block coordinates to the field grid');
assert.equal(coordsBySlot(customBlockMid, 'lcb').longitudinal, 33,
  'a custom slot without a saved block point falls back to the block line for its role');
assert.ok(Math.abs(coordsBySlot(customBlockMid, 'lcb').lateral
  - (30 + (20 - 30) * BLOCK_SQUEEZE['mid-block'])) < 1e-9,
  'custom formation fallback uses the shared block squeeze');
assert.equal(coordsBySlot(customBlockLow, 'st').longitudinal, 46,
  'custom formation fallback uses the low-block striker line');
assert.ok(Math.abs(coordsBySlot(customBlockLow, 'lcm').lateral
  - (30 + (20 - 30) * BLOCK_SQUEEZE['low-block'])) < 1e-9,
  'custom formation fallback narrows with the same low-block squeeze');
console.log('PASS: position groups, GK derivation/migration, jersey colors, all phase diagrams, orientation and saved phase styles.');

const rosterSortPlayers = [
  { ...createPlayer('sort-zoe'), firstName: 'Zoe', lastName: 'Zulu', ratings: { ...EMPTY_RATINGS, pace: 99, stamina: 1 } },
  { ...createPlayer('sort-amy'), firstName: 'Amy', lastName: 'Able', ratings: { ...EMPTY_RATINGS, pace: 60, stamina: 60 } },
  { ...createPlayer('sort-bea'), firstName: 'Bea', lastName: 'Unknown' },
];
const sortSettings = {
  mode: 'name', nameField: 'firstName', nameDirection: 'asc',
  category: 'physical', metric: 'average', ratingDirection: 'desc',
};
assert.equal(sortRosterPlayers(rosterSortPlayers, sortSettings).map((player) => player.id).join(','),
  'sort-amy,sort-bea,sort-zoe', 'first names sort A–Z');
assert.equal(sortRosterPlayers(rosterSortPlayers, {
  ...sortSettings, nameField: 'lastName', nameDirection: 'desc',
}).map((player) => player.id).join(','), 'sort-zoe,sort-bea,sort-amy', 'last names sort Z–A');
assert.equal(sortRosterPlayers(rosterSortPlayers, {
  ...sortSettings, mode: 'rating',
}).map((player) => player.id).join(','), 'sort-amy,sort-zoe,sort-bea', 'group averages sort high to low and unknown values stay last');
assert.equal(sortRosterPlayers(rosterSortPlayers, {
  ...sortSettings, mode: 'rating', metric: 'pace',
}).map((player) => player.id).join(','), 'sort-zoe,sort-amy,sort-bea', 'individual attributes sort high to low');
console.log('PASS: roster sorting by first/last name and rating group averages or individual attributes.');

const footedForCsv = {
  ...createPlayer('footed-csv'),
  identityId: 'linked-footed-identity',
  firstName: 'Taylor',
  leftFoot: true,
  yearsExperience: 12,
};
const csvRoundTrip = parseRosterCsv(exportRosterCsv([footedForCsv]))[0];
assert.equal(csvRoundTrip.leftFoot, true);
assert.equal(csvRoundTrip.rightFoot, false);
assert.equal(csvRoundTrip.yearsExperience, 12);
assert.equal(csvRoundTrip.identityId, 'linked-footed-identity',
  'roster CSV preserves a shared player identity across team rosters');
const legacyCsvImport = parseRosterCsv('First Name,Goalkeeper Eligible\nLegacy,false\n')[0];
assert.equal(legacyCsvImport.leftFoot, false, 'older CSV files default missing foot information to false');
assert.equal(legacyCsvImport.yearsExperience, null, 'older CSV files leave experience unknown');
assert.equal(legacyCsvImport.identityId, legacyCsvImport.id,
  'older CSV files without identity IDs keep the player ID as their identity');
console.log('PASS: player identity, foot preference, and experience survive CSV round trips; older files keep safe defaults.');

const createdMatch = createGameDayMatch(new Date(2026, 9, 9, 13, 21));
assert.match(createdMatch.id, /^match_/);
assert.equal(createdMatch.gameNumber, 1);
assert.equal(createdMatch.date, '2026-10-09', 'new matches use the local calendar date');
assert.equal(createdMatch.time, '2:00 PM', 'new matches default to the next whole local hour');
assert.equal(createdMatch.opponentFormationId, '4-3-3');
assert.equal(createdMatch.teamSide, 'home', 'new matches default to our team playing at home');
assert.equal(createdMatch.kitChoice, 'home', 'new matches default to the home kit');
assert.equal(createdMatch.opponentRoster.length, 0);
assert.equal(createdMatch.actions.length, 0);
const midnightMatch = createGameDayMatch(new Date(2026, 9, 9, 23, 21));
assert.equal(midnightMatch.date, '2026-10-10', 'the default date follows a next-hour rollover past midnight');
assert.equal(midnightMatch.time, '12:00 AM', 'the next-hour default handles midnight rollover');
const availableRoster = [
  { id: 'available-a', nickname: 'A' },
  { id: 'unavailable', nickname: 'Out' },
  { id: 'available-b', firstName: 'B' },
];
const availableForMatch = getAvailableMatchPlayers(availableRoster, ['unavailable']);
assert.equal(availableForMatch.map((player) => player.id).join(','), 'available-a,available-b',
  'unavailable players are excluded from match event pickers');
const filteredStartingLineup = getMatchStartingLineup(
  [{ id: 'slot-a', code: 'ST' }, { id: 'slot-b', code: 'CM' }, { id: 'slot-c', code: 'LW' }],
  { 'slot-a': 'available-a', 'slot-b': 'unavailable', 'slot-c': 'available-b' },
  availableRoster,
  ['unavailable'],
);
assert.equal(filteredStartingLineup.map((entry) => entry.playerId).join(','), 'available-a,available-b',
  'unavailable players cannot be included in the starting lineup, even when selected');
const benchPlayerStartingLineup = getMatchStartingLineup(
  [{ id: 'match-striker', code: 'ST' }],
  { 'match-striker': 'available-b' },
  availableRoster,
  [],
);
assert.equal(benchPlayerStartingLineup[0].playerId, 'available-b',
  'a roster player who is not in the original lineup can be assigned as a match starter');
assert.equal(benchPlayerStartingLineup[0].slotId, 'match-striker');
const persistedGameLineup = normalizeGameDayMatches([{
  ...createdMatch,
  lineupFormationId: '4-4-2',
  starterAssignments: { 'match-striker': 'available-b' },
  startingLineup: benchPlayerStartingLineup,
}])[0];
assert.equal(persistedGameLineup.lineupFormationId, '4-4-2',
  'the match formation is retained independently from the current team formation');
assert.equal(persistedGameLineup.starterAssignments['match-striker'], 'available-b',
  'pre-game match assignments survive normalization');
assert.equal(persistedGameLineup.startingLineup[0].positionCode, 'ST',
  'the chosen match position remains available for post-game review');
assert.equal(getMatchOnField({
  ...createdMatch,
  startingLineup: filteredStartingLineup,
  substitutions: [],
}).some((entry) => entry.playerId === 'unavailable'), false);

const clockStart = new Date('2026-10-10T12:00:00.000Z');
const firstHalfStart = startMatchClock(
  { ...createdMatch, id: 'clock-match' },
  [
    { playerId: 'starter-a', playerName: 'Starter A', slotId: 'slot-a', positionCode: 'ST' },
    { playerId: 'starter-b', playerName: 'Starter B', slotId: 'slot-b', positionCode: 'CM' },
  ],
  clockStart,
);
assert.equal(firstHalfStart.status, 'first-half');
assert.equal(getMatchPeriodNumber(firstHalfStart), 1);
assert.equal(firstHalfStart.elapsedSeconds, 0);
assert.equal(firstHalfStart.clockStartedAt, clockStart.toISOString());
assert.equal(getMatchElapsedSeconds(firstHalfStart, new Date('2026-10-10T12:44:30.000Z').getTime()), 2670,
  'the first-half clock advances while it is running');
assert.equal(
  getMatchClockTickDelayMs('2026-10-10T12:00:00.250Z', new Date('2026-10-10T12:00:00.850Z').getTime()),
  400,
  'phone clock refresh waits for the next whole elapsed second',
);
assert.equal(
  getMatchClockTickDelayMs('2026-10-10T12:00:00.250Z', new Date('2026-10-10T12:00:01.750Z').getTime()),
  500,
  'phone clock refresh stays aligned to the watch start timestamp',
);
assert.equal(
  getMatchClockTickDelayMs('invalid', new Date('2026-10-10T12:00:00.850Z').getTime()),
  1000,
  'invalid clock timestamps use a safe one-second refresh',
);
const injuryPause = pauseMatchClock(firstHalfStart, 'injury', new Date('2026-10-10T12:10:00.000Z'));
assert.equal(injuryPause.elapsedSeconds, 600);
assert.equal(injuryPause.clockStartedAt, null);
assert.equal(injuryPause.clockPauseReason, 'injury');
assert.equal(injuryPause.status, 'first-half', 'stopping the clock does not change match status');
assert.equal(getMatchElapsedSeconds(injuryPause, new Date('2026-10-10T12:15:00.000Z').getTime()), 600,
  'the clock stays frozen during a stoppage');
const resumedClock = resumeMatchClock(injuryPause, new Date('2026-10-10T12:20:00.000Z'));
assert.equal(resumedClock.clockPauseReason, null);
assert.equal(getMatchElapsedSeconds(resumedClock, new Date('2026-10-10T12:25:00.000Z').getTime()), 900,
  'resuming continues from the saved elapsed time');
const goalPause = pauseMatchClock(resumedClock, 'goal', new Date('2026-10-10T12:25:00.000Z'));
assert.equal(goalPause.elapsedSeconds, 900);
assert.equal(goalPause.clockPauseReason, 'goal', 'goal events can stop the clock with a goal reason');
const halfTime = transitionMatchStatus(firstHalfStart, 'halftime', new Date('2026-10-10T12:45:00.000Z'));
assert.equal(halfTime.status, 'halftime');
assert.equal(getMatchPeriodNumber(halfTime), 1);
assert.equal(resumeMatchClock(halfTime), halfTime, 'resuming is limited to a paused active half');
assert.equal(halfTime.elapsedSeconds, 2700);
assert.equal(halfTime.clockStartedAt, null);
const timedHalf = transitionMatchStatus(firstHalfStart, 'halftime', new Date('2026-10-10T12:10:00.000Z'), 35);
assert.equal(timedHalf.elapsedSeconds, 2100, 'ending a half advances to the configured team period length');
assert.equal(getMatchElapsedSeconds(halfTime, new Date('2026-10-10T12:55:00.000Z').getTime()), 2700,
  'the clock stays paused throughout halftime');
const halftimeMinutes = getMatchPlayerMinutes({
  ...halfTime,
  substitutions: [{
    id: 'halftime-sub',
    playerOffId: 'starter-a',
    playerOffName: 'Starter A',
    playerOnId: 'halftime-sub',
    playerOnName: 'Halftime substitute',
    slotId: 'slot-a',
    minute: 40,
    recordedAt: '2026-10-10T12:40:00.000Z',
  }],
}, new Date('2026-10-10T12:55:00.000Z').getTime());
assert.equal(halftimeMinutes.get('starter-a'), 40);
assert.equal(halftimeMinutes.get('halftime-sub'), 5,
  'minutes stop at halftime and do not grow while the clock is paused');
assert.equal(halftimeMinutes.get('starter-b'), 45);
const secondHalfStart = transitionMatchStatus(halfTime, 'second-half', new Date('2026-10-10T13:00:00.000Z'));
assert.equal(secondHalfStart.status, 'second-half');
assert.equal(getMatchPeriodNumber(secondHalfStart), 2);
assert.equal(secondHalfStart.elapsedSeconds, 2700);
const fullTime = transitionMatchStatus(secondHalfStart, 'ended', new Date('2026-10-10T13:45:00.000Z'));
assert.equal(fullTime.status, 'ended');
assert.equal(getMatchPeriodNumber(fullTime), 2);
assert.equal(fullTime.elapsedSeconds, 5400);
assert.equal(fullTime.clockStartedAt, null);
assert.equal(getMatchElapsedSeconds(fullTime, new Date('2026-10-10T14:00:00.000Z').getTime()), 5400,
  'the clock stays stopped after full time');
assert.equal(transitionMatchStatus(fullTime, 'second-half', new Date('2026-10-10T14:00:00.000Z')), fullTime,
  'out-of-order clock transitions are ignored');

const quarterMatch = { ...createGameDayMatch(new Date('2026-10-10T12:00:00.000Z')), id: 'quarters', periodFormat: 'quarters' };
assert.equal(createGameDayMatch(new Date('2026-10-10T12:00:00.000Z')).periodFormat, 'halves', 'new matches default to halves');
assert.equal(getMatchPeriodLabel(quarterMatch), '4 QUARTERS');
assert.equal(getMatchPeriodNumber(quarterMatch), 1);
const firstQuarter = startMatchClock(quarterMatch, [], new Date('2026-10-10T12:00:00.000Z'));
assert.equal(firstQuarter.status, 'first-quarter');
assert.equal(getMatchPeriodLabel(firstQuarter), '1ST QTR');
assert.equal(getMatchPeriodNumber(firstQuarter), 1);
assert.equal(isMatchClockPeriod(firstQuarter.status), true);
assert.equal(isMatchInProgress(firstQuarter.status), true);
const firstQuarterBreak = transitionMatchStatus(firstQuarter, 'quarter-break', new Date('2026-10-10T12:15:00.000Z'));
assert.equal(firstQuarterBreak.elapsedSeconds, 900);
assert.equal(firstQuarterBreak.clockStartedAt, null);
const timedQuarterBreak = transitionMatchStatus(firstQuarter, 'quarter-break', new Date('2026-10-10T12:10:00.000Z'), 35);
assert.equal(timedQuarterBreak.elapsedSeconds, 1050, 'quarters use half the configured half length');
assert.equal(getMatchPeriodLabel(firstQuarterBreak), 'Q1 BREAK');
assert.equal(resumeMatchClock(firstQuarterBreak), firstQuarterBreak, 'the clock stays stopped between quarters');
const secondQuarter = transitionMatchStatus(firstQuarterBreak, 'second-quarter', new Date('2026-10-10T12:18:00.000Z'));
const quarterHalfTime = transitionMatchStatus(secondQuarter, 'halftime', new Date('2026-10-10T12:33:00.000Z'));
assert.equal(quarterHalfTime.elapsedSeconds, 1800);
assert.equal(getMatchPeriodLabel(quarterHalfTime), 'HALF TIME');
assert.equal(getMatchPeriodNumber(quarterHalfTime), 2, 'quarter-format halftime stays associated with the second quarter');
const thirdQuarter = transitionMatchStatus(quarterHalfTime, 'third-quarter', new Date('2026-10-10T12:45:00.000Z'));
const thirdQuarterBreak = transitionMatchStatus(thirdQuarter, 'three-quarter-break', new Date('2026-10-10T13:00:00.000Z'));
assert.equal(getMatchPeriodNumber(thirdQuarterBreak), 3);
const fourthQuarter = transitionMatchStatus(thirdQuarterBreak, 'fourth-quarter', new Date('2026-10-10T13:05:00.000Z'));
const quarterFinal = transitionMatchStatus(fourthQuarter, 'ended', new Date('2026-10-10T13:20:00.000Z'));
assert.equal(getMatchPeriodNumber(quarterFinal), 4);
assert.equal(quarterFinal.status, 'ended');
assert.equal(quarterFinal.elapsedSeconds, 3600);
assert.equal(quarterFinal.clockStartedAt, null);
assert.equal(isMatchInProgress('three-quarter-break'), true);
assert.equal(isMatchClockPeriod('quarter-break'), false);
const importedQuarterMatch = normalizeGameDayMatches([{
  ...quarterMatch,
  status: 'third-quarter',
  elapsedSeconds: 2400,
  clockStartedAt: '2026-10-10T13:00:00.000Z',
}])[0];
assert.equal(importedQuarterMatch.periodFormat, 'quarters');
assert.equal(importedQuarterMatch.status, 'third-quarter');
assert.equal(normalizeGameDayMatches([{ ...quarterMatch, id: 'legacy-format', periodFormat: 'unknown' }])[0].periodFormat, 'halves');

const minutesMatch = {
  ...fullTime,
  startingLineup: [
    { playerId: 'starter-a', playerName: 'Starter A', slotId: 'slot-a', positionCode: 'ST' },
    { playerId: 'starter-b', playerName: 'Starter B', slotId: 'slot-b', positionCode: 'CM' },
  ],
  substitutions: [
    { id: 'invalid-out', playerOffId: 'not-on-field', playerOffName: 'Not on field', playerOnId: 'bench-x', playerOnName: 'Bench X', slotId: 'slot-a', minute: 10, recordedAt: '' },
    { id: 'invalid-in', playerOffId: 'starter-a', playerOffName: 'Starter A', playerOnId: 'starter-b', playerOnName: 'Starter B', slotId: 'slot-a', minute: 15, recordedAt: '' },
    { id: 'sub-a-c', playerOffId: 'starter-a', playerOffName: 'Starter A', playerOnId: 'sub-c', playerOnName: 'Sub C', slotId: 'slot-a', minute: 20, recordedAt: '' },
    { id: 'sub-c-a', playerOffId: 'sub-c', playerOffName: 'Sub C', playerOnId: 'starter-a', playerOnName: 'Starter A', slotId: 'slot-a', minute: 50, recordedAt: '' },
    { id: 'sub-b-d', playerOffId: 'starter-b', playerOffName: 'Starter B', playerOnId: 'sub-d', playerOnName: 'Sub D', slotId: 'slot-b', minute: 45, recordedAt: '' },
    { id: 'sub-a-c-again', playerOffId: 'starter-a', playerOffName: 'Starter A', playerOnId: 'sub-c', playerOnName: 'Sub C', slotId: 'slot-a', minute: 70, recordedAt: '' },
  ],
};
const matchMinutes = getMatchPlayerMinutes(minutesMatch);
assert.equal(matchMinutes.get('starter-a'), 40, 'a starter returning after a substitution receives both playing intervals');
assert.equal(matchMinutes.get('starter-b'), 45);
assert.equal(matchMinutes.get('sub-c'), 50, 'a substitute who re-enters receives both playing intervals');
assert.equal(matchMinutes.get('sub-d'), 45);
assert.equal(matchMinutes.has('not-on-field'), false, 'invalid outgoing events do not create player minutes');
assert.equal(matchMinutes.has('bench-x'), false, 'invalid outgoing events do not create phantom substitute minutes');
assert.equal(matchMinutes.has('starter-b'), true, 'a player already on the field cannot enter through a second slot');
assert.equal(getMatchOnField(minutesMatch).map((entry) => entry.playerId).join(','), 'sub-c,sub-d',
  'repeated substitutions update the current players in each slot');

const normalizedMatches = normalizeGameDayMatches([
  {
    ...createdMatch,
    id: 'match-a',
    opponentName: '  Visitors  ',
    opponentRoster: ['Alex', ' alex ', ' Bailey '],
    goals: [
      {
        id: 'goal-a',
        scorerPlayerId: 'removed-player',
        scorerName: 'Taylor Snapshot',
        assisterPlayerId: null,
        assisterName: 'Jordan Snapshot',
        type: 'open-play',
        assistType: 'corner',
        notes: '  Low into the corner  ',
        recordedAt: '2026-10-09T15:00:00.000Z',
      },
      { id: 'invalid-goal', scorerName: 'Bad Type', type: 'own-goal' },
      {
        id: 'goal-a',
        scorerName: 'Duplicate',
        assisterName: null,
        type: 'open-play',
      },
    ],
    actions: [
      {
        id: 'action-pass',
        type: 'good-pass',
        fromPlayerId: 'passer-id',
        fromPlayerName: 'Alex Snapshot',
        toPlayerId: 'receiver-id',
        toPlayerName: 'Bailey Snapshot',
        notes: 'Split the defenders',
        recordedAt: '2026-10-09T15:01:00.000Z',
      },
      {
        id: 'action-tackle',
        type: 'good-tackle',
        playerId: 'removed-player',
        playerName: 'Taylor Snapshot',
        notes: '',
        recordedAt: '2026-10-09T15:02:00.000Z',
      },
      { id: 'action-invalid', type: 'unknown-event', playerName: 'Unknown' },
      {
        id: 'action-pass',
        type: 'good-save',
        playerName: 'Duplicate ID',
        recordedAt: '2026-10-09T15:03:00.000Z',
      },
      {
        id: 'action-self-pass',
        type: 'good-pass',
        fromPlayerId: 'same-player',
        fromPlayerName: 'Taylor',
        toPlayerId: 'same-player',
        toPlayerName: 'Taylor',
      },
    ],
  },
  { ...createdMatch, id: 'match-b', opponentFormationId: 'invalid-formation' },
  { ...createdMatch, id: 'match-a', opponentName: 'Duplicate match' },
]);
assert.equal(normalizedMatches.length, 2, 'duplicate match IDs are removed');
assert.equal(normalizedMatches.map((match) => match.gameNumber).join(','), '1,2', 'duplicate game numbers are repaired');
assert.equal(normalizedMatches[0].opponentName, 'Visitors');
assert.equal(normalizedMatches[0].opponentRoster.join(','), 'Alex,Bailey', 'opponent names are cleaned and deduplicated');
assert.equal(normalizedMatches[0].goals.length, 1, 'invalid and duplicate goal records are removed');
assert.equal(normalizedMatches[0].goals[0].scorerName, 'Taylor Snapshot', 'goal snapshots retain the player name after roster edits');
assert.equal(normalizedMatches[0].goals[0].assistType, 'corner', 'assist delivery type survives match normalization');
assert.equal(normalizedMatches[0].goals[0].notes, 'Low into the corner', 'goal notes are normalized');
assert.equal(normalizedMatches[0].actions.length, 2, 'valid timestamped actions survive normalization and duplicate actions are removed');
assert.equal(normalizedMatches[0].actions[0].fromPlayerName, 'Alex Snapshot');
assert.equal(normalizedMatches[0].actions[0].toPlayerName, 'Bailey Snapshot');
assert.equal(normalizedMatches[0].actions[0].notes, 'Split the defenders');
assert.equal(normalizedMatches[0].actions[1].type, 'good-tackle');
const legacyMatchWithoutActions = normalizeGameDayMatches([{ id: 'legacy-match' }])[0];
assert.equal(legacyMatchWithoutActions.teamSide, 'home', 'legacy matches default to our team playing at home');
assert.equal(legacyMatchWithoutActions.kitChoice, 'home', 'legacy matches default to the home kit');
assert.equal(legacyMatchWithoutActions.actions.length, 0, 'older local matches receive an empty action list');
assert.equal(legacyMatchWithoutActions.gameNumber, 1, 'older local matches receive a stable game number');
const migratedLegacyMatches = normalizeGameDayMatches([
  { ...createdMatch, id: 'legacy-newest', gameNumber: undefined },
  { ...createdMatch, id: 'legacy-oldest', gameNumber: undefined },
]);
assert.equal(migratedLegacyMatches.map((match) => match.gameNumber).join(','), '2,1', 'legacy newest-first games get numbers in creation order');
assert.equal(getNextGameNumber(migratedLegacyMatches), 3);
assert.equal(
  getNextGameNumber(normalizedMatches.filter((match) => match.id === 'match-a'), 3),
  3,
  'the stored sequence remains ahead after deleting its highest-numbered game',
);
assert.equal(normalizedMatches[1].opponentFormationId, null, 'unknown opponent formations are cleared');
assert.equal(normalizeActiveMatchId(normalizedMatches, 'match-b'), 'match-b');
assert.equal(normalizeActiveMatchId(normalizedMatches, 'missing-match'), 'match-a', 'active match falls back to the first saved game');

const eventRichMatch = normalizeGameDayMatches([{
  ...createdMatch,
  id: 'event-rich-match',
  status: 'ended',
  elapsedSeconds: 5400,
  absentPlayerIds: ['player-d'],
  startingLineup: [
    { playerId: 'player-a', playerName: '  A  ', slotId: 'slot-a', positionCode: 'ST' },
    { playerId: 'player-b', playerName: 'B', slotId: 'slot-b', positionCode: 'CM' },
    { playerId: 'player-a', playerName: 'Duplicate player', slotId: 'slot-c', positionCode: 'LW' },
  ],
  lineupPlans: [
    {
      id: 'halftime-plan',
      name: 'Halftime',
      formationId: '4-3-3',
      players: [{ playerId: 'player-c', playerName: 'C', slotId: slots[0], positionCode: 'ST' }],
      timing: 'halftime',
      minute: 45,
      appliedAt: null,
    },
  ],
  lineupChanges: [
    {
      id: 'applied-halftime-plan',
      planId: 'halftime-plan',
      name: 'Halftime',
      formationId: '4-3-3',
      players: [{ playerId: 'player-b', playerName: 'B', slotId: slots[1], positionCode: 'CM' }],
      elapsedSeconds: 2700,
      recordedAt: '2026-10-10T12:45:00.000Z',
    },
  ],
  substitutions: [
    { id: 'persisted-sub', playerOffId: 'player-a', playerOffName: 'A', playerOnId: 'player-c', playerOnName: 'C', slotId: 'slot-a', minute: 30.8, recordedAt: '2026-10-10T12:30:00.000Z' },
    { id: 'persisted-sub', playerOffId: 'player-b', playerOffName: 'B', playerOnId: 'player-d', playerOnName: 'D', slotId: 'slot-b', minute: 45, recordedAt: '' },
    { id: 'bad-sub', playerOffId: 'player-c', playerOnId: 'player-c', slotId: 'slot-a', minute: 50 },
  ],
  substitutionPlans: [
    {
      id: 'planned-sub-a',
      playerOffId: 'player-a',
      playerOffName: 'A',
      playerOnId: 'player-c',
      playerOnName: 'C',
      minute: 55,
      appliedAt: null,
    },
  ],
  lineupEditPlans: [{
    id: 'queued-lineup-change-a',
    edits: [
      {
        kind: 'substitution',
        playerOffId: 'player-a',
        playerOffName: 'A',
        playerOnId: 'player-c',
        playerOnName: 'C',
      },
      {
        kind: 'position-swap',
        playerAId: 'player-b',
        playerAName: 'B',
        playerBId: 'player-d',
        playerBName: 'D',
      },
    ],
    appliedAt: null,
  }],
  opponentEvents: [
    { id: 'opponent-shot', type: 'shot', minute: 12.9, recordedAt: '2026-10-10T12:12:00.000Z' },
    { id: 'opponent-goal', type: 'goal', minute: 47, recordedAt: '2026-10-10T12:47:00.000Z', goalkeeperPlayerId: 'keeper-a' },
    { id: 'opponent-coach-card', type: 'card', minute: 63, recordedAt: '2026-10-10T13:03:00.000Z', card: 'yellow', cardRecipientType: 'assistant-coach' },
    { id: 'opponent-save', type: 'good-save', minute: 72, recordedAt: '2026-10-10T13:12:00.000Z', playerName: 'Keeper', saveType: 'kick-save', saveStances: ['kneeling', 'rolling', 'invalid'] },
    { id: 'opponent-tackle', type: 'good-tackle', minute: 78, recordedAt: '2026-10-10T13:18:00.000Z', playerName: 'Opponent', tackleType: 'sliding', turnoverLostPlayerId: 'player-a', turnoverLostPlayerName: 'A' },
    { id: 'opponent-foul', type: 'foul', minute: 81, recordedAt: '2026-10-10T13:21:00.000Z', playerName: 'Opponent', infractionType: 'other', fouledPlayerName: 'A', restartType: 'direct-free-kick', restartTakerName: 'B', notes: 'Repeated dissent' },
    { id: 'opponent-goal', type: 'shot', minute: 50, recordedAt: '' },
    { id: 'bad-event', type: 'penalty', minute: 51 },
  ],
  actions: [
    { id: 'coach-card', type: 'card', card: 'red', cardRecipientType: 'coach', recordedAt: '2026-10-10T13:20:00.000Z' },
    { id: 'new-save', type: 'good-save', playerId: 'keeper-a', playerName: 'Keeper A', goalkeeperPlayerId: 'keeper-b', saveType: 'catch', saveStances: ['standing', 'jumping', 'invalid'], recordedAt: '2026-10-10T13:25:00.000Z' },
    { id: 'legacy-save', type: 'good-save', playerId: 'keeper-b', playerName: 'Keeper B', diving: true, recordedAt: '2026-10-10T13:30:00.000Z' },
    { id: 'new-tackle', type: 'good-tackle', playerId: 'player-c', playerName: 'Player C', tackleType: 'standing', recordedAt: '2026-10-10T13:35:00.000Z' },
    { id: 'our-foul', type: 'foul', playerId: 'player-a', playerName: 'A', infractionType: 'keeper-back-pass', fouledPlayerName: 'Opponent', restartType: 'indirect-free-kick', restartTakerName: 'B', notes: 'Keeper handled a back-pass', recordedAt: '2026-10-10T13:40:00.000Z' },
  ],
}])[0];
assert.equal(eventRichMatch.startingLineup.length, 2, 'normalization drops duplicate player lineup entries');
assert.equal(eventRichMatch.startingLineup[0].playerName, 'A', 'player names are cleaned in the saved match lineup');
assert.equal(eventRichMatch.absentPlayerIds[0], 'player-d');
assert.equal(eventRichMatch.lineupPlans[0].players[0].playerId, 'player-c', 'timed lineup plans retain player references');
assert.equal(eventRichMatch.lineupChanges[0].players[0].playerId, 'player-b', 'applied lineup plans retain player references');
assert.equal(eventRichMatch.substitutions.length, 1, 'invalid and duplicate substitutions are removed');
assert.equal(eventRichMatch.substitutions[0].minute, 30, 'substitution times are normalized to whole minutes');
assert.equal(eventRichMatch.substitutionPlans.length, 1, 'valid planned substitutions survive normalization');
assert.equal(eventRichMatch.substitutionPlans[0].minute, 55, 'planned substitution timing survives normalization');
assert.equal(eventRichMatch.lineupEditPlans.length, 1, 'queued mixed lineup changes survive normalization');
assert.equal(eventRichMatch.lineupEditPlans[0].edits.length, 2, 'a queued batch retains both its substitution and position swap');
assert.ok(eventRichMatch.lineupEditPlans[0].edits.every((edit) => edit.id && edit.appliedAt === null),
  'each queued edit gets its own stable ID and approval state');
assert.equal(eventRichMatch.opponentEvents.length, 6, 'valid opponent events persist while duplicate or invalid records are dropped');
assert.equal(eventRichMatch.opponentEvents.map((event) => event.type).join(','), 'shot,goal,card,good-save,good-tackle,foul');
assert.equal(eventRichMatch.opponentEvents[3].saveType, 'kick-save', 'kick-save detail survives event normalization');
assert.equal(eventRichMatch.opponentEvents[2].cardRecipientType, 'assistant-coach', 'cards can target an unnamed assistant coach');
assert.equal(eventRichMatch.opponentEvents[3].saveStances.join(','), 'kneeling,rolling', 'only valid save stances survive normalization');
assert.equal(eventRichMatch.actions[0].cardRecipientType, 'coach', 'cards can target an unnamed coach');
assert.equal(eventRichMatch.actions[1].saveStances.join(','), 'standing,jumping', 'new goalkeeper stances are persisted');
assert.equal(eventRichMatch.opponentEvents[1].goalkeeperPlayerId, 'keeper-a', 'manual attribution survives opponent-event normalization');
assert.equal(eventRichMatch.opponentEvents[4].turnoverLostPlayerId, 'player-a', 'opponent tackles retain the player who lost possession');
assert.equal(eventRichMatch.opponentEvents[4].turnoverLostPlayerName, 'A');
assert.equal(getMatchTeamStats(eventRichMatch).us.turnoversLost, 1, 'match team totals count attributed turnovers lost');
assert.equal(getMatchTeamStats(eventRichMatch).them.turnoversLost, undefined,
  'the opponent turnover total stays unreported until their lost player is tracked');
assert.equal(eventRichMatch.actions[1].goalkeeperPlayerId, 'keeper-b', 'manual save attribution survives action normalization');
assert.equal(eventRichMatch.actions[2].saveStances.join(','), 'diving', 'legacy diving tags migrate to save stances');
assert.equal(eventRichMatch.actions[3].tackleType, 'standing', 'optional tackle type survives normalization');
assert.equal(eventRichMatch.actions[4].infractionType, 'goalkeeper-back-pass', 'legacy foul IDs migrate during event normalization');
assert.equal(eventRichMatch.actions[4].restartType, 'indirect-free-kick');
assert.equal(eventRichMatch.actions[4].restartTakerName, 'B');
assert.equal(eventRichMatch.actions[4].recordedAt, '2026-10-10T13:40:00.000Z');
assert.equal(eventRichMatch.opponentEvents[5].infractionType, 'other', 'opponent Other keeps its selected infraction ID');
assert.equal(eventRichMatch.opponentEvents[5].fouledPlayerName, 'A');
assert.equal(eventRichMatch.opponentEvents[5].restartType, 'direct-free-kick');
assert.equal(eventRichMatch.opponentEvents[5].restartTakerName, 'B');
assert.equal(eventRichMatch.opponentEvents[5].notes, 'Repeated dissent');
assert.equal(eventRichMatch.opponentEvents[5].recordedAt, '2026-10-10T13:21:00.000Z');
const persistedMatch = normalizeGameDayMatches(JSON.parse(JSON.stringify([eventRichMatch])))[0];
assert.equal(persistedMatch.startingLineup.map((entry) => entry.playerId).join(','), 'player-a,player-b',
  'match lineups survive JSON persistence and normalization');
assert.equal(persistedMatch.substitutions[0].playerOnName, 'C');
assert.equal(persistedMatch.opponentEvents.map((event) => `${event.type}:${event.minute}`).join(','), 'shot:12,goal:47,card:63,good-save:72,good-tackle:78,foul:81',
  'opponent event details survive JSON persistence and normalization');
assert.equal(persistedMatch.opponentEvents[2].cardRecipientType, 'assistant-coach');
assert.equal(persistedMatch.opponentEvents[4].tackleType, 'sliding');
assert.equal(persistedMatch.opponentEvents[4].turnoverLostPlayerId, 'player-a',
  'turnover attribution survives JSON persistence and normalization');
assert.equal(persistedMatch.opponentEvents[1].goalkeeperPlayerId, 'keeper-a', 'opponent keeper corrections survive JSON persistence');
assert.equal(persistedMatch.actions[1].goalkeeperPlayerId, 'keeper-b', 'save corrections survive JSON persistence');
const sameInstant = Date.parse('2026-10-10T14:00:00.000Z');
const sameInstantSubstitutions = [0, 1].map((index) => ({
  id: createMatchEventId('sub', sameInstant),
  playerOffId: `same-time-off-${index}`,
  playerOffName: `Off ${index}`,
  playerOnId: `same-time-on-${index}`,
  playerOnName: `On ${index}`,
  slotId: `same-time-slot-${index}`,
  minute: 30,
  recordedAt: new Date(sameInstant).toISOString(),
}));
const sameInstantOpponentEvents = ['shot', 'goal'].map((type) => ({
  id: createMatchEventId('opp', sameInstant),
  type,
  minute: 30,
  recordedAt: new Date(sameInstant).toISOString(),
}));
assert.equal(new Set(sameInstantSubstitutions.map(({ id }) => id)).size, 2,
  'substitutions recorded in the same millisecond receive distinct IDs');
assert.equal(new Set(sameInstantOpponentEvents.map(({ id }) => id)).size, 2,
  'opponent events recorded in the same millisecond receive distinct IDs');
const sameInstantMatch = normalizeGameDayMatches([{
  ...createdMatch,
  id: 'same-instant-events',
  substitutions: sameInstantSubstitutions,
  opponentEvents: sameInstantOpponentEvents,
}])[0];
const persistedSameInstantMatch = normalizeGameDayMatches(JSON.parse(JSON.stringify([sameInstantMatch])))[0];
assert.equal(persistedSameInstantMatch.substitutions.length, 2,
  'both same-time substitutions survive normalization and JSON persistence');
assert.equal(persistedSameInstantMatch.opponentEvents.length, 2,
  'both same-time opponent events survive normalization and JSON persistence');
assert.equal(persistedMatch.actions[0].cardRecipientType, 'coach');
assert.equal(SAVE_STANCE_OPTIONS.some(({ id }) => id === 'rolling'), true, 'rolling is an available save stance');
assert.equal(TACKLE_TYPE_OPTIONS.some(({ id }) => id === 'poke'), true, 'poke tackle is an available tackle type');
console.log('PASS: Game Day dates, per-match records, opponent roster cleanup, goal history, and active match recovery.');

const migratedOrganization = normalizeOrganizationData({}, [
  { id: 'legacy-roster-one', name: 'Fall roster' },
  { id: 'legacy-roster-two', name: 'Spring roster' },
]);
assert.equal(migratedOrganization.clubs[0].name, 'My Club');
assert.equal(migratedOrganization.teams.length, 2, 'legacy rosters remain separate teams');
assert.equal(migratedOrganization.teams.every((team) => team.includeRatings), true, 'existing teams keep ratings enabled by default');
const ratingsOffOrganization = normalizeOrganizationData({
  clubs: [{ id: 'club-ratings-off', name: 'Club' }],
  teams: [{ id: 'team-ratings-off', clubId: 'club-ratings-off', name: 'Team', includeRatings: false }],
}, []);
assert.equal(ratingsOffOrganization.teams[0].includeRatings, false, 'team rating preference survives organization normalization');
const standardizedSeason = normalizeOrganizationData({
  clubs: [{ id: 'club-season', name: 'Club' }],
  teams: [{ id: 'team-season', clubId: 'club-season', name: 'Team' }],
  seasons: [{ id: 'season-old-label', name: 'AYSO Fall Season', startDate: '2026-08-01', endDate: '2026-11-30' }],
}, []);
assert.equal(standardizedSeason.seasons[0].name, 'Fall 2026',
  'dated season labels normalize from the start month and year');
assert.notEqual(
  migratedOrganization.rosterReferences[0].seasonId,
  migratedOrganization.rosterReferences[1].seasonId,
  'unassigned legacy seasons are independent so setting one date range cannot change another roster',
);
assert.equal(migratedOrganization.seasons.every((season) => season.name === 'Dates not set'), true);
assert.equal(isValidDateValue('2026-10-31'), true);
assert.equal(isValidDateValue('2026-02-30'), false, 'impossible calendar dates are rejected');
assert.equal(isValidDateValue('2026-10-1'), false, 'season dates use YYYY-MM-DD');
assert.equal(normalizeDateFormat(undefined), 'MDY', 'US date format is the default');
assert.equal(formatIsoDate('2026-10-09', 'MDY'), '10/09/2026');
assert.equal(formatIsoDate('2026-10-09', 'DMY'), '09/10/2026');
assert.equal(parseDisplayDate('10/09/2026', 'MDY'), '2026-10-09');
assert.equal(parseDisplayDate('09/10/2026', 'DMY'), '2026-10-09');
assert.equal(parseDisplayDate('02/30/2026', 'MDY'), null, 'date input rejects impossible calendar dates');
console.log('PASS: legacy roster organization migration and strict season date validation.');
const {
  BUTTON_OUTLINE_OPTIONS,
  BUTTON_SHAPE_OPTIONS,
  BUTTON_SPACING_OPTIONS,
  BUTTON_TEXTURE_OPTIONS,
  DEFAULT_APP_BUTTON_OUTLINE,
  DEFAULT_APP_BUTTON_SHAPE,
  DEFAULT_APP_BUTTON_TEXTURE,
  INTERFACE_SCALE_OPTIONS,
  TAB_BAR_SPACING_OPTIONS,
  adjustButtonPadding,
  expandCompactHitSlop,
  getInterfaceScaleFactor,
  getTabBarExtraSpacing,
  normalizeInterfaceScale,
  normalizeAppButtonOutline,
  normalizeAppButtonShape,
  normalizeAppButtonSpacing,
  normalizeAppButtonTexture,
  normalizeTabBarSpacing,
  preserveReadableCardInsets,
  scaleUiLayoutMetrics,
} = loadTypeScript('constants/uiPreferences.ts');
assert.deepEqual(
  JSON.parse(JSON.stringify(BUTTON_SPACING_OPTIONS.map(({ id, extraVertical, extraHorizontal }) => [id, extraVertical, extraHorizontal]))),
  [['compact', -5, -6], ['standard', -3, -4], ['spacious', 0, 0]],
  'button spacing presets shift down one step while preserving their text size',
);
assert.equal(normalizeAppButtonSpacing('compact'), 'compact');
assert.equal(DEFAULT_APP_BUTTON_SHAPE, 'theme');
assert.equal(DEFAULT_APP_BUTTON_TEXTURE, 'flat');
assert.equal(DEFAULT_APP_BUTTON_OUTLINE, 'theme');
assert.deepEqual(
  JSON.parse(JSON.stringify(BUTTON_SHAPE_OPTIONS.map(({ id, label }) => [id, label]))),
  [['theme', 'Default'], ['rounded', 'Rounded'], ['pill', 'Pill'], ['angular', 'Angular']],
  'button shape options are stable',
);
assert.deepEqual(
  JSON.parse(JSON.stringify(BUTTON_TEXTURE_OPTIONS.map(({ id, label }) => [id, label]))),
  [['flat', 'Flat'], ['soft', 'Soft Lift'], ['raised', 'Bubble']],
  'button surface textures are stable',
);
assert.deepEqual(
  JSON.parse(JSON.stringify(BUTTON_OUTLINE_OPTIONS.map(({ id, label }) => [id, label]))),
  [['theme', 'Default'], ['subtle', 'Subtle'], ['bold', 'Bold'], ['none', 'Off']],
  'button outline options are stable',
);
assert.equal(normalizeAppButtonShape(undefined, 'bubble'), 'pill', 'legacy Bubble carries forward its pill shape');
assert.equal(normalizeAppButtonTexture(undefined, 'bubble'), 'raised', 'legacy Bubble carries forward its raised surface');
assert.equal(normalizeAppButtonOutline(undefined, 'bubble'), 'bold', 'legacy Bubble carries forward its rim');
assert.equal(normalizeAppButtonTexture(undefined, 'soft-lift'), 'soft', 'legacy Soft Lift maps to the soft texture');
assert.equal(normalizeAppButtonTexture('invalid', 'raised'), 'raised', 'legacy preferences are only used when no valid new value exists');
assert.deepEqual(JSON.parse(JSON.stringify(expandCompactHitSlop(undefined, true))),
  { top: 7, right: 7, bottom: 7, left: 7 }, 'compact mode preserves a forgiving tap area around smaller controls');
assert.deepEqual(JSON.parse(JSON.stringify(expandCompactHitSlop({ top: 5, bottom: 1, left: 3, right: 4 }, true))),
  { top: 7, right: 7, bottom: 7, left: 7 }, 'compact hit slop preserves at least seven pixels on each edge');
assert.equal(expandCompactHitSlop(undefined, false), undefined, 'other spacing modes do not alter touch insets');
assert.deepEqual(
  JSON.parse(JSON.stringify(INTERFACE_SCALE_OPTIONS.map(({ id, label }) => [id, label]))),
  [['small', '90%'], ['standard', '100%'], ['large', '110%']],
  'interface scaling offers restrained, readable size choices',
);
assert.equal(normalizeInterfaceScale('large'), 'large');
assert.equal(normalizeInterfaceScale('unknown'), 'standard', 'older or invalid preferences fall back to standard');
assert.equal(getInterfaceScaleFactor('small'), 0.9);
assert.deepEqual(
  JSON.parse(JSON.stringify(TAB_BAR_SPACING_OPTIONS.map(({ id, extraBottom }) => [id, extraBottom]))),
  [['compact', 6], ['standard', 14], ['roomy', 22]],
  'bottom navigation spacing shifts up one preset and keeps consistent 8px increments',
);
assert.equal(normalizeTabBarSpacing('roomy'), 'roomy');
assert.equal(normalizeTabBarSpacing('unknown'), 'standard', 'missing or invalid saved spacing uses the improved baseline');
assert.equal(getTabBarExtraSpacing('compact'), 6);
assert.equal(getTabBarExtraSpacing('standard'), 14);
assert.equal(getTabBarExtraSpacing('roomy'), 22);
assert.deepEqual(JSON.parse(JSON.stringify(scaleUiLayoutMetrics({ width: 48, padding: 10, borderRadius: 8 }, 0.9))),
  { width: 43.2, padding: 9, borderRadius: 7.2 }, 'interface scale adjusts geometry proportionally');
assert.deepEqual(JSON.parse(JSON.stringify(adjustButtonPadding({
  minHeight: 48, minWidth: 68, paddingTop: 8, paddingBottom: 8, paddingLeft: 12, paddingRight: 12,
}, -3, -4))), {
  minHeight: 42, minWidth: 60, paddingTop: 5, paddingBottom: 5, paddingLeft: 8, paddingRight: 8,
});
assert.deepEqual(JSON.parse(JSON.stringify(adjustButtonPadding({
  minHeight: 48, minWidth: 68, paddingTop: 8, paddingBottom: 8, paddingLeft: 12, paddingRight: 12,
}, -5, -6))), {
  minHeight: 38, minWidth: 56, paddingTop: 3, paddingBottom: 3, paddingLeft: 6, paddingRight: 6,
}, 'the new Compact spacing trims more while keeping touch targets above the minimum');
assert.deepEqual(JSON.parse(JSON.stringify(preserveReadableCardInsets(
  { paddingTop: 12, paddingBottom: 12, paddingLeft: 12, paddingRight: 12 },
  adjustButtonPadding({ paddingTop: 12, paddingBottom: 12, paddingLeft: 12, paddingRight: 12 }, -3, -4),
))), {
  paddingTop: 9, paddingBottom: 9, paddingLeft: 12, paddingRight: 12,
}, 'compact cards keep readable side insets while trimming generous vertical padding');
assert.deepEqual(JSON.parse(JSON.stringify(preserveReadableCardInsets(
  { paddingTop: 8, paddingBottom: 8, paddingLeft: 16, paddingRight: 16 },
  adjustButtonPadding({ paddingTop: 8, paddingBottom: 8, paddingLeft: 16, paddingRight: 16 }, -3, -4),
))), {
  paddingTop: 8, paddingBottom: 8, paddingLeft: 12, paddingRight: 12,
}, 'compact mode does not reduce established minimum card insets');
assert.equal(adjustButtonPadding({ minHeight: 40 }, -3, -4).minHeight, 34,
  'compact visuals shrink while AppPressable preserves the touch target');
assert.equal(adjustButtonPadding({ height: 54 }, -3, -4).height, 48,
  'fixed-height buttons can get shorter too');
assert.equal(adjustButtonPadding({ height: 38 }, -3, -4).height, 32,
  'compact mode trims small fixed-height controls without changing text size');
assert.deepEqual(JSON.parse(JSON.stringify(adjustButtonPadding({ paddingTop: 1, paddingBottom: 1 }, -8, -8))), {
  paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: 0,
}, 'negative spacing never creates negative padding');
assert.equal(adjustButtonPadding({ width: 80 }, -8, -8).width, 64, 'fixed-width boxes become narrower');
assert.equal(adjustButtonPadding({ width: 48 }, -8, -8).width, 48, 'compact spacing retains a usable fixed tap width');
assert.equal(adjustButtonPadding({ width: 80 }, 7, 5).width, 80, 'spacious mode does not alter fixed button widths');
assert.equal(adjustButtonPadding({ height: 54, paddingTop: 4 }, 7, 5).height, 68,
  'spacious mode retains the larger touch-area option');
console.log('PASS: compact button spacing removes padding without scaling text or undersizing tap targets.');
const ratedForAutoFill = { ...createPlayer('rated-auto-fill'), ratings: { ...EMPTY_RATINGS, pace: 99 } };
const coachChoiceForAutoFill = { ...createPlayer('coach-auto-fill'), coachPositions: ['ST'] };
assert.equal(getAutoFitScore(ratedForAutoFill, 'ST', {}, false), 0, 'ratings-off auto-fill ignores attribute scores');
assert.equal(getAutoFitScore(coachChoiceForAutoFill, 'ST', {}, false), 32, 'ratings-off auto-fill still honors coach-approved positions');
console.log('PASS: configurable date display and input formats.');

const seasonPlayer = { ...createPlayer('sam-roster-a'), identityId: 'identity-sam', firstName: 'Sam', nickname: '' };
const seasonPlayerCopy = { ...createPlayer('sam-roster-b'), identityId: 'identity-sam', firstName: 'Samuel', nickname: '' };
const seasonAssistant = { ...createPlayer('assistant'), identityId: 'identity-assistant', firstName: 'Alex', nickname: '' };
const season = {
  id: 'fall-2026',
  name: 'Fall 2026',
  startDate: '2026-09-01',
  endDate: '2026-10-31',
};
const statsRosterA = {
  id: 'roster-a',
  clubId: 'club-north',
  teamId: 'team-girls',
  clubName: 'North United',
  clubAbbreviation: 'NUSC',
  teamName: 'U10 Girls',
  teamAbbreviation: '10G',
  rosterName: '10G · Fall 2026',
  players: [seasonPlayer, seasonAssistant],
  matches: [
    {
      id: 'in-range-start',
      date: '2026-09-01',
      goals: [{
        scorerPlayerId: seasonPlayer.id,
        scorerName: 'Sam',
        assisterPlayerId: seasonAssistant.id,
        assisterName: 'Alex',
      }],
      actions: [
        {
          type: 'good-pass',
          fromPlayerId: seasonAssistant.id,
          fromPlayerName: 'Alex',
          toPlayerId: seasonPlayer.id,
          toPlayerName: 'Sam',
        },
        { type: 'good-tackle', playerId: seasonPlayer.id, playerName: 'Sam' },
        { type: 'shot', playerId: seasonPlayer.id, playerName: 'Sam' },
        { type: 'foul', playerId: seasonPlayer.id, playerName: 'Sam' },
        { type: 'interception', playerId: seasonPlayer.id, playerName: 'Sam' },
        { type: 'card', playerId: seasonPlayer.id, card: 'yellow', cardRecipientType: 'player' },
      ],
      opponentEvents: [
        { id: 'lost-by-tackle', type: 'good-tackle', minute: 13, turnoverLostPlayerId: seasonPlayer.id, turnoverLostPlayerName: 'Sam' },
        { id: 'lost-by-interception', type: 'interception', minute: 19, turnoverLostPlayerId: seasonPlayer.id, turnoverLostPlayerName: 'Sam' },
      ],
    },
    {
      id: 'outside-range',
      date: '2026-08-31',
      goals: [{ scorerPlayerId: seasonPlayer.id, scorerName: 'Sam' }],
      actions: [],
    },
    {
      id: 'in-range-end',
      date: '2026-10-31',
      goals: [{ scorerPlayerId: seasonPlayerCopy.id, scorerName: 'Samuel' }],
      actions: [{ type: 'shot', playerId: seasonPlayerCopy.id, onTarget: true }],
      startingLineup: [{
        playerId: seasonPlayerCopy.id, playerName: 'Samuel', slotId: 'striker', positionCode: 'ST',
      }],
      elapsedSeconds: 1800,
    },
  ],
};
const statsRosterB = {
  id: 'roster-b',
  clubId: 'club-north',
  teamId: 'team-blue',
  clubName: 'North United',
  clubAbbreviation: 'NUSC',
  teamName: 'U10 Blue',
  teamAbbreviation: '10B',
  rosterName: '10B · Fall 2026',
  players: [seasonPlayerCopy],
  matches: [{
    id: 'second-team-match',
    date: '2026-10-15',
    goals: [{ scorerPlayerId: seasonPlayerCopy.id, scorerName: 'Samuel' }],
    actions: [{ type: 'good-save', playerId: seasonPlayerCopy.id, playerName: 'Samuel' }],
  }],
};
const statsRosterOtherClub = {
  id: 'roster-other-club',
  clubId: 'club-south',
  teamId: 'team-south',
  clubName: 'South United',
  clubAbbreviation: 'SUSC',
  teamName: 'U10 Red',
  teamAbbreviation: '10R',
  rosterName: '10R · Fall 2026',
  players: [seasonPlayerCopy],
  matches: [{
    id: 'other-club-match',
    date: '2026-10-18',
    goals: [{ scorerPlayerId: seasonPlayerCopy.id, scorerName: 'Samuel' }],
    actions: [],
  }],
};
const statsRostersForSeason = [statsRosterA, statsRosterB, statsRosterOtherClub];
const seasonStats = getPlayerSeasonStats(season, statsRostersForSeason);
const samStats = seasonStats.find((player) => player.identityId === 'identity-sam');
assert.ok(samStats);
assert.equal(seasonStats.filter((player) => player.identityId === 'identity-sam').length, 1,
  'linked roster records produce a single player total');
assert.equal(samStats.totals.goals, 4, 'date boundaries are inclusive and matching identity records aggregate across rosters');
assert.equal(samStats.totals.shots, 6, 'season shots include goals and recorded shot actions');
assert.equal(samStats.totals.shotsOnTarget, 5, 'goals and recorded on-target shots count as on target');
assert.equal(samStats.totals.goodPassesReceived, 1);
assert.equal(samStats.totals.tackles, 1);
assert.equal(samStats.totals.turnoversLost, 2, 'opponent tackles and interceptions add to the selected player’s turnovers lost');
assert.equal(samStats.totals.saves, 1);
assert.equal(samStats.rosters.length, 3);
assert.equal(samStats.rosters.find((roster) => roster.rosterId === 'roster-a').stats.goals, 2);
assert.equal(samStats.rosters.find((roster) => roster.rosterId === 'roster-a').stats.shots, 4,
  'events using a linked player ID remain associated with the roster that owns the match');
assert.equal(samStats.rosters.find((roster) => roster.rosterId === 'roster-a').stats.turnoversLost, 2);
assert.equal(samStats.rosters.find((roster) => roster.rosterId === 'roster-a').stats.minutesPlayed, 30,
  'minutes from a match lineup are attributed to its owning roster and linked player identity');
assert.equal(samStats.rosters.find((roster) => roster.rosterId === 'roster-b').stats.goals, 1);
assert.equal(samStats.rosters.find((roster) => roster.rosterId === 'roster-other-club').stats.goals, 1);
assert.equal(samStats.rosters.find((roster) => roster.rosterId === 'roster-b').rosterLabel, 'NUSC · 10B');
const samMatchRecords = getPlayerSeasonMatchRecords(season, statsRostersForSeason, 'identity-sam');
assert.deepEqual(
  JSON.parse(JSON.stringify(samMatchRecords.map(({ roster, match }) => `${roster.id}:${match.id}`))),
  ['roster-a:in-range-start', 'roster-a:in-range-end', 'roster-b:second-team-match', 'roster-other-club:other-club-match'],
  'player match records include only inclusive selected-season dates from rosters containing that player identity',
);
const linkedIdMatch = samMatchRecords.find(({ match }) => match.id === 'in-range-end');
assert.equal(linkedIdMatch.roster.teamId, 'team-girls',
  'a linked player ID in an event does not move the match away from its owning team');
assert.deepEqual(
  JSON.parse(JSON.stringify([...linkedIdMatch.playerIds].sort())),
  [seasonPlayer.id, seasonPlayerCopy.id].sort(),
  'player match rows can resolve event and lineup IDs from any roster linked to the same identity',
);
assert.deepEqual(
  JSON.parse(JSON.stringify(getSeasonMatchRecords(season, [statsRosterA, statsRosterB])
    .map(({ roster, match }) => `${roster.id}:${match.id}`))),
  ['roster-a:in-range-start', 'roster-a:in-range-end', 'roster-b:second-team-match'],
  'club match records stay scoped to the supplied club rosters and selected season',
);
const teamBreakdown = getPlayerSeasonGroupStats(seasonStats, statsRostersForSeason, 'team');
assert.deepEqual(
  JSON.parse(JSON.stringify(teamBreakdown.map(({ groupId, stats }) => [groupId, stats.goals]))),
  [['team-girls', 2], ['team-blue', 1], ['team-south', 1]],
  'team rows contain only matches recorded for that team',
);
const clubBreakdown = getPlayerSeasonGroupStats(seasonStats, statsRostersForSeason, 'club');
assert.deepEqual(
  JSON.parse(JSON.stringify(clubBreakdown.map(({ groupId, stats }) => [groupId, stats.goals]))),
  [['club-north', 3], ['club-south', 1]],
  'club totals include only their teams and equal the sum of the team rows',
);
assert.equal(
  teamBreakdown.filter((group) => ['team-girls', 'team-blue'].includes(group.groupId))
    .reduce((sum, group) => sum + group.stats.goals, 0),
  clubBreakdown.find((group) => group.groupId === 'club-north').stats.goals,
  'the club total equals the sum of its teams for additive statistics',
);
const alexStats = seasonStats.find((player) => player.identityId === 'identity-assistant');
assert.equal(alexStats.totals.assists, 1);
assert.equal(alexStats.totals.goodPassesMade, 1);
const namelessAssisterStats = getPlayerSeasonStats(season, [{
  ...statsRosterA,
  players: [seasonPlayer, seasonAssistant],
  matches: [{
    id: 'nameless-assister-match',
    date: '2026-10-15',
    goals: [{
      scorerPlayerId: seasonPlayer.id,
      scorerName: 'Sam',
      assisterPlayerId: seasonAssistant.id,
      assisterName: null,
    }],
    actions: [],
  }],
}]);
assert.equal(
  namelessAssisterStats.find((player) => player.identityId === 'identity-assistant').totals.assists,
  1,
  'a valid assister player ID counts even when the optional display name is missing',
);
const emptySeasonPlayer = getPlayerSeasonStats(season, [{
  ...statsRosterA,
  players: [seasonPlayer],
  matches: [],
}]).find((player) => player.identityId === 'identity-sam');
assert.ok(emptySeasonPlayer);
assert.ok(Object.values(emptySeasonPlayer.totals).every((value) => value === 0),
  'a player with no recorded stats has explicit zero totals');
const shotAccuracyMatch = {
  id: 'shot-accuracy-match',
  date: '2026-10-15',
  goals: [{
    id: 'goal-shot',
    scorerPlayerId: seasonPlayer.id,
    scorerName: 'Sam',
    recordedAt: '2026-10-15T12:00:00.000Z',
  }],
  actions: [
    { type: 'shot', playerId: seasonPlayer.id, onTarget: true, recordedAt: '2026-10-15T12:00:00.000Z' },
    { type: 'shot', playerId: seasonPlayer.id, onTarget: true, recordedAt: '2026-10-15T12:01:00.000Z' },
    { type: 'shot', playerId: seasonPlayer.id, onTarget: false, recordedAt: '2026-10-15T12:02:00.000Z' },
    { type: 'shot', playerId: seasonPlayer.id, onTarget: null, recordedAt: '2026-10-15T12:03:00.000Z' },
    { type: 'good-save', playerId: seasonAssistant.id, recordedAt: '2026-10-15T12:01:00.000Z' },
  ],
};
const shotCounts = getMatchShotStatsByPlayer(shotAccuracyMatch);
assert.equal(shotCounts.get(seasonPlayer.id).shots, 4, 'a goal and same-time shot action count as one attempt');
assert.equal(shotCounts.get(seasonPlayer.id).shotsOnTarget, 2, 'goal and explicit on-target outcome count as on target');
assert.equal(shotCounts.has(seasonAssistant.id), false, 'a paired keeper save does not create an extra shooting attempt');
const accuracySeasonStats = getPlayerSeasonStats(season, [{
  id: 'accuracy-roster',
  clubName: 'North United',
  clubAbbreviation: 'NUSC',
  teamName: 'U10 Girls',
  teamAbbreviation: '10G',
  rosterName: '10G · Fall 2026',
  players: [seasonPlayer, seasonAssistant],
  matches: [shotAccuracyMatch],
}]);
const samAccuracyStats = accuracySeasonStats.find((player) => player.identityId === 'identity-sam');
assert.equal(samAccuracyStats.totals.shots, 4);
assert.equal(samAccuracyStats.totals.shotsOnTarget, 2);
assert.equal(samAccuracyStats.totals.shotsOnTarget / samAccuracyStats.totals.shots, 0.5,
  'accuracy is based on on-target attempts divided by all recorded attempts');
assert.equal(getPlayerStatMetricValue(samAccuracyStats.totals, 'shootingAccuracy'), 50);
assert.equal(getPlayerStatMetricValue(samAccuracyStats.totals, 'goalConversion'), 25,
  'goal conversion uses goals divided by all shots');
assert.equal(getPlayerStatMetricValue(samAccuracyStats.totals, 'goalsPerShotOnTarget'), 50,
  'goals per shot on target uses goals divided by on-target shots');
assert.equal(getPlayerStatMetricAttempts(samAccuracyStats.totals, 'goalConversion'), 4,
  'goal conversion uses total shots as its denominator');
const comparisonTimestamp = '2026-10-15T12:00:00.000Z';
const ourSaveTimestamp = '2026-10-15T12:02:00.000Z';
const opponentSaveTimestamp = '2026-10-15T12:03:00.000Z';
const comparisonStats = getMatchTeamStats({
  goals: [{ recordedAt: comparisonTimestamp }],
  actions: [
    { type: 'shot', onTarget: true, recordedAt: comparisonTimestamp },
    { type: 'shot', onTarget: false, recordedAt: '2026-10-15T12:01:00.000Z' },
    { type: 'shot', onTarget: true, recordedAt: opponentSaveTimestamp },
    { type: 'good-save', recordedAt: ourSaveTimestamp },
    { type: 'good-tackle' },
    { type: 'foul' },
    { type: 'interception' },
    { type: 'card', card: 'yellow' },
    { type: 'card', card: 'red' },
  ],
  opponentEvents: [
    { type: 'goal', recordedAt: comparisonTimestamp },
    { type: 'shot', onTarget: true, recordedAt: comparisonTimestamp },
    { type: 'shot', onTarget: false, recordedAt: '2026-10-15T12:01:00.000Z' },
    { type: 'shot', onTarget: true, recordedAt: ourSaveTimestamp },
    { type: 'good-save', recordedAt: opponentSaveTimestamp },
    { type: 'good-tackle' },
    { type: 'foul' },
    { type: 'interception' },
    { type: 'card', card: 'yellow' },
  ],
});
assert.deepEqual(
  JSON.parse(JSON.stringify(comparisonStats)),
  {
    us: { goals: 1, shots: 3, shotsOnTarget: 2, saves: 1, tackles: 1, fouls: 1, interceptions: 1, turnoversLost: 0, yellowCards: 1, redCards: 1 },
    them: { goals: 1, shots: 3, shotsOnTarget: 2, saves: 1, tackles: 1, fouls: 1, interceptions: 1, yellowCards: 1, redCards: 0 },
  },
  'the match comparison pairs goal and save outcomes with their same-time shots and reports both teams consistently',
);
const standaloneGoalMatch = {
  goals: [{
    id: 'goal-without-shot-action',
    scorerPlayerId: seasonPlayer.id,
    scorerName: 'Sam',
    recordedAt: comparisonTimestamp,
  }],
  actions: [],
  opponentEvents: [],
};
assert.deepEqual(
  JSON.parse(JSON.stringify(getMatchTeamStats(standaloneGoalMatch).us)),
  {
    goals: 1, shots: 1, shotsOnTarget: 1, saves: 0, tackles: 0, fouls: 0,
    interceptions: 0, turnoversLost: 0, yellowCards: 0, redCards: 0,
  },
  'a goal counts as one on-target shot even when no separate shot action is stored',
);
assert.deepEqual(
  JSON.parse(JSON.stringify([...getMatchShotStatsByPlayer(standaloneGoalMatch).values()])),
  [{ shots: 1, shotsOnTarget: 1 }],
  'the scorer receives the goal shot in player stats without a duplicate shot action',
);
const standaloneSavesMatch = {
  goals: [],
  actions: [{ id: 'legacy-us-save', type: 'good-save', playerId: seasonPlayer.id, recordedAt: ourSaveTimestamp }],
  opponentEvents: [{ id: 'legacy-them-save', type: 'good-save', recordedAt: opponentSaveTimestamp }],
};
const standaloneSaveTeamStats = getMatchTeamStats(standaloneSavesMatch);
assert.equal(standaloneSaveTeamStats.us.shots, 1,
  'a saved opponent attempt still counts if an older record lacks its paired shot event');
assert.equal(standaloneSaveTeamStats.them.shots, 1,
  'an opponent save still implies one on-target team shot if an older record lacks the shot event');
const firstKeeper = { ...createPlayer('keeper-one'), nickname: 'Keeper One' };
const secondKeeper = { ...createPlayer('keeper-two'), nickname: 'Keeper Two' };
const goalsAgainstMatch = {
  id: 'goals-against-match',
  date: '2026-10-12',
  goals: [],
  actions: [{
    id: 'keeper-save',
    type: 'good-save',
    playerId: firstKeeper.id,
    recordedAt: '2026-10-12T10:15:00.000Z',
  }],
  opponentEvents: [
    { id: 'shot-before-sub', type: 'shot', onTarget: true, minute: 10, recordedAt: '2026-10-12T10:10:00.000Z' },
    { id: 'against-before-sub', type: 'goal', minute: 10, recordedAt: '2026-10-12T10:10:00.000Z' },
    { id: 'saved-shot-before-sub', type: 'shot', onTarget: true, minute: 15, recordedAt: '2026-10-12T10:15:00.000Z' },
    { id: 'shot-after-sub', type: 'shot', onTarget: true, minute: 30, recordedAt: '2026-10-12T10:30:00.000Z' },
    { id: 'against-after-sub', type: 'goal', minute: 30, recordedAt: '2026-10-12T10:30:00.000Z' },
    { id: 'off-target', type: 'shot', onTarget: false, minute: 35, recordedAt: '2026-10-12T10:35:00.000Z' },
  ],
  startingLineup: [{
    playerId: firstKeeper.id, playerName: firstKeeper.nickname, slotId: 'gk', positionCode: 'GK',
  }],
  startingFormationId: '4-3-3',
  substitutions: [{
    id: 'keeper-sub',
    playerOffId: firstKeeper.id,
    playerOffName: firstKeeper.nickname,
    playerOnId: secondKeeper.id,
    playerOnName: secondKeeper.nickname,
    slotId: 'gk',
    minute: 20,
    recordedAt: '2026-10-12T10:20:00.000Z',
    elapsedSeconds: 1200,
  }],
  lineupChanges: [],
  elapsedSeconds: 2400,
  clockStartedAt: null,
  status: 'ended',
};
assert.equal(JSON.stringify([...getMatchGoalsConcededByPlayer(goalsAgainstMatch)]), JSON.stringify([
  [firstKeeper.id, 1],
  [secondKeeper.id, 1],
]), 'each opponent goal is assigned to the goalkeeper on the field at its recorded time');
const goalkeeperMatchStats = getMatchGoalkeepingStats(goalsAgainstMatch);
assert.deepEqual(
  JSON.parse(JSON.stringify([...goalkeeperMatchStats])),
  [
    [firstKeeper.id, { shotsFaced: 2, saves: 1, goalsConceded: 1 }],
    [secondKeeper.id, { shotsFaced: 1, saves: 0, goalsConceded: 1 }],
  ],
  'goalie reports count on-target shots once and use the keeper from each event time',
);
const legacySaveKeeperStats = getMatchGoalkeepingStats({
  ...goalsAgainstMatch,
  actions: [{
    id: 'legacy-save-without-shot',
    type: 'good-save',
    playerId: firstKeeper.id,
    recordedAt: '2026-10-12T10:40:00.000Z',
  }],
  opponentEvents: [],
});
assert.deepEqual(
  JSON.parse(JSON.stringify([...legacySaveKeeperStats])),
  [[firstKeeper.id, { shotsFaced: 1, saves: 1, goalsConceded: 0 }]],
  'keeper stats infer the on-target attempt for older saves missing a paired shot event',
);
const sameSecondGoalkeepingMatch = {
  ...goalsAgainstMatch,
  actions: [{
    id: 'same-second-save',
    type: 'good-save',
    playerId: firstKeeper.id,
    recordedAt: '2026-10-12T10:11:00.000Z',
  }],
  opponentEvents: [
    { id: 'same-second-shot-one', type: 'shot', onTarget: true, minute: 10, recordedAt: '2026-10-12T10:10:00.000Z' },
    { id: 'same-second-goal-one', type: 'goal', minute: 10, recordedAt: '2026-10-12T10:10:00.000Z' },
    { id: 'same-second-shot-two', type: 'shot', onTarget: true, minute: 10, recordedAt: '2026-10-12T10:10:00.000Z' },
    { id: 'same-second-goal-two', type: 'goal', minute: 10, recordedAt: '2026-10-12T10:10:00.000Z' },
    { id: 'same-second-shot-three', type: 'shot', onTarget: true, minute: 10, recordedAt: '2026-10-12T10:10:00.000Z' },
    { id: 'after-sub-shot', type: 'shot', onTarget: true, minute: 30, recordedAt: '2026-10-12T10:30:00.000Z' },
    { id: 'after-sub-goal', type: 'goal', minute: 30, recordedAt: '2026-10-12T10:30:00.000Z' },
  ],
};
const sameSecondKeeperEvents = getMatchGoalkeepingEvents(sameSecondGoalkeepingMatch)
  .filter((event) => event.recordedAt === '2026-10-12T10:10:00.000Z');
assert.deepEqual(
  Array.from(sameSecondKeeperEvents, (event) => event.type).sort(),
  ['goal', 'goal', 'shot'],
  'two goals pair with only two of three on-target shots sharing their timestamp',
);
const sameSecondKeeperStats = getMatchGoalkeepingStats(sameSecondGoalkeepingMatch);
assert.deepEqual(
  JSON.parse(JSON.stringify([...sameSecondKeeperStats])),
  [
    [firstKeeper.id, { shotsFaced: 4, saves: 1, goalsConceded: 2 }],
    [secondKeeper.id, { shotsFaced: 1, saves: 0, goalsConceded: 1 }],
  ],
  'same-second goals and shots stay paired, unpaired saves imply an attempt, and later attempts follow the substitution',
);
const missingKeeperMatch = {
  ...goalsAgainstMatch,
  startingLineup: [],
  substitutions: [],
  opponentEvents: [
    { id: 'unassigned-shot', type: 'shot', onTarget: true, minute: 1, recordedAt: '2026-10-12T10:01:00.000Z' },
    { id: 'unassigned-goal', type: 'goal', minute: 1, recordedAt: '2026-10-12T10:01:00.000Z' },
  ],
  actions: [{ id: 'unassigned-save', type: 'good-save', playerId: null, playerName: 'Unknown keeper', recordedAt: '2026-10-12T10:02:00.000Z' }],
};
assert.deepEqual(
  JSON.parse(JSON.stringify([...getMatchGoalkeepingStats(missingKeeperMatch)])),
  [[null, { shotsFaced: 2, saves: 1, goalsConceded: 1 }]],
  'recorded shots, inferred attempts for unpaired saves, and concessions remain explicitly unassigned without a keeper lineup',
);
const correctedKeeperMatch = setMatchGoalkeeperAttribution(
  setMatchGoalkeeperAttribution(missingKeeperMatch, 'opponent', 'unassigned-goal', secondKeeper.id),
  'action',
  'unassigned-save',
  firstKeeper.id,
);
assert.equal(missingKeeperMatch.opponentEvents[1].goalkeeperPlayerId, undefined,
  'editing a keeper attribution does not mutate the saved source match');
assert.deepEqual(
  JSON.parse(JSON.stringify([...getMatchGoalkeepingStats(correctedKeeperMatch)])),
  [
    [secondKeeper.id, { shotsFaced: 1, saves: 0, goalsConceded: 1 }],
    [firstKeeper.id, { shotsFaced: 1, saves: 1, goalsConceded: 0 }],
  ],
  'corrected goals and saves move from unassigned totals, and an unpaired save still counts its attempt',
);
assert.equal(getMatchGoalkeepingEvents(correctedKeeperMatch).length, 2,
  'keeper review lists a goal and save once, omitting its paired shot');
assert.ok(getMatchGoalkeepingEvents(correctedKeeperMatch).every((event) => event.goalkeeperPlayerId),
  'corrected keeper events show their selected player');
const correctedPersistedKeeperMatch = normalizeGameDayMatches(JSON.parse(JSON.stringify([correctedKeeperMatch])))[0];
assert.equal(correctedPersistedKeeperMatch.opponentEvents[1].recordedAt, missingKeeperMatch.opponentEvents[1].recordedAt,
  'correcting a goal leaves its timestamp unchanged');
assert.equal(correctedPersistedKeeperMatch.actions[0].recordedAt, missingKeeperMatch.actions[0].recordedAt,
  'correcting a save leaves its timestamp unchanged');
assert.equal(correctedPersistedKeeperMatch.startingLineup.length, missingKeeperMatch.startingLineup.length,
  'correcting an event does not add or rewrite lineup history');
const leftUnassignedMatch = setMatchGoalkeeperAttribution(correctedKeeperMatch, 'opponent', 'unassigned-goal', null);
assert.equal(getMatchGoalkeepingStats(leftUnassignedMatch).get(null).goalsConceded, 1,
  'coaches can explicitly leave a goal unassigned even if a lineup later identifies a keeper');
const explicitlyUnassignedKeeperMatch = setMatchGoalkeeperAttribution(
  goalsAgainstMatch,
  'opponent',
  'against-before-sub',
  null,
);
assert.equal(getMatchGoalkeepingStats(explicitlyUnassignedKeeperMatch).get(null).goalsConceded, 1,
  'an explicit unassigned choice overrides the keeper inferred from the saved lineup');
const correctedKeeperSeasonStats = getPlayerSeasonStats(season, [{
  id: 'corrected-goalkeeper-roster',
  clubName: 'Club',
  clubAbbreviation: 'CLB',
  teamName: 'U10 Blue',
  teamAbbreviation: '10B',
  rosterName: '10B · Fall 2026',
  players: [firstKeeper, secondKeeper],
  matches: [correctedKeeperMatch],
}]);
assert.equal(correctedKeeperSeasonStats.find((player) => player.identityId === secondKeeper.id).totals.goalsConceded, 1,
  'corrected match events update the selected keeper’s season goals-conceded total');
assert.equal(correctedKeeperSeasonStats.find((player) => player.identityId === firstKeeper.id).totals.saves, 1,
  'corrected match saves update the selected keeper’s season saves total');
const goalkeeperSeasonStats = getPlayerSeasonStats(season, [{
  id: 'goalkeeper-roster',
  clubName: 'Club',
  clubAbbreviation: 'CLB',
  teamName: 'U10 Blue',
  teamAbbreviation: '10B',
  rosterName: '10B · Fall 2026',
  players: [firstKeeper, secondKeeper],
  matches: [goalsAgainstMatch],
}]);
assert.equal(goalkeeperSeasonStats.find((player) => player.identityId === firstKeeper.id).totals.goalsConceded, 1);
assert.equal(goalkeeperSeasonStats.find((player) => player.identityId === secondKeeper.id).totals.goalsConceded, 1);
assert.equal(goalkeeperSeasonStats.find((player) => player.identityId === firstKeeper.id).totals.shotsFaced, 2);
assert.equal(goalkeeperSeasonStats.find((player) => player.identityId === firstKeeper.id).totals.saves, 1);
assert.equal(
  getPlayerStatMetricValue(
    goalkeeperSeasonStats.find((player) => player.identityId === firstKeeper.id).totals,
    'savePercentage',
  ),
  50,
  'save percentage uses saves divided by shots on target against',
);
const sameSecondGoalkeeperSeasonStats = getPlayerSeasonStats(season, [{
  id: 'same-second-goalkeeper-roster',
  clubName: 'Club',
  clubAbbreviation: 'CLB',
  teamName: 'U10 Blue',
  teamAbbreviation: '10B',
  rosterName: '10B · Fall 2026',
  players: [firstKeeper, secondKeeper],
  matches: [sameSecondGoalkeepingMatch],
}]);
const sameSecondFirstKeeperStats = sameSecondGoalkeeperSeasonStats
  .find((player) => player.identityId === firstKeeper.id).totals;
const sameSecondSecondKeeperStats = sameSecondGoalkeeperSeasonStats
  .find((player) => player.identityId === secondKeeper.id).totals;
assert.equal(sameSecondFirstKeeperStats.shotsFaced, 4);
assert.equal(sameSecondFirstKeeperStats.goalsConceded, 2);
assert.equal(
  Math.abs(getPlayerStatMetricValue(sameSecondFirstKeeperStats, 'savePercentage') - 25) < 1e-10,
  true,
  'same-second goals stay paired and an older unpaired save contributes a faced shot to save percentage',
);
assert.equal(
  getPlayerStatMetricValue(sameSecondSecondKeeperStats, 'savePercentage'),
  0,
  'a later goal is reflected in the incoming keeper’s save percentage',
);
const minuteStatsPlayers = [
  { ...createPlayer('starter-a'), nickname: 'Starter A' },
  { ...createPlayer('starter-b'), nickname: 'Starter B' },
  { ...createPlayer('sub-c'), nickname: 'Sub C' },
  { ...createPlayer('sub-d'), nickname: 'Sub D' },
];
const minuteSeasonStats = getPlayerSeasonStats(season, [{
  id: 'minutes-roster',
  clubName: 'North United',
  clubAbbreviation: 'NUSC',
  teamName: 'U10 Girls',
  teamAbbreviation: '10G',
  rosterName: '10G · Fall 2026',
  players: minuteStatsPlayers,
  matches: [minutesMatch],
}]);
assert.equal(minuteSeasonStats.find((player) => player.identityId === 'starter-a').totals.minutesPlayed, 40,
  'season totals use the same intervals for a starter who returns to the field');
assert.equal(minuteSeasonStats.find((player) => player.identityId === 'sub-c').totals.minutesPlayed, 50,
  'season totals include both intervals for a substitute who re-enters');
const identityOptions = getSeasonPlayerIdentityOptions(statsRostersForSeason);
assert.equal(identityOptions.filter((option) => option.identityId === 'identity-sam').length, 1);
assert.equal(identityOptions.find((option) => option.identityId === 'identity-sam').rosterLabels.length, 3);
const laterSeason = {
  id: 'spring-2027',
  name: 'Spring 2027',
  startDate: '2027-01-01',
  endDate: '2027-05-31',
};
const statsRosterC = {
  id: 'roster-c',
  seasonId: laterSeason.id,
  players: [seasonPlayerCopy],
};
const playerStatsMemberships = [
  { id: 'roster-a', seasonId: season.id, players: statsRosterA.players },
  { id: 'roster-b', seasonId: season.id, players: statsRosterB.players },
  statsRosterC,
];
assert.equal(
  getPlayerStatsSeasonId(seasonPlayer, 'roster-a', playerStatsMemberships, [season, laterSeason]),
  season.id,
  'the roster currently being viewed is preferred when it has a dated season',
);
assert.equal(
  getPlayerStatsSeasonId(seasonPlayer, null, playerStatsMemberships, [season, laterSeason]),
  laterSeason.id,
  'without an active roster, the most recent dated season containing the player is preferred',
);
assert.equal(
  getPlayerStatsSeasonId(seasonPlayer, null, playerStatsMemberships, [{ ...season, startDate: '', endDate: '' }]),
  null,
  'no shortcut is shown until a roster has a dated season',
);
console.log('PASS: per-season player stats, inclusive date filtering, per-roster columns, and shared player identities.');

const exportedOpponent = {
  id: 'opponent-a',
  name: 'Northland United',
  abbreviation: 'NUSC',
  venueAddress: 'Northland Field',
  mapsUrl: mapLink,
};
const matchWithOpponent = {
  ...normalizedMatches[0],
  opponentId: exportedOpponent.id,
  location: exportedOpponent.venueAddress,
  locationMapsUrl: exportedOpponent.mapsUrl,
};
const eventRichMatchWithOpponent = {
  ...eventRichMatch,
  opponentId: exportedOpponent.id,
  location: exportedOpponent.venueAddress,
  locationMapsUrl: exportedOpponent.mapsUrl,
  teamSide: 'away',
  kitChoice: 'numbered-4',
};
const gamesExport = parseGamesTransferFile(createGamesTransferFile(
  { id: 'roster-a', name: 'AYSO · U10 Blue · Fall 2026', season: 'Fall 2026', players: [] },
  [matchWithOpponent],
  8,
  [exportedOpponent],
));
assert.equal(gamesExport.matches.length, 1);
assert.equal(gamesExport.matches[0].id, 'match-a');
assert.equal(gamesExport.matches[0].gameNumber, 1);
assert.equal(gamesExport.nextGameNumber, 8, 'games exports preserve the next stable number after deletions');
assert.equal(gamesExport.matches[0].goals[0].notes, 'Low into the corner');
assert.equal(gamesExport.matches[0].opponentId, exportedOpponent.id);
assert.equal(gamesExport.matches[0].locationMapsUrl, mapLink);
assert.equal(gamesExport.opponents[0].name, exportedOpponent.name);
assert.throws(() => parseGamesTransferFile('{"format":"pitch-control-games","version":999,"matches":[]}'));
const mappedImportedMatch = mapImportedMatchPlayers(
  [normalizedMatches[0]],
  [
    { id: 'removed-player', identityId: 'identity-sam' },
    { id: 'passer-id', identityId: 'identity-alex' },
    { id: 'receiver-id', identityId: 'identity-bailey' },
  ],
  [
    { id: 'local-sam', identityId: 'identity-sam' },
    { id: 'local-alex', identityId: 'identity-alex' },
    { id: 'local-bailey', identityId: 'identity-bailey' },
  ],
);
assert.equal(mappedImportedMatch.matches[0].goals[0].scorerPlayerId, 'local-sam');
assert.equal(mappedImportedMatch.unmatchedPlayerIds.length, 0);
const eventGamesExport = parseGamesTransferFile(createGamesTransferFile(
  {
    id: 'roster-source',
    name: 'Source roster',
    season: 'Fall 2026',
    players: [],
  },
  [eventRichMatch],
  4,
));
const eventRoundTrip = normalizeGameDayMatches(JSON.parse(JSON.stringify(eventGamesExport.matches)))[0];
assert.equal(eventRoundTrip.actions[0].cardRecipientType, 'coach', 'coach card assignments survive match export/import');
assert.equal(eventRoundTrip.opponentEvents[2].cardRecipientType, 'assistant-coach', 'assistant-coach opponent cards survive match export/import');
assert.equal(eventRoundTrip.actions[4].infractionType, 'goalkeeper-back-pass', 'legacy team foul IDs migrate during match export/import');
assert.equal(eventRoundTrip.actions[4].notes, 'Keeper handled a back-pass');
assert.equal(eventRoundTrip.opponentEvents[1].goalkeeperPlayerId, 'keeper-a', 'match transfers preserve opponent keeper corrections');
assert.equal(eventRoundTrip.opponentEvents[4].turnoverLostPlayerId, 'player-a',
  'match transfers preserve turnover player references');
assert.equal(eventRoundTrip.opponentEvents[4].turnoverLostPlayerName, 'A');
assert.equal(eventRoundTrip.actions[1].goalkeeperPlayerId, 'keeper-b', 'match transfers preserve corrected save attribution');
assert.equal(eventRoundTrip.opponentEvents[5].infractionType, 'other', 'opponent foul details survive match export/import');
assert.equal(eventRoundTrip.opponentEvents[5].notes, 'Repeated dissent');
assert.equal(eventRoundTrip.substitutions[0].playerOnId, 'player-c', 'substitution history survives match export/import');
assert.equal(eventRoundTrip.substitutionPlans[0].playerOffId, 'player-a', 'planned substitutions survive match export/import');
assert.equal(eventRoundTrip.substitutionPlans[0].minute, 55, 'planned substitution timing survives match export/import');
assert.equal(eventRoundTrip.lineupEditPlans[0].edits[1].playerBId, 'player-d',
  'queued mixed lineup changes survive match export/import');
assert.ok(eventRoundTrip.lineupEditPlans[0].edits.every((edit) => edit.id && edit.appliedAt === null),
  'individual approval state survives match export/import');
const partiallyApprovedMatch = {
  ...eventRichMatch,
  lineupEditPlans: eventRichMatch.lineupEditPlans.map((batch) => ({
    ...batch,
    edits: batch.edits.map((edit, index) => ({
      ...edit,
      appliedAt: index === 0 ? '2026-10-10T12:46:00.000Z' : null,
    })),
  })),
};
const partiallyApprovedExport = parseGamesTransferFile(createGamesTransferFile(
  { id: 'roster-source', name: 'Source roster', season: 'Fall 2026', players: [] },
  [partiallyApprovedMatch],
  4,
));
const partiallyApprovedRoundTrip = normalizeGameDayMatches(
  JSON.parse(JSON.stringify(partiallyApprovedExport.matches)),
)[0];
assert.equal(partiallyApprovedRoundTrip.lineupEditPlans[0].edits[0].appliedAt,
  '2026-10-10T12:46:00.000Z', 'partial approval timestamps survive match export/import');
assert.equal(partiallyApprovedRoundTrip.lineupEditPlans[0].edits[1].appliedAt, null,
  'pending sibling edits stay pending through match export/import');
assert.equal(eventRoundTrip.lineupPlans[0].players[0].playerId, 'player-c', 'timed plans survive match export/import');
assert.equal(eventRoundTrip.lineupChanges[0].players[0].playerId, 'player-b', 'applied lineups survive match export/import');
assert.throws(() => {
  const invalidExport = JSON.parse(createGamesTransferFile(
    { id: 'roster-source', name: 'Source roster', season: 'Fall 2026', players: [] },
    [eventRichMatch],
  ));
  invalidExport.matches[0].opponentEvents.push({ id: 'invalid-event', type: 'not-an-event', minute: 10 });
  parseGamesTransferFile(JSON.stringify(invalidExport));
}, /invalid match data/, 'imports reject files that would silently discard invalid event or lineup history');
const mappedEventMatch = mapImportedMatchPlayers(
  [eventRichMatch],
  ['player-a', 'player-b', 'player-c', 'player-d', 'keeper-a', 'keeper-b'].map((id) => ({
    id,
    identityId: `identity-${id}`,
  })),
  ['player-a', 'player-b', 'player-c', 'player-d', 'keeper-a', 'keeper-b'].map((id) => ({
    id: `local-${id}`,
    identityId: `identity-${id}`,
  })),
);
const remappedMatch = mappedEventMatch.matches[0];
assert.equal(remappedMatch.startingLineup[0].playerId, 'local-player-a', 'starting lineup IDs map to matching destination players');
assert.equal(remappedMatch.absentPlayerIds[0], 'local-player-d', 'match absences map to matching destination players');
assert.equal(remappedMatch.substitutions[0].playerOffId, 'local-player-a', 'substitution outgoing players map to destination IDs');
assert.equal(remappedMatch.substitutions[0].playerOnId, 'local-player-c', 'substitution incoming players map to destination IDs');
assert.equal(remappedMatch.substitutionPlans[0].playerOffId, 'local-player-a', 'planned outgoing players map to destination IDs');
assert.equal(remappedMatch.substitutionPlans[0].playerOnId, 'local-player-c', 'planned incoming players map to destination IDs');
assert.equal(remappedMatch.lineupEditPlans[0].edits[0].playerOffId, 'local-player-a',
  'queued substitution players map to destination IDs');
assert.equal(remappedMatch.lineupEditPlans[0].edits[1].playerBId, 'local-player-d',
  'queued position-swap players map to destination IDs');
assert.equal(remappedMatch.lineupPlans[0].players[0].playerId, 'local-player-c', 'planned lineup player IDs map to destination players');
assert.equal(remappedMatch.lineupChanges[0].players[0].playerId, 'local-player-b', 'applied lineup player IDs map to destination players');
assert.equal(mappedEventMatch.unmatchedPlayerIds.length, 0, 'all player references in match history are included in identity mapping');
assert.equal(remappedMatch.opponentEvents[1].goalkeeperPlayerId, 'local-keeper-a',
  'opponent keeper corrections map to the destination roster player');
assert.equal(remappedMatch.opponentEvents[4].turnoverLostPlayerId, 'local-player-a',
  'turnover player references map to the matching destination roster player');
assert.equal(remappedMatch.actions[1].goalkeeperPlayerId, 'local-keeper-b',
  'save keeper corrections map to the destination roster player');
const seasonsExport = parseSeasonsTransferFile(createSeasonsTransferFile({
  clubs: [{
    id: 'club-a',
    name: 'Northland Soccer',
    abbreviation: 'NTH',
    affiliation: 'State Youth Soccer',
    contactName: 'Jordan Coach',
    contactPhone: '1 (555) 010-2026',
    contactEmail: 'jordan@example.org',
  }],
  teams: [{
    id: 'team-a',
    clubId: 'club-a',
    name: 'Northland U14',
    abbreviation: 'N14',
    includeRatings: true,
    coachName: 'Riley Coach',
    coachPhone: '555-010-3030',
    coachEmail: 'riley@example.org',
    homeVenueAddress: 'Northland Home Field',
    homeVenueMapsUrl: mapLink,
  }],
  seasons: [season],
  rosters: [{ ...statsRosterA, kit: expandedKit, matches: [eventRichMatchWithOpponent] }],
  opponents: [exportedOpponent],
}));
assert.equal(seasonsExport.rosters.length, 1);
assert.equal(seasonsExport.clubs[0].affiliation, 'State Youth Soccer',
  'season archives include club affiliations');
assert.equal(seasonsExport.clubs[0].contactName, 'Jordan Coach',
  'season archives include the club contact name');
assert.equal(seasonsExport.clubs[0].contactPhone, '1 (555) 010-2026',
  'season archives include the formatted club contact phone');
assert.equal(seasonsExport.clubs[0].contactEmail, 'jordan@example.org',
  'season archives include the club contact email');
assert.equal(seasonsExport.opponents[0].mapsUrl, mapLink, 'season archives include saved opponents and their Maps links');
assert.equal(seasonsExport.teams[0].homeVenueAddress, 'Northland Home Field', 'season archives include the team home venue');
assert.equal(seasonsExport.teams[0].coachName, 'Riley Coach', 'season archives include the team coach name');
assert.equal(seasonsExport.teams[0].coachPhone, '555-010-3030', 'season archives include the team coach phone');
assert.equal(seasonsExport.teams[0].coachEmail, 'riley@example.org', 'season archives include the team coach email');
assert.equal(normalizeKit(seasonsExport.rosters[0].kit).numberedFieldKits[0], '#556677',
  'season archives retain expanded kit colors and kit limits');
const archivedRosterMatch = normalizeGameDayMatches(
  JSON.parse(JSON.stringify(seasonsExport.rosters[0].matches)),
)[0];
assert.equal(archivedRosterMatch.actions[0].cardRecipientType, 'coach', 'season archive export/import preserves coach cards');
assert.equal(archivedRosterMatch.substitutions[0].playerOnId, 'player-c', 'season archive export/import preserves substitutions');
assert.equal(archivedRosterMatch.opponentId, exportedOpponent.id, 'season archives preserve match-to-opponent links');
assert.equal(archivedRosterMatch.location, exportedOpponent.venueAddress, 'season archives preserve match venue snapshots');
assert.equal(archivedRosterMatch.locationMapsUrl, mapLink, 'season archives preserve match Maps links');
const backupExport = parseBackupTransferFile(createBackupTransferFile({
  savedTeams: [statsRosterA],
  nextGameNumber: 8,
}));
assert.equal(backupExport.data.savedTeams.length, 1);
assert.equal(backupExport.data.nextGameNumber, 8, 'full backups retain the game number sequence');
const redactedBackup = JSON.parse(createRedactedBackupTransferFile({
  savedTeams: [{
    players: [{ firstName: 'Youth', lastName: 'Player', nickname: 'Ace' }],
    matches: [{ actions: [{ playerName: 'Youth Player', notes: 'Name in free text' }] }],
  }],
  teams: [{ coachName: 'Coach', coachPhone: '555-010-1234', coachEmail: 'coach@example.org' }],
})).data;
assert.equal(redactedBackup.savedTeams[0].players[0].firstName, '');
assert.equal(redactedBackup.savedTeams[0].players[0].nickname, '');
assert.equal(redactedBackup.savedTeams[0].matches[0].actions[0].playerName, '');
assert.equal(redactedBackup.savedTeams[0].matches[0].actions[0].notes, '');
assert.equal(redactedBackup.teams[0].coachEmail, '');
const completeBackup = parseBackupTransferFile(createBackupTransferFile({
  practiceSessions: [{ id: 'practice-root-backup', title: 'Root practice snapshot' }],
  showMinuteSubstitutionPlanning: true,
  wearableSyncPaused: true,
  clubs: [{
    id: 'club-a',
    name: 'Northland Soccer',
    abbreviation: 'NTH',
    affiliation: 'State Youth Soccer',
    contactName: 'Jordan Coach',
    contactPhone: '555-010-2026',
    contactEmail: 'jordan@example.org',
  }],
  savedTeams: [{ ...statsRosterA, kit: { ...expandedKit, customColors: ['#123abc'] }, matches: [eventRichMatchWithOpponent] }],
  matches: [eventRichMatchWithOpponent],
  opponents: [exportedOpponent],
  teams: [{
    id: 'team-a',
    clubId: 'club-a',
    name: 'Northland U14',
    abbreviation: 'N14',
    includeRatings: true,
    coachName: 'Riley Coach',
    coachPhone: '555-010-3030',
    coachEmail: 'riley@example.org',
    homeVenueAddress: 'Northland Home Field',
    homeVenueMapsUrl: mapLink,
  }],
}));
assert.equal(normalizeKit(completeBackup.data.savedTeams[0].kit).away, '#223344', 'backup export retains each team kit');
assert.equal(normalizeKit(completeBackup.data.savedTeams[0].kit).fieldKitCount, 5, 'backup export retains the field-kit limit');
assert.equal(normalizeKit(completeBackup.data.savedTeams[0].kit).numberedFieldKits[0], '#556677', 'backup export retains numbered kit colors');
assert.equal(normalizeKit(completeBackup.data.savedTeams[0].kit).customColors.includes('#123abc'), true, 'backup export retains team-linked custom kit colors');
assert.equal(completeBackup.data.practiceSessions[0].id, 'practice-root-backup',
  'full backups retain the active practice snapshot');
assert.equal(completeBackup.data.showMinuteSubstitutionPlanning, true,
  'full backups retain the match substitution-planning preference');
assert.equal(completeBackup.data.wearableSyncPaused, true,
  'full backups retain the automatic watch-sync setting');
assert.equal(normalizeOpponents(completeBackup.data.opponents)[0].name, exportedOpponent.name,
  'full backups retain the saved opponent directory');
const restoredClub = normalizeOrganizationData({
  clubs: completeBackup.data.clubs,
  teams: completeBackup.data.teams,
  seasons: [],
}, []).clubs[0];
assert.equal(restoredClub.affiliation, 'State Youth Soccer', 'full backup restore retains club affiliation');
assert.equal(restoredClub.contactName, 'Jordan Coach', 'full backup restore retains the club contact name');
assert.equal(restoredClub.contactPhone, '1 (555) 010-2026', 'full backup restore retains the formatted club contact phone');
assert.equal(restoredClub.contactEmail, 'jordan@example.org', 'full backup restore retains the club contact email');
const restoredTeam = normalizeOrganizationData({
  clubs: completeBackup.data.clubs,
  teams: completeBackup.data.teams,
  seasons: [],
}, []).teams[0];
assert.equal(restoredTeam.coachName, 'Riley Coach', 'full backup restore retains the team coach name');
assert.equal(restoredTeam.coachPhone, '1 (555) 010-3030', 'full backup restore retains the formatted coach phone');
assert.equal(restoredTeam.coachEmail, 'riley@example.org', 'full backup restore retains the team coach email');
assert.equal(normalizeOrganizationData({
  clubs: [{ id: 'club-a', name: 'Northland', abbreviation: 'NTH' }],
  teams: completeBackup.data.teams,
  seasons: [],
}, []).teams[0].homeVenueMapsUrl, mapLink, 'full backups retain the canonical team venue link');
const normalizedClubProfile = normalizeOrganizationData({
  clubs: [{
    id: 'profile-club',
    name: 'Northland',
    abbreviation: 'NTH',
    affiliation: ` ${'A'.repeat(90)} `,
    contactName: ` ${'B'.repeat(70)} `,
    contactPhone: ` ${'1'.repeat(30)} `,
    contactEmail: ` ${'e'.repeat(260)}@example.org `,
  }],
  teams: [],
  seasons: [],
}, []).clubs[0];
assert.equal(normalizedClubProfile.affiliation.length, 80, 'club affiliation values are safely length-limited');
assert.equal(normalizedClubProfile.contactName.length, 60, 'club contact names are safely length-limited');
assert.equal(normalizedClubProfile.contactPhone.length, 24, 'club contact phones are safely length-limited');
assert.equal(normalizedClubProfile.contactEmail.length, 254, 'club contact emails are safely length-limited');
assert.equal(normalizeClubContactEmail(' coach@example.org '), 'coach@example.org',
  'club contact emails are trimmed before saving');
assert.equal(isValidClubContactEmail('coach@example.org'), true,
  'a standard club contact email is valid');
assert.equal(isValidClubContactEmail('coach at example.org'), false,
  'an invalid club contact email is rejected');
assert.equal(formatUsPhoneNumber('5550102026'), '1 (555) 010-2026',
  'ten-digit phone entry is displayed with the U.S. country code and punctuation');
assert.equal(formatUsPhoneNumber('+1 (555) 010-2026'), '1 (555) 010-2026',
  'an entered country code is not duplicated');
assert.equal(formatUsPhoneNumber('5550102'), '1 (555) 010-2',
  'partial phone input keeps the formatting mask while typing');
assert.equal(isValidUsPhoneNumber('1 (555) 010-2026'), true,
  'a formatted ten-digit U.S. phone number is valid');
assert.equal(isValidUsPhoneNumber('1 (555) 010-202'), false,
  'an incomplete phone number is rejected');
const restoredBackupMatch = normalizeGameDayMatches(JSON.parse(JSON.stringify(completeBackup.data.matches)))[0];
const restoredSavedRosterMatch = normalizeGameDayMatches(JSON.parse(JSON.stringify(completeBackup.data.savedTeams[0].matches)))[0];
assert.equal(restoredBackupMatch.actions[0].cardRecipientType, 'coach', 'full backup restore preserves coach cards');
assert.equal(restoredBackupMatch.opponentEvents[2].cardRecipientType, 'assistant-coach', 'full backup restore preserves assistant-coach cards');
assert.equal(restoredBackupMatch.actions[4].infractionType, 'goalkeeper-back-pass', 'full backup restore migrates the team foul choice');
assert.equal(restoredBackupMatch.actions[4].fouledPlayerName, 'Opponent');
assert.equal(restoredBackupMatch.actions[4].restartTakerName, 'B');
assert.equal(restoredBackupMatch.actions[4].notes, 'Keeper handled a back-pass');
assert.equal(restoredBackupMatch.actions[4].recordedAt, '2026-10-10T13:40:00.000Z');
assert.equal(restoredBackupMatch.opponentEvents[5].infractionType, 'other', 'full backup restore preserves the opponent foul choice');
assert.equal(restoredBackupMatch.opponentEvents[5].fouledPlayerName, 'A');
assert.equal(restoredBackupMatch.opponentEvents[5].restartType, 'direct-free-kick');
assert.equal(restoredBackupMatch.opponentEvents[5].restartTakerName, 'B');
assert.equal(restoredBackupMatch.opponentEvents[5].notes, 'Repeated dissent');
assert.equal(restoredBackupMatch.opponentEvents[5].recordedAt, '2026-10-10T13:21:00.000Z');
assert.equal(restoredBackupMatch.opponentEvents[4].turnoverLostPlayerId, 'player-a',
  'full backup restore preserves the player who lost possession');
assert.equal(restoredBackupMatch.substitutions[0].playerOnId, 'player-c', 'full backup restore preserves substitutions');
assert.equal(restoredBackupMatch.substitutionPlans[0].playerOnId, 'player-c', 'full backup restore preserves planned substitutions');
assert.equal(restoredBackupMatch.substitutionPlans[0].minute, 55, 'full backup restore preserves planned substitution timing');
assert.equal(restoredBackupMatch.lineupEditPlans[0].edits.length, 2,
  'full backup restore preserves queued substitutions and position swaps as one batch');
assert.equal(restoredBackupMatch.kitChoice, 'numbered-4', 'full backup restore preserves the selected numbered kit');
assert.equal(restoredBackupMatch.teamSide, 'away', 'full backup restore preserves whether our team is Home or Away');
assert.equal(restoredBackupMatch.locationMapsUrl, mapLink, 'full backups retain match venue links');
assert.equal(restoredBackupMatch.location, exportedOpponent.venueAddress, 'full backups retain match venue snapshots');
assert.equal(restoredSavedRosterMatch.lineupChanges[0].players[0].playerId, 'player-b', 'saved season rosters retain match lineup history in backups');
// Full backup restore applies the saved settings to the live app data.
const { prepareBackupRestore } = loadTypeScript('store/squadBackupRestore.ts');
const restoreFixture = JSON.parse(fs.readFileSync(
  path.resolve(__dirname, '../test-data/pitch-control-demo-season.json'),
  'utf8',
));
const restoreRoster = restoreFixture.rosters[0];
const restoredPreferences = prepareBackupRestore({
  format: 'pitch-control-backup',
  version: 1,
  data: {
    savedTeams: [restoreRoster],
    activeTeamId: restoreRoster.id,
    players: restoreRoster.players,
    clubs: restoreFixture.clubs,
    teams: restoreFixture.teams,
    seasons: restoreFixture.seasons,
    tabBarSpacing: 'roomy',
    scoreboardLayout: 'compact',
    scoreboardShowPeriod: true,
    scoreboardQuickStats: ['shots', 'saves'],
    showMinuteSubstitutionPlanning: true,
    showEventTrackingHeader: false,
    centerEventTeamLabels: false,
    otherEventsHeaderMode: 'hidden',
  },
});
assert.ok(!('error' in restoredPreferences),
  `a valid full backup restores its settings (${restoredPreferences.error})`);
assert.equal(restoredPreferences.data.tabBarSpacing, 'roomy',
  'full backup restore applies the tabBarSpacing preference');
assert.equal(restoredPreferences.data.scoreboardLayout, 'compact',
  'full backup restore applies the scoreboardLayout preference');
assert.equal(restoredPreferences.data.scoreboardShowPeriod, true,
  'full backup restore applies the scoreboardShowPeriod preference');
assert.deepEqual(JSON.parse(JSON.stringify(restoredPreferences.data.scoreboardQuickStats)),
  ['shots', 'saves'], 'full backup restore applies the scoreboardQuickStats preference');
assert.equal(restoredPreferences.data.showMinuteSubstitutionPlanning, true,
  'full backup restore applies the showMinuteSubstitutionPlanning preference');
assert.equal(restoredPreferences.data.showEventTrackingHeader, false,
  'full backup restore applies the showEventTrackingHeader preference');
assert.equal(restoredPreferences.data.centerEventTeamLabels, false,
  'full backup restore applies the centerEventTeamLabels preference');
assert.equal(restoredPreferences.data.otherEventsHeaderMode, 'hidden',
  'full backup restore applies the otherEventsHeaderMode preference');
const statsRosterRecordA = {
  ...statsRosterA,
  name: 'Fall roster',
  clubId: 'club-a',
  teamId: 'team-a',
  seasonId: season.id,
};
const statsRosterRecordB = {
  ...statsRosterB,
  name: 'Spring roster',
  clubId: 'club-a',
  teamId: 'team-b',
  seasonId: season.id,
};
const statsCsv = createPlayerStatsCsv(
  [season],
  [statsRosterRecordA, statsRosterRecordB],
  [{ id: 'club-a', name: 'AYSO', abbreviation: 'AYSO' }],
  [
    { id: 'team-a', clubId: 'club-a', name: 'U10 Blue', abbreviation: '10B' },
    { id: 'team-b', clubId: 'club-a', name: 'U10 Red', abbreviation: '10R' },
  ],
);
assert.match(statsCsv, /Season total/);
const formulaStatsRoster = {
  ...statsRosterA,
  name: 'Formula-safe roster',
  seasonId: season.id,
  players: statsRosterA.players.map((player) => player.id === seasonPlayer.id
    ? { ...player, nickname: '=1+1' }
    : player),
};
const formulaStatsCsv = createPlayerStatsCsv(
  [season],
  [formulaStatsRoster],
  [{ id: 'club-north', name: 'North United', abbreviation: 'NUSC' }],
  [{ id: 'team-girls', clubId: 'club-north', name: 'U10 Girls', abbreviation: '10G' }],
);
assert.ok(formulaStatsCsv.includes(",'=1+1"), 'stats CSV prefixes formula-like player names');
for (const header of [
  'Shots',
  'Shots on target',
  'Shooting accuracy (shots on target / shots)',
  'Goal conversion (goals / shots)',
  'Goals per shot on target (goals / shots on target)',
  'Turnovers lost',
  'Fouls',
  'Interceptions',
  'Yellow cards',
  'Red cards',
  'Minutes played',
]) {
  assert.ok(statsCsv.includes(header), `stats CSV exports ${header}`);
}
const statsCsvLines = statsCsv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
const statsCsvHeaders = statsCsvLines[0].split(',');
const samStatsSeasonTotal = statsCsvLines.find((line) =>
  line.includes(',Season total,') && line.includes(',Sam,identity-sam,'));
assert.ok(samStatsSeasonTotal, 'stats CSV includes the turnover sample player’s season row');
assert.equal(samStatsSeasonTotal.split(',')[statsCsvHeaders.indexOf('Turnovers lost')], '2',
  'stats CSV exports calculated turnover totals');
const samRosterStatsLine = statsCsvLines.find((line) =>
  line.includes(',Roster,') && line.includes(',U10 Blue,') && line.includes(',Sam,identity-sam,'));
assert.ok(samRosterStatsLine, 'stats CSV includes the player’s roster-specific row');
const samRosterStatsCells = samRosterStatsLine.split(',');
assert.equal(samRosterStatsCells[statsCsvHeaders.indexOf('Fouls')], '1');
assert.equal(samRosterStatsCells[statsCsvHeaders.indexOf('Interceptions')], '1');
assert.equal(samRosterStatsCells[statsCsvHeaders.indexOf('Yellow cards')], '1',
  'player-assigned cards are included in the stats CSV');
const shootingStatsCsv = createPlayerStatsCsv(
  [season],
  [{
    id: 'accuracy-roster',
    name: 'Accuracy roster',
    clubId: 'club-a',
    teamId: 'team-a',
    seasonId: season.id,
    players: [seasonPlayer, seasonAssistant],
    matches: [shotAccuracyMatch],
  }],
  [],
  [],
);
const shootingCsvLines = shootingStatsCsv.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
const shootingCsvHeaders = shootingCsvLines[0].split(',');
const samSeasonTotal = shootingCsvLines.find((line) => line.startsWith('Fall 2026,') && line.includes(',Season total,') && line.includes(',Sam,identity-sam,'));
assert.ok(samSeasonTotal, 'stats CSV includes the shooting sample player season row');
const shootingCsvCells = samSeasonTotal.split(',');
assert.equal(shootingCsvCells[shootingCsvHeaders.indexOf('Shots')], '4');
assert.equal(shootingCsvCells[shootingCsvHeaders.indexOf('Shots on target')], '2');
assert.equal(shootingCsvCells[shootingCsvHeaders.indexOf('Shooting accuracy (shots on target / shots)')], '50.0');
assert.equal(shootingCsvCells[shootingCsvHeaders.indexOf('Goal conversion (goals / shots)')], '25.0');
assert.equal(shootingCsvCells[shootingCsvHeaders.indexOf('Goals per shot on target (goals / shots on target)')], '50.0');
console.log('PASS: versioned games, season, and backup transfer formats plus derived-stat CSV export.');

// Match plans are snapshots, not automatic changes or extra reusable lineups.
const {
  snapshotSavedLineup, normalizeLineupPlans, normalizeLineupChanges,
  validateMatchLineup, getMatchLineupHistory,
} = loadTypeScript('data/matchLineups.ts');
const planPlayers = ['plan-a', 'plan-b', 'plan-c'].map((id, index) => ({
  ...createPlayer(), id, firstName: ['Alex', 'Blair', 'Casey'][index],
}));
const savedPlanLineup = {
  id: 'saved-plan', name: 'Second shape', formationId: '4-2-3-1',
  keeperAtTop: false, assignments: { gk: 'plan-a', cdm1: 'plan-b' }, updatedAt: '2026-10-11T12:00:00Z',
};
const planSlots = FORMATIONS.find((item) => item.id === savedPlanLineup.formationId).rows.flatMap((row) => row.slots);
savedPlanLineup.assignments = { [planSlots[0].id]: 'plan-a', [planSlots[1].id]: 'plan-b' };
const planSnapshot = snapshotSavedLineup(savedPlanLineup, planPlayers);
assert.equal(planSnapshot.players.length, 2);
savedPlanLineup.assignments[planSlots[1].id] = 'plan-c';
assert.equal(planSnapshot.players[1].playerId, 'plan-b', 'later saved-lineup edits cannot alter a match plan');
const scheduledPlan = { ...planSnapshot, id: 'plan-1', timing: 'minute', minute: 20, appliedAt: null };
const halftimePlan = { ...scheduledPlan, id: 'plan-half', timing: 'halftime', minute: 0 };
const plannedMatch = {
  ...createGameDayMatch(), elapsedSeconds: 2400, status: 'ended',
  startingFormationId: '4-3-3',
  startingLineup: [
    { playerId: 'plan-a', playerName: 'Alex', slotId: 'gk', positionCode: 'GK' },
    { playerId: 'plan-c', playerName: 'Casey', slotId: 'st', positionCode: 'ST' },
  ],
  lineupPlans: [scheduledPlan, halftimePlan],
};
assert.equal(getMatchOnField(plannedMatch).map((entry) => entry.playerId).join(','), 'plan-a,plan-c');
assert.equal(getMatchPlayerMinutes(plannedMatch).get('plan-c'), 40, 'pending plans never change playing minutes');
assert.equal(getMatchLineupHistory(plannedMatch).length, 1, 'pending plans do not create actual match history');
assert.equal(validateMatchLineup(planSnapshot, plannedMatch, planPlayers), null);
assert.match(validateMatchLineup(planSnapshot, { ...plannedMatch, absentPlayerIds: ['plan-b'] }, planPlayers), /Unavailable/);
assert.match(validateMatchLineup(planSnapshot, plannedMatch, planPlayers.filter((player) => player.id !== 'plan-b')), /Unavailable/);
const appliedPlan = {
  ...planSnapshot, id: 'change-1', planId: scheduledPlan.id,
  elapsedSeconds: 1200, recordedAt: '2026-10-11T12:20:00Z',
};
const changedMatch = { ...plannedMatch, lineupChanges: [appliedPlan] };
assert.equal(getMatchOnField(changedMatch).map((entry) => entry.playerId).join(','), 'plan-a,plan-b');
assert.equal(getMatchPlayerMinutes(changedMatch).get('plan-a'), 40, 'a player retained during a shape change keeps continuous minutes');
assert.equal(getMatchPlayerMinutes(changedMatch).get('plan-c'), 20);
assert.equal(getMatchPlayerMinutes(changedMatch).get('plan-b'), 20);
assert.equal(getMatchLineupHistory(changedMatch).at(-1).formationId, '4-2-3-1');
const afterSubMatch = {
  ...changedMatch,
  substitutions: [{
    id: 'sub-after-plan', playerOffId: 'plan-b', playerOffName: 'Blair',
    playerOnId: 'plan-c', playerOnName: 'Casey', slotId: planSlots[1].id,
    minute: 30, elapsedSeconds: 1800, recordedAt: '2026-10-11T12:30:00Z',
  }],
};
const afterSubHistory = getMatchLineupHistory(afterSubMatch);
assert.equal(afterSubHistory.length, 3);
assert.equal(afterSubHistory[1].players[1].playerId, 'plan-b', 'later substitutions do not mutate earlier history');
assert.equal(afterSubHistory[2].players[1].playerId, 'plan-c');
assert.equal(getMatchPlayerMinutes(afterSubMatch).get('plan-c'), 30, 'minutes combine separate spells');
assert.equal(getMatchPlayerMinutes(afterSubMatch).get('plan-b'), 10);
const normalizedPlannedMatch = normalizeGameDayMatches([afterSubMatch])[0];
assert.equal(normalizedPlannedMatch.lineupPlans.length, 2);
assert.equal(normalizedPlannedMatch.lineupChanges.length, 1);
assert.equal(normalizedPlannedMatch.substitutions[0].elapsedSeconds, 1800);
assert.equal(getMatchPlayerMinutes(normalizedPlannedMatch).get('plan-c'), 30, 'reload/import preserve minute totals');
assert.equal(normalizeLineupPlans([scheduledPlan, scheduledPlan, { ...scheduledPlan, id: 'bad-minute', minute: -1 }]).length, 1);
assert.equal(normalizeLineupChanges([appliedPlan, appliedPlan, { ...appliedPlan, id: 'bad-time', recordedAt: 'bad' }]).length, 1);
assert.equal(normalizeGameDayMatches([{ ...createGameDayMatch(), lineupPlans: undefined, lineupChanges: undefined }])[0].lineupPlans.length, 0);
const swapBase = planSnapshot.players.map((entry) => ({ ...entry }));
const positionSwappedPlayers = [
  { ...swapBase[0], slotId: swapBase[1].slotId, positionCode: swapBase[1].positionCode },
  { ...swapBase[1], slotId: swapBase[0].slotId, positionCode: swapBase[0].positionCode },
];
const positionSwapChange = {
  ...planSnapshot, id: 'position-swap', planId: '', name: 'Position swap',
  players: positionSwappedPlayers, elapsedSeconds: 600, recordedAt: '2026-10-11T12:10:00Z',
};
const swapMatch = {
  ...plannedMatch, startingLineup: swapBase, startingFormationId: planSnapshot.formationId,
  lineupChanges: [positionSwapChange],
};
const afterPositionSwap = getMatchLineupHistory(swapMatch);
assert.equal(afterPositionSwap[1].players[0].slotId, swapBase[1].slotId, 'a position swap stores the first player in the second player’s slot');
assert.equal(afterPositionSwap[1].name, `${swapBase[0].playerName} ↔ ${swapBase[1].playerName}`,
  'position-swap history names the players just like the queued approval row');
assert.equal(getMatchPlayerMinutes(swapMatch).get(swapBase[0].playerId), 40, 'position swaps do not interrupt playing time');
const legacyFormationHistoryMatch = normalizeGameDayMatches([{
  ...swapMatch,
  startingFormationId: null,
  lineupFormationId: planSnapshot.formationId,
  lineupChanges: [{ ...positionSwapChange, formationId: '' }],
}])[0];
const legacyFormationHistory = getMatchLineupHistory(legacyFormationHistoryMatch);
assert.equal(legacyFormationHistoryMatch.startingFormationId, planSnapshot.formationId,
  'older matches recover the starting formation from their saved lineup formation');
assert.equal(legacyFormationHistoryMatch.lineupChanges.length, 1,
  'older lineup changes without a formation ID are retained when a match fallback exists');
assert.ok(legacyFormationHistory.every((entry) => entry.formationId === planSnapshot.formationId),
  'history snapshots inherit the match formation so their pitch previews can render');
assert.equal(legacyFormationHistory[1].name, `${swapBase[0].playerName} ↔ ${swapBase[1].playerName}`,
  'older generic position-swap history is expanded to the two player names');
const substitutionAfterSwap = {
  ...swapMatch,
  substitutions: [{
    id: 'sub-after-position-swap', playerOffId: swapBase[0].playerId, playerOffName: swapBase[0].playerName,
    playerOnId: 'plan-c', playerOnName: 'Casey', slotId: swapBase[1].slotId,
    minute: 20, elapsedSeconds: 1200, recordedAt: '2026-10-11T12:20:00Z',
  }],
};
assert.equal(getMatchLineupHistory(substitutionAfterSwap).at(-1).players
  .find((entry) => entry.slotId === swapBase[1].slotId).playerId, 'plan-c',
  'substitutions after a position swap keep using the player’s current slot');
console.log('PASS: immutable match plans, starting/halftime scheduling, formation changes, substitution history, minutes and import/reload migration.');

{
  const { normalizePrimaryPosition, getPrimaryPositionGroup } = loadTypeScript('data/squad.ts');
  for (const group of POSITION_GROUPS) {
    const expected = { goalkeeper: 'GK', defense: 'DEF', midfield: 'MID', attack: 'FOR' }[group.id];
    for (const code of group.codes) assert.equal(getPrimaryPositionGroup(code), expected);
  }
  for (const value of [undefined, null, '', 'INVALID', 'cm', 1, {}]) {
    assert.equal(normalizePrimaryPosition(value), null);
    assert.equal(getPrimaryPositionGroup(value), null);
  }
  const legacy = createPlayer('legacy-primary');
  delete legacy.primaryPosition;
  assert.equal(withPositionEligibility(legacy).primaryPosition, null);
  const primary = { ...createPlayer('primary-cm'), firstName: 'Casey', primaryPosition: 'CM', leftFoot: true, rightFoot: true, preferredPositions: ['LW'], coachPositions: ['CB'] };
  const normalized = withPositionEligibility(JSON.parse(JSON.stringify(primary)));
  assert.equal(normalized.primaryPosition, 'CM');
  assert.equal(normalized.preferredPositions.join(), 'LW');
  assert.equal(normalized.coachPositions.join(), 'CB');
  assert.equal(withPositionEligibility({ ...createPlayer(), primaryPosition: 'GK' }).goalkeeper, true);
  assert.equal(parseRosterCsv(exportRosterCsv([primary]))[0].primaryPosition, 'CM');
  const formulaPlayer = {
    ...createPlayer('csv-formula'),
    firstName: '=HYPERLINK("https://example.invalid","open")',
    nickname: '\t@SUM(1+1)',
  };
  const safeCsv = exportRosterCsv([formulaPlayer]);
  assert.ok(safeCsv.includes("'=HYPERLINK("), 'roster CSV prefixes formula-like names');
  assert.ok(safeCsv.includes("'\t@SUM("), 'roster CSV prefixes formulas after control whitespace');
  assert.throws(() => parseRosterCsv('First Name\n' + 'a'.repeat(5 * 1024 * 1024 + 1)), /too large/);
  assert.throws(() => parseRosterCsv(`First Name\n${'a'.repeat(2001)}\n`), /cell that is too long/);
  assert.equal(parseRosterCsv('First Name\nAlex\n')[0].primaryPosition, null);
  assert.equal(parseRosterCsv('First Name,Primary Position\nAlex,GK\n')[0].goalkeeper, true);
  assert.throws(() => parseRosterCsv('First Name,Primary Position\nAlex,CM|ST\n'), /only one primary/);
  assert.throws(() => parseRosterCsv('First Name,Primary Position\nAlex,INVALID\n'), /unknown position/);

  // Render the actual badge component with lightweight native-control mocks.
  const badgeModule = { exports: {} };
  const badgeCode = ts.transpileModule(fs.readFileSync(path.resolve(__dirname, '../components/PlayerBadges.tsx'), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true },
  }).outputText;
  vm.runInNewContext(badgeCode, {
    module: badgeModule, exports: badgeModule.exports,
    require: (name) => {
      if (name === 'react-native') return { View: 'View', StyleSheet: { create: (styles) => styles } };
      if (name === '@/components/AppControls') return { AppText: 'Text' };
      if (name === '@/hooks/useColors') return { useColors: () => ({ secondary: '#25332c', foreground: '#f0f4ed' }) };
      if (name === '@/data/squad') return loadTypeScript('data/squad.ts');
      return require(name);
    },
  });
  const renderBadges = badgeModule.exports.PlayerBadges;
  assert.equal(renderBadges({ leftFoot: false, rightFoot: false }), null);
  const labels = (props) => Array.from(renderBadges(props).props.children, (badge) => badge.props.children.props.children).join('|');
  assert.equal(labels({ leftFoot: true, rightFoot: false }), 'Left foot');
  assert.equal(labels({ leftFoot: false, rightFoot: true }), 'Right foot');
  assert.equal(labels({ leftFoot: true, rightFoot: true, primaryPosition: 'CM' }), 'Both feet|CM');
  assert.equal(labels({ leftFoot: false, rightFoot: false, primaryPosition: 'GK' }), 'GK');
  assert.equal(labels({ leftFoot: false, rightFoot: false, primaryPosition: 'GK', positionGroup: 'GK' }), 'GK');
  assert.equal(labels({ leftFoot: false, rightFoot: false, primaryPosition: 'CM', positionGroup: 'DEF' }), 'CM|DEF');
  assert.equal(labels({ leftFoot: false, rightFoot: false, positionGroup: 'DEF' }), 'DEF');
  const { rosterPositionGroup, normalizeRosterDisplay, rosterIdentityLayout } = loadTypeScript('data/rosterDisplay.ts');
  assert.equal(rosterPositionGroup({ preferredPositions: ['LW', 'ST'], coachPositions: ['CM'] }), 'FOR');
  assert.equal(rosterPositionGroup({ preferredPositions: ['CDM', 'CAM'], coachPositions: ['CM', 'CB'] }), 'MID');
  assert.equal(rosterPositionGroup({ preferredPositions: ['LB', 'RB'], coachPositions: ['CB', 'LW'] }), 'DEF');
  assert.equal(rosterPositionGroup({ preferredPositions: ['CM', 'LB', 'RB'], coachPositions: ['CM', 'LB'] }), 'DEF', 'duplicate selections do not count twice');
  assert.equal(rosterPositionGroup({ preferredPositions: ['CM'], coachPositions: ['CB'] }), 'DEF/MID', 'ties are represented honestly');
  assert.equal(rosterPositionGroup({ preferredPositions: ['GK'], coachPositions: [] }), 'GK');
  assert.equal(rosterPositionGroup({ preferredPositions: [], coachPositions: [] }), null);
  assert.equal(rosterPositionGroup({ ...primary, primaryPosition: 'ST', preferredPositions: ['LB', 'RB'], coachPositions: [] }), 'DEF', 'group depends on selected positions, not primary position');
  const hiddenPositions = normalizeRosterDisplay(JSON.parse(JSON.stringify({ primaryPosition: false, positionGroup: false })));
  assert.equal(hiddenPositions.primaryPosition, false);
  assert.equal(hiddenPositions.positionGroup, false);
  assert.equal(normalizeRosterDisplay({ primaryPosition: false, positionGroup: true }).positionGroup, true);
  assert.equal(normalizeRosterDisplay({}).primaryPosition, true);
  assert.equal(normalizeRosterDisplay({}).positionGroup, true);
  const numbered = { ...primary, jerseyNumber: '23' };
  const defaultView = normalizeRosterDisplay({});
  assert.equal(rosterIdentityLayout(numbered, defaultView).box, '#23');
  assert.equal(rosterIdentityLayout(numbered, defaultView).inlinePosition, 'CM');
  const swappedView = normalizeRosterDisplay({ identityBox: 'primaryPosition' });
  assert.equal(normalizeRosterDisplay(JSON.parse(JSON.stringify(swappedView))).mainLabel, 'primaryPosition');
  assert.equal(rosterIdentityLayout(numbered, swappedView).box, 'CM');
  assert.equal(rosterIdentityLayout(numbered, swappedView).inlineNumber, '#23');
  assert.equal(rosterIdentityLayout(numbered, swappedView).inlinePosition, null);
  assert.equal(rosterIdentityLayout({ ...numbered, primaryPosition: null }, swappedView).box, '—');
  assert.equal(rosterIdentityLayout({ ...numbered, primaryPosition: null }, swappedView).inlineNumber, '#23');
  assert.equal(rosterIdentityLayout(numbered, { ...swappedView, primaryPosition: false }).box, 'CM', 'the selected main label remains visible when its inline detail is off');
  assert.equal(rosterIdentityLayout(numbered, { ...swappedView, number: false }).inlineNumber, null);
  assert.equal(rosterIdentityLayout(numbered, { ...swappedView, primaryPosition: false, number: false }).box, 'CM');
  assert.equal(rosterIdentityLayout({ ...numbered, jerseyNumber: '' }, swappedView).inlineNumber, null);
  const overallView = normalizeRosterDisplay({ mainLabel: 'overall' });
  assert.equal(overallView.overall, true);
  assert.notEqual(rosterIdentityLayout(numbered, overallView).box, '#23');
  assert.equal(rosterIdentityLayout(numbered, overallView).inlineNumber, null);
  assert.equal(rosterIdentityLayout({ ...numbered, primaryPosition: 'CM' }, overallView).inlinePosition, 'CM');
  assert.equal(normalizeRosterDisplay({ identityBox: 'invalid' }).mainLabel, 'number');
  const identityModule = { exports: {} };
  let identityScale = 1;
  vm.runInNewContext(ts.transpileModule(
    fs.readFileSync(path.resolve(__dirname, '../components/RosterPlayerIdentity.tsx'), 'utf8'),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, esModuleInterop: true } },
  ).outputText, {
    module: identityModule, exports: identityModule.exports,
    require: (name) => {
      if (name === 'react-native') return {
        View: 'View',
        ScrollView: 'ScrollView',
        StyleSheet: { create: (styles) => styles, flatten: (style) => style },
      };
      if (name === '@/components/AppControls') return { AppText: 'Text' };
      if (name === '@/constants/uiPreferences') return {
        getInterfaceScaleFactor: () => identityScale,
        scaleUiLayoutMetrics: (style) => style,
      };
      if (name === '@/store/SquadContext') return { useSquadInterfaceScale: () => 'standard' };
      if (name === '@/components/PlayerBadges') return { PlayerBadges: renderBadges };
      if (name === '@/data/squad') return loadTypeScript('data/squad.ts');
      if (name === '@/constants/ratingScale') return loadTypeScript('constants/ratingScale.ts');
      if (name === '@/hooks/useColors') return { useColors: () => ({
        card: '#1b2b23', secondary: '#25332c', foreground: '#f0f4ed', primary: '#8ccb9b', primaryForeground: '#122217', primarySoft: '#314f3a',
      }) };
      if (name === '@/data/rosterDisplay') return loadTypeScript('data/rosterDisplay.ts');
      if (name === '@/constants/typography') return loadTypeScript('constants/typography.ts');
      return require(name);
    },
  });
  const renderIdentity = identityModule.exports.RosterPlayerIdentity;
  const standardRow = renderIdentity({ player: numbered, display: defaultView }).props.children;
  assert.equal(standardRow[0].props.children.props.children, '#23');
  assert.equal(standardRow[0].props.style[3].backgroundColor, '#314f3a', 'all player boxes use the dimmed theme surface');
  assert.equal(standardRow[0].props.children.props.style[2].color, '#8ccb9b', 'box text matches the inline theme accent');
  assert.equal(standardRow[0].props.children.props.style[0].fontSize, 24, 'box text is larger without adding excess padding');
  assert.equal(standardRow[1].props.children[0].props.style[0].fontSize, 18, 'name text fills the compact row more prominently');
  assert.equal(standardRow[0].props.style[0].minHeight, 32, 'box is compact without shrinking its text');
  assert.equal(standardRow[1].props.style.flexDirection, 'row', 'name and player details are on the same line');
  assert.equal(standardRow[1].props.children[0].props.style[0].flex, undefined, 'name does not push metadata to the far right');
  assert.equal(standardRow[1].props.children[1].props.horizontal, true, 'long details remain accessible on narrow screens');
  assert.equal(standardRow[1].props.children[1].props.contentContainerStyle.flexWrap, 'nowrap', 'metadata never creates a second row');
  assert.equal(standardRow[1].props.children[1].props.children[1].props.children, 'CM', 'position is in the identity column beside the box');
  assert.equal(standardRow[0].props.children.props.style[2].color,
    standardRow[1].props.children[1].props.children[1].props.style[1].color, 'box and inline position share the same color');
  const { getOverallRating } = loadTypeScript('data/squad.ts');
  const { getRatingColor, ratingScale } = loadTypeScript('constants/ratingScale.ts');
  const ratedNumbered = {
    ...numbered,
    ratings: Object.fromEntries(Object.keys(numbered.ratings).map((key) => [key, 41])),
  };
  const overallScore = getOverallRating(ratedNumbered);
  assert.notEqual(overallScore, null);
  const overallBadge = renderIdentity({ player: ratedNumbered, display: overallView }).props.children[0];
  const overallScoreBox = overallBadge.props.children;
  assert.equal(overallBadge.props.style[3].backgroundColor, '#1b2b23',
    'gradient overall main labels show the player-card surface around the score');
  assert.equal(overallScoreBox.props.style[1].backgroundColor, getRatingColor(overallScore),
    'overall main labels use the selected rating gradient inside the frame');
  assert.equal(overallScoreBox.props.style[0].borderWidth, undefined,
    'gradient overall main labels have no score outline');
  assert.deepEqual([overallScoreBox.props.style[1].width, overallScoreBox.props.style[1].height], [34, 24],
    'overall main-label score box is inset inside its existing footprint');
  assert.equal(overallScoreBox.props.children.props.style[2].color, ratingScale.text,
    'gradient overall labels use the readable rating-badge text color');
  assert.equal(overallBadge.props.style[3].height, 28, 'roster overall badge preserves its existing height');
  assert.equal(overallScoreBox.props.children.props.style[1].fontSize, 16, 'roster overall text is between detail and compact roster sizes');
  identityScale = 0.9;
  const scaledOverallBadge = renderIdentity({ player: ratedNumbered, display: overallView }).props.children[0];
  const scaledOverallScore = scaledOverallBadge.props.children;
  assert.deepEqual(
    [scaledOverallBadge.props.style[3].width, scaledOverallBadge.props.style[3].height],
    [34.2, 25.2],
    'roster Overall frame follows the selected interface scale',
  );
  assert.deepEqual(
    [scaledOverallScore.props.style[1].width, scaledOverallScore.props.style[1].height],
    [30.6, 21.6],
    'roster Overall score box keeps scaling proportionally inside its frame',
  );
  identityScale = 1;
  const themedOverall = renderIdentity({
    player: numbered,
    display: normalizeRosterDisplay({ mainLabel: 'overall', attributeColorMode: 'theme' }),
  }).props.children[0];
  assert.equal(themedOverall.props.style[3].backgroundColor, '#314f3a',
    'theme-colored overall labels retain the theme surface');
  assert.equal(themedOverall.props.children.props.style[2].color, '#8ccb9b',
    'theme-colored overall labels retain the theme text');
  const swappedRow = renderIdentity({ player: numbered, display: swappedView }).props.children;
  assert.equal(swappedRow[0].props.children.props.children, 'CM');
  assert.equal(swappedRow[1].props.children[1].props.children[0].props.children, '#23', 'number appears beside the primary-position box');
  assert.equal(swappedRow[1].props.children[1].props.children[0].props.style[1].color,
    standardRow[1].props.children[1].props.children[1].props.style[1].color, 'inline number and position use the same theme color');
  assert.equal(swappedRow[1].props.children[1].props.children[1], null, 'primary position is not duplicated');
  const swappedDetails = swappedRow[1].props.children[1].props.children;
  assert.equal(swappedDetails[2].props.children, 'DEF/FOR', 'position group follows inline number');
  assert.equal(renderBadges(swappedDetails[3].props).props.children[0].props.children.props.children, 'Both feet', 'foot preference is last');
  const multiplePlayers = [
    numbered,
    { ...numbered, id: 'unassigned', jerseyNumber: '12', primaryPosition: null },
    { ...numbered, id: 'striker', jerseyNumber: '9', primaryPosition: 'ST' },
    { ...numbered, id: 'legacy', jerseyNumber: '7', primaryPosition: null },
  ];
  assert.equal(multiplePlayers.map((player) =>
    renderIdentity({ player, display: swappedView }).props.children[0].props.children.props.children).join('|'), 'CM|—|ST|—',
    'primary-position mode applies to all rows, including unassigned players');
  assert.equal(multiplePlayers.map((player) =>
    renderIdentity({ player, display: defaultView }).props.children[0].props.children.props.children).join('|'), '#23|#12|#9|#7',
    'number mode switches all rows back');
  assert.equal(renderIdentity({ player: multiplePlayers[1], display: swappedView }).props.children[0].props.accessibilityLabel,
    'Primary position not assigned');
  const minimalRow = renderIdentity({
    player: { ...numbered, leftFoot: false, rightFoot: false },
    display: { ...swappedView, number: false, primaryPosition: false, positionGroup: false },
  }).props.children;
  assert.equal(minimalRow[0].props.accessibilityLabel, 'Primary position CM', 'the selected main label remains visible even when inline details are hidden');
  assert.equal(minimalRow[1].props.children[1], null, 'hidden metadata does not leave an empty row');
  console.log('PASS: compact L/R and position badges, manual primary positions, legacy defaults, keeper eligibility and CSV round trips.');
  console.log('PASS: independent primary/group display preferences, unique selected-position counts, ties, and persistence normalization.');
  console.log('PASS: readable foot labels, number/primary box swapping, hidden fields, unassigned fallbacks, and saved display preferences.');

const demoSeasonArchive = parseSeasonsTransferFile(
  fs.readFileSync(path.resolve(__dirname, '..', 'test-data', 'pitch-control-demo-season.json'), 'utf8'),
);
assert.equal(demoSeasonArchive.rosters.length, 1, 'the import sample contains one season roster');
assert.equal(demoSeasonArchive.rosters[0].players.length, 14, 'the import sample contains a full test roster');
const demoMatches = normalizeGameDayMatches(demoSeasonArchive.rosters[0].matches);
assert.equal(demoMatches.length, 4, 'the import sample contains three completed matches and one scheduled match');
assert.equal(demoMatches.filter((match) => match.status === 'ended').length, 3);
assert.equal(demoMatches.reduce((total, match) => total + match.goals.length, 0), 4);
assert.equal(demoMatches.reduce((total, match) => total + match.actions.length, 0), 15);
assert.equal(demoMatches.reduce((total, match) => total + match.opponentEvents.length, 0), 9);
console.log('PASS: importable U12 sample season archive with players, lineups, matches, and event stats.');

const clubDemoArchive = parseSeasonsTransferFile(
  fs.readFileSync(path.resolve(__dirname, '..', 'test-data', 'pitch-control-club-demo.json'), 'utf8'),
);
assert.equal(clubDemoArchive.clubs.length, 2, 'the Club demo includes two separate clubs');
assert.equal(clubDemoArchive.teams.length, 7, 'the Club demo includes seven teams across its clubs');
assert.equal(clubDemoArchive.rosters.length, 19, 'the Club demo provides multiple dated seasons per team');
const clubDemoRosterIds = new Set(clubDemoArchive.rosters.map((roster) => roster.id));
assert.equal(clubDemoRosterIds.size, clubDemoArchive.rosters.length, 'all demo season roster IDs are unique');
const northstarBlue = clubDemoArchive.teams.find((team) => team.id === 'pc-demo-team-northstar-u12-blue');
assert.ok(northstarBlue, 'the demo includes a team to inspect with several seasons');
assert.equal(
  clubDemoArchive.rosters.filter((roster) => roster.teamId === northstarBlue.id).length,
  4,
  'Northstar U12 Blue has four season records to exercise the season list',
);
assert.equal(
  clubDemoArchive.teams.filter((team) => team.clubId === northstarBlue.clubId).length,
  5,
  'Northstar has five teams to exercise the club team list',
);
assert.equal(
  clubDemoArchive.rosters.reduce((total, roster) => total + roster.matches.length, 0),
  4,
  'the Club demo retains one full sample match history without duplicating its events across seasons',
);
assert.ok(
  clubDemoArchive.rosters.every((roster) =>
    roster.players.length >= 11 &&
    roster.players.every((player) => player.id && player.identityId) &&
    Object.values(roster.assignments).every((playerId) =>
      roster.players.some((player) => player.id === playerId),
    ),
  ),
  'every demo season has a valid player group and lineup assignments',
);
console.log('PASS: expanded importable club demo with multiple clubs, team groups, and season histories.');

const base433 = FORMATIONS.find((formation) => formation.id === '4-3-3');
assert.ok(base433, 'built-in formations remain available as custom starting points');
const custom433 = normalizeCustomFormations([{
  ...base433,
  id: 'custom-test-433',
  name: 'Test Wide 4-3-3',
  custom: true,
  sourceFormationId: base433.id,
  rows: base433.rows.map((row, rowIndex) => ({
    ...row,
    slots: row.slots.map((slot, slotIndex) => ({
      ...slot,
      displayName: slot.code === 'CM' ? 'Central Mid' : slot.code,
      x: ((slotIndex + 1) / (row.slots.length + 1)) * 100,
      y: 90 - ((rowIndex + 0.5) / base433.rows.length) * 80,
    })),
  })),
}]);
const lineupArchive = parseLineupsTransferFile(createLineupsTransferFile(
  { id: 'roster-custom', name: 'Custom roster' },
  [{
    ...draft,
    id: 'saved-custom-lineup',
    name: 'Custom starting eleven',
    formationId: custom433[0].id,
    updatedAt: '2026-12-05T18:00:00.000Z',
  }],
  custom433,
));
assert.equal(lineupArchive.roster.id, 'roster-custom', 'lineup archives retain the source roster identity');
assert.equal(lineupArchive.savedLineups[0].formationId, custom433[0].id,
  'lineup archives preserve saved custom formation references');
assert.equal(lineupArchive.customFormations[0].rows.flatMap((row) => row.slots).length, 11,
  'lineup archives preserve custom formation positions');
assert.equal(custom433.length, 1, 'a complete custom eleven with one goalkeeper is accepted');
assert.equal(custom433[0].rows.flatMap((row) => row.slots).length, 11);
assert.equal(custom433[0].rows.flatMap((row) => row.slots).find((slot) => slot.code === 'CM').displayName, 'Central Mid');
registerCustomFormations(custom433);
const customMatch = {
  ...eventRichMatch,
  startingFormationId: custom433[0].id,
  lineupFormationId: custom433[0].id,
};
const customGamesRoundTrip = parseGamesTransferFile(createGamesTransferFile(
  { id: 'roster-custom', name: 'Custom roster', season: 'Fall 2026', players: [] },
  [customMatch],
  2,
  [],
  custom433,
));
assert.equal(customGamesRoundTrip.customFormations[0].id, custom433[0].id);
assert.equal(customGamesRoundTrip.matches[0].startingFormationId, custom433[0].id,
  'custom formation IDs survive match import and export');
assert.equal(customGamesRoundTrip.matches[0].lineupFormationId, custom433[0].id);
const customSeasonRoundTrip = parseSeasonsTransferFile(createSeasonsTransferFile({
  clubs: [],
  teams: [],
  seasons: [],
  rosters: [{ id: 'roster-custom', name: 'Custom roster' }],
  customFormations: custom433,
}));
assert.equal(customSeasonRoundTrip.customFormations[0].rows[0].slots[0].x, custom433[0].rows[0].slots[0].x,
  'custom formation coordinates survive season archive export and import');
const customPreview = buildBackupRestorePreview(
  { customFormations: [] },
  { customFormations: custom433 },
);
assert.equal(customPreview.sections.find((section) => section.label === 'Custom formations').added.length, 1,
  'full-backup conflict preview lists custom formations');
registerCustomFormations([]);
console.log('PASS: globally saved custom formation labels and coordinates survive match, season, and backup transfers.');
}
