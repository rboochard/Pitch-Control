import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { TeamManager } from '@/components/TeamManager';
import { AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';

export default function TeamsScreen() {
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
      <ScreenHeader
        title="Teams"
        subtitle={
          <View style={styles.headerSubtitle}>
            <TeamContextSwitcher />
            <Text style={{ color: colors.mutedForeground }}>Clubs, teams, and season rosters</Text>
          </View>
        }
        rightAction={<SettingsShortcut />}
      />
      {ready ? (
        <TeamManager />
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
  content: { paddingHorizontal: 16, gap: 14 },
  headerSubtitle: { alignItems: 'flex-start', gap: 6 },
  loading: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 9 },
  loadingText: { fontSize: TEXT_SIZE.small },
});
