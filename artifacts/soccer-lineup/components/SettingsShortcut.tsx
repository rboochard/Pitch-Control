import { Feather } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { StyleSheet } from 'react-native';
import { AppPressable as Pressable } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';

export function SettingsShortcut() {
  const colors = useColors();
  const pathname = usePathname();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open Settings"
      onPress={() => router.push({ pathname: '/settings', params: { returnTo: pathname } })}
      hitSlop={8}
      style={styles.button}
      testID="open-settings"
    >
      <Feather name="settings" size={20} color={colors.mutedForeground} />
    </Pressable>
  );
}

export function SettingsBackButton({ returnTo }: { returnTo?: string }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={() => {
        if (returnTo === '/') router.replace('/');
        else if (returnTo === '/stats') router.replace('/stats');
        else if (returnTo === '/teams') router.replace('/teams');
        else if (returnTo === '/roster') router.replace('/roster');
        else if (returnTo === '/gameday') router.replace('/gameday');
        else if (returnTo === '/suggestions') router.replace('/suggestions');
        else if (router.canGoBack()) router.back();
        else router.replace('/stats');
      }}
      hitSlop={8}
      style={styles.button}
      testID="settings-back"
    >
      <Feather name="arrow-left" size={20} color={colors.mutedForeground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { width: 40, height: 40, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center' },
});
