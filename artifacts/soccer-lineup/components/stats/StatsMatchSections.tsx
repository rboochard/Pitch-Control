import React from 'react';
import { View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppText as Text } from '@/components/AppControls';
import { InsetDivider } from '@/components/InsetDivider';
import { contentCardPalette } from '@/components/surfacePalette';
import { titleCaseHeader } from '@/constants/typography';
import { formatPlayerStatMetricValue, getMatchTeamStats } from '@/data/playerStats';
import type { ScoreboardSide } from '@/data/scoreboardDisplay';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import {
  emptyReportValues,
  getReportMetricValue,
  MATCH_COMPARISON_ROWS,
  metricAttempts,
  type MatchHighlight,
  type MatchLeader,
  type ReportStats,
} from './statsModel';
import { styles } from './statsStyles';

export function MatchHighlights({
  highlights,
  leaders,
  scoreboardSides,
  renderReportTitle,
}: {
  highlights: MatchHighlight[];
  leaders: MatchLeader[];
  scoreboardSides: ScoreboardSide[];
  renderReportTitle: (title: string) => React.ReactNode;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  return (
    <View style={[compactCardStyle(styles.matchHighlightsCard), contentCardPalette(colors)]} testID="stats-match-highlights">
      {renderReportTitle('Match Highlights')}
      {highlights.length ? (
        <View style={styles.matchHighlightList}>
          {highlights.map((highlight) => (
            <View
              key={highlight.id}
              style={[styles.matchHighlightRow, { borderTopColor: colors.border }]}
              testID={`stats-match-highlight-${highlight.id}`}
            >
              <View style={[styles.matchHighlightIcon, { backgroundColor: colors.secondary }]}>
                <Feather name={highlight.icon} size={14} color={colors.primary} />
              </View>
              <View style={styles.matchHighlightCopy}>
                <View style={styles.matchHighlightHeading}>
                  <Text style={[styles.matchHighlightLabel, { color: colors.foreground }]}>{highlight.label}</Text>
                  <Text style={[styles.matchHighlightSide, { color: colors.mutedForeground }]}>
                    {scoreboardSides.find((side) => side.side === highlight.side)?.label ??
                      (highlight.side === 'us' ? 'Us' : 'Them')}
                  </Text>
                  {highlight.minuteLabel ? (
                    <Text style={[styles.matchHighlightMinute, { color: colors.primary }]}>{highlight.minuteLabel}</Text>
                  ) : null}
                </View>
                <Text numberOfLines={2} style={[styles.matchHighlightDetail, { color: colors.mutedForeground }]}>
                  {highlight.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
          No goals or notable events have been logged for this match.
        </Text>
      )}
      {leaders.length ? (
        <>
          <InsetDivider testID="stats-match-highlights-divider" />
          <Text style={[styles.matchHighlightsSubheading, { color: colors.foreground }]}>Our Top Contributors</Text>
          <View>
            {leaders.map((leader) => (
              <View key={leader.category} style={[styles.matchLeaderRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.matchLeaderCategory, { color: colors.mutedForeground }]}>{leader.category}</Text>
                <Text numberOfLines={1} style={[styles.matchLeaderName, { color: colors.foreground }]}>{leader.name}</Text>
                <Text style={[styles.matchLeaderValue, { color: colors.primary }]}>{leader.value}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
}

export function MatchMinutes({
  rows,
}: {
  rows: { id: string; minutes: number; name: string }[];
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  return (
    <View style={[compactCardStyle(styles.seasonCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={[styles.sectionTitle, { color: colors.foreground }]} testID="stats-match-minutes-title">
        {titleCaseHeader('Minutes played')}
      </Text>
      <View style={styles.matchDetails} testID="stats-match-minutes">
        {rows.length ? rows.map((row) => (
          <View key={row.id} style={[styles.rankRow, { borderTopColor: colors.border }]}>
            <Text style={[styles.rankName, { color: colors.foreground }]}>{row.name}</Text>
            <Text style={[styles.rankValue, { color: colors.primary }]}>{row.minutes} min</Text>
          </View>
        )) : (
          <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>No player minutes recorded for this match.</Text>
        )}
      </View>
    </View>
  );
}

export function MatchComparison({
  matchTeamStats,
  columns,
  renderReportTitle,
}: {
  matchTeamStats: ReturnType<typeof getMatchTeamStats> | null;
  columns: ScoreboardSide[];
  renderReportTitle: (title: string) => React.ReactNode;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  if (!matchTeamStats) return null;
  return (
    <View
      style={[compactCardStyle(styles.matchComparisonCard), contentCardPalette(colors)]}
      testID="stats-match-comparison"
    >
      {renderReportTitle('Team Comparison')}
      <View style={[styles.matchComparisonRow, styles.matchComparisonHeader, { borderBottomColor: colors.border }]}>
        <Text style={[styles.matchComparisonStat, { color: colors.mutedForeground }]}>Stat</Text>
        {columns.map((column) => (
          <Text key={column.side} numberOfLines={1}
            testID={`stats-match-side-${column.side}`}
            style={[styles.matchComparisonTeam, { color: colors.primary }]}>
            {column.label}
          </Text>
        ))}
      </View>
      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
        Accuracy = on-target shots ÷ all shots. Goal conversion = goals ÷ all shots. Goals per shot on target = goals ÷ on-target shots.
      </Text>
      {MATCH_COMPARISON_ROWS.map(({ label, metric }) => (
        <View key={metric} style={[styles.matchComparisonRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.matchComparisonStat, { color: colors.foreground }]}>{label}</Text>
          {columns.map((column) => {
            const values: ReportStats = { ...emptyReportValues(), ...matchTeamStats[column.side] };
            return (
              <Text key={column.side} style={[styles.matchComparisonValue, { color: colors.primary }]}>
                {metric === 'turnoversLost' && column.side === 'them'
                  ? '—'
                  : formatPlayerStatMetricValue(
                      getReportMetricValue(values, metric),
                      metric,
                      metricAttempts(values, metric),
                    )}
              </Text>
            );
          })}
        </View>
      ))}
    </View>
  );
}
