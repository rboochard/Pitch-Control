// Version 2 to version 3 storage migration.
// Version 2 keeps a whole team history in one slice; version 3 keeps one
// match per slice. Run: pnpm run test:local-data-migration
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const MANIFEST_KEY = 'soccer-lineup.local-data.v2.manifest';
const TEAM_ID = 'team-a';
const TEAM_HASH = createHash('sha256').update(TEAM_ID).digest('hex');
const TEAM_CORE_KEY = 'team-' + TEAM_HASH + '-core';
const TEAM_HISTORY_KEY = 'team-' + TEAM_HASH + '-history';
const V2_KEYS = {
  global: 'v2-global',
  'active-core': 'v2-active-core',
  'active-history': 'v2-active-history',
  [TEAM_CORE_KEY]: 'v2-' + TEAM_CORE_KEY,
  [TEAM_HISTORY_KEY]: 'v2-' + TEAM_HISTORY_KEY,
};

function createStorage() {
  const values = new Map();
  const writes = { slices: 0, manifests: 0, failSlices: false };
  return {
    values,
    writes,
    async getItem(key) { return values.has(key) ? values.get(key) : null; },
    async multiGet(keys) { return keys.map((key) => [key, values.has(key) ? values.get(key) : null]); },
    async setItem(key, value) {
      if (key.endsWith('.manifest')) writes.manifests += 1;
      values.set(key, value);
    },
    async multiSet(entries) {
      if (writes.failSlices) throw new Error('simulated storage failure');
      writes.slices += entries.length;
      for (const [key, value] of entries) values.set(key, value);
    },
    async multiRemove(keys) { for (const key of keys) values.delete(key); },
    async removeItem(key) { values.delete(key); },
  };
}

