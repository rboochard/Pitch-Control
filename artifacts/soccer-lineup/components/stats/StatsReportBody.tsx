import React from 'react';
import { View } from 'react-native';
import type { useRouter } from 'expo-router';
import { AppText as Text } from '@/components/AppControls';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { titleCaseHeader } from '@/constants/typography';
import { PLAYER_STAT_METRICS, type GoalkeeperMatchStats, type PlayerSeasonStats } from '@/data/playerStats';
import type { GameDayMatch } from '@/data/gameday';
import type { ScoreboardSide } from '@/data/scoreboardDisplay';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import {
  getUnassignedGoalkeepingStats,
  isCalculatedMetric,
  type ReportScope,
  type ReportStats,
  type ReportSubview,
  type StatMetric,
  type StatRow,
} from './statsModel';
import { styles } from './statsStyles';

type ReportPlayerRow = {
  id: string;
  name: string;
  number: string;
  value: number;
  attempts: number;
};

export function StatsReportBody({
  scope,
  subview,
  season,
  scopeRosters,
  seasonRosters,
  validSeasons,
  selectedPlayer,
  playerGroupRows,
  playerMatchRows,
  clubTeamRows,
  clubMatchRows,
  topPlayers,
  matchLeaderboard,
  positionGroupsByIdentity,
  totalSummaryStats,
  selectedMetric,
  selectedMatch,
  matches,
  matchReportWidth,
  setMatchReportWidth,
  matchStateLabel,
  scoreboardSides,
  matchUnassignedGoalkeeping,
  router,
  renderMetricList,
  renderStatRows,
  renderUnassignedGoalkeeping,
  renderPlayerSummary,
  renderPlayerCard,
  renderMatchComparison,
  renderGoalkeeperAttribution,
  renderMatchHighlights,
  renderMatchMinutes,
}: {
  scope: ReportScope;
  subview: ReportSubview;
  season: { id: string; name: string; startDate: string; endDate: string } | null;
  scopeRosters: Parameters<typeof getUnassignedGoalkeepingStats>[0];
  seasonRosters: Parameters<typeof getUnassignedGoalkeepingStats>[0];
  validSeasons: { id: string; name: string; startDate: string; endDate: string }[];
  selectedPlayer: PlayerSeasonStats | null;
  playerGroupRows: StatRow[];
  playerMatchRows: StatRow[];
  clubTeamRows: StatRow[];
  clubMatchRows: StatRow[];
  topPlayers: ReportPlayerRow[];
  matchLeaderboard: ReportPlayerRow[];
  positionGroupsByIdentity: Map<string, Set<string>>;
  totalSummaryStats: ReportStats;
  selectedMetric: StatMetric;
  selectedMatch: GameDayMatch | null;
  matches: GameDayMatch[];
  matchReportWidth: number;
  setMatchReportWidth: React.Dispatch<React.SetStateAction<number>>;
  matchStateLabel: string;
  scoreboardSides: ScoreboardSide[];
  matchUnassignedGoalkeeping?: GoalkeeperMatchStats;
  router: ReturnType<typeof useRouter>;
  renderMetricList: (
    values: ReportStats,
    title: string,
    testID: string,
    unassignedGoalkeeping?: GoalkeeperMatchStats,
  ) => React.ReactNode;
  renderStatRows: (title: string, rows: StatRow[], emptyText: string, testID: string) => React.ReactNode;
  renderUnassignedGoalkeeping: (stats?: GoalkeeperMatchStats, testID?: string) => React.ReactNode;
  renderPlayerSummary: () => React.ReactNode;
  renderPlayerCard: () => React.ReactNode;
  renderMatchComparison: () => React.ReactNode;
  renderGoalkeeperAttribution: () => React.ReactNode;
  renderMatchHighlights: () => React.ReactNode;
  renderMatchMinutes: () => React.ReactNode;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  return (
    <>
          {scope === 'club' || scope === 'team' || scope === 'season' ? (
          <>
            {season ? (
              <>
                {scopeRosters.length ? (
                  <>
                    {subview === 'total' && scope === 'club' ? renderMetricList(
                      totalSummaryStats,
                      scope === 'club' ? 'Club totals' : 'Team totals',
                      `${scope}-total-stats`,
                      getUnassignedGoalkeepingStats(scopeRosters, season),
                    ) : null}
                    {subview === 'player' ? (
                      <>
                        {renderStatRows(
                          `Players · ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}`,
                          topPlayers.filter((item) => isCalculatedMetric(selectedMetric) ? item.attempts > 0 : item.value > 0).slice(0, 12).map((player) => ({
                            id: player.id,
                            label: `${player.number ? `#${player.number} ` : ''}${player.name}`,
                            detail: Array.from(positionGroupsByIdentity.get(player.id) ?? []).join(' · '),
                            value: player.value,
                            attempts: player.attempts,
                          })),
                          `No ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label.toLowerCase()} recorded for this season and position yet.`,
                          `${scope}-players`,
                        )}
                        {renderUnassignedGoalkeeping(
                          getUnassignedGoalkeepingStats(scopeRosters, season),
                          `${scope}-players-unassigned-goalkeeper`,
                        )}
                      </>
                    ) : null}
                    {subview === 'summary' ? renderPlayerSummary() : null}
                    {subview === 'card' ? renderPlayerCard() : null}
                    {scope === 'club' && subview === 'team' ? renderStatRows(
                      `Teams · ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}`,
                      clubTeamRows,
                      `No team totals for ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label.toLowerCase()} yet.`,
                      'club-teams',
                    ) : null}
                    {scope === 'club' && subview === 'team' ? renderUnassignedGoalkeeping(
                      getUnassignedGoalkeepingStats(scopeRosters, season),
                      'club-teams-unassigned-goalkeeper',
                    ) : null}
                    {scope === 'club' && subview === 'match' ? renderStatRows(
                      `Matches · ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}`,
                      clubMatchRows,
                      'No matches recorded in this club and season.',
                      'club-matches',
                    ) : null}
                    {scope === 'club' && subview === 'match' ? renderUnassignedGoalkeeping(
                      getUnassignedGoalkeepingStats(scopeRosters, season),
                      'club-matches-unassigned-goalkeeper',
                    ) : null}
                  </>
                ) : (
                  <EmptyStateCard
                    icon={scope === 'club' ? 'briefcase' : 'users'}
                    title={titleCaseHeader(scope === 'club' ? 'No rosters for this club in this season' : 'No roster for this team in this season')}
                    message="Add a team roster to this season to show its stats."
                  />
                )}
              </>
            ) : (
              <EmptyStateCard
                icon="calendar"
                title={titleCaseHeader('Set up a season to see team stats')}
                message="Choose a season and add a team roster to start tracking results."
                actionLabel="Open team setup"
                actionIcon="arrow-up-right"
                onAction={() => router.push({ pathname: '/team', params: { openSetup: 'season' } })}
              />
            )}
          </>
        ) : null}

        {scope === 'match' || (scope === 'team' && subview === 'total') ? (
          <View
            style={styles.matchReport}
            onLayout={(event) => {
              const nextWidth = Math.round(event.nativeEvent.layout.width);
              setMatchReportWidth((current) => current === nextWidth ? current : nextWidth);
            }}
            testID="stats-match-report-layout"
          >
            {matches.length ? (
              <>
                {selectedMatch ? (
                  <>
                    <View style={[compactCardStyle(styles.matchScoreboard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>{matchStateLabel}</Text>
                      <View style={styles.scoreRow} testID="stats-match-score-row">
                        {scoreboardSides.map((side) => (
                          <View key={side.side} style={styles.scoreSide}>
                            <Text style={[styles.scoreLabel, { color: colors.mutedForeground }]}>{side.label}</Text>
                            <Text style={[styles.scoreNumber, { color: colors.foreground }]}>{side.score}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                    <View style={[
                      styles.matchReportColumns,
                      matchReportWidth >= 760 && styles.matchReportColumnsWide,
                    ]} testID="stats-match-report-columns">
                      <View style={[
                        styles.matchComparisonColumn,
                        matchReportWidth >= 760 && styles.matchComparisonColumnWide,
                      ]}>
                        {subview === 'player' ? (
                          <>
                            {renderStatRows(
                              `Players · ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}`,
                              matchLeaderboard.filter((item) => isCalculatedMetric(selectedMetric) ? item.attempts > 0 : item.value > 0).slice(0, 12).map((player) => ({
                                id: player.id,
                                label: `${player.number ? `#${player.number} ` : ''}${player.name}`,
                                detail: 'Match total',
                                value: player.value,
                                attempts: player.attempts,
                              })),
                              'No player stats recorded yet.',
                              'match-players',
                            )}
                            {renderUnassignedGoalkeeping(matchUnassignedGoalkeeping, 'match-players-unassigned-goalkeeper')}
                          </>
                        ) : renderMatchComparison()}
                        {subview === 'total'
                          ? renderUnassignedGoalkeeping(matchUnassignedGoalkeeping, 'match-comparison-unassigned-goalkeeper')
                          : null}
                        {renderGoalkeeperAttribution()}
                      </View>
                      <View style={[
                        styles.matchHighlightsColumn,
                        matchReportWidth >= 760 && styles.matchHighlightsColumnWide,
                      ]}>
                        {renderMatchHighlights()}
                        {renderMatchMinutes()}
                      </View>
                    </View>
                  </>
                ) : null}
              </>
            ) : (
              <EmptyStateCard
                icon={APP_ICON_REGISTRY.matchPage.emptyState}
                title={titleCaseHeader('No matches yet')}
                message="Create a match in Game Day to see its report here."
              />
            )}
          </View>
        ) : null}

        {scope === 'player' && validSeasons.length ? (
          <>
            {seasonRosters.length ? (
              <>
                {selectedPlayer ? (
                  <>
                    {subview === 'total' ? renderMetricList(
                      totalSummaryStats,
                      `${selectedPlayer.playerName} · Season Total`,
                      'player-total-stats',
                    ) : null}
                    {subview === 'card' ? renderPlayerCard() : null}
                    {subview === 'club' || subview === 'team' ? renderStatRows(
                      `${selectedPlayer.playerName} · ${subview === 'club' ? 'By club' : 'By team'}`,
                      playerGroupRows,
                      `No ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label.toLowerCase()} recorded for this player in the selected ${subview}.`,
                      `player-${subview}-totals`,
                    ) : null}
                    {subview === 'match' ? renderStatRows(
                      `${selectedPlayer.playerName} · By match`,
                      playerMatchRows,
                      'No match stats recorded for this player in this season.',
                      'player-match-totals',
                    ) : null}
                  </>
                ) : (
                  <EmptyStateCard
                    icon="users"
                    title={titleCaseHeader('No players in this season yet')}
                    message="Add players to a roster linked to this season to see their stats."
                  />
                )}
              </>
            ) : (
              <EmptyStateCard
                icon="users"
                title={titleCaseHeader('No rosters for this season')}
                message="Create or assign a team roster to this season in Roster."
              />
            )}
          </>
        ) : scope === 'player' ? (
          <EmptyStateCard
            icon="calendar"
            title={titleCaseHeader('Set up a season to see player stats')}
            message="Choose a season and add players to a team roster to view individual stats."
            actionLabel="Open roster setup"
            actionIcon="arrow-up-right"
            onAction={() => router.push({ pathname: '/team', params: { openSetup: 'season' } })}
          />
        ) : null}
    </>
  );
}
