import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COLOR_THEME_OPTIONS, getThemePalette, MODAL_SCRIM_COLOR } from '../constants/colors.ts';
import { contentCardPalette, insetSurfacePalette } from '../components/surfacePalette.ts';
import {
  nestedSubmenuChoicePalette,
  submenuChoicePalette,
  submenuTogglePalette,
} from '../components/submenuChoicePalette.ts';

function rgb(hex) {
  const normalized = hex.replace('#', '');
  assert.match(normalized, /^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i, `Expected a hex color, got ${hex}`);
  const expanded = normalized.length === 3
    ? normalized.split('').map((value) => value + value).join('')
    : normalized;
  return [0, 2, 4].map((offset) => Number.parseInt(expanded.slice(offset, offset + 2), 16) / 255);
}

function luminance(hex) {
  const channels = rgb(hex).map((channel) => (
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  ));
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(first, second) {
  const values = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}

const failures = [];
for (const theme of COLOR_THEME_OPTIONS) {
  for (const darkMode of [false, true]) {
    const palette = getThemePalette(theme.id, darkMode);
    assert.deepEqual(contentCardPalette(palette), {
      backgroundColor: palette.card,
      borderColor: palette.border,
    }, `${theme.label} ${darkMode ? 'dark' : 'light'} top-level card surface`);
    assert.deepEqual(insetSurfacePalette(palette), {
      backgroundColor: palette.background,
      borderColor: palette.background,
    }, `${theme.label} ${darkMode ? 'dark' : 'light'} inset surface`);
    assert.deepEqual(nestedSubmenuChoicePalette(palette, false), {
      backgroundColor: palette.secondary,
      borderColor: palette.border,
      textColor: palette.foreground,
    }, `${theme.label} ${darkMode ? 'dark' : 'light'} unselected nested choice`);
    assert.deepEqual(submenuChoicePalette(palette, false), {
      backgroundColor: palette.secondary,
      borderColor: palette.primarySoft,
      textColor: palette.foreground,
    }, `${theme.label} ${darkMode ? 'dark' : 'light'} unselected choice uses the shared control surface`);
    assert.deepEqual(nestedSubmenuChoicePalette(palette, true), {
      backgroundColor: palette.primary,
      borderColor: palette.primary,
      textColor: palette.primaryForeground,
    }, `${theme.label} ${darkMode ? 'dark' : 'light'} selected nested choice`);
    const collapsedEditorSection = submenuTogglePalette(palette, false);
    const expandedEditorSection = submenuTogglePalette(palette, true);
    assert.equal(
      collapsedEditorSection.backgroundColor,
      palette.card,
      `${theme.label} ${darkMode ? 'dark' : 'light'} Player Details uses the shared collapsed dropdown fill`,
    );
    assert.equal(collapsedEditorSection.borderColor, palette.border, 'Keep the collapsed outline unchanged.');
    assert.equal(collapsedEditorSection.chevronColor, palette.mutedForeground, 'Keep the collapsed chevron unchanged.');
    assert.equal(expandedEditorSection.backgroundColor, palette.secondary, 'Expanded Player Details uses the shared selected fill.');
    assert.equal(expandedEditorSection.borderColor, palette.primary, 'Keep the expanded outline highlight unchanged.');
    assert.equal(expandedEditorSection.chevronColor, palette.mutedForeground, 'Use the shared muted chevron color when expanded.');
    const pairs = [
      ['foreground / background', palette.foreground, palette.background],
      ['card foreground / card', palette.cardForeground, palette.card],
      ['foreground / Player Details section', palette.foreground, collapsedEditorSection.backgroundColor],
      ['muted foreground / background', palette.mutedForeground, palette.background],
      ['muted foreground / card', palette.mutedForeground, palette.card],
      ['muted foreground / muted surface', palette.mutedForeground, palette.muted],
      ['primary foreground / primary', palette.primaryForeground, palette.primary],
      ['foreground / primary soft', palette.foreground, palette.primarySoft],
      ['secondary foreground / secondary', palette.secondaryForeground, palette.secondary],
      ['accent foreground / accent', palette.accentForeground, palette.accent],
      ['destructive foreground / destructive', palette.destructiveForeground, palette.destructive],
    ];

    for (const [label, foreground, background] of pairs) {
      const ratio = contrastRatio(foreground, background);
      if (ratio < 4.5) {
        failures.push(`${theme.label} ${darkMode ? 'dark' : 'light'} ${label}: ${ratio.toFixed(2)}:1`);
      }
    }
  }
}

assert.equal(MODAL_SCRIM_COLOR, 'rgba(0, 0, 0, 0.58)', 'Keep all popout overlays on the shared scrim token.');

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ts = require('typescript');

function loadTsxModule(relativePath, mocks) {
  const cache = new Map();
  function resolveFile(request, fromFile) {
    let base;
    if (request.startsWith('@/')) base = path.join(projectRoot, request.slice(2));
    else if (request.startsWith('.')) base = path.resolve(path.dirname(fromFile), request);
    else throw new Error(`Unexpected import: ${request} (from ${path.relative(projectRoot, fromFile)})`);
    for (const candidate of [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      path.join(base, 'index.ts'),
      path.join(base, 'index.tsx'),
    ]) {
      if (existsSync(candidate) && statSync(candidate).isFile()) return candidate;
    }
    throw new Error(`Cannot resolve ${request} from ${fromFile}`);
  }
  function loadFile(file) {
    if (cache.has(file)) return cache.get(file).exports;
    const module = { exports: {} };
    cache.set(file, module);
    const outputText = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
        allowSyntheticDefaultImports: true,
        jsx: ts.JsxEmit.ReactJSX,
      },
    }).outputText;
    const localRequire = (request) => {
      if (Object.prototype.hasOwnProperty.call(mocks, request)) return mocks[request];
      return loadFile(resolveFile(request, file));
    };
    new Function('exports', 'require', 'module', '__filename', '__dirname', outputText)(
      module.exports,
      localRequire,
      module,
      file,
      path.dirname(file),
    );
    return module.exports;
  }
  return loadFile(path.join(projectRoot, relativePath));
}