// Each call builds a new module, so the in-memory cache starts empty,
// exactly like a relaunch of the app.
function openStore(storage) {
  const moduleFile = path.resolve(__dirname, '..', 'data/localDataPersistence.ts');
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(moduleFile, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  let randomCalls = 0;
  vm.runInNewContext(source, {
    module,
    exports: module.exports,
    Buffer, Date, JSON, Map, Math, Number, Object, Promise, RegExp, Set, String, Uint8Array,
    require(name) {
      if (name === '@react-native-async-storage/async-storage') return storage;
      if (name === 'expo-crypto') {
        return {
          CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
          async digestStringAsync(_algorithm, value) {
            return createHash('sha256').update(value).digest('hex');
          },
          async getRandomBytesAsync(size) {
            randomCalls += 1;
            return Uint8Array.from({ length: size }, (_unused, index) => (index + randomCalls) % 255);
          },
        };
      }
      if (name === 'react-native') return { Platform: { OS: 'android' } };
      if (name === './localDataEncryption') {
        return { encryptLocalData: async (value) => value, decryptLocalData: async (value) => value };
      }
      if (name === './performanceDiagnostics') {
        return {
          performanceNow: () => performance.now(),
          utf8ByteLength: (value) => Buffer.byteLength(value, 'utf8'),
          recordStartupMeasurement() {},
          recordStartupFailure() {},
          recordPersistenceMeasurement() {},
          recordPersistenceFailure() {},
        };
      }
      throw new Error('Unexpected import in test: ' + name);
    },
  }, { filename: moduleFile });
  return module.exports;
}

function makeMatch(id, goals) {
  return {
    id,
    gameNumber: 1,
    opponentName: 'Rivals',
    date: '2026-01-01',
    time: '10:00',
    status: 'ended',
    elapsedSeconds: 5400,
    goals: goals || [],
    actions: [],
    substitutions: [],
    opponentEvents: [],
    absentPlayerIds: [],
    captainPlayerIds: [],
    lineupChanges: [],
    startingLineup: [],
    opponentRoster: [],
  };
}

function seedVersion2(storage, matches) {
  storage.values.clear();
  storage.writes.slices = 0;
  storage.writes.manifests = 0;
  storage.values.set(MANIFEST_KEY, JSON.stringify({
    version: 2,
    slices: V2_KEYS,
    teams: [{ id: TEAM_ID, hash: TEAM_HASH }],
  }));
  storage.values.set(V2_KEYS.global, JSON.stringify({
    activeTeamId: TEAM_ID,
    darkMode: true,
    language: 'en',
  }));
  storage.values.set(V2_KEYS['active-core'], JSON.stringify({
    players: [{ id: 'player-1', firstName: 'Ada' }],
    formationId: '4-3-3',
    tactics: {},
    phases: {},
    kit: {},
    ageGroup: 'u12',
    modelProfile: {},
    assignments: {},
    keeperAtTop: true,
    savedLineups: [],
    activeLineupId: null,
    nextGameNumber: 9,
    activeMatchId: 'old-1',
  }));
  storage.values.set(V2_KEYS['active-history'], JSON.stringify({
    matches,
    practiceSessions: [{ id: 'practice-1' }],
  }));
  storage.values.set(V2_KEYS[TEAM_CORE_KEY], JSON.stringify({
    id: TEAM_ID,
    name: 'Team A',
    clubId: 'club',
    teamId: 'team',
    seasonId: 'season',
    updatedAt: '2026-01-01T00:00:00.000Z',
  }));
  storage.values.set(V2_KEYS[TEAM_HISTORY_KEY], JSON.stringify({
    matches: [makeMatch('team-old-1', [{ id: 'team-goal' }])],
    practiceSessions: [{ id: 'team-practice' }],
  }));
}

function matchIds(data) {
  return data.matches.map((match) => match.id).join(',');
}

let passed = 0;
function ok(label) {
  passed += 1;
  console.log('ok - ' + label);
}

async function main() {
  // A version 2 store, as the app wrote it before this change.
  const storage = createStorage();
  seedVersion2(storage, [makeMatch('old-1', [{ id: 'goal-1' }]), makeMatch('old-2')]);

  let store = openStore(storage);
  const v2 = await store.loadLocalDataSnapshot();
  assert.equal(matchIds(v2), 'old-1,old-2', 'two matches load');
  assert.equal(v2.matches[0].goals.length, 1, 'goals load');
  assert.equal(v2.practiceSessions[0].id, 'practice-1');
  assert.equal(v2.savedTeams[0].matches[0].id, 'team-old-1');
  assert.equal(v2.savedTeams[0].practiceSessions[0].id, 'team-practice');
  assert.equal(v2.savedTeams[0].name, 'Team A');
  assert.equal(v2.darkMode, true);
  assert.equal(v2.activeTeamId, TEAM_ID);
  ok('version 2 data loads');

  // The first save after the update writes the version 3 layout.
  await store.persistLocalDataSnapshot(v2);
  const manifest = JSON.parse(storage.values.get(MANIFEST_KEY));
  assert.equal(manifest.version, 3, 'manifest is version 3');
  assert.equal(manifest.activeMatchIds.join(','), 'old-1,old-2', 'order kept');
  assert.equal(manifest.teams[0].matchIds.join(','), 'team-old-1');
  assert.equal(storage.values.has(V2_KEYS['active-history']), false, 'whole history removed');
  assert.equal(storage.values.has(V2_KEYS[TEAM_HISTORY_KEY]), false, 'team history removed');
  for (const key of Object.values(manifest.slices)) {
    assert.equal(storage.values.has(key), true, 'referenced slice exists: ' + key);
  }
  const activeSlices = [...storage.values.keys()].filter((key) => key.includes('.active-match.'));
  assert.equal(activeSlices.length, 2, 'one slice per active match');
  ok('first save writes version 3 and removes the history slices');

  // One match edit must touch one slice only.
  storage.writes.slices = 0;
  storage.writes.manifests = 0;
  const edited = { ...v2.matches[0], goals: [...v2.matches[0].goals, { id: 'goal-2' }] };
  await store.persistLocalDataSnapshot({ ...v2, matches: [edited, v2.matches[1]] });
  assert.equal(storage.writes.slices, 1, 'one match edit writes one slice');
  ok('one match edit writes one slice');

  // The manifest is rewritten because the edited slice has a new key.
  store = openStore(storage);
  const v3 = await store.loadLocalDataSnapshot();
  assert.equal(v3.matches[0].goals.length, 2, 'edit kept');
  assert.equal(matchIds(v3), 'old-1,old-2', 'order kept');
  assert.equal(v3.practiceSessions[0].id, 'practice-1');
  assert.equal(v3.savedTeams[0].matches[0].id, 'team-old-1');
  assert.equal(v3.savedTeams[0].practiceSessions[0].id, 'team-practice');
  assert.equal(v3.savedTeams[0].name, 'Team A');
  ok('a relaunch keeps the edit, the order and the saved team');

  storage.writes.slices = 0;
  storage.writes.manifests = 0;
  await store.persistLocalDataSnapshot(v3);
  assert.equal(storage.writes.slices, 0, 'no slice written');
  assert.equal(storage.writes.manifests, 0, 'no manifest written');
  ok('an unchanged save writes nothing');

  await store.persistLocalDataSnapshot({ ...v3, matches: [v3.matches[1]] });
  store = openStore(storage);
  const afterDelete = await store.loadLocalDataSnapshot();
  assert.equal(matchIds(afterDelete), 'old-2', 'deleted match is gone');
  const left = [...storage.values.keys()].filter((key) => key.includes('.active-match.'));
  assert.equal(left.length, 1, 'deleted match slice removed');
  ok('deleting a match removes only its slice');

  const added = { ...makeMatch('new-3'), opponentName: 'Added' };
  await store.persistLocalDataSnapshot({ ...afterDelete, matches: [...afterDelete.matches, added] });
  const afterAdd = await openStore(storage).loadLocalDataSnapshot();
  assert.equal(matchIds(afterAdd), 'old-2,new-3', 'added match kept');
  assert.equal(afterAdd.matches[1].opponentName, 'Added');
  ok('an added match survives a relaunch');
}

async function checksForOddData() {
  // A long id used to save fine and then make the store unreadable.
  const longStorage = createStorage();
  const longId = 'x'.repeat(600);
  seedVersion2(longStorage, [makeMatch(longId)]);
  const longStore = openStore(longStorage);
  await longStore.persistLocalDataSnapshot(await longStore.loadLocalDataSnapshot());
  const longReload = await openStore(longStorage).loadLocalDataSnapshot();
  assert.equal(longReload.matches.length, 1);
  assert.equal(longReload.matches[0].id, longId);
  ok('a 600 character match id stays readable');

  // Two matches with the same id must both survive.
  const dupeStorage = createStorage();
  seedVersion2(dupeStorage, [makeMatch('dupe'), { ...makeMatch('dupe'), opponentName: 'Second' }]);
  const dupeStore = openStore(dupeStorage);
  await dupeStore.persistLocalDataSnapshot(await dupeStore.loadLocalDataSnapshot());
  const dupeReload = await openStore(dupeStorage).loadLocalDataSnapshot();
  assert.equal(dupeReload.matches.length, 2);
  assert.equal(dupeReload.matches[0].id, 'dupe');
  assert.equal(dupeReload.matches[1].id, 'dupe');
  assert.equal(dupeReload.matches[1].opponentName, 'Second');
  ok('duplicate match ids keep both matches');

  // A failed slice write must leave the last good snapshot readable.
  const brokenStorage = createStorage();
  seedVersion2(brokenStorage, [makeMatch('safe-1')]);
  const brokenStore = openStore(brokenStorage);
  const safe = await brokenStore.loadLocalDataSnapshot();
  brokenStorage.writes.failSlices = true;
  await assert.rejects(
    brokenStore.persistLocalDataSnapshot({ ...safe, matches: [makeMatch('safe-2')] }),
    /simulated storage failure/,
  );
  brokenStorage.writes.failSlices = false;
  const stillGood = await openStore(brokenStorage).loadLocalDataSnapshot();
  assert.equal(matchIds(stillGood), 'safe-1');
  ok('a failed write leaves the last good snapshot readable');
}

main()
  .then(checksForOddData)
  .then(() => {
    console.log(passed + ' checks passed');
  })
  .catch((error) => {
    console.error('FAILED: ' + (error && error.message ? error.message : error));
    process.exitCode = 1;
  });
