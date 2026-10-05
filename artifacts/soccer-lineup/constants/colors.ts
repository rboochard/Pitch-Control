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

    // Muted / subdued elements (dividers, timestamps, placeholders)
    muted: '#e9ece5',
    mutedForeground: '#718074',

    // Accent highlights (badges, selected items, focus rings)
    accent: '#d9ef80',
    accentForeground: '#1c3627',

    // Destructive actions (delete, error states)
    destructive: '#ef4444',
    destructiveForeground: '#ffffff',

    // Borders and input outlines
    border: '#dfe5dc',
    input: '#e2e7df',

    // Soccer Lineup Builder surfaces
    pitch: '#286c45',
    pitchLine: '#8eb891',
    pitchText: '#f6faed',
    lime: '#d9ef80',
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
    lime: '#d9ef80',
    warmSurface: '#1c261d',
    warningSurface: '#49371f',
  },

  // Border radius (in px). Sync from the sibling web artifact's --radius
  // CSS variable. This value applies to cards, buttons, inputs, and modals.
  radius: 16,
};

export default colors;
