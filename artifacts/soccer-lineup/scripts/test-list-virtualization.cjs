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
  const source = read(`app/(tabs)/${screen}.tsx`);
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

console.log('PASS: roster, Game Day, Stats, and Practices keep their page controls and virtualize long lists.');
