import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { COLOR_THEME_OPTIONS, getThemePalette, MODAL_SCRIM_COLOR } from '../constants/colors.ts';
import { playerEditorDisclosurePalette } from '../components/playerEditorSurfacePalette.ts';
import { contentCardPalette, insetSurfacePalette } from '../components/surfacePalette.ts';
import {
  nestedSubmenuChoicePalette,
  submenuChoicePalette,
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
    const disclosureColors = {
      card: palette.card,
      secondary: palette.secondary,
      primarySoft: palette.primarySoft,
      primary: palette.primary,
      foreground: palette.foreground,
      border: palette.border,
      mutedForeground: palette.mutedForeground,
    };
    assert.equal(
      playerEditorDisclosurePalette(disclosureColors, 2, false).backgroundColor,
      palette.secondary,
      `${theme.label} ${darkMode ? 'dark' : 'light'} nested Player Details controls match Track Events buttons`,
    );
    const collapsedEditorSection = playerEditorDisclosurePalette(disclosureColors, 1, false);
    const expandedEditorSection = playerEditorDisclosurePalette(disclosureColors, 1, true);
    assert.equal(
      collapsedEditorSection.backgroundColor,
      palette.secondary,
      `${theme.label} ${darkMode ? 'dark' : 'light'} Player Details section fill`,
    );
    assert.equal(collapsedEditorSection.borderColor, palette.border, 'Keep the collapsed outline unchanged.');
    assert.equal(collapsedEditorSection.chevronColor, palette.mutedForeground, 'Keep the collapsed chevron unchanged.');
    assert.equal(expandedEditorSection.borderColor, palette.primary, 'Keep the expanded outline highlight unchanged.');
    assert.equal(expandedEditorSection.chevronColor, palette.primary, 'Keep the expanded chevron highlight unchanged.');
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
const wearEditorSource = readFileSync(new URL('../components/WearLayoutEditor.tsx', import.meta.url), 'utf8');
assert.doesNotMatch(
  wearEditorSource,
  /#[0-9a-f]{3,8}\b|rgba\(/i,
  'Keep Wear OS preview colors connected to the active theme palette.',
);
assert.deepEqual(failures, [], `Theme contrast below 4.5:1:\n${failures.join('\n')}`);
console.log(`Theme contrast passed for ${COLOR_THEME_OPTIONS.length} themes in light and dark modes.`);
