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

const { createPlayer, EMPTY_RATINGS } = loadTypeScript('data/squad.ts');
const { getPositionFit, suggestPositions, suggestFormations, POSITION_WEIGHTS } = loadTypeScript('data/recommendations.ts');
const unrated = createPlayer('unrated');
assert.equal(suggestPositions(unrated).length, 0);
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
  for (const key of Object.keys(POSITION_WEIGHTS[code])) player.ratings[key] = 99;
  return player;
}
const idealTeam = ['GK', 'LB', 'CB', 'CB', 'RB', 'CM', 'CM', 'CM', 'LW', 'ST', 'RW']
  .map((code, index) => specialist(`specialist-${index}`, code));
const before = JSON.stringify(idealTeam);
const ranked = suggestFormations(idealTeam);
assert.equal(ranked[0].formation.id, '4-3-3', 'three central midfielders and two wingers favor 4-3-3');
assert.equal(ranked[0].filled, 11);
assert.equal(Math.round(ranked[0].score), 99);
assert.equal(JSON.stringify(idealTeam), before, 'recommendations must not modify players or their selections');
for (const item of ranked) {
  const assigned = item.placements.filter((placement) => placement.player).map((placement) => placement.player.id);
  assert.equal(new Set(assigned).size, assigned.length, 'a player cannot fill two slots');
  assert.ok(item.score >= 0 && item.score <= 100);
  assert.ok(item.placements.find((placement) => placement.code === 'GK').player.goalkeeper);
}
const wide = suggestPositions(specialist('wide', 'LW'));
assert.ok(wide.some((fit) => fit.codes.includes('LW') && fit.codes.includes('RW')), 'equivalent left/right roles are grouped');
assert.ok(!suggestFormations(idealTeam.filter((player) => !player.goalkeeper))
  .some((item) => item.placements.find((placement) => placement.code === 'GK').player), 'goalkeeper eligibility is preserved');
const bench = [...idealTeam, specialist('bench-1', 'CM'), specialist('bench-2', 'ST')];
assert.ok(suggestFormations(bench).every((item) => item.filled === 11), 'larger rosters select eleven without duplicate assignments');
console.log('PASS: attribute weighting, missing data, keeper eligibility, role grouping, formation ranking, matching, and read-only analysis.');
