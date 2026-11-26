import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { contentCardPalette } from '@/components/surfacePalette';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useColors } from '@/hooks/useColors';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { WIDE_LAYOUT_MIN_WIDTH } from '@/constants/responsive';
import { POSITION_GROUPS, normalizePrimaryPosition } from '@/data/squad';
import type { GameDayMatch } from '@/data/gameday';

type OverviewPlayer = { primaryPosition?: unknown };

type TeamOverviewSummaryProps = {
  teamName: string;
  players: OverviewPlayer[];
  matches: GameDayMatch[];
  hideIdentity?: boolean;
  disableWideGrid?: boolean;
  onOpenDetails: () => void;
};

function matchScore(match: GameDayMatch) {
  return {
    team: match.goals.length,
    opponent: match.opponentEvents.filter((event) => event.type === 'goal').length,
  };
}

function matchStatusRank(match: GameDayMatch) {
  if (match.status === 'ended') return 0;
  if (match.status === 'scheduled') return 2;
  return 1;
}

export function TeamOverviewSummary({
  teamName,
  players,
  matches,
  hideIdentity = false,
  disableWideGrid = false,
  onOpenDetails,
}: TeamOverviewSummaryProps) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const isWideLayout = useWindowDimensions().width >= WIDE_LAYOUT_MIN_WIDTH && !disableWideGrid;

  const positionGroups = POSITION_GROUPS.map((group) => ({
    ...group,
    count: players.filter((player) => {
      const primaryPosition = normalizePrimaryPosition(player.primaryPosition);
      return primaryPosition !== null && group.codes.includes(primaryPosition);
    }).length,
  }));
  const assignedCount = positionGroups.reduce((total, group) => total + group.count, 0);
  const unassignedCount = Math.max(0, players.length - assignedCount);
  const displayedGroups = unassignedCount > 0
    ? [...positionGroups, {
      id: 'unassigned',
      label: 'Unassigned',
      codes: [] as typeof POSITION_GROUPS[number]['codes'],
      count: unassignedCount,
    }]
    : positionGroups;

  const completedMatches = matches.filter((match) => match.status === 'ended');
  const scheduledMatchCount = matches.filter((match) => match.status === 'scheduled').length;
  const inProgressMatchCount = matches.length - completedMatches.length - scheduledMatchCount;
  const record = completedMatches.reduce(
    (current, match) => {
      const score = matchScore(match);
      if (score.team > score.opponent) return { ...current, wins: current.wins + 1 };
      if (score.team < score.opponent) return { ...current, losses: current.losses + 1 };
      return { ...current, ties: current.ties + 1 };
    },
    { wins: 0, losses: 0, ties: 0 },
  );
  const orderedMatches = [...matches].sort((first, second) => {
    const statusOrder = matchStatusRank(first) - matchStatusRank(second);
    if (statusOrder !== 0) return statusOrder;
    return second.date.localeCompare(first.date) || second.gameNumber - first.gameNumber;
  });
  const playedProgress: `${number}%` = matches.length
    ? `${(completedMatches.length / matches.length) * 100}%` as `${number}%`
    : '0%';

  return (
    <View
      style={[styles.overviewStack, isWideLayout && styles.overviewStackWide]}
      testID="team-overview"
      accessibilityLabel="Selected team overview"
    >
      {!hideIdentity && (
        <View
          style={[
            compactCardStyle(styles.identityCard),
            isWideLayout && styles.identityCardWide,
            contentCardPalette(colors),
          ]}
          testID="team-overview-identity"
        >
          <View style={styles.identityTopline}>
            <Text style={[styles.eyebrow, { color: colors.mutedForeground }]}>Team overview</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open Team details"
              onPress={onOpenDetails}
              style={[compactCardStyle(styles.detailsAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="team-overview-open-details"
            >
              <Feather name="arrow-right" size={13} color={colors.primary} />
              <Text style={[styles.detailsActionText, { color: colors.primary }]}>Details</Text>
            </Pressable>
          </View>
          <View style={[styles.identityBody, isWideLayout && styles.identityBodyWide]}>
            <View style={[styles.teamMark, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
              <Feather name={APP_ICON_REGISTRY.teamPage.identity} size={19} color={colors.primary} />
            </View>
            <Text
              numberOfLines={isWideLayout ? 2 : 1}
              style={[styles.teamName, isWideLayout && styles.teamNameWide, { color: colors.foreground }]}
              testID="team-overview-team"
            >
              {teamName}
            </Text>
            {isWideLayout ? <View style={styles.identitySpacer} /> : null}
            <View style={[styles.rosterTotal, { borderLeftColor: colors.border }]} testID="team-overview-roster">
              <Text style={[styles.rosterTotalValue, { color: colors.foreground }]} testID="team-overview-roster-count">
                {players.length}
              </Text>
              <Text style={[styles.rosterTotalLabel, { color: colors.mutedForeground }]}>players</Text>
            </View>
          </View>
        </View>
      )}

      <View
        style={[
          compactCardStyle(styles.sectionCard),
          isWideLayout && styles.sectionCardWide,
          contentCardPalette(colors),
        ]}
        testID="team-overview-position-groups"
      >
        <View style={styles.sectionHeading}>
          <View style={styles.sectionTitle}>
            <Feather name={APP_ICON_REGISTRY.teamPage.roster} size={16} color={colors.primary} />
            <Text style={[styles.sectionTitleText, { color: colors.foreground }]}>Roster</Text>
          </View>
          <Text style={[styles.sectionMeta, { color: colors.mutedForeground }]}>
            {players.length} players · {POSITION_GROUPS.length} groups
          </Text>
        </View>
        <View style={styles.positionGrid}>
          {displayedGroups.map((group) => (
            <View
              key={group.id}
              style={[styles.positionGroup, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID={`team-overview-position-group-${group.id}`}
            >
              <View style={styles.positionCopy}>
                <Text numberOfLines={1} style={[styles.positionName, { color: colors.foreground }]}>
                  {group.label}
                </Text>
                <Text numberOfLines={1} style={[styles.positionCodes, { color: colors.mutedForeground }]}>
                  {group.id === 'unassigned' ? 'Primary position not set' : group.codes.join(' · ')}
                </Text>
              </View>
              <Text
                style={[styles.positionCount, { color: colors.primary, backgroundColor: colors.primarySoft }]}
                testID={`team-overview-group-count-${group.id}`}
              >
                {group.count}
              </Text>
            </View>
          ))}
        </View>
        {unassignedCount > 0 ? (
          <Text style={[styles.unassignedNote, { color: colors.mutedForeground }]} testID="team-overview-unassigned-note">
            {unassignedCount} {unassignedCount === 1 ? 'player has' : 'players have'} no primary position set.
          </Text>
        ) : null}
      </View>

      <View
        style={[
          compactCardStyle(styles.sectionCard),
          isWideLayout && styles.sectionCardWide,
          contentCardPalette(colors),
        ]}
        testID="team-overview-matches"
      >
        <View style={styles.sectionHeading}>
          <View style={styles.sectionTitle}>
            <Feather name={APP_ICON_REGISTRY.teamPage.matches} size={16} color={colors.primary} />
            <View style={styles.seasonTitleCopy}>
              <Text style={[styles.sectionTitleText, { color: colors.foreground }]}>Season snapshot</Text>
              <Text style={[styles.sectionMeta, { color: colors.mutedForeground }]}>Team–opponent scores</Text>
            </View>
          </View>
          <View style={[styles.recordBadge, { backgroundColor: colors.secondary, borderColor: colors.border }]} testID="team-overview-record">
            <Text style={[styles.recordLabel, { color: colors.mutedForeground }]} testID="team-overview-record-label">
              W–L–T
            </Text>
            <Text style={[styles.recordValue, { color: colors.foreground }]} testID="team-overview-record-value">
              {record.wins}–{record.losses}–{record.ties}
            </Text>
          </View>
        </View>
        <View style={styles.matchSummary}>
          <Text style={[styles.matchCount, { color: colors.foreground }]} testID="team-overview-match-count">
            {matches.length} {matches.length === 1 ? 'match' : 'matches'}
          </Text>
          <Text numberOfLines={1} style={[styles.matchSummaryText, { color: colors.mutedForeground }]} testID="team-overview-match-summary">
            {completedMatches.length} played · {scheduledMatchCount} scheduled{inProgressMatchCount ? ` · ${inProgressMatchCount} in progress` : ''}
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: colors.secondary }]} accessibilityLabel={`${completedMatches.length} of ${matches.length} matches played`}>
          <View style={[styles.progressFill, { backgroundColor: colors.primary, width: playedProgress }]} />
        </View>
        <View style={[styles.matchList, { borderTopColor: colors.border }]} testID="team-overview-match-list">
          {orderedMatches.length ? orderedMatches.map((match) => {
            const ended = match.status === 'ended';
            const scheduled = match.status === 'scheduled';
            const score = matchScore(match);
            const status = scheduled ? 'Scheduled' : ended ? 'Played' : 'In progress';
            return (
              <View
                key={match.id}
                style={[styles.matchRow, { borderBottomColor: colors.border }]}
                testID={`team-overview-match-${match.id}`}
                accessibilityLabel={`${match.opponentName || 'Opponent TBD'}, ${status}${scheduled ? '' : `, team ${score.team}, opponent ${score.opponent}`}`}
              >
                <Feather
                  name={scheduled ? 'clock' : ended ? 'check' : 'activity'}
                  size={14}
                  color={scheduled ? colors.mutedForeground : colors.primary}
                />
                <Text numberOfLines={1} style={[styles.opponentName, { color: colors.foreground }]}>
                  {match.opponentName?.trim() || 'Opponent TBD'}
                </Text>
                {scheduled ? (
                  <Text style={[styles.matchStatus, { color: colors.mutedForeground }]}>{status}</Text>
                ) : (
                  <Text
                    style={[styles.matchScore, { color: colors.foreground }]}
                    testID={`team-overview-match-score-${match.id}`}
                  >
                    {score.team}–{score.opponent}
                  </Text>
                )}
              </View>
            );
          }) : (
            <Text style={[styles.emptyMatches, { color: colors.mutedForeground }]} testID="team-overview-matches-empty">
              No matches in this season yet.
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overviewStack: { width: '100%', gap: 10 },
  overviewStackWide: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start' },
  identityCard: { width: '100%', borderWidth: 1, borderRadius: 16, padding: 12, gap: 6 },
  identityCardWide: { width: '100%' },
  identityTopline: { minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, letterSpacing: 0.6, textTransform: 'uppercase' },
  detailsAction: { minHeight: 30, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  detailsActionText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  identityBody: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  identityBodyWide: { minHeight: 42 },
  teamMark: { width: 38, height: 38, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  teamName: { flex: 1, minWidth: 0, fontSize: 17, lineHeight: 21, fontWeight: TEXT_WEIGHT.bold },
  teamNameWide: { flex: 1, maxWidth: '40%' },
  identitySpacer: { flex: 1, minWidth: 12 },
  rosterTotal: { minWidth: 48, alignItems: 'center', paddingLeft: 10, borderLeftWidth: 1 },
  rosterTotalValue: { fontSize: 20, lineHeight: 22, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  rosterTotalLabel: { marginTop: 1, fontSize: TEXT_SIZE.caption },
  sectionCard: { width: '100%', borderWidth: 1, borderRadius: 16, padding: 12, gap: 8 },
  sectionCardWide: { width: '48.5%' },
  sectionHeading: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 0, flexShrink: 1 },
  sectionTitleText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  sectionMeta: { fontSize: TEXT_SIZE.caption },
  positionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  positionGroup: { width: '48%', minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5 },
  positionCopy: { minWidth: 0, flex: 1, gap: 2 },
  positionName: { fontSize: TEXT_SIZE.caption, lineHeight: 15, fontWeight: TEXT_WEIGHT.semibold },
  positionCodes: { fontSize: 10, lineHeight: 12 },
  positionCount: { minWidth: 24, height: 24, textAlign: 'center', textAlignVertical: 'center', borderRadius: 8, overflow: 'hidden', fontSize: TEXT_SIZE.caption, lineHeight: 24, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  unassignedNote: { fontSize: TEXT_SIZE.caption },
  seasonTitleCopy: { minWidth: 0, gap: 1 },
  recordBadge: { minWidth: 60, alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 4 },
  recordLabel: { fontSize: 9, lineHeight: 11, fontWeight: TEXT_WEIGHT.semibold },
  recordValue: { fontSize: 14, lineHeight: 17, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  matchSummary: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  matchCount: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  matchSummaryText: { flex: 1, fontSize: TEXT_SIZE.caption, textAlign: 'right' },
  progressTrack: { height: 3, overflow: 'hidden', borderRadius: 4 },
  progressFill: { height: '100%', borderRadius: 4 },
  matchList: { borderTopWidth: StyleSheet.hairlineWidth },
  matchRow: { minHeight: 31, flexDirection: 'row', alignItems: 'center', gap: 7, borderBottomWidth: StyleSheet.hairlineWidth },
  opponentName: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  matchStatus: { fontSize: TEXT_SIZE.caption },
  matchScore: { minWidth: 38, textAlign: 'right', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  emptyMatches: { paddingVertical: 7, fontSize: TEXT_SIZE.caption },
});
