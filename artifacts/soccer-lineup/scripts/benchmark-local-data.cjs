const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

function createStorageMock() {
  const values = new Map();
  const writes = { slicePairs: 0, manifestWrites: 0 };
  return {
    values,
    writes,
    resetWrites() {
      writes.slicePairs = 0;
      writes.manifestWrites = 0;
    },
    async getItem(key) {
      return values.get(key) ?? null;
    },
    async multiGet(keys) {
      return keys.map((key) => [key, values.get(key) ?? null]);
    },
    async setItem(key, value) {
      if (key.endsWith('.manifest')) writes.manifestWrites += 1;
      values.set(key, value);
    },
    async multiSet(entries) {
      writes.slicePairs += entries.length;
      for (const [key, value] of entries) values.set(key, value);
    },
    async multiRemove(keys) {
      for (const key of keys) values.delete(key);
    },
    async removeItem(key) {
      values.delete(key);
    },
  };
}

function loadPersistence(storage) {
  const moduleFile = path.resolve(__dirname, '..', 'data/localDataPersistence.ts');
  const module = { exports: {} };
  const source = ts.transpileModule(fs.readFileSync(moduleFile, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  let randomCall = 0;
  const cryptoMock = {
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
    async digestStringAsync(_algorithm, value) {
      return createHash('sha256').update(value).digest('hex');
    },
    async getRandomBytesAsync(size) {
      randomCall += 1;
      return Uint8Array.from({ length: size }, (_unused, index) => (index + randomCall) % 255);
    },
  };
  const performanceMock = {
    performanceNow: () => performance.now(),
    utf8ByteLength: (value) => Buffer.byteLength(value, 'utf8'),
    recordStartupMeasurement() {},
    recordStartupFailure() {},
    recordPersistenceMeasurement() {},
    recordPersistenceFailure() {},
  };

  vm.runInNewContext(source, {
    module,
    exports: module.exports,
    require(name) {
      if (name === '@react-native-async-storage/async-storage') return storage;
      if (name === 'expo-crypto') return cryptoMock;
      if (name === 'react-native') return { Platform: { OS: 'android' } };
      if (name === './localDataEncryption') {
        return {
          encryptLocalData: async (value) => value,
          decryptLocalData: async (value) => value,
        };
      }
      if (name === './performanceDiagnostics') return performanceMock;
      throw new Error(`Unexpected benchmark import: ${name}`);
    },
    Buffer,
    Date,
    JSON,
    Map,
    Math,
    Number,
    Object,
    Promise,
    RegExp,
    Set,
    String,
    Uint8Array,
  }, { filename: moduleFile });
  return module.exports;
}

function makePlayers(teamIndex, count) {
  return Array.from({ length: count }, (_unused, index) => ({
    id: `synthetic-${teamIndex}-player-${index}`,
    firstName: `Player${index}`,
    lastName: `Team${teamIndex}`,
    nickname: `P${index}`,
    goalkeeper: index === 0,
    preferredPositions: [],
    coachPositions: [],
    ratings: { pace: 70, stamina: 68, passing: 72 },
  }));
}

function makeMatch(teamIndex, matchIndex) {
  const recordedAt = new Date(Date.UTC(2024, 0, 1 + (matchIndex % 360))).toISOString();
  return {
    id: `synthetic-${teamIndex}-match-${matchIndex}`,
    gameNumber: matchIndex + 1,
    opponentName: `Synthetic Opponent ${matchIndex % 20}`,
    date: recordedAt.slice(0, 10),
    time: '10:00',
    location: 'Synthetic field',
    status: 'ended',
    elapsedSeconds: 5400,
    goals: [{
      id: `goal-${teamIndex}-${matchIndex}`,
      scorerId: `synthetic-${teamIndex}-player-${matchIndex % 18}`,
      scorerName: `Player${matchIndex % 18}`,
      minute: 12 + (matchIndex % 70),
      recordedAt,
    }],
    actions: Array.from({ length: 4 }, (_unused, eventIndex) => ({
      id: `action-${teamIndex}-${matchIndex}-${eventIndex}`,
      playerId: `synthetic-${teamIndex}-player-${eventIndex}`,
      playerName: `Player${eventIndex}`,
      type: ['pass', 'shot', 'tackle', 'save'][eventIndex],
      minute: 5 + eventIndex * 10,
      recordedAt,
    })),
    substitutions: [],
    opponentEvents: [],
    absentPlayerIds: [],
    captainPlayerIds: [],
    lineupChanges: [],
  };
}

function makePractice(teamIndex, practiceIndex) {
  return {
    id: `synthetic-${teamIndex}-practice-${practiceIndex}`,
    date: new Date(Date.UTC(2025, 0, 1 + (practiceIndex % 360))).toISOString().slice(0, 10),
    durationMinutes: 75,
    attendance: [],
    notes: 'Synthetic practice notes for local performance measurement.',
    drills: [],
  };
}

function makeData({ teamCount, historyMatchesPerTeam, historyPracticesPerTeam }) {
  const savedTeams = Array.from({ length: teamCount }, (_unused, teamIndex) => ({
    id: `synthetic-team-${teamIndex}`,
    name: `Synthetic Team ${teamIndex}`,
    clubId: `synthetic-club-${teamIndex % 5}`,
    teamId: `synthetic-squad-${teamIndex}`,
    seasonId: `synthetic-season-${teamIndex % 8}`,
    updatedAt: '2025-01-01T00:00:00.000Z',
    players: makePlayers(teamIndex, 18),
    formationId: '4-3-3',
    savedLineups: [],
    matches: Array.from(
      { length: historyMatchesPerTeam },
      (_item, matchIndex) => makeMatch(teamIndex, matchIndex),
    ),
    practiceSessions: Array.from(
      { length: historyPracticesPerTeam },
      (_item, practiceIndex) => makePractice(teamIndex, practiceIndex),
    ),
  }));
  return {
    activeTeamId: savedTeams[0]?.id ?? null,
    players: makePlayers(-1, 18),
    formationId: '4-3-3',
    matches: Array.from({ length: 80 }, (_unused, index) => makeMatch(-1, index)),
    practiceSessions: Array.from({ length: 40 }, (_unused, index) => makePractice(-1, index)),
    savedTeams,
    darkMode: true,
    buttonSpacing: 'standard',
    ageGroup: 'u12',
  };
}

function median(values) {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function round(value) {
  return Math.round(value * 10) / 10;
}

function storedBytes(storage) {
  let total = 0;
  for (const [key, value] of storage.values) {
    total += Buffer.byteLength(key, 'utf8') + Buffer.byteLength(value, 'utf8');
  }
  return total;
}

async function runScenario(scenario) {
  const storage = createStorageMock();
  const persistence = loadPersistence(storage);
  let data = makeData(scenario);

  let startedAt = performance.now();
  await persistence.persistLocalDataSnapshot(data);
  const initialWriteMs = performance.now() - startedAt;
  const initialStorageBytes = storedBytes(storage);

  const loadSamples = [];
  let loadedData = null;
  for (let index = 0; index < 3; index += 1) {
    startedAt = performance.now();
    loadedData = await persistence.loadLocalDataSnapshot();
    loadSamples.push(performance.now() - startedAt);
    assert.equal(loadedData.savedTeams.length, scenario.teamCount);
  }
  data = loadedData;

  storage.resetWrites();
  startedAt = performance.now();
  await persistence.persistLocalDataSnapshot(data);
  const unchangedWriteMs = performance.now() - startedAt;
  assert.equal(storage.writes.slicePairs, 0, 'unchanged data writes no slices');
  assert.equal(storage.writes.manifestWrites, 0, 'unchanged data does not rewrite the manifest');

  const settingSamples = [];
  for (let index = 0; index < 5; index += 1) {
    data = { ...data, buttonSpacing: data.buttonSpacing === 'standard' ? 'compact' : 'standard' };
    storage.resetWrites();
    startedAt = performance.now();
    await persistence.persistLocalDataSnapshot(data);
    settingSamples.push(performance.now() - startedAt);
    assert.equal(storage.writes.slicePairs, 1, 'a global setting change writes only the global slice');
  }

  // One goal, as the app saves it: the match changes in the live list and in
  // the saved team copy, and the team record gets a new updatedAt.
  const team = data.savedTeams[0];
  const updatedTeam = {
    ...team,
    updatedAt: new Date(Date.now() + 1000).toISOString(),
    matches: team.matches.map((match, index) =>
      index === 0 ? { ...match, elapsedSeconds: match.elapsedSeconds + 1 } : match,
    ),
  };
  data = {
    ...data,
    matches: data.matches.map((match, index) =>
      index === 0 ? { ...match, elapsedSeconds: match.elapsedSeconds + 1 } : match,
    ),
    savedTeams: [updatedTeam, ...data.savedTeams.slice(1)],
  };
  storage.resetWrites();
  startedAt = performance.now();
  await persistence.persistLocalDataSnapshot(data);
  const goalWriteMs = performance.now() - startedAt;
  const goalSlices = storage.writes.slicePairs;
  const goalManifests = storage.writes.manifestWrites;
  assert.equal(
    goalSlices,
    4,
    'a goal rewrites the live match, the saved copy, the team record and the settings index',
  );
  assert.equal(goalManifests, 1, 'a goal rewrites the manifest');

  return {
    scenario: scenario.name,
    savedTeams: scenario.teamCount,
    historicalMatches: scenario.teamCount * scenario.historyMatchesPerTeam,
    totalMatches: scenario.teamCount * scenario.historyMatchesPerTeam + 80,
    activePlayers: data.players.length,
    storedDataMB: round(initialStorageBytes / (1024 * 1024)),
    initialSaveMs: round(initialWriteMs),
    startupLoadMedianMs: round(median(loadSamples)),
    unchangedSaveMs: round(unchangedWriteMs),
    settingsSaveMedianMs: round(median(settingSamples)),
    goalSaveMs: round(goalWriteMs),
    writtenSlicesAfterSettingChange: 1,
    writtenSlicesAfterGoalChange: goalSlices,
  };
}

async function main() {
  const scenarios = [
    { name: 'Small', teamCount: 5, historyMatchesPerTeam: 20, historyPracticesPerTeam: 12 },
    { name: 'Medium', teamCount: 30, historyMatchesPerTeam: 80, historyPracticesPerTeam: 30 },
    { name: 'Large', teamCount: 80, historyMatchesPerTeam: 150, historyPracticesPerTeam: 50 },
  ];
  const results = [];
  for (const scenario of scenarios) results.push(await runScenario(scenario));
  console.table(results);
  console.log('These timings use synthetic data, identity crypto, and in-memory storage; they exclude device encryption and real AsyncStorage I/O.');
  console.log(`BENCHMARK_RESULT ${JSON.stringify(results)}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
