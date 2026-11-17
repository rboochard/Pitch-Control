import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenContextRow, ScreenHeader, ScreenHeaderContextGroup, screenHeaderTopPadding, SCREEN_STACK_GAP } from '@/components/ScreenHeader';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { TeamManager } from '@/components/TeamManager';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';

export default function TeamSettingsScreen() {
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { ready } = useSquad();

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: screenHeaderTopPadding(insets.top),
          paddingBottom: 110 + insets.bottom,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeaderContextGroup>
        <ScreenHeader
          title="Team Settings"
          rightAction={(
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close Team Settings"
              hitSlop={8}
              onPress={() => router.back()}
              style={styles.closeButton}
              testID="team-settings-close"
            >
              <Feather name="x" size={21} color={colors.mutedForeground} />
            </Pressable>
          )}
        />
        <ScreenContextRow>
          <TeamContextSwitcher />
        </ScreenContextRow>
      </ScreenHeaderContextGroup>
      {ready ? (
        <TeamManager
          mode="settings"
          rosterModalMode={null}
          setRosterModalMode={() => {}}
        />
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading team settings…</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  loading: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 9 },
  loadingText: { fontSize: TEXT_SIZE.small },
});
