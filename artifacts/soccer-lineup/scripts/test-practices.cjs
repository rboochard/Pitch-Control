const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const cache = new Map();
function loadTypeScript(file) {
  const requested = path.resolve(__dirname, '..', file);
  const absolute = path.extname(requested) === '.ts' ? requested : `${requested}.ts`;
  if (!fs.existsSync(absolute)) throw new Error(`Could not find TypeScript module: ${file}`);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const loaded = { exports: {} };
  cache.set(absolute, loaded);
  const source = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(source, {
    module: loaded,
    exports: loaded.exports,
    require: (name) => {
      if (name.startsWith('@/')) return loadTypeScript(`${name.slice(2)}.ts`);
      if (name.startsWith('.')) {
        return loadTypeScript(path.relative(
          path.resolve(__dirname, '..'),
          path.resolve(path.dirname(absolute), `${name}.ts`),
        ));
      }
      return require(name);
    },
  }, { filename: absolute });
  return loaded.exports;
}

const {
  createPracticeSession,
  generatePracticeDates,
  getPracticeSkillHistory,
  mergePracticeSessions,
  normalizePracticeSessions,
} = loadTypeScript('data/practices.ts');
const {
  attendanceBreakdown,
  drillCheckIns,
  practiceInsights,
  sessionSkillKeys,
} = loadTypeScript('components/practices/practicesModel.ts');
const { normalizeOrganizationData } = loadTypeScript('data/organizations.ts');
const clubDemoArchive = require('../test-data/pitch-control-club-demo.json');
const {
  createBackupTransferFile,
  createPracticeTransferFile,
  createSeasonsTransferFile,
  parseBackupTransferFile,
  parsePracticeTransferFile,
  parseSeasonsTransferFile,
} = loadTypeScript('data/dataTransfer.ts');

const players = [
  { id: 'player-a', firstName: 'Avery', lastName: 'Lane', nickname: 'Avery', jerseyNumber: '8' },
  { id: 'player-b', firstName: 'Jordan', lastName: 'Reed', nickname: '', jerseyNumber: '12' },
];
const firstSession = createPracticeSession(players, '2026-11-18');
firstSession.id = 'practice-2026-11-18';
firstSession.title = 'First touch';
firstSession.attendance[0].status = 'present';
firstSession.attendance[1].status = 'excused';
firstSession.drills = [{
  id: 'drill-first-touch',
  name: 'Gates and turns',
  notes: 'Use both feet.',
  skillKeys: ['firstTouch', 'ballControl', 'firstTouch', 'not-a-skill'],
}];
firstSession.observations = [{
  id: 'check-avery-first-touch',
  playerId: 'player-a',
  playerName: 'Avery',
  skillKey: 'firstTouch',
  rating: 2,
  notes: 'Keep the first touch close.',
  drillId: 'drill-first-touch',
  recordedAt: '2026-11-18T18:00:00.000Z',
}, {
  id: 'check-avery-first-touch-later-that-practice',
  playerId: 'player-a',
  playerName: 'Avery',
  skillKey: 'firstTouch',
  rating: 3,
  notes: 'Settled the ball with more control.',
  drillId: 'drill-first-touch',
  recordedAt: '2026-11-18T18:30:00.000Z',
}, {
  id: 'note-avery-practice',
  playerId: 'player-a',
  playerName: 'Avery',
  skillKey: null,
  rating: null,
  notes: 'Encouraged a teammate after a missed pass.',
  drillId: null,
  recordedAt: '2026-11-18T18:45:00.000Z',
}];

const secondSession = createPracticeSession(players, '2026-11-25');
secondSession.id = 'practice-2026-11-25';
secondSession.drills = [{
  id: 'drill-first-touch-later',
  name: 'Pressure receiving',
  notes: '',
  skillKeys: ['firstTouch'],
}];
secondSession.observations = [{
  id: 'check-avery-first-touch-later',
  playerId: 'player-a',
  playerName: 'Avery',
  skillKey: 'firstTouch',
  rating: 4,
  notes: 'Better cushion under pressure.',
  drillId: 'drill-first-touch-later',
  recordedAt: '2026-11-25T18:00:00.000Z',
  ratingSuggestionAppliedAt: '2026-11-25T19:00:00.000Z',
}];

