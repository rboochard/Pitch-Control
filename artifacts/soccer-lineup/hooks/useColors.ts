import { useColorScheme } from 'react-native';
import colors, { getThemePalette } from '@/constants/colors';
import { useSquadColorTheme, useSquadDarkMode } from '@/store/SquadContext';

/** Uses the saved app preference, or device appearance outside the provider. */
export function useColors() {
  const scheme = useColorScheme();
  const darkMode = useSquadDarkMode();
  const colorTheme = useSquadColorTheme();
  const isDarkMode = darkMode ?? (scheme === 'dark');
  const palette = getThemePalette(colorTheme ?? 'field', isDarkMode);
  return { ...palette, radius: colors.radius, isDarkMode };
}
