import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCREEN_STACK_GAP, ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { TeamManager } from '@/components/TeamManager';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';

export default function TeamsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { ready, activeTeamId, savedTeams } = useSquad();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [rosterModalMode, setRosterModalMode] = useState<'create' | 'edit-season' | 'edit-identity' | null>(null);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const openTeamStats = () => {
    if (!activeRoster) return;
    router.push({
      pathname: '/stats',
      params: {
        scope: 'team',
        subview: 'total',
        seasonId: activeRoster.seasonId || undefined,
      },
    });
  };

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
      <ScreenHeader
        title="Teams"
        rightAction={
          <View style={styles.headerActions}>
            {activeRoster ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View team stats"
                onPress={openTeamStats}
                hitSlop={8}
                style={styles.statsButton}
                testID="teams-stats-shortcut"
              >
                <Feather name="bar-chart-2" size={20} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add team"
              disabled={!ready}
              onPress={() => setRosterModalMode('create')}
              style={[styles.addButton, { backgroundColor: colors.primary }]}
              testID="add-team"
            >
              <Feather name="plus" size={19} color={colors.primaryForeground} />
              <Text style={[styles.addButtonText, { color: colors.primaryForeground }]}>Add team</Text>
            </Pressable>
            <SettingsShortcut />
          </View>
        }
      />
      {next === 'add-player' ? (
        <Text style={[styles.prompt, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}>
          Choose a team below or add a team first. Then you can add your player.
        </Text>
      ) : null}
      {ready ? (
        <TeamManager rosterModalMode={rosterModalMode} setRosterModalMode={setRosterModalMode} />
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading teams…</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  statsButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, height: 41, borderRadius: 12 },
  addButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  prompt: { padding: 12, borderWidth: 1, borderRadius: 12, fontSize: TEXT_SIZE.body },
  loading: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 9 },
  loadingText: { fontSize: TEXT_SIZE.small },
});