const normalized = normalizePracticeSessions([secondSession, firstSession, {
  ...firstSession,
  id: 'invalid-date',
  date: '2026-02-31',
}]);
assert.equal(normalized.length, 2, 'invalid practice dates are rejected');
assert.equal(normalized[0].date, '2026-11-25', 'sessions sort newest first');
assert.deepEqual(
  JSON.parse(JSON.stringify(normalized[1].drills[0].skillKeys)),
  ['firstTouch', 'ballControl'],
  'target skills are validated and deduplicated',
);
assert.equal(normalized[1].attendance[0].status, 'present', 'attendance status survives normalization');
assert.equal(normalized[1].attendance[1].status, 'excused', 'excused attendance is retained');
assert.equal(normalized[1].time, null, 'legacy sessions default to no scheduled time');
assert.equal(
  normalized[0].observations[0].ratingSuggestionAppliedAt,
  '2026-11-25T19:00:00.000Z',
  'approved rating suggestions remain marked after normalization',
);

const history = getPracticeSkillHistory(normalized, 'player-a', 'firstTouch');
assert.deepEqual(
  JSON.parse(JSON.stringify(history.map(({ date, rating, drillName }) => ({ date, rating, drillName })))),
  [
    { date: '2026-11-25', rating: 4, drillName: 'Pressure receiving' },
    { date: '2026-11-18', rating: 3, drillName: 'Gates and turns' },
    { date: '2026-11-18', rating: 2, drillName: 'Gates and turns' },
  ],
  'same-session check-ins are retained and sorted by their logged time',
);
assert.equal(normalized[1].observations.length, 3, 'general notes and repeated skill checks survive normalization');
assert.equal(
  normalized[1].observations.find((observation) => observation.id === 'note-avery-practice')?.skillKey,
  null,
  'a general practice note does not need a skill assignment',
);

const breakdown = attendanceBreakdown(normalized[1]);
assert.deepEqual(
  JSON.parse(JSON.stringify(breakdown)),
  { present: 1, absent: 0, excused: 1, unmarked: 0, marked: 2, total: 2 },
  'attendance breakdown counts present, absent, excused, and unmarked players',
);
assert.deepEqual(
  JSON.parse(JSON.stringify(sessionSkillKeys(normalized[1]))),
  ['firstTouch', 'ballControl'],
  'session skills combine drill targets and logged check-ins without duplicates',
);
const drillSummary = drillCheckIns(normalized[1], 'drill-first-touch');
assert.equal(drillSummary.count, 2, 'drill check-ins count only observations linked to the drill');
assert.equal(drillSummary.ratedCount, 2, 'drill check-ins count only rated observations');
assert.equal(drillSummary.averageRating, 2.5, 'drill check-ins average their ratings');
assert.equal(drillCheckIns(normalized[1], 'missing-drill').count, 0, 'missing drills have no check-ins');
const insights = practiceInsights([normalized[0], normalized[1]], '2026-11-20');
assert.deepEqual(
  JSON.parse(JSON.stringify(insights)),
  {
    sessions: 2,
    upcoming: 1,
    markedAttendance: 2,
    present: 1,
    attendanceRate: 50,
    drills: 2,
    targetSkills: 2,
    checkIns: 4,
    ratedCheckIns: 3,
    averageRating: 3,
  },
  'practice insights summarize attendance, drills, skills, and check-ins across sessions',
);
const unmarkedInsights = practiceInsights([secondSession], '2026-11-20');
assert.equal(unmarkedInsights.attendanceRate, null, 'attendance rate is null until attendance is marked');
assert.equal(unmarkedInsights.averageRating, 4, 'average rating ignores note-only observations');

const rosterA = {
  id: 'roster-a',
  name: 'Blue · Fall 2026',
  teamId: 'team-a',
  seasonId: 'season-a',
  practiceSessions: [firstSession],
};
const rosterB = {
  id: 'roster-b',
  name: 'Red · Fall 2026',
  teamId: 'team-b',
  seasonId: 'season-b',
  practiceSessions: [secondSession],
};
const seasonArchive = parseSeasonsTransferFile(createSeasonsTransferFile({
  clubs: [],
  teams: [],
  seasons: [],
  rosters: [rosterA, rosterB],
}));
assert.equal(
  normalizePracticeSessions(seasonArchive.rosters[0].practiceSessions)[0].id,
  'practice-2026-11-18',
  'season archives preserve each roster’s own practice sessions',
);
assert.equal(
  normalizePracticeSessions(seasonArchive.rosters[1].practiceSessions)[0].id,
  'practice-2026-11-25',
  'practice records stay isolated between archived teams and seasons',
);

