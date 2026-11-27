import React from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { PracticeCalendar } from '@/components/PracticeCalendar';
import { AppText as Text } from '@/components/AppControls';
import { SCREEN_STACK_GAP, ScreenContextRow, ScreenHeader, ScreenHeaderContextGroup, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { getScreenContentBottomPadding, MAX_SCREEN_CONTENT_WIDTH, isWideWorkspace } from '@/constants/responsive';
import { TEXT_SIZE } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';
import { router } from 'expo-router';

export default function CalendarScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wideLayout = isWideWorkspace(width, height);
  const topInset = screenHeaderTopPadding(insets.top);
  const { ready, activeTeamId, matches, practiceSessions, dateFormat, selectMatch } = useSquad();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 0 : topInset }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH, paddingBottom: getScreenContentBottomPadding(Platform.OS === 'web', insets.bottom) },
          { paddingTop: Platform.OS === 'web' ? topInset : 0 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeaderContextGroup>
          <ScreenHeader
            title="Calendar"
            rightAction={<CalendarShortcut />}
          />
          <ScreenContextRow>
            <TeamContextSwitcher showStatsShortcut={false} />
          </ScreenContextRow>
        </ScreenHeaderContextGroup>

        <View style={styles.heading}>
          <View>
            <Text style={[styles.eyebrow, { color: colors.mutedForeground }]}>GAMES + PRACTICES</Text>
            <Text style={[styles.subtitle, { color: colors.foreground }]}>One team schedule</Text>
          </View>
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.mutedForeground }]} />
              <Text style={[styles.legendText, { color: colors.mutedForeground }]}>Practice</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: colors.primary }]} />
              <Text style={[styles.legendText, { color: colors.mutedForeground }]}>Game</Text>
            </View>
          </View>
        </View>

        {!ready ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>Loading calendar…</Text>
          </View>
        ) : !activeTeamId ? (
          <EmptyStateCard
            icon="calendar"
            title="Choose a team"
            message="Select a club, team, and season to see scheduled games and practices."
            actionLabel="Open Team"
            onAction={() => router.push('/team')}
            testID="calendar-no-team"
          />
        ) : (
          <PracticeCalendar
            matches={matches}
            sessions={practiceSessions}
            dateFormat={dateFormat}
            wideLayout={wideLayout}
            onOpenPractice={(sessionId) => router.push({ pathname: '/practices', params: { editPracticeId: sessionId } })}
            onOpenMatch={(matchId) => {
              selectMatch(matchId);
              router.push('/gameday');
            }}
          />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  heading: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10, paddingHorizontal: 2 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: '800', letterSpacing: 1.4 },
  subtitle: { marginTop: 3, fontSize: TEXT_SIZE.small, fontWeight: '600' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 1 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendText: { fontSize: TEXT_SIZE.caption, fontWeight: '600' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  loading: { minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 8 },
  loadingText: { fontSize: TEXT_SIZE.small },
});
