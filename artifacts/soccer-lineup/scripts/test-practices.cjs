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
  normalizePracticeSessions,
} = loadTypeScript('data/practices.ts');
const {
  createBackupTransferFile,
  createSeasonsTransferFile,
  parseBackupTransferFile,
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

const history = getPracticeSkillHistory(normalized, 'player-a', 'firstTouch');
assert.deepEqual(
  JSON.parse(JSON.stringify(history.map(({ date, rating, drillName }) => ({ date, rating, drillName })))),
  [
    { date: '2026-11-25', rating: 4, drillName: 'Pressure receiving' },
    { date: '2026-11-18', rating: 2, drillName: 'Gates and turns' },
  ],
  'skill progress remains comparable across practice sessions',
);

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

const backup = parseBackupTransferFile(createBackupTransferFile({
  savedTeams: [rosterA, rosterB],
  practiceSessions: [firstSession],
}));
assert.equal(
  normalizePracticeSessions(backup.data.savedTeams[0].practiceSessions)[0].id,
  'practice-2026-11-18',
  'full backups preserve practice records in saved team snapshots',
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

console.log('PASS: practice records validate and archive; weekday schedules are inclusive, bounded, and preserve optional times.');
