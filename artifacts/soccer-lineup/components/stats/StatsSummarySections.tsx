import React from 'react';
import { View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { contentCardPalette } from '@/components/surfacePalette';
import { titleCaseHeader } from '@/constants/typography';
import { formatPlayerStatMetricValue, type PlayerSeasonStats } from '@/data/playerStats';
import { formatIsoDate, type AppDateFormat } from '@/data/dateFormat';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import {
  getReportMetricValue,
  metricAttempts,
  type ExtraMetric,
  type PlayerSummaryRow,
  type ReportScope,
  type SummaryColumnMetric,
} from './statsModel';
import { styles } from './statsStyles';

export type SummaryMatchSnapshot = {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  recentMatches: {
    id: string;
    opponent: string;
    date: string;
    goalsFor: number;
    goalsAgainst: number;
    result: 'W' | 'D' | 'L';
  }[];
};

export function SummarySnapshot({
  scope,
  summaryCardWidth,
  showingAllSeasons,
  seasonName,
  snapshot,
  dateFormat,
}: {
  scope: ReportScope;
  summaryCardWidth: number;
  showingAllSeasons: boolean;
  seasonName?: string;
  snapshot: SummaryMatchSnapshot;
  dateFormat: AppDateFormat;
}) {
  const colors = useColors();
  return (
    <View
      style={[
        styles.summarySnapshotPane,
        summaryCardWidth >= 760 ? styles.summarySnapshotPaneWide : styles.summarySnapshotPaneStacked,
      ]}
      testID="player-summary-season-snapshot"
    >
      <Text style={[styles.summarySnapshotTitle, { color: colors.foreground }]}>
        {scope === 'club' ? 'Club Snapshot' : scope === 'team' ? 'Team Snapshot' : 'Season Snapshot'}
      </Text>
      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
        {showingAllSeasons ? 'Across all seasons' : seasonName ?? 'Selected season'}
        {' · '}{snapshot.played} completed {snapshot.played === 1 ? 'match' : 'matches'}
      </Text>
      {snapshot.played ? (
        <>
          <View style={styles.summarySnapshotRecord}>
            {[
              { label: 'W', value: snapshot.wins, color: colors.primary },
              { label: 'D', value: snapshot.draws, color: colors.mutedForeground },
              { label: 'L', value: snapshot.losses, color: colors.destructive },
            ].map((item) => (
              <View key={item.label} style={[styles.summarySnapshotRecordCell, { borderColor: colors.border }]}>
                <Text style={[styles.summarySnapshotValue, { color: item.color }]}>{item.value}</Text>
                <Text style={[styles.summarySnapshotLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
              </View>
            ))}
          </View>
          <View style={styles.summarySnapshotGoals}>
            <View style={[styles.summarySnapshotGoalRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.summarySnapshotLabel, { color: colors.mutedForeground }]}>Goals for</Text>
              <Text style={[styles.summarySnapshotGoalValue, { color: colors.foreground }]}>{snapshot.goalsFor}</Text>
            </View>
            <View style={[styles.summarySnapshotGoalRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.summarySnapshotLabel, { color: colors.mutedForeground }]}>Goals against</Text>
              <Text style={[styles.summarySnapshotGoalValue, { color: colors.foreground }]}>{snapshot.goalsAgainst}</Text>
            </View>
          </View>
          <Text style={[styles.summarySnapshotRecentHeading, { color: colors.foreground }]}>Recent Results</Text>
          <View>
            {snapshot.recentMatches.map((match) => {
              const resultColor = match.result === 'W'
                ? colors.primary
                : match.result === 'L' ? colors.destructive : colors.mutedForeground;
              return (
                <View
                  key={match.id}
                  style={[styles.summarySnapshotMatchRow, { borderTopColor: colors.border }]}
                  testID={`player-summary-result-${match.id}`}
                >
                  <View style={styles.summarySnapshotMatchCopy}>
                    <Text numberOfLines={1} style={[styles.summarySnapshotOpponent, { color: colors.foreground }]}>
                      {match.opponent}
                    </Text>
                    <Text style={[styles.summarySnapshotDate, { color: colors.mutedForeground }]}>
                      {formatIsoDate(match.date, dateFormat)}
                    </Text>
                  </View>
                  <Text style={[styles.summarySnapshotScore, { color: colors.foreground }]}>
                    {match.goalsFor}–{match.goalsAgainst}
                  </Text>
                  <Text style={[styles.summarySnapshotResult, { color: resultColor }]}>{match.result}</Text>
                </View>
              );
            })}
          </View>
        </>
      ) : (
        <Text style={[styles.summarySnapshotEmpty, { color: colors.mutedForeground }]}>
          No completed matches yet.
        </Text>
      )}
    </View>
  );
}

function getPlayerCardMetrics(isGoalkeeper: boolean): { label: string; metric: SummaryColumnMetric | ExtraMetric }[] {
  return isGoalkeeper
    ? [
        { label: 'Saves', metric: 'saves' },
        { label: 'Save %', metric: 'savePercentage' },
        { label: 'Goals Against', metric: 'goalsConceded' },
        { label: 'On Target Against', metric: 'shotsFaced' },
      ]
    : [
        { label: 'Shots', metric: 'shots' },
        { label: 'Accuracy', metric: 'shootingAccuracy' },
        { label: 'Key Passes', metric: 'goodPassesMade' },
        { label: 'Tackles', metric: 'tackles' },
        { label: 'Interceptions', metric: 'interceptions' },
        { label: 'Turnovers Lost', metric: 'turnoversLost' },
      ];
}

export function PlayerCardSection({
  selectedPlayer,
  selectedPlayerCardStats,
  selectedComparePlayer,
  selectedComparePlayerCardStats,
  playerSummaryRows,
  positionGroupsByIdentity,
  landscapePlayerCompareEnabled,
  scope,
  getPlayerTeamLabels,
  renderReportTitle,
}: {
  selectedPlayer: PlayerSeasonStats | null;
  selectedPlayerCardStats: PlayerSummaryRow | null;
  selectedComparePlayer: PlayerSeasonStats | null;
  selectedComparePlayerCardStats: PlayerSummaryRow | null;
  playerSummaryRows: PlayerSummaryRow[];
  positionGroupsByIdentity: Map<string, Set<string>>;
  landscapePlayerCompareEnabled: boolean;
  scope: ReportScope;
  getPlayerTeamLabels: (player: PlayerSeasonStats, compact?: boolean) => string;
  renderReportTitle: (title: string) => React.ReactNode;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  if (!selectedPlayer || !selectedPlayerCardStats) {
    return (
      <EmptyStateCard
        icon="user"
        title={titleCaseHeader('Choose a player')}
        message="Select a player to see their season card and recorded stats."
      />
    );
  }
  const renderPlayerCardItem = (player: PlayerSeasonStats) => {
    const row = playerSummaryRows.find((item) => item.id === player.identityId);
    if (!row) return null;
    const positions = [...(positionGroupsByIdentity.get(player.identityId) ?? [])];
    const isGoalkeeper = positionGroupsByIdentity.get(player.identityId)?.has('GK') ?? false;
    const metrics = getPlayerCardMetrics(isGoalkeeper);
    const playerInitials = player.playerName.trim().split(/\s+/).slice(0, 2)
      .map((part) => part[0] ?? '').join('').toUpperCase() || '?';
    const badgeMark = player.jerseyNumber ? `#${player.jerseyNumber}` : positions[0] ?? playerInitials;
    const coverage = scope === 'season' ? 'Selected season totals' : 'Across all seasons';
    const cardContext = [
      scope === 'club' ? getPlayerTeamLabels(player, true) : '',
      coverage,
    ].filter(Boolean).join(' · ');
    const highlights = [
      { label: 'Apps', value: String(row.apps) },
      { label: 'Goals', value: String(row.stats.goals) },
      { label: 'Assists', value: String(row.stats.assists) },
      { label: 'Minutes', value: String(row.stats.minutesPlayed) },
    ];
    const cardStatValue = (metric: SummaryColumnMetric | ExtraMetric) => {
      if (metric === 'apps') return String(row.apps);
      return formatPlayerStatMetricValue(
        getReportMetricValue(row.stats, metric),
        metric,
        metricAttempts(row.stats, metric),
      );
    };
    return (
      <View
        key={player.identityId}
        style={[
          landscapePlayerCompareEnabled && selectedComparePlayer
            ? styles.playerCardComparisonItem
            : null,
          landscapePlayerCompareEnabled && selectedComparePlayer
            ? { backgroundColor: colors.secondary, borderColor: colors.border }
            : null,
        ]}
        testID={`stats-player-card-item-${player.identityId}`}
      >
        <View
          style={[
            styles.playerCardHero,
            { backgroundColor: colors.primarySoft, borderColor: colors.primary },
          ]}
        >
          <View style={[styles.playerCardBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.playerCardJersey, { color: colors.primary }]}>
              {badgeMark}
            </Text>
            {player.jerseyNumber ? (
              <Text style={[styles.playerCardPosition, { color: colors.mutedForeground }]}>
                {positions.join(' · ') || 'Player'}
              </Text>
            ) : null}
          </View>
          <View style={styles.playerCardIdentity}>
            <Text style={[styles.playerCardEyebrow, { color: colors.primary }]}>SEASON PLAYER CARD</Text>
            <Text style={[styles.playerCardName, { color: colors.foreground }]} numberOfLines={2}>
              {player.playerName}
            </Text>
            <Text style={[styles.playerCardMeta, { color: colors.mutedForeground }]} numberOfLines={1}>
              {cardContext}
            </Text>
          </View>
        </View>
        <View style={styles.playerCardHighlights}>
          {highlights.map((item) => (
            <View
              key={item.label}
              style={[styles.playerCardHighlight, { backgroundColor: colors.card, borderColor: colors.border }]}
            >
              <Text style={[styles.playerCardHighlightLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
              <Text style={[styles.playerCardHighlightValue, { color: colors.primary }]}>{item.value}</Text>
            </View>
          ))}
        </View>
        <Text style={[styles.playerCardSectionTitle, { color: colors.foreground }]}>
          {isGoalkeeper ? 'Goalkeeping' : 'On-field stats'}
        </Text>
        <View style={styles.playerCardMetricGrid}>
          {metrics.map((item) => (
            <View
              key={item.metric}
              style={[styles.playerCardMetricCell, { backgroundColor: colors.background, borderColor: colors.border }]}
            >
              <Text style={[styles.playerCardMetricLabel, { color: colors.mutedForeground }]} numberOfLines={2}>
                {item.label}
              </Text>
              <Text style={[styles.playerCardMetricValue, { color: colors.foreground }]}>
                {cardStatValue(item.metric)}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  };
  const cards = [
    selectedPlayer,
    ...(landscapePlayerCompareEnabled && selectedComparePlayer && selectedComparePlayerCardStats
      ? [selectedComparePlayer]
      : []),
  ];
  return (
    <View
      style={[compactCardStyle(styles.playerCard), contentCardPalette(colors)]}
      testID="player-card-view"
    >
      {renderReportTitle('Player Performance')}
      <View
        style={landscapePlayerCompareEnabled && cards.length > 1 ? styles.playerCardComparisonRow : undefined}
        testID={landscapePlayerCompareEnabled && cards.length > 1 ? 'stats-player-card-comparison' : undefined}
      >
        {cards.map(renderPlayerCardItem)}
      </View>
    </View>
  );
}
