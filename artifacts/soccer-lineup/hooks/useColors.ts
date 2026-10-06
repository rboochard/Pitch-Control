import { useColorScheme } from 'react-native';
import colors from '@/constants/colors';
import { useSquadDarkMode } from '@/store/SquadContext';

/** Uses the saved app preference, or device appearance outside the provider. */
export function useColors() {
  const scheme = useColorScheme();
  const darkMode = useSquadDarkMode();
  const palette =
    (darkMode ?? (scheme === 'dark'))
      ? colors.dark
      : colors.light;
  return { ...palette, radius: colors.radius };
}