const practiceArchive = parsePracticeTransferFile(createPracticeTransferFile(
  { id: rosterA.id, name: rosterA.name },
  [firstSession],
));
assert.equal(practiceArchive.roster.id, rosterA.id, 'standalone practice files retain their source roster identity');
assert.equal(practiceArchive.sessions.length, 1, 'standalone practice files retain the complete session count');
assert.equal(practiceArchive.sessions[0].attendance[1].status, 'excused', 'standalone practice files preserve attendance');
assert.equal(practiceArchive.sessions[0].drills[0].name, 'Gates and turns', 'standalone practice files preserve drills');
assert.equal(
  practiceArchive.sessions[0].observations[0].rating,
  2,
  'standalone practice files preserve player skill progress',
);

const warmupPlan = {
  calisthenics: ['Jogging', 'High knees'],
  stretches: ['Dynamic leg swings'],
  warmupDrills: ['Passing gates', '1v1 channel'],
};
const warmupOrganization = normalizeOrganizationData({
  clubs: [{ id: 'warmup-club', name: 'Warmup Club', abbreviation: 'WUC' }],
  teams: [{
    id: 'warmup-team',
    clubId: 'warmup-club',
    name: 'Warmup Team',
    abbreviation: 'WUT',
    warmupPlan: {
      ...warmupPlan,
      calisthenics: ['Jogging', ' jogging ', '', 42],
      warmupDrills: ['Passing gates', '1v1 channel', 'passing gates'],
    },
  }],
  seasons: [],
}, []);
assert.deepEqual(
  JSON.parse(JSON.stringify(warmupOrganization.teams[0].warmupPlan)),
  { ...warmupPlan, calisthenics: ['Jogging'], warmupDrills: ['Passing gates', '1v1 channel'] },
  'team warmups normalize bounded text, discard blanks, and deduplicate without losing their categories',
);
const legacyWarmupOrganization = normalizeOrganizationData({
  clubs: [{ id: 'warmup-club', name: 'Warmup Club', abbreviation: 'WUC' }],
  teams: [{ id: 'legacy-warmup-team', clubId: 'warmup-club', name: 'Legacy Team' }],
  seasons: [],
}, []);
assert.deepEqual(
  JSON.parse(JSON.stringify(legacyWarmupOrganization.teams[0].warmupPlan)),
  { calisthenics: [], stretches: [], warmupDrills: [] },
  'older team records safely migrate with no default warmups',
);
const warmupSeasonArchive = parseSeasonsTransferFile(createSeasonsTransferFile({
  clubs: warmupOrganization.clubs,
  teams: warmupOrganization.teams,
  seasons: [{ id: 'warmup-season', name: 'Fall 2026', startDate: '2026-08-01', endDate: '2026-11-30' }],
  rosters: [{ id: 'warmup-roster', name: 'Warmup Team · Fall 2026' }],
}));
assert.deepEqual(
  JSON.parse(JSON.stringify(warmupSeasonArchive.teams[0].warmupPlan)),
  JSON.parse(JSON.stringify(warmupOrganization.teams[0].warmupPlan)),
  'season exports include team warmup defaults',
);
assert.throws(
  () => parsePracticeTransferFile(JSON.stringify({
    format: 'pitch-control-practices',
    version: 1,
    roster: { id: rosterA.id, name: rosterA.name },
    sessions: [{ ...firstSession, id: '' }],
  })),
  /invalid or duplicated/,
  'invalid sessions are rejected instead of being silently dropped',
);

const backup = parseBackupTransferFile(createBackupTransferFile({
  savedTeams: [rosterA, rosterB],
  practiceSessions: [firstSession],
  clubs: warmupOrganization.clubs,
  teams: warmupOrganization.teams,
}));
assert.equal(
  normalizePracticeSessions(backup.data.savedTeams[0].practiceSessions)[0].id,
  'practice-2026-11-18',
  'full backups preserve practice records in saved team snapshots',
);
assert.deepEqual(
  JSON.parse(JSON.stringify(backup.data.teams[0].warmupPlan)),
  JSON.parse(JSON.stringify(warmupOrganization.teams[0].warmupPlan)),
  'full backups preserve team warmup defaults',
);

