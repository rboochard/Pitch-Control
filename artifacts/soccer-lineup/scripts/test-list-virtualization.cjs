const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

const helper = read('constants/listVirtualization.ts');
assert.match(helper, /initialNumToRender:\s*\d+/, 'virtualized lists render a small first window');
assert.match(helper, /maxToRenderPerBatch:\s*\d+/, 'virtualized lists render rows in batches');
assert.match(helper, /windowSize:\s*\d+/, 'virtualized lists keep a bounded window');
assert.match(helper, /removeClippedSubviews:\s*Platform\.OS === 'android'/,
  'clipped views detach on Android only');

for (const screen of ['roster', 'gameday', 'stats', 'practices']) {
  const source = screen === 'gameday'
    ? read(`app/(tabs)/${screen}.tsx`) + read('components/gameday/StartingLineupPickerModal.tsx')
    : screen === 'stats'
      ? read(`app/(tabs)/${screen}.tsx`) + read('components/stats/PlayerSummarySection.tsx')
      : read(`app/(tabs)/${screen}.tsx`);
  assert.match(source, /import[\s\S]*?\bFlatList\b[\s\S]*?from 'react-native'/,
    `${screen}: uses React Native FlatList for long lists`);
  assert.match(source, /VIRTUALIZED_LIST_PROPS/,
    `${screen}: applies the shared virtualization settings`);
  assert.match(source, /\{\.\.\.VIRTUALIZED_LIST_PROPS\}/,
    `${screen}: spreads the shared virtualization settings`);
  assert.match(source, /<FlatList[\s\S]*?data=/, `${screen}: FlatList has list data`);
  assert.match(source, /keyExtractor=/, `${screen}: FlatList has stable row keys`);
  assert.match(source, /renderItem=/, `${screen}: FlatList has a row renderer`);
  assert.match(source, /ListHeaderComponent=/, `${screen}: page controls remain above the list`);
}

const gameday = read('app/(tabs)/gameday.tsx');
assert.match(gameday, /<FlatList[\s\S]*?data=\{eventTimeline\}[\s\S]*?testID="gameday-event-log-list"/,
  'Game Day renders the event log with FlatList');
assert.doesNotMatch(gameday, /eventTimeline\.map\(/,
  'Game Day no longer maps every event log row');

const roster = read('app/(tabs)/roster.tsx');
assert.match(roster, /virtualizeRosterGrid[\s\S]*?<FlatList[\s\S]*?numColumns=\{2\}[\s\S]*?testID="roster-two-column-list"/,
  'wide Roster grid uses a FlatList');
assert.doesNotMatch(roster, /renderPlayerCard\(player, false, true\)/,
  'wide Roster grid no longer maps every player card');

console.log('PASS: roster, Game Day, Stats, and Practices keep their page controls and virtualize long lists, including the Game Day event log and wide Roster grid.');
