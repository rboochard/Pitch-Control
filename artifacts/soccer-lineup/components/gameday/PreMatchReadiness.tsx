import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { contentCardPalette } from '@/components/surfacePalette';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import type { useColors } from '@/hooks/useColors';
import { formatIsoDate, type AppDateFormat } from '@/data/dateFormat';
import {
  getMatchStartingLineup,
  MATCH_PERIOD_OPTIONS,
  type GameDayMatch,
} from '@/data/gameday';
import { TEAM_WARMUP_CATEGORIES } from '@/data/organizations';
import type { Formation } from '@/data/squad';
import type { SquadData } from '@/store/squadContextModel';
import { styles } from './gamedayStyles';

export function PreMatchReadiness({
  activeMatch,
  startingLineupPreview,
  teamHalfLengthMinutes,
  dateFormat,
  activeSquad,
  players,
  eligiblePlayers,
  hasStartingLineupSelection,
  startingLineupHasUnavailablePlayer,
  lineupIsReady,
  lineupNeedsSetup,
  matchLineupFormation,
  colors,
  compactCardStyle,
  focusRequiredMatchLineup,
  openLineupForMatch,
  openMatchSetupDetails,
}: {
  activeMatch: GameDayMatch;
  startingLineupPreview: ReturnType<typeof getMatchStartingLineup>;
  teamHalfLengthMinutes: number;
  dateFormat: AppDateFormat;
  activeSquad: SquadData['teams'][number] | undefined;
  players: SquadData['players'];
  eligiblePlayers: SquadData['players'];
  hasStartingLineupSelection: boolean;
  startingLineupHasUnavailablePlayer: boolean;
  lineupIsReady: boolean;
  lineupNeedsSetup: boolean;
  matchLineupFormation: Formation;
  colors: ReturnType<typeof useColors>;
  compactCardStyle: ReturnType<typeof useCompactCardStyle>;
  focusRequiredMatchLineup: () => void;
  openLineupForMatch: () => void;
  openMatchSetupDetails: () => void;
}) {
  const selectedGoalkeeper = startingLineupPreview.find((starter) => starter.positionCode.toUpperCase() === 'GK');
  const goalkeeperName = selectedGoalkeeper?.playerName ?? 'Not assigned';
  const periodLength = activeMatch.periodFormat === 'quarters'
    ? teamHalfLengthMinutes / 2
    : teamHalfLengthMinutes;
  const formattedPeriodLength = Number.isInteger(periodLength)
    ? String(periodLength)
    : periodLength.toFixed(1);
  const kickoffDate = activeMatch.date ? formatIsoDate(activeMatch.date, dateFormat) : 'Date not set';
  const kickoffTime = activeMatch.time || 'Time not set';
  const kickoffSummary = `${kickoffDate}, ${kickoffTime}`;
  const warmupSections = TEAM_WARMUP_CATEGORIES
    .map((category) => ({
      ...category,
      activities: activeSquad?.warmupPlan?.[category.id] ?? [],
    }))
    .filter((category) => category.activities.length > 0);
  const hasWarmups = warmupSections.length > 0;
  const lineupWarningTitle = startingLineupPreview.length > 0 && !hasStartingLineupSelection
    ? 'Starting lineup not applied'
    : startingLineupHasUnavailablePlayer
      ? 'Starting lineup needs an update'
      : 'Starting lineup required';
  const lineupWarningText = players.length === 0
    ? 'Add a player to this team before starting the match.'
    : eligiblePlayers.length === 0
      ? 'Mark at least one roster player available for this match.'
      : startingLineupHasUnavailablePlayer
        ? 'Replace unavailable or removed players before starting the match.'
        : startingLineupPreview.length > 0 && !hasStartingLineupSelection
          ? 'Apply the current lineup or choose a saved lineup before starting this match.'
          : 'Choose at least one available player before starting the clock.';

  return (
    <View
      style={[compactCardStyle(styles.preMatchReadinessCard), contentCardPalette(colors)]}
      testID="gameday-pregame-readiness"
    >
      <View style={styles.preMatchReadinessHeader}>
        <View style={styles.preMatchReadinessTitleGroup}>
          <Feather name="check-square" size={16} color={colors.primary} />
          <Text style={[styles.preMatchReadinessTitle, { color: colors.foreground }]}>Before kickoff</Text>
        </View>
        <View
          style={[
            styles.preMatchReadinessBadge,
            {
              backgroundColor: lineupIsReady ? colors.primarySoft : colors.secondary,
              borderColor: lineupIsReady ? colors.primary : colors.border,
            },
          ]}
          testID="gameday-pregame-status"
        >
          <Feather
            name={lineupIsReady ? 'check-circle' : 'alert-circle'}
            size={12}
            color={lineupIsReady ? colors.primary : colors.mutedForeground}
          />
          <Text style={[
            styles.preMatchReadinessBadgeText,
            { color: lineupIsReady ? colors.primary : colors.mutedForeground },
          ]}>
            {lineupIsReady ? 'Lineup applied' : 'Needs lineup'}
          </Text>
        </View>
      </View>
      <View style={styles.preMatchReadinessGrid}>
        {lineupNeedsSetup ? (
          <View
            style={[
              styles.requiredSetupCard,
              { backgroundColor: colors.primarySoft, borderColor: colors.primary },
            ]}
            testID="gameday-required-lineup"
          >
            <Feather name="alert-circle" size={18} color={colors.primary} />
            <View style={styles.requiredSetupCopy}>
              <Text style={[styles.requiredSetupTitle, { color: colors.foreground }]}>
                {lineupWarningTitle}
              </Text>
              <Text style={[styles.requiredSetupText, { color: colors.mutedForeground }]}>
                {lineupWarningText}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={players.length === 0 ? 'Add players to roster' : 'Complete starting lineup'}
              onPress={() => focusRequiredMatchLineup()}
              style={[styles.requiredSetupButton, { backgroundColor: colors.primary }]}
              testID="gameday-fix-required-lineup"
            >
              <Text numberOfLines={1} style={[styles.requiredSetupButtonText, { color: colors.primaryForeground }]}>
                {players.length === 0 ? 'Add players' : eligiblePlayers.length === 0 ? 'Review' : 'Choose lineup'}
              </Text>
              <Feather name="chevron-right" size={15} color={colors.primaryForeground} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Starting lineup, ${startingLineupPreview.length} players applied`}
            accessibilityHint="Opens the starting-lineup options"
            onPress={() => focusRequiredMatchLineup()}
            style={[
              styles.preMatchReadinessItem,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID="gameday-pregame-lineup"
          >
            <View style={styles.preMatchReadinessItemTopline}>
              <Feather name="users" size={14} color={colors.primary} />
              <Text style={[styles.preMatchReadinessLabel, { color: colors.mutedForeground }]}>Starting lineup</Text>
              <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
            </View>
            <Text numberOfLines={1} style={[styles.preMatchReadinessValue, { color: colors.foreground }]}>
              {startingLineupPreview.length} players applied
            </Text>
            <Text numberOfLines={1} style={[styles.preMatchReadinessMeta, { color: colors.mutedForeground }]}>
              {matchLineupFormation.name}
            </Text>
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Goalkeeper, ${goalkeeperName}`}
          accessibilityHint="Opens the match lineup editor"
          onPress={openLineupForMatch}
          style={[
            styles.preMatchReadinessItem,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="gameday-pregame-goalkeeper"
        >
          <View style={styles.preMatchReadinessItemTopline}>
            <Feather name="shield" size={14} color={selectedGoalkeeper ? colors.primary : colors.mutedForeground} />
            <Text style={[styles.preMatchReadinessLabel, { color: colors.mutedForeground }]}>Goalkeeper</Text>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </View>
          <Text numberOfLines={1} style={[styles.preMatchReadinessValue, { color: colors.foreground }]}>
            {goalkeeperName}
          </Text>
          <Text numberOfLines={1} style={[styles.preMatchReadinessMeta, { color: colors.mutedForeground }]}>
            {selectedGoalkeeper ? 'In the starting lineup' : 'Tap to review the lineup'}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Kickoff, ${kickoffSummary}`}
          accessibilityHint="Opens match details to edit kickoff date and time"
          onPress={openMatchSetupDetails}
          style={[
            styles.preMatchReadinessItem,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="gameday-pregame-kickoff"
        >
          <View style={styles.preMatchReadinessItemTopline}>
            <Feather name="calendar" size={14} color={colors.primary} />
            <Text style={[styles.preMatchReadinessLabel, { color: colors.mutedForeground }]}>Kickoff</Text>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </View>
          <Text numberOfLines={1} style={[styles.preMatchReadinessValue, { color: colors.foreground }]}>
            {kickoffDate}
          </Text>
          <Text numberOfLines={1} style={[styles.preMatchReadinessMeta, { color: colors.mutedForeground }]}>
            {kickoffTime}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Match format, ${MATCH_PERIOD_OPTIONS.find(({ id }) => id === activeMatch.periodFormat)?.label ?? '2 halves'}, ${formattedPeriodLength} minutes each`}
          accessibilityHint="Opens match details to edit the period format"
          onPress={openMatchSetupDetails}
          style={[
            styles.preMatchReadinessItem,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="gameday-pregame-format"
        >
          <View style={styles.preMatchReadinessItemTopline}>
            <Feather name="clock" size={14} color={colors.primary} />
            <Text style={[styles.preMatchReadinessLabel, { color: colors.mutedForeground }]}>Match format</Text>
            <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
          </View>
          <Text numberOfLines={1} style={[styles.preMatchReadinessValue, { color: colors.foreground }]}>
            {MATCH_PERIOD_OPTIONS.find(({ id }) => id === activeMatch.periodFormat)?.label ?? '2 halves'}
          </Text>
          <Text numberOfLines={1} style={[styles.preMatchReadinessMeta, { color: colors.mutedForeground }]}>
            {formattedPeriodLength} min each
          </Text>
        </Pressable>
      </View>
      <View
        style={[
          styles.preMatchWarmups,
          { backgroundColor: colors.secondary, borderColor: colors.border },
        ]}
        testID="gameday-pregame-warmups"
      >
        <View style={styles.preMatchWarmupsHeader}>
          <View style={styles.preMatchReadinessTitleGroup}>
            <Feather name="activity" size={15} color={colors.primary} />
            <Text style={[styles.preMatchWarmupsTitle, { color: colors.foreground }]}>Warmups</Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Edit team warmup defaults"
            onPress={() => router.push({ pathname: '/teams', params: { openSetup: 'warmups' } })}
            style={styles.preMatchWarmupsEdit}
            testID="gameday-edit-team-warmups"
          >
            <Text style={[styles.preMatchWarmupsEditText, { color: colors.primary }]}>Edit team defaults</Text>
            <Feather name="chevron-right" size={14} color={colors.primary} />
          </Pressable>
        </View>
        {hasWarmups ? (
          <View style={styles.preMatchWarmupSections}>
            {warmupSections.map((section) => (
              <View key={section.id} style={styles.preMatchWarmupCategory} testID={`gameday-warmup-${section.id}`}>
                <Text style={[styles.preMatchWarmupCategoryLabel, { color: colors.mutedForeground }]}>
                  {section.label}
                </Text>
                <View style={styles.preMatchWarmupActivities}>
                  {section.activities.map((activity, index) => (
                    <View key={`${section.id}-${index}`} style={styles.preMatchWarmupActivity}>
                      <View style={[styles.preMatchWarmupBullet, { backgroundColor: colors.primary }]} />
                      <Text style={[styles.preMatchWarmupActivityText, { color: colors.foreground }]}>
                        {activity}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            ))}
          </View>
        ) : (
          <Text style={[styles.preMatchWarmupsEmpty, { color: colors.mutedForeground }]} testID="gameday-warmups-empty">
            No defaults yet. Set the team’s calisthenics, stretches, and warm-up drills here.
          </Text>
        )}
      </View>
    </View>
  );
}
