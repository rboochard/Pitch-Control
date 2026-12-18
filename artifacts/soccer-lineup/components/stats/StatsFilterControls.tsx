import React from 'react';
import { ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { formatIsoDate, type AppDateFormat } from '@/data/dateFormat';
import type { GameDayMatch } from '@/data/gameday';
import { PLAYER_STAT_METRICS, type PlayerSeasonStats } from '@/data/playerStats';
import { useColors } from '@/hooks/useColors';
import {
  POSITION_FILTERS,
  type ReportScope,
  type StatMetric,
  type StatsFilter,
} from './statsModel';
import { styles } from './statsStyles';

export function MetricPicker({
  selectedMetric,
  setSelectedMetric,
  setExpandedFilter,
}: {
  selectedMetric: StatMetric;
  setSelectedMetric: React.Dispatch<React.SetStateAction<StatMetric>>;
  setExpandedFilter: React.Dispatch<React.SetStateAction<StatsFilter | null>>;
}) {
  const colors = useColors();
  return (
    <View style={styles.filterGroup} testID="stats-metric-picker">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {PLAYER_STAT_METRICS.map((metric) => {
          const selected = selectedMetric === metric.key;
          const palette = submenuChoicePalette(colors, selected);
          return (
            <Pressable key={metric.key} accessibilityRole="button" accessibilityState={{ selected }}
              aria-pressed={selected}
              onPress={() => {
                setSelectedMetric(metric.key);
                setExpandedFilter(null);
              }}
              style={[styles.metricChip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
              testID={`stats-metric-option-${metric.key}`}>
              <Text style={[styles.chipText, { color: palette.textColor }]}>{metric.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function PositionPicker({
  availablePositionGroups,
  effectiveSelectedPositionGroups,
  positionSelectionIsAll,
  scope,
  scopedPlayerStats,
  positionGroupsByIdentity,
  selectedIdentityId,
  setSelectedPositionGroups,
  setSelectedIdentityId,
}: {
  availablePositionGroups: Set<string>;
  effectiveSelectedPositionGroups: Set<string>;
  positionSelectionIsAll: boolean;
  scope: ReportScope;
  scopedPlayerStats: PlayerSeasonStats[];
  positionGroupsByIdentity: Map<string, Set<string>>;
  selectedIdentityId: string | null;
  setSelectedPositionGroups: React.Dispatch<React.SetStateAction<string[] | null>>;
  setSelectedIdentityId: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const colors = useColors();
  return (
    <View style={styles.positionFilterGroup} testID="stats-position-filter">
      <Text style={[styles.statsFilterLabel, { color: colors.foreground }]}>Positions</Text>
      <View style={styles.positionFilters}>
        {POSITION_FILTERS.filter((position) => availablePositionGroups.has(position.id)).map((position) => {
          const selected = effectiveSelectedPositionGroups.has(position.id) || positionSelectionIsAll;
          const palette = submenuChoicePalette(colors, selected);
          return (
            <Pressable
              key={position.id}
              accessibilityRole="button"
              accessibilityLabel={`${selected ? 'Exclude' : 'Include'} ${position.label} players`}
              accessibilityState={{ selected, disabled: selected && effectiveSelectedPositionGroups.size <= 1 && !positionSelectionIsAll }}
              aria-pressed={selected}
              disabled={selected && effectiveSelectedPositionGroups.size <= 1 && !positionSelectionIsAll}
              onPress={() => {
                const updatedGroups = new Set(
                  positionSelectionIsAll ? availablePositionGroups : effectiveSelectedPositionGroups,
                );
                if (updatedGroups.has(position.id)) updatedGroups.delete(position.id);
                else updatedGroups.add(position.id);
                const allGroupsSelected = updatedGroups.size === availablePositionGroups.size;
                setSelectedPositionGroups(allGroupsSelected ? null : [...updatedGroups]);
                if (scope === 'player') {
                  const matchesNextSelection = (player: PlayerSeasonStats) => {
                    const groups = positionGroupsByIdentity.get(player.identityId);
                    return allGroupsSelected || !!groups && [...groups].some((group) => updatedGroups.has(group));
                  };
                  const currentPlayer = scopedPlayerStats.find((player) => player.identityId === selectedIdentityId);
                  if (!currentPlayer || !matchesNextSelection(currentPlayer)) {
                    const nextPlayer = scopedPlayerStats.find(matchesNextSelection);
                    setSelectedIdentityId(nextPlayer?.identityId ?? null);
                  }
                }
              }}
              style={[
                styles.positionFilter,
                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
              ]}
              testID={`stats-position-option-${position.id}`}
            >
              <Text style={[styles.positionFilterText, { color: palette.textColor }]}>{position.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export type FilterOption = {
  id: StatsFilter;
  label: string;
  value: string;
  icon: React.ComponentProps<typeof Feather>['name'];
};

export function FilterChoices({
  expandedFilter,
  filterOptions,
  contextOptions,
  landscapePlayerCompareEnabled,
  seasonInReportScope,
  playerPickerTarget,
  validSeasons,
  season,
  dateFormat,
  metricPicker,
  visiblePlayers,
  selectedPlayer,
  selectedComparePlayer,
  selectedCompareIdentityId,
  scope,
  getPlayerTeamLabels,
  matches,
  selectedMatch,
  clearRouteSelection,
  setSelectedSeasonId,
  setSelectedIdentityId,
  setSelectedCompareIdentityId,
  setSelectedPositionGroups,
  setExpandedFilter,
  setSelectedMatchId,
}: {
  expandedFilter: StatsFilter | null;
  filterOptions: FilterOption[];
  contextOptions: (FilterOption & { interactive: boolean })[];
  landscapePlayerCompareEnabled: boolean;
  seasonInReportScope: boolean;
  playerPickerTarget: 'primary' | 'compare';
  validSeasons: { id: string; name: string; startDate: string; endDate: string }[];
  season: { id: string; name: string } | null;
  dateFormat: AppDateFormat;
  metricPicker: React.ReactNode;
  visiblePlayers: PlayerSeasonStats[];
  selectedPlayer: PlayerSeasonStats | null;
  selectedComparePlayer: PlayerSeasonStats | null;
  selectedCompareIdentityId: string | null;
  scope: ReportScope;
  getPlayerTeamLabels: (player: PlayerSeasonStats, compact?: boolean) => string;
  matches: GameDayMatch[];
  selectedMatch: GameDayMatch | null;
  clearRouteSelection: () => void;
  setSelectedSeasonId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedIdentityId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedCompareIdentityId: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedPositionGroups: React.Dispatch<React.SetStateAction<string[] | null>>;
  setExpandedFilter: React.Dispatch<React.SetStateAction<StatsFilter | null>>;
  setSelectedMatchId: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const colors = useColors();
  if (!expandedFilter ||
    (!([...filterOptions, ...contextOptions].some((option) => option.id === expandedFilter)) &&
      !(landscapePlayerCompareEnabled && expandedFilter === 'player') &&
      !(expandedFilter === 'season' && seasonInReportScope))) return null;
  const playerTarget = landscapePlayerCompareEnabled ? playerPickerTarget : 'primary';
  switch (expandedFilter) {
    case 'season':
      return (
        <View style={styles.filterChoicePanel} testID="stats-season-selector">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {validSeasons.map((item) => {
              const selected = item.id === season?.id;
              const palette = submenuChoicePalette(colors, selected);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => {
                    clearRouteSelection();
                    setSelectedSeasonId(item.id);
                    setSelectedIdentityId(null);
                    setSelectedCompareIdentityId(null);
                    setSelectedPositionGroups(null);
                    setExpandedFilter(null);
                  }}
                  style={[styles.seasonChip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                  testID={`stats-season-option-${item.id}`}
                >
                  <Text style={[styles.chipText, { color: palette.textColor }]}>
                    {item.name} · {formatIsoDate(item.startDate, dateFormat)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      );
    case 'stat':
      return <View style={styles.filterChoicePanel}>{metricPicker}</View>;
    case 'player':
      return (
        <View style={styles.filterChoicePanel} testID="stats-player-picker">
          {landscapePlayerCompareEnabled ? (
            <Text style={[styles.playerPickerHeading, { color: colors.mutedForeground }]}>
              Choose {playerTarget === 'primary' ? 'Player 1' : 'Player 2'}
            </Text>
          ) : null}
          <View style={styles.contextOptionGrid} testID="stats-player-options-grid">
            {visiblePlayers
              .filter((player) => playerTarget !== 'compare' ||
                player.identityId !== selectedPlayer?.identityId)
              .map((player) => {
              const selected = playerTarget === 'compare'
                ? selectedComparePlayer?.identityId === player.identityId
                : selectedPlayer?.identityId === player.identityId;
              const palette = submenuChoicePalette(colors, selected);
              const teamLabel = scope === 'club' ? getPlayerTeamLabels(player) : '';
              return (
                <Pressable
                  key={player.identityId}
                  accessibilityRole="button"
                  accessibilityLabel={`${player.playerName}${teamLabel ? `, ${teamLabel}` : ''}`}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => {
                    clearRouteSelection();
                    if (landscapePlayerCompareEnabled && playerTarget === 'compare') {
                      setSelectedCompareIdentityId(player.identityId);
                    } else {
                      setSelectedIdentityId(player.identityId);
                      if (selectedCompareIdentityId === player.identityId) {
                        setSelectedCompareIdentityId(null);
                      }
                    }
                    setExpandedFilter(null);
                  }}
                    style={[
                      styles.playerChip,
                      styles.contextGridOption,
                      {
                        backgroundColor: palette.backgroundColor,
                        borderColor: palette.borderColor,
                      },
                    ]}
                    testID={`stats-player-option-${player.identityId}`}
                >
                  {player.jerseyNumber ? (
                    <Text style={[styles.playerJersey, { color: selected ? colors.primaryForeground : colors.primary }]}>
                      #{player.jerseyNumber}
                    </Text>
                  ) : null}
                  <View style={styles.playerOptionCopy}>
                    <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.chipText, styles.contextOptionText, { color: palette.textColor }]}>
                      {player.playerName}
                    </Text>
                    {teamLabel ? (
                      <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.playerOptionTeam, { color: palette.textColor }]}>
                        {teamLabel}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      );
    case 'match':
      return (
        <View style={styles.filterChoicePanel} testID="stats-match-picker">
          <View style={styles.contextOptionGrid} testID="stats-match-options-grid">
            {matches.map((match) => {
              const selected = selectedMatch?.id === match.id;
              const palette = submenuChoicePalette(colors, selected);
              return (
                <Pressable
                  key={match.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => {
                    setSelectedMatchId(match.id);
                    setSelectedPositionGroups(null);
                    setExpandedFilter(null);
                  }}
                  style={[
                    styles.seasonChip,
                    styles.contextGridOption,
                    styles.contextMatchOption,
                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                  ]}
                  testID={`stats-match-option-${match.id}`}
                >
                  <Text style={[styles.chipText, styles.contextOptionText, { color: palette.textColor }]} numberOfLines={2} ellipsizeMode="tail">
                    {match.opponentName.trim() || `Match ${match.gameNumber}`} · {match.date ? formatIsoDate(match.date, dateFormat) : 'No date'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      );
  }
}