const repeatedDates = generatePracticeDates('2026-11-23', '2026-11-30', [1, 3]);
assert.deepEqual(
  JSON.parse(JSON.stringify(repeatedDates)),
  ['2026-11-23', '2026-11-25', '2026-11-30'],
  'weekly schedules include selected weekdays at both ends of the date range',
);
assert.deepEqual(JSON.parse(JSON.stringify(generatePracticeDates('2026-11-30', '2026-11-23', [1]))), [],
  'reversed schedule date ranges are rejected');
assert.deepEqual(JSON.parse(JSON.stringify(generatePracticeDates('2026-11-23', '2026-11-30', []))), [],
  'a schedule without selected weekdays creates no sessions');
const timedSession = normalizePracticeSessions([{ ...firstSession, id: 'timed', time: '17:30' }])[0];
assert.equal(timedSession.time, '17:30', 'optional local practice start times survive normalization');
assert.equal(normalizePracticeSessions([{ ...firstSession, id: 'invalid-time', time: '25:99' }])[0].time, null,
  'invalid practice times are discarded safely');

const demoRoster = clubDemoArchive.rosters.find(
  (roster) => roster.id === 'pc-demo-roster-northstar-u12-blue-fall-2026',
);
assert.ok(demoRoster, 'the club demo includes its featured test roster');
const demoSessions = normalizePracticeSessions(demoRoster.practiceSessions);
assert.ok(demoSessions.length >= 10, 'the featured demo roster includes a useful practice history');
assert.ok(demoSessions.some((session) => session.drills.length >= 2), 'demo practices include multi-drill plans');
assert.ok(demoSessions.some((session) => session.drills.length === 0), 'demo includes an attendance-only session');
assert.ok(demoSessions.some((session) => session.attendance.some((entry) => entry.status === 'absent')), 'demo includes absences');
assert.ok(demoSessions.some((session) => session.attendance.some((entry) => entry.status === 'excused')), 'demo includes excused attendance');
assert.ok(demoSessions.some((session) => session.observations.length > 0), 'demo includes player skill observations');
assert.ok(demoSessions.some((session) => session.time === null), 'demo includes an all-day practice');
assert.ok(demoSessions.some((session) => session.date === '2026-11-26'), 'demo includes a practice on the current calendar date');
const upcomingDemoPractice = demoSessions.find((session) => session.date === '2026-11-28');
assert.equal(upcomingDemoPractice?.time, '10:00', 'demo includes a timed upcoming session');
assert.ok(upcomingDemoPractice?.attendance.every((entry) => entry.status === null), 'upcoming session attendance is unmarked');
const demoInsights = practiceInsights(demoSessions, '2026-11-26');
assert.ok(demoInsights.attendanceRate !== null && demoInsights.attendanceRate > 0,
  'demo practices report a real attendance rate');
assert.ok(demoInsights.drills > 0 && demoInsights.targetSkills > 0,
  'demo practices report drills and target skills');
assert.ok(demoInsights.ratedCheckIns > 0 && demoInsights.averageRating !== null,
  'demo practices report rated skill check-ins');
const firstTouchHistory = getPracticeSkillHistory(demoSessions, 'pc-demo-player-02', 'firstTouch');
assert.ok([2, 3, 4].every((rating) => firstTouchHistory.some((entry) => entry.rating === rating)),
  'demo data shows player skill progress over multiple practices');
const initialDemoMerge = mergePracticeSessions([], demoRoster.practiceSessions);
assert.equal(initialDemoMerge.added, demoSessions.length, 'demo practices can be added to an existing sample roster');
const repeatedDemoMerge = mergePracticeSessions(initialDemoMerge.sessions, demoRoster.practiceSessions);
assert.equal(repeatedDemoMerge.added, 0, 'reloading demo data does not duplicate its practices');
assert.equal(repeatedDemoMerge.sessions.length, initialDemoMerge.sessions.length,
  'reloading demo data preserves one copy of each sample practice');
const partialDemoMerge = mergePracticeSessions(demoSessions.slice(0, 4), demoRoster.practiceSessions);
assert.equal(partialDemoMerge.added, demoSessions.length - 4,
  'importing a demo into an existing roster adds its missing practices');