function collectRenderedColors(node, found) {
  if (node == null || typeof node === 'boolean') return;
  if (Array.isArray(node)) {
    for (const child of node) collectRenderedColors(child, found);
    return;
  }
  if (typeof node !== 'object' || !('props' in node)) return;
  const props = node.props ?? {};
  for (const [key, value] of Object.entries(props)) {
    if (key === 'children') continue;
    if (key === 'color' && typeof value === 'string') found.push(value);
    if (key !== 'style') continue;
    const styles = Array.isArray(value) ? value.flat(Infinity) : [value];
    for (const style of styles) {
      if (!style || typeof style !== 'object') continue;
      for (const [styleKey, styleValue] of Object.entries(style)) {
        if (/color/i.test(styleKey) && typeof styleValue === 'string') found.push(styleValue);
      }
    }
  }
  collectRenderedColors(props.children, found);
}

function checkWearEditorPreviewColors() {
  const renderState = { palette: null, selected: null };
  const react = {
    useState(initial) {
      const value = renderState.selected && typeof initial === 'object' && initial !== null && 'kind' in initial
        ? renderState.selected
        : (typeof initial === 'function' ? initial() : initial);
      return [value, () => {}];
    },
    useRef(initial) {
      return { current: initial };
    },
    useEffect() {},
    default: { createElement: () => null },
  };
  const jsx = (type, props) => ({ type, props: props ?? {} });
  const wearEditor = loadTsxModule('components/WearLayoutEditor.tsx', {
    react,
    'react/jsx-runtime': { jsx, jsxs: jsx, Fragment: 'Fragment' },
    'react-native': {
      PanResponder: { create: () => ({ panHandlers: {} }) },
      ScrollView: 'ScrollView',
      StyleSheet: { create: (styles) => styles },
      View: 'View',
      useWindowDimensions: () => ({ width: 390 }),
    },
    '@expo/vector-icons': { Feather: 'Feather' },
    '@/components/AppControls': { AppPressable: 'Pressable', AppText: 'Text' },
    '@/hooks/useColors': { useColors: () => ({ radius: 16, isDarkMode: false, ...renderState.palette }) },
  });
  const baseLayout = {
    screenMode: 'scroll',
    sectionOrder: [
      'match', 'scoreboard', 'clock', 'match-controls',
      'us-actions', 'them-actions', 'quick-actions', 'sync-status', 'button-mapping',
    ],
    hiddenSections: [],
    actionOrder: {
      us: ['goal', 'shot', 'save', 'tackle'],
      them: ['goal', 'shot', 'save', 'tackle'],
    },
    buttonStyles: {},
  };
  const selections = [
    { kind: 'section', id: 'match' },
    { kind: 'action', id: 'us_goal' },
  ];

  function checkPalette(palette, label) {
    const paletteColors = new Set(Object.values(palette));
    renderState.palette = palette;
    for (const screenMode of ['scroll', 'round']) {
      for (const selected of selections) {
        renderState.selected = selected;
        const tree = wearEditor.WearLayoutEditor({
          value: { ...baseLayout, screenMode },
          onChange: () => {},
          wideLayout: true,
          scoreboardLabelMode: 'abbreviation',
          ourScoreSide: 'left',
          teamAbbreviation: 'NSC',
          opponentAbbreviation: 'RIV',
        });
        const renderedColors = [];
        collectRenderedColors(tree, renderedColors);
        assert.ok(renderedColors.length > 0,
          `${label} ${screenMode} preview renders theme colors (${selected.id})`);
        for (const color of renderedColors) {
          assert.ok(
            paletteColors.has(color),
            `${label} ${screenMode} preview color ${color} comes from the active theme palette (${selected.id})`,
          );
        }
      }
    }
  }

  for (const theme of COLOR_THEME_OPTIONS) {
    for (const darkMode of [false, true]) {
      const palette = getThemePalette(theme.id, darkMode);
      checkPalette(palette, `${theme.label} ${darkMode ? 'dark' : 'light'}`);
    }
  }
  const basePalette = getThemePalette('field', false);
  const syntheticPalette = Object.fromEntries(
    Object.keys(basePalette).map((key) => [key, `palette-token-${key}`]),
  );
  checkPalette(syntheticPalette, 'Synthetic tokens');
}

checkWearEditorPreviewColors();
assert.deepEqual(failures, [], `Theme contrast below 4.5:1:\n${failures.join('\n')}`);
console.log(`Theme contrast passed for ${COLOR_THEME_OPTIONS.length} themes in light and dark modes.`);
console.log('PASS: Wear OS layout preview colors come from the active theme palette in scroll and round modes.');
