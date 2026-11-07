/**
 * Semantic design tokens for the mobile app.
 *
 * These tokens mirror the naming conventions used in web artifacts (index.css)
 * so that multi-artifact projects share a cohesive visual identity.
 *
 * Replace the placeholder values below with values that match the project's
 * brand. If a sibling web artifact exists, read its index.css and convert the
 * HSL values to hex so both artifacts use the same palette.
 *
 * To add dark mode, add a `dark` key with the same token names.
 * The useColors() hook will automatically pick it up.
 */

const colors = {
  light: {
    // Legacy aliases (kept for backward compatibility)
    text: '#0a0a0a',
    tint: '#1d7047',

    // Core surfaces
    background: '#f3f5ed',
    foreground: '#17251d',

    // Cards / elevated surfaces
    card: '#ffffff',
    cardForeground: '#17251d',

    // Primary action color (buttons, links, active states)
    primary: '#1d7047',
    primaryForeground: '#ffffff',

    // Secondary / less-emphasis interactive surfaces
    secondary: '#e8eee4',
    secondaryForeground: '#234733',
    // Low-emphasis selected surfaces and informational badges
    primarySoft: '#cbe1d1',

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#e9ece5',
    mutedForeground: '#616d63',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#d9ef80',
    accentForeground: '#1c3627',

    // Destructive actions (delete, error states)
    destructive: '#ef4444',
    destructiveForeground: '#200606',

    // Borders and input outlines
    border: '#dfe5dc',
    input: '#e2e7df',

    // Pitch Control surfaces
    pitch: '#286c45',
    pitchLine: '#8eb891',
    pitchText: '#f6faed',
    warmSurface: '#fffdf6',
    warningSurface: '#fff2da',
  },

  dark: {
    text: '#f0f4ed',
    tint: '#8dcc9e',
    background: '#111b15',
    foreground: '#f0f4ed',
    card: '#1b2a20',
    cardForeground: '#f0f4ed',
    primary: '#81c997',
    primaryForeground: '#102117',
    secondary: '#26372b',
    secondaryForeground: '#d8e8dc',
    primarySoft: '#314f3a',
    muted: '#26332a',
    mutedForeground: '#a2b1a5',
    accent: '#d9ef80',
    accentForeground: '#1c3627',
    destructive: '#ff827a',
    destructiveForeground: '#231211',
    border: '#394b3d',
    input: '#405343',
    pitch: '#214c34',
    pitchLine: '#79a984',
    pitchText: '#f6faed',
    warmSurface: '#1c261d',
    warningSurface: '#49371f',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 16,
};

export const COLOR_THEME_OPTIONS = [
  { id: 'field', label: 'Field Green' },
  { id: 'ocean', label: 'Ocean Blue' },
  { id: 'carbon', label: 'Carbon' },
  { id: 'gray', label: 'Neutral Gray' },
] as const;

export type ColorThemeId = (typeof COLOR_THEME_OPTIONS)[number]['id'];

const themeOverrides: Record<ColorThemeId, {
  light: Partial<typeof colors.light>;
  dark: Partial<typeof colors.dark>;
}> = {
  field: { light: {}, dark: {} },
  ocean: {
    light: {
      background: '#f0f4fa',
      foreground: '#1c2a3a',
      card: '#ffffff',
      cardForeground: '#1c2a3a',
      primary: '#285e96',
      primaryForeground: '#ffffff',
      secondary: '#e4ebf4',
      secondaryForeground: '#29425e',
      primarySoft: '#cbdcf0',
      muted: '#e8edf3',
      mutedForeground: '#5c6b7e',
      accent: '#d9e5f4',
      accentForeground: '#1e3550',
      border: '#d9e2ed',
      input: '#d6e1ef',
      warmSurface: '#f8faff',
      warningSurface: '#fff2d8',
    },
    dark: {
      background: '#111a27',
      foreground: '#eef4fb',
      card: '#1a2636',
      cardForeground: '#eef4fb',
      primary: '#89b7ea',
      primaryForeground: '#122136',
      secondary: '#26384d',
      secondaryForeground: '#dce8f6',
      primarySoft: '#2f4d68',
      muted: '#263342',
      mutedForeground: '#a3b2c6',
      accent: '#e3c86f',
      accentForeground: '#29200a',
      border: '#394b61',
      input: '#40556d',
      warmSurface: '#202c38',
      warningSurface: '#493d25',
    },
  },
  carbon: {
    light: {
      background: '#f3f3f1',
      foreground: '#282d30',
      card: '#ffffff',
      cardForeground: '#282d30',
      primary: '#a45426',
      primaryForeground: '#ffffff',
      secondary: '#ebe7e1',
      secondaryForeground: '#433329',
      primarySoft: '#efdbc9',
      muted: '#ecebea',
      mutedForeground: '#6e6761',
      accent: '#e6b775',
      accentForeground: '#382717',
      border: '#dcd9d4',
      input: '#dfdbd6',
      warmSurface: '#faf8f4',
      warningSurface: '#fff1d9',
    },
    dark: {
      background: '#17191b',
      foreground: '#f1f2f2',
      card: '#24272a',
      cardForeground: '#f1f2f2',
      primary: '#e5a362',
      primaryForeground: '#26170c',
      secondary: '#34383b',
      secondaryForeground: '#e5e7e8',
      primarySoft: '#503a26',
      muted: '#2d3033',
      mutedForeground: '#b4b6b7',
      accent: '#d7c4a0',
      accentForeground: '#2a2014',
      border: '#464b4e',
      input: '#4a5054',
      warmSurface: '#222420',
      warningSurface: '#493823',
    },
  },
  gray: {
    light: {
      background: '#f0f1f2',
      foreground: '#22272b',
      card: '#ffffff',
      cardForeground: '#22272b',
      primary: '#4f565c',
      primaryForeground: '#ffffff',
      secondary: '#e1e4e6',
      secondaryForeground: '#343a40',
      primarySoft: '#d1d7db',
      muted: '#e8eaec',
      mutedForeground: '#60666c',
      accent: '#d9dfe3',
      accentForeground: '#293238',
      border: '#d3d7da',
      input: '#d0d4d7',
      warmSurface: '#f7f7f5',
      warningSurface: '#f8efdc',
    },
    dark: {
      background: '#171a1c',
      foreground: '#edf0f2',
      card: '#24282b',
      cardForeground: '#edf0f2',
      primary: '#c8cdd1',
      primaryForeground: '#202426',
      secondary: '#34393d',
      secondaryForeground: '#e3e7ea',
      primarySoft: '#414b50',
      muted: '#2b3033',
      mutedForeground: '#b2b7bb',
      accent: '#485056',
      accentForeground: '#f1f3f4',
      border: '#464b50',
      input: '#4a5055',
      warmSurface: '#222524',
      warningSurface: '#493823',
    },
  },
};

export function normalizeColorTheme(value: unknown): ColorThemeId {
  return COLOR_THEME_OPTIONS.some((option) => option.id === value)
    ? value as ColorThemeId
    : 'field';
}

export function getThemePalette(theme: ColorThemeId, darkMode: boolean) {
  const mode = darkMode ? 'dark' : 'light';
  return { ...colors[mode], ...themeOverrides[theme][mode] };
}

export const MODAL_SCRIM_COLOR = 'rgba(0, 0, 0, 0.58)';

export default colors;
