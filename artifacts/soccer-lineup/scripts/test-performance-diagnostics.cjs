const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const file = path.resolve(__dirname, '..', 'data/performanceDiagnostics.ts');
const testModule = { exports: {} };
const source = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;

vm.runInNewContext(source, {
  module: testModule,
  exports: testModule.exports,
  Date,
  Math,
  Number,
  Object,
  Set,
  unescape,
  encodeURIComponent,
  require(name) {
    if (name === 'react') {
      return {
        useEffect() {},
        useSyncExternalStore(_subscribe, getSnapshot) {
          return getSnapshot();
        },
      };
    }
    throw new Error(`Unexpected diagnostics import: ${name}`);
  },
}, { filename: file });

const diagnostics = testModule.exports;
const sensitiveMarker = 'PRIVATE-PLAYER-NAME';
diagnostics.recordStartupMeasurement({
  savedTeams: [{ id: 'team-id', name: 'PRIVATE-TEAM-NAME' }],
  players: [{ firstName: sensitiveMarker }],
  matches: [{ notes: 'PRIVATE-MATCH-NOTE' }],
  practiceSessions: [],
}, 42.25, 12000);
diagnostics.recordStartupReady(58.75);
diagnostics.recordPersistenceMeasurement({
  durationMs: 11.5,
  bytesWritten: 2048,
  serializationMs: 2.1,
  encryptionMs: 3.4,
  storageWriteMs: 4.2,
  slicesWritten: 1,
  slicesSkipped: 7,
});
diagnostics.recordCoalescedPersistenceUpdate();
diagnostics.recordScreenCommit('Roster');
diagnostics.recordScreenCommit('Roster');
diagnostics.recordWearablePoll({
  durationMs: 6.25,
  queueSize: 3,
  oldestEventAgeMs: 9000,
  failed: false,
});

assert.equal(diagnostics.utf8ByteLength('abc'), 3, 'UTF-8 byte length counts ASCII text');
assert.equal(diagnostics.utf8ByteLength('é'), 2, 'UTF-8 byte length counts two-byte characters');
assert.equal(diagnostics.utf8ByteLength('\u{1F600}'), 4, 'UTF-8 byte length counts surrogate pairs as four bytes');

const beforeReset = diagnostics.usePerformanceDiagnostics();
assert.equal(beforeReset.startup.storageReadMs, 42.3);
assert.equal(beforeReset.startup.readyDurationMs, 58.8);
assert.equal(beforeReset.startup.teamCount, 1);
assert.equal(beforeReset.startup.activePlayerCount, 1);
assert.equal(beforeReset.persistence.saves, 1);
assert.equal(beforeReset.persistence.totalBytesWritten, 2048);
assert.equal(beforeReset.persistence.lastSlicesSkipped, 7);
assert.equal(beforeReset.persistence.coalescedUpdates, 1);
assert.equal(beforeReset.screenCommits.Roster, 2);
assert.equal(beforeReset.wearable.largestQueueSize, 3);
assert.equal(JSON.stringify(beforeReset).includes('PRIVATE'), false, 'diagnostics never retain player or note text');

diagnostics.resetPerformanceCounters();
const afterReset = diagnostics.usePerformanceDiagnostics();
assert.equal(afterReset.startup.storageReadMs, 42.3, 'reset keeps the startup baseline');
assert.equal(afterReset.persistence.saves, 0);
assert.equal(afterReset.persistence.coalescedUpdates, 0);
assert.equal(afterReset.screenCommits.Roster, 0);
assert.equal(afterReset.wearable.polls, 0);
console.log('PASS: local diagnostics aggregate timings and counts without retaining personal data.');
