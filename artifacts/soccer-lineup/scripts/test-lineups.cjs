const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Run the actual pure TypeScript helpers without adding a test framework.
const cache = new Map();
function loadTypeScript(file) {
  const absolute = path.resolve(__dirname, '..', file);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const module = { exports: {} };
  cache.set(absolute, module);
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module, exports: module.exports,
    require: (name) => name.startsWith('.')
      ? loadTypeScript(path.relative(path.resolve(__dirname, '..'), path.resolve(path.dirname(absolute), `${name}.ts`)))
      : require(name),
  }, { filename: absolute });
  return module.exports;
}

const { FORMATIONS } = loadTypeScript('data/squad.ts');
const { normalizeLineup, normalizeSavedLineups, pruneSavedLineups, lineupMatches } = loadTypeScript('data/lineups.ts');
const formation = FORMATIONS.find((item) => item.id === '4-3-3');
const slots = formation.rows.flatMap((row) => row.slots.map((slot) => slot.id));
const players = [{ id: 'a' }, { id: 'b' }];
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
