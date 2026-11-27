import React, { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SCREEN_STACK_GAP, ScreenContextRow, ScreenHeader, ScreenHeaderActionButton, ScreenHeaderContextGroup, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { TeamManager } from '@/components/TeamManager';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { TeamSectionSwitcher } from '@/components/TeamSectionSwitcher';
import { AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';
import { MAX_SCREEN_CONTENT_WIDTH } from '@/constants/responsive';

export default function TeamsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topInset = screenHeaderTopPadding(insets.top);
  const { ready } = useSquad();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [rosterModalMode, setRosterModalMode] = useState<'create' | 'add-season' | 'edit-season' | 'edit-identity' | null>(null);

  return (
    <ScrollView
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: Platform.OS === 'web' ? 0 : topInset,
        },
      ]}
      contentContainerStyle={[
        styles.content,
        { maxWidth: MAX_SCREEN_CONTENT_WIDTH },
        {
          paddingTop: Platform.OS === 'web' ? topInset : 0,
          paddingBottom: 110 + insets.bottom,
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      <ScreenHeaderContextGroup>
        <ScreenHeader
          title="Team"
          rightAction={
            <View style={styles.headerActions}>
              <ScreenHeaderActionButton
                label="Add team"
                disabled={!ready}
                onPress={() => setRosterModalMode('create')}
                testID="add-team"
              />
              <SettingsShortcut />
            </View>
          }
        />
        <ScreenContextRow>
            <TeamContextSwitcher showStatsShortcut={false} />
        </ScreenContextRow>
      </ScreenHeaderContextGroup>
        <TeamSectionSwitcher />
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
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  prompt: { padding: 12, borderWidth: 1, borderRadius: 12, fontSize: TEXT_SIZE.body },
  loading: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 9 },
  loadingText: { fontSize: TEXT_SIZE.small },
});
