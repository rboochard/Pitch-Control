const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const cache = new Map();
function loadTypeScript(file) {
  const requested = path.resolve(__dirname, '..', file);
  const absolute = path.extname(requested) === '.ts'
    ? requested
    : `${requested}.ts`;
  if (!fs.existsSync(absolute)) throw new Error(`Could not find TypeScript module: ${file}`);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const module = { exports: {} };
  cache.set(absolute, module);
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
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
  return module.exports;
}

const {
  createGameDayMatch,
  normalizeGameDayMatches,
  normalizeMatchCaptainIds,
} = loadTypeScript('data/gameday.ts');
const {
  createGamesTransferFile,
  mapImportedMatchPlayers,
  parseGamesTransferFile,
} = loadTypeScript('data/dataTransfer.ts');

assert.deepEqual(
  JSON.parse(JSON.stringify(normalizeMatchCaptainIds([' first ', 'first', '', null, 'second', 'third', 'fourth']))),
  ['first', 'second', 'third'],
  'captain IDs are trimmed, deduplicated, and capped at three',
);
assert.deepEqual(
  JSON.parse(JSON.stringify(normalizeMatchCaptainIds('not-an-array'))),
  [],
  'malformed captain data safely normalizes to no captains',
);
const match = createGameDayMatch(new Date('2026-11-24T12:00:00Z'));
assert.deepEqual(JSON.parse(JSON.stringify(match.captainPlayerIds)), [], 'new matches start without captains');

const captainMatch = normalizeGameDayMatches([{
  ...match,
  id: 'captain-match',
  captainPlayerIds: ['source-a', 'source-b', 'source-c'],
}])[0];
assert.deepEqual(
  JSON.parse(JSON.stringify(captainMatch.captainPlayerIds)),
  ['source-a', 'source-b', 'source-c'],
  'match captain selections survive the normal save/load normalization path',
);

const transferRoster = { id: 'roster-source', name: 'Source team', season: 'Fall 2026', players: [] };
const exported = parseGamesTransferFile(createGamesTransferFile(transferRoster, [captainMatch]));
assert.deepEqual(
  JSON.parse(JSON.stringify(exported.matches[0].captainPlayerIds)),
  ['source-a', 'source-b', 'source-c'],
  'all three captain selections survive games export and import',
);
assert.equal(exported.organization, undefined, 'older match files remain readable without organization metadata');
const sourceOrganization = {
  club: { id: 'club-source', name: 'Northstar', abbreviation: 'NSC' },
  team: { id: 'team-source', name: 'U12 Blue', abbreviation: 'N12B', clubId: 'club-source' },
  season: { id: 'season-source', name: 'Fall 2026', startDate: '2026-08-01', endDate: '2026-11-30' },
};
const organizationExport = parseGamesTransferFile(createGamesTransferFile(
  transferRoster,
  [captainMatch],
  undefined,
  [],
  undefined,
  sourceOrganization,
));
assert.deepEqual(
  JSON.parse(JSON.stringify(organizationExport.organization)),
  sourceOrganization,
  'Match JSON preserves linked Club, Team, and Season identity for the import preview',
);

const remapped = mapImportedMatchPlayers(
  [captainMatch],
  [
    { id: 'source-a', identityId: 'identity-a' },
    { id: 'source-b', identityId: 'identity-b' },
    { id: 'source-c', identityId: 'identity-c' },
  ],
  [
    { id: 'local-a', identityId: 'identity-a' },
    { id: 'local-b', identityId: 'identity-b' },
    { id: 'local-c', identityId: 'identity-c' },
  ],
);
assert.deepEqual(
  JSON.parse(JSON.stringify(remapped.matches[0].captainPlayerIds)),
  ['local-a', 'local-b', 'local-c'],
  'captain selections remap with player identities during import',
);
assert.deepEqual(JSON.parse(JSON.stringify(remapped.unmatchedPlayerIds)), []);

console.log('PASS: match captains normalize, persist, and survive export/import with player remapping.');