assert.equal(partialDemoMerge.sessions.length, demoSessions.length,
  'importing a demo into an existing roster keeps existing sessions and adds the rest');

console.log('PASS: practice records validate and archive; weekday schedules are inclusive, bounded, and preserve optional times.');

const plain = (value) => JSON.parse(JSON.stringify(value));

async function verifyBackupFolderSave() {
  const { saveBackupTextToFolder } = loadTypeScript('components/transfer/backupFolder.ts');
  const calls = [];
  const storage = (overrides = {}) => ({
    requestDirectoryPermissionsAsync: async () => ({ granted: true, directoryUri: 'content://folder' }),
    createFileAsync: async (directoryUri, fileName, mimeType) => {
      calls.push(['create', directoryUri, fileName, mimeType]);
      return `content://folder/${fileName}.json`;
    },
    writeAsStringAsync: async (uri, contents, options) => {
      calls.push(['write', uri, contents, options]);
    },
    deleteAsync: async (uri, options) => {
      calls.push(['delete', uri, options]);
    },
    ...overrides,
  });
  const saved = await saveBackupTextToFolder({
    storage: storage(),
    contents: '{"format":"pitch-control-backup"}',
    stamp: '2026-12-18T10-00-00-000Z',
    onSaved: async () => { calls.push(['saved']); },
  });
  assert.deepEqual(plain(saved), {
    kind: 'saved', fileName: 'pitch-control-backup-2026-12-18T10-00-00-000Z',
  });
  assert.deepEqual(calls.map(([name]) => name), ['create', 'write', 'saved'],
    'a folder backup writes the backup before recording it as saved');
  assert.deepEqual(calls[0], [
    'create', 'content://folder', 'pitch-control-backup-2026-12-18T10-00-00-000Z', 'application/json',
  ], 'a folder backup creates its dated JSON file in the chosen folder');
  assert.deepEqual(plain(calls[1]), [
    'write', 'content://folder/pitch-control-backup-2026-12-18T10-00-00-000Z.json',
    '{"format":"pitch-control-backup"}', { encoding: 'utf8' },
  ], 'a folder backup writes the full backup JSON');

  const canceledCalls = [];
  const canceled = await saveBackupTextToFolder({
    storage: storage({
      requestDirectoryPermissionsAsync: async () => ({ granted: false }),
      createFileAsync: async (...args) => { canceledCalls.push(args); return 'unused'; },
      writeAsStringAsync: async (...args) => { canceledCalls.push(args); },
      deleteAsync: async (...args) => { canceledCalls.push(args); },
    }),
    contents: '{}',
    stamp: 'stamp',
    onSaved: async () => { canceledCalls.push(['saved']); },
  });
  assert.deepEqual(plain(canceled), { kind: 'canceled' });
  assert.deepEqual(canceledCalls, [], 'a canceled folder choice writes no backup and clears no reminder');

  const failedCalls = [];
  const failed = await saveBackupTextToFolder({
    storage: storage({
      createFileAsync: async (directoryUri, fileName, mimeType) => {
        failedCalls.push(['create', directoryUri, fileName, mimeType]);
        return 'content://folder/partial.json';
      },
      writeAsStringAsync: async () => {
        failedCalls.push(['write']);
        throw new Error('disk full');
      },
      deleteAsync: async (uri, options) => { failedCalls.push(['delete', uri, options]); },
    }),
    contents: '{}',
    stamp: 'stamp',
    onSaved: async () => { failedCalls.push(['saved']); },
  });
  assert.deepEqual(plain(failed), { kind: 'error' });
  assert.equal(failedCalls.some(([name]) => name === 'saved'), false,
    'a failed folder backup does not clear the backup reminder');
  assert.deepEqual(plain(failedCalls.find(([name]) => name === 'delete')),
    ['delete', 'content://folder/partial.json', { idempotent: true }],
    'a failed folder backup removes the partial file');

  const denied = await saveBackupTextToFolder({
    storage: storage({
      requestDirectoryPermissionsAsync: async () => { throw new Error('permission unavailable'); },
    }),
    contents: '{}',
    stamp: 'stamp',
    onSaved: async () => { throw new Error('a denied folder save must not record a backup'); },
  });
  assert.deepEqual(plain(denied), { kind: 'error' });
}

verifyBackupFolderSave().then(() => {
  console.log('PASS: Android folder backups write before saving and clean up failed writes.');
}).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
