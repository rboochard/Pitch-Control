import { Feather } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';

export function SettingsShortcut() {
  const colors = useColors();
  const pathname = usePathname();
  const calendarSelected = pathname === '/calendar';
  return (
    <View style={styles.actions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open Calendar"
        accessibilityState={{ selected: calendarSelected }}
        onPress={() => {
          if (!calendarSelected) router.push('/calendar');
        }}
        hitSlop={8}
        style={[
          styles.button,
          calendarSelected && { backgroundColor: colors.primary, borderRadius: 10 },
        ]}
        testID="open-calendar"
      >
        <Feather
          name="calendar"
          size={19}
          color={calendarSelected ? colors.primaryForeground : colors.mutedForeground}
        />
      </Pressable>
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
    </View>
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
        else if (returnTo === '/team') router.replace('/team');
        else if (returnTo === '/team/stats') router.replace('/team/stats');
        else if (returnTo === '/team/roster') router.replace('/team/roster');
        else if (returnTo === '/calendar') router.replace('/calendar');
        else if (returnTo === '/stats') router.replace('/team/stats');
        else if (returnTo === '/teams') router.replace('/team');
        else if (returnTo === '/roster') router.replace('/team/roster');
        else if (returnTo === '/gameday') router.replace('/gameday');
        else if (router.canGoBack()) router.back();
        else router.replace('/team');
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
  actions: { flexDirection: 'row', alignItems: 'center' },
  button: { width: 40, height: 40, alignSelf: 'flex-start', alignItems: 'center', justifyContent: 'center' },
});
