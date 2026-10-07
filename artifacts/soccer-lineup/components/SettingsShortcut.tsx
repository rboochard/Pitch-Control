import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useColors';

export function SettingsShortcut() {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open Settings"
      onPress={() => router.push('/settings')}
      hitSlop={8}
      style={styles.button}
      testID="open-settings"
    >
      <Feather name="settings" size={20} color={colors.mutedForeground} />
    </Pressable>
  );
}

export function SettingsBackButton() {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={() => {
        if (router.canGoBack()) router.back();
        else router.replace('/');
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
  button: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
