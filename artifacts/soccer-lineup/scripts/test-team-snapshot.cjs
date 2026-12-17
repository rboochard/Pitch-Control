const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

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
    module,
    exports: module.exports,
    require: (name) => {
      if (name.startsWith('.')) {
        const next = path.resolve(path.dirname(absolute), `${name}.ts`);
        return loadTypeScript(path.relative(path.resolve(__dirname, '..'), next));
      }
      return require(name);
    },
  }, { filename: absolute });
  return module.exports;
}

const { activeTeamSnapshot, copyMatchForSnapshot } = loadTypeScript('data/teamSnapshot.ts');
const { FORMATIONS } = loadTypeScript('data/squad.ts');
const { normalizeLineup, pruneSavedLineups } = loadTypeScript('data/lineups.ts');

function makeMatch(id) {
  return {
    id,
    gameNumber: Number(id.slice(1)),
    opponentName: `Opponent ${id}`,
    opponentRoster: [],
    absentPlayerIds: [],
    startingLineup: [],
    substitutions: [],
    goals: [],
    actions: [{ id: `action-${id}`, saveStances: [] }],
    opponentEvents: [],
  };
}

const liveMatches = [makeMatch('m1'), makeMatch('m2'), makeMatch('m3')];
const players = [{ id: 'p1' }, { id: 'p2' }];
const tactics = { highPressing: false };
const phases = { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' };
const kit = { outfield: '#111111', keeper: '#eeeeee' };
const base = {
  players,
  formationId: '4-3-3',
  tactics,
  phases,
  kit,
  ageGroup: 'u12',
  modelProfile: { ageGroup: 'u12' },
  assignments: {},
  keeperAtTop: false,
  savedLineups: [],
  activeLineupId: null,
  matches: liveMatches,
  practiceSessions: [],
  nextGameNumber: 5,
  activeMatchId: null,
};
const savedTeam = { ...base, id: 'team-1', matches: liveMatches.map(copyMatchForSnapshot) };
const previous1 = { ...base, activeTeamId: 'team-1', savedTeams: [savedTeam] };

const next1 = { ...previous1, players: [...players, { id: 'p3' }] };
const snapshot1 = activeTeamSnapshot(previous1, next1);
assert.equal(snapshot1.matches.length, 3);
assert.ok(snapshot1.matches.every((match, index) => match === savedTeam.matches[index]),
  'unchanged live matches keep their saved copies');
assert.ok(snapshot1.matches.every((match, index) => match !== liveMatches[index]),
  'saved matches never share objects with live matches');
assert.equal(snapshot1.tactics, savedTeam.tactics, 'unchanged tactics keep their saved object');
assert.equal(snapshot1.phases, savedTeam.phases, 'unchanged phases keep their saved object');
assert.equal(snapshot1.kit, savedTeam.kit, 'unchanged kit keeps its saved object');

const teamAfter1 = { ...savedTeam, ...snapshot1 };
const previous2 = { ...next1, savedTeams: [teamAfter1] };
const next2 = { ...previous2, assignments: { gk: 'p1' } };
const snapshot2 = activeTeamSnapshot(previous2, next2);
assert.equal(snapshot2.matches, snapshot1.matches,
  'a non-match edit reuses the saved match array without a scan');
assert.equal(snapshot2.tactics, snapshot1.tactics);
assert.equal(snapshot2.phases, snapshot1.phases);
assert.equal(snapshot2.kit, snapshot1.kit);

const editedMatch = {
  ...liveMatches[0],
  opponentName: 'Changed opponent',
  actions: [{ id: 'changed-action', saveStances: [] }],
};
const teamAfter2 = { ...teamAfter1, ...snapshot2 };
const previous3 = { ...previous2, savedTeams: [teamAfter2] };
const next3 = { ...previous3, matches: [editedMatch, liveMatches[1], liveMatches[2]] };
const snapshot3 = activeTeamSnapshot(previous3, next3);
assert.notEqual(snapshot3.matches, snapshot2.matches, 'a match edit builds a new saved match list');
assert.notEqual(snapshot3.matches[0], snapshot2.matches[0], 'the changed match gets a new copy');
assert.notEqual(snapshot3.matches[0].actions, editedMatch.actions, 'action arrays are copied');
assert.notEqual(snapshot3.matches[0].actions[0], editedMatch.actions[0], 'action objects are copied');
assert.notEqual(snapshot3.matches[0].actions[0].saveStances, editedMatch.actions[0].saveStances);
assert.equal(snapshot3.matches[0].opponentName, 'Changed opponent');
assert.equal(snapshot3.matches[1], snapshot2.matches[1], 'unchanged match keeps its saved copy');
assert.equal(snapshot3.matches[2], snapshot2.matches[2], 'unchanged match keeps its saved copy');
assert.equal(snapshot2.matches[0].opponentName, 'Opponent m1', 'the old saved copy is not mutated');

const teamAfter3 = { ...teamAfter2, ...snapshot3 };
const previous4 = { ...next3, savedTeams: [teamAfter3] };
const snapshot4 = activeTeamSnapshot(previous4, { ...previous4, keeperAtTop: true });
assert.equal(snapshot4.matches, snapshot3.matches,
  'an edit after a match change again reuses the saved match array');

const nextTactics = { highPressing: true };
const snapshot5 = activeTeamSnapshot(previous4, { ...previous4, tactics: nextTactics });
assert.notEqual(snapshot5.tactics, snapshot3.tactics, 'changed tactics get a new saved object');
assert.equal(snapshot5.tactics.highPressing, true);
assert.equal(snapshot5.phases, snapshot3.phases, 'unchanged phases stay shared');

const newMatch = makeMatch('m4');
const snapshot6 = activeTeamSnapshot(previous4, {
  ...previous4,
  matches: [newMatch, ...previous4.matches],
});
assert.notEqual(snapshot6.matches[0], newMatch, 'a new match is copied into the saved team');
assert.equal(snapshot6.matches[1], snapshot3.matches[0], 'existing matches keep their saved copies');

const firstSlot = FORMATIONS[0].rows.flatMap((row) => row.slots)[0].id;
const lineupDraft = normalizeLineup({ formationId: FORMATIONS[0].id, assignments: { [firstSlot]: 'p1' } }, players);
const lineupA = { ...lineupDraft, id: 'lineup-a', name: 'A', updatedAt: '' };
const lineupC = {
  ...normalizeLineup({ formationId: FORMATIONS[0].id, assignments: {} }, players),
  id: 'lineup-c',
  name: 'C',
  updatedAt: '',
};
const lineupList = [lineupA, lineupC];
assert.equal(pruneSavedLineups(lineupList, players), lineupList,
  'unchanged saved lineups keep the same array');
const pruned = pruneSavedLineups(lineupList, [{ id: 'p2' }]);
assert.notEqual(pruned, lineupList, 'a removed player changes the saved lineup list');
assert.notEqual(pruned[0], lineupA, 'a lineup with the removed player gets a new object');
assert.ok(!Object.values(pruned[0].assignments).includes('p1'));
assert.equal(lineupA.assignments[firstSlot], 'p1', 'the original lineup is not mutated');
assert.equal(pruned[1], lineupC, 'an unaffected lineup keeps its object');

console.log('PASS: saved-team snapshots reuse unchanged matches, tactics, phases, kit, and lineups.');
