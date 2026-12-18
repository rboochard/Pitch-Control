import React from 'react';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { SubsectionHeader } from '@/components/SubsectionHeader';
import { contentCardPalette } from '@/components/surfacePalette';
import { titleCaseHeader, TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { formatPlayerStatMetricValue, PLAYER_STAT_GROUPS, PLAYER_STAT_METRICS, type GoalkeeperMatchStats, type MatchGoalkeepingEvent } from '@/data/playerStats';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import {
  getReportMetricValue,
  metricAttempts,
  type ReportStats,
  type StatMetric,
  type StatRow,
} from './statsModel';
import { styles } from './statsStyles';
import { UnassignedGoalkeeping } from './StatsShared';

export function GoalkeeperAttribution({
  events,
  playerNames,
  onEdit,
}: {
  events: MatchGoalkeepingEvent[];
  playerNames: Map<string, string>;
  onEdit: (event: Pick<MatchGoalkeepingEvent, 'source' | 'id'>) => void;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  return (
    <View
      style={[compactCardStyle(styles.goalkeeperAttributionCard), contentCardPalette(colors)]}
      testID="match-goalkeeper-attribution"
    >
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Goalkeeper attribution</Text>
      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
        {events.filter((event) => !event.goalkeeperPlayerId).length
          ? `${events.filter((event) => !event.goalkeeperPlayerId).length} event${events.filter((event) => !event.goalkeeperPlayerId).length === 1 ? '' : 's'} unassigned. Review each event to choose a keeper or leave it unassigned.`
          : 'Review the keeper recorded for shots on target, goals, and saves.'}
      </Text>
      {events.length ? events.map((event) => {
        const keeperName = event.goalkeeperPlayerId
          ? playerNames.get(event.goalkeeperPlayerId) ?? 'Goalkeeper'
          : 'Unassigned';
        const eventLabel = event.type === 'goal'
          ? 'Opponent goal'
          : event.type === 'save' ? 'Save' : 'Opponent shot on target';
        const eventTime = event.minute !== null
          ? `Minute ${event.minute}`
          : event.recordedAt && Number.isFinite(Date.parse(event.recordedAt))
            ? new Date(event.recordedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
            : 'Time not recorded';
        return (
          <View key={`${event.source}:${event.id}`} style={[styles.goalkeeperAttributionRow, { borderTopColor: colors.border }]}>
            <View style={styles.goalkeeperAttributionCopy}>
              <Text style={[styles.statListLabel, { color: colors.foreground }]}>{eventLabel} · {eventTime}</Text>
              <Text style={[styles.mutedCaption, { color: event.goalkeeperPlayerId ? colors.mutedForeground : colors.destructive }]}>
                {keeperName}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${event.goalkeeperPlayerId ? 'Change' : 'Assign'} goalkeeper for ${eventLabel}`}
              onPress={() => onEdit({ source: event.source, id: event.id })}
              style={[styles.goalkeeperEditButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID={`match-goalkeeper-edit-${event.source}-${event.id}`}
            >
              <Text style={[styles.goalkeeperEditButtonText, { color: colors.primary }]}>
                {event.goalkeeperPlayerId ? 'Change' : 'Assign'}
              </Text>
            </Pressable>
          </View>
        );
      }) : (
        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
          No shots on target, goals, or saves recorded in this match.
        </Text>
      )}
    </View>
  );
}

export function MetricList({
  values,
  title,
  testID,
  unassignedGoalkeeping,
  renderReportTitle,
  expandedStatGroups,
  setExpandedStatGroups,
  useWideStatGrid,
}: {
  values: ReportStats;
  title: string;
  testID: string;
  unassignedGoalkeeping?: GoalkeeperMatchStats;
  renderReportTitle: (title: string) => React.ReactNode;
  expandedStatGroups: Record<string, boolean>;
  setExpandedStatGroups: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  useWideStatGrid: boolean;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  return (
    <View style={[compactCardStyle(styles.metricListCard), contentCardPalette(colors)]} testID={testID}>
      {renderReportTitle(title)}
      <View style={useWideStatGrid ? styles.statGroupGrid : undefined}>
        {PLAYER_STAT_GROUPS.map((group) => {
          const expanded = expandedStatGroups[group.label] === true;
          return (
            <View
              key={group.label}
              style={[
                styles.statSubsection,
                useWideStatGrid && styles.statSubsectionWide,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
              testID={`${testID}-group-${group.label.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <SubsectionHeader
                title={group.label}
                expanded={expanded}
                onPress={() => setExpandedStatGroups((previous) => ({
                  ...previous,
                  [group.label]: !expanded,
                }))}
                testID={`${testID}-group-toggle-${group.label.toLowerCase().replace(/\s+/g, '-')}`}
              />
              {expanded ? (
                <View style={styles.statGroupRows}>
                  {group.label === 'Scoring' ? (
                    <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                      Accuracy = shots on target ÷ shots. Goal conversion = goals ÷ shots. Goals per shot on target = goals ÷ shots on target.
                    </Text>
                  ) : null}
                  {group.label === 'Goalkeeping' ? (
                    <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                      Save percentage = saves ÷ shots on target against.
                    </Text>
                  ) : null}
                  {group.keys.map((key) => {
                    const metric = PLAYER_STAT_METRICS.find((item) => item.key === key);
                    if (!metric) return null;
                    return (
                      <View key={metric.key} style={[styles.statListRow, { borderTopColor: colors.border }]}>
                        <Text style={[styles.statListLabel, { color: colors.foreground }]}>{titleCaseHeader(metric.label)}</Text>
                        <Text style={[styles.statListValue, { color: colors.primary }]}>
                          {formatPlayerStatMetricValue(getReportMetricValue(values, metric.key), metric.key, metricAttempts(values, metric.key))}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      <UnassignedGoalkeeping stats={unassignedGoalkeeping} testID={`${testID}-unassigned-goalkeeper`} />
    </View>
  );
}

export function StatRows({
  title,
  rows,
  emptyText,
  testID,
  selectedMetric,
  renderReportTitle,
}: {
  title: string;
  rows: StatRow[];
  emptyText: string;
  testID: string;
  selectedMetric: StatMetric;
  renderReportTitle: (title: string) => React.ReactNode;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  return (
    <View style={[compactCardStyle(styles.leaderboardCard), contentCardPalette(colors)]} testID={testID}>
      <View style={styles.leaderboardHeader}>
        {renderReportTitle(title)}
        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>{PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}</Text>
      </View>
      {rows.length ? rows.map((row, index) => (
        <View key={row.id} style={[styles.rankRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.rankNumber, { color: colors.mutedForeground }]}>{index + 1}</Text>
          <View style={styles.rowCopy}>
            <Text style={[styles.rankName, { color: colors.foreground }]} numberOfLines={1}>{row.label}</Text>
            <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]} numberOfLines={1}>{row.detail}</Text>
          </View>
          <Text style={[styles.rankValue, { color: colors.primary }]}>
            {formatPlayerStatMetricValue(
              row.value,
              selectedMetric,
              row.attempts ?? 0,
            )}
          </Text>
        </View>
      )) : (
        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>{emptyText}</Text>
      )}
    </View>
  );
}
