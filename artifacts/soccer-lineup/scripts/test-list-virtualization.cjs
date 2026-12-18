const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');

function loadVirtualizedListProps(platformOs) {
  const file = path.join(root, 'constants/listVirtualization.ts');
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(code, {
    module,
    exports: module.exports,
    require: (name) => {
      if (name === 'react-native') return { Platform: { OS: platformOs } };
      throw new Error(`Unexpected import in listVirtualization.ts: ${name}`);
    },
  }, { filename: file });
  return JSON.parse(JSON.stringify(module.exports.VIRTUALIZED_LIST_PROPS));
}

const androidProps = loadVirtualizedListProps('android');
const iosProps = loadVirtualizedListProps('ios');
const webProps = loadVirtualizedListProps('web');

for (const [platform, props] of Object.entries({ android: androidProps, ios: iosProps, web: webProps })) {
  assert.ok(Number.isInteger(props.initialNumToRender) && props.initialNumToRender > 0 && props.initialNumToRender <= 20,
    `${platform}: virtualized lists render a small first window (${props.initialNumToRender})`);
  assert.ok(Number.isInteger(props.maxToRenderPerBatch) && props.maxToRenderPerBatch > 0 && props.maxToRenderPerBatch <= 12,
    `${platform}: virtualized lists render rows in bounded batches (${props.maxToRenderPerBatch})`);
  assert.ok(Number.isInteger(props.windowSize) && props.windowSize > 1 && props.windowSize <= 21,
    `${platform}: virtualized lists keep a bounded render window (${props.windowSize})`);
  assert.ok(Number.isFinite(props.updateCellsBatchingPeriod) && props.updateCellsBatchingPeriod > 0,
    `${platform}: virtualized lists batch cell updates over a positive period (${props.updateCellsBatchingPeriod})`);
  assert.equal(props.removeClippedSubviews, platform === 'android',
    `${platform}: clipped views detach on Android only (${props.removeClippedSubviews})`);
}

assert.deepEqual(iosProps, webProps, 'iOS and web share the same list windowing settings');
assert.deepEqual({ ...androidProps, removeClippedSubviews: false }, webProps,
  'Android changes only clipped-view removal');

console.log('PASS: shared list virtualization props keep a small, bounded render window on Android, iOS, and web, and remove clipped views on Android only.');
