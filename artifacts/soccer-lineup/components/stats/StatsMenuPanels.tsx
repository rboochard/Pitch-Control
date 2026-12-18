import React, { Fragment } from 'react';
import { ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { InsetDivider } from '@/components/InsetDivider';
import { submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import type { PlayerSeasonStats } from '@/data/playerStats';
import { useColors } from '@/hooks/useColors';
import type { FilterOption } from './StatsFilterControls';
import {
  REPORT_OPTIONS,
  type ReportScope,
  type StatsFilter,
  type StatsMenu,
  type StatsReport,
} from './statsModel';
import { styles } from './statsStyles';

export function StatsMenuPanels({
  expandedMenu,
  activeReport,
  scope,
  season,
  allSeasonClubs,
  selectReport,
  selectReportScope,
  positionPicker,
  hasSummaryFilters,
  summarySide,
  setSummarySide,
  summaryMinimumApps,
  setSummaryMinimumApps,
  summaryAllPlayers,
  setSummaryAllPlayers,
  filterOptions,
  expandedFilter,
  setExpandedFilter,
  renderFilterChoices,
  contextOptions,
  landscapePlayerCompareEnabled,
  setExpandedMenu,
  selectedPlayer,
  selectedComparePlayer,
  renderLandscapePlayerPicker,
}: {
  expandedMenu: StatsMenu | null;
  activeReport: StatsReport;
  scope: ReportScope;
  season: { id: string; name: string } | null;
  allSeasonClubs: { id: string }[];
  selectReport: (report: StatsReport) => void;
  selectReportScope: (nextScope: 'team' | 'club' | 'season') => void;
  positionPicker: React.ReactNode;
  hasSummaryFilters: boolean;
  summarySide: 'overall' | 'home' | 'away';
  setSummarySide: React.Dispatch<React.SetStateAction<'overall' | 'home' | 'away'>>;
  summaryMinimumApps: number;
  setSummaryMinimumApps: React.Dispatch<React.SetStateAction<number>>;
  summaryAllPlayers: boolean;
  setSummaryAllPlayers: React.Dispatch<React.SetStateAction<boolean>>;
  filterOptions: FilterOption[];
  expandedFilter: StatsFilter | null;
  setExpandedFilter: React.Dispatch<React.SetStateAction<StatsFilter | null>>;
  renderFilterChoices: () => React.ReactNode;
  contextOptions: (FilterOption & { interactive: boolean })[];
  landscapePlayerCompareEnabled: boolean;
  setExpandedMenu: React.Dispatch<React.SetStateAction<StatsMenu | null>>;
  selectedPlayer: PlayerSeasonStats | null;
  selectedComparePlayer: PlayerSeasonStats | null;
  renderLandscapePlayerPicker: (
    target: 'primary' | 'compare',
    player: PlayerSeasonStats | null,
  ) => React.ReactNode;
}) {
  const colors = useColors();
  return (
    <>
                {expandedMenu === 'report' ? (
                  <ExpandedMenuContent insetContent testID="stats-report-options">
                    <ScrollView
                      style={styles.reportPickerOptions}
                      showsVerticalScrollIndicator={false}
                      testID="stats-report-options-scroll"
                    >
                      <View style={styles.statsExpandedChoiceContent}>
                        <View style={styles.statsChoiceGrid}>
                          {REPORT_OPTIONS.map((option) => {
                            const selected = activeReport === option.id;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable
                                key={option.id}
                                accessibilityRole="button"
                                accessibilityLabel={`Report, ${option.label}`}
                                accessibilityState={{ selected }}
                                aria-pressed={selected}
                                onPress={() => selectReport(option.id)}
                                style={[
                                  styles.statsChoiceButton,
                                  {
                                    backgroundColor: palette.backgroundColor,
                                    borderColor: palette.borderColor,
                                  },
                                ]}
                                testID={`stats-report-${option.id}`}
                              >
                                <Text style={[styles.statsChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                      {(activeReport === 'summary' || activeReport === 'card') &&
                      season && allSeasonClubs.length > 0 &&
                      (scope === 'team' || scope === 'club' || scope === 'season') ? (
                        <>
                          <InsetDivider
                            testID="stats-report-scope-divider"
                            style={styles.reportScopeDivider}
                          />
                          <View style={styles.reportScopeGroup} testID="stats-report-scope">
                            <Text style={[styles.reportScopeLabel, { color: colors.mutedForeground }]}>Scope</Text>
                            <View style={styles.reportContextScopeChoices}>
                              {([
                                { id: 'club', label: 'Club' },
                                { id: 'team', label: 'Team' },
                                { id: 'season', label: 'Season' },
                              ] as const).map((option) => {
                                const selected = scope === option.id;
                                const palette = submenuChoicePalette(colors, selected);
                                return (
                                  <Pressable
                                    key={option.id}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${option.label} stats`}
                                    accessibilityState={{ selected }}
                                    aria-pressed={selected}
                                    onPress={() => selectReportScope(option.id)}
                                    style={[
                                      styles.statsChoiceButton,
                                      styles.reportScopeChoice,
                                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                    ]}
                                    testID={`stats-report-scope-${option.id}`}
                                  >
                                    <Text numberOfLines={1} style={[styles.statsChoiceText, { color: palette.textColor }]}>
                                      {option.label}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        </>
                      ) : null}
                    </ScrollView>
                  </ExpandedMenuContent>
                ) : null}
      
                {expandedMenu === 'filters' ? (
                  <ExpandedMenuContent insetContent testID="stats-filter-options">
                    <View style={styles.statsFilterContent}>
                    {positionPicker}
                    {hasSummaryFilters ? (
                      <>
                      {positionPicker ? <InsetDivider testID="stats-filter-divider-summary" /> : null}
                      <View style={styles.summaryFiltersPanel} testID="player-summary-filter-controls">
                        <View style={styles.summaryFilterGroup}>
                          <Text style={[styles.summaryFilterLabel, { color: colors.foreground }]}>Venue</Text>
                          <View style={styles.summaryFilterChoices}>
                            {([
                              { id: 'overall', label: 'Overall' },
                              { id: 'home', label: 'Home' },
                              { id: 'away', label: 'Away' },
                            ] as const).map((option) => {
                              const selected = summarySide === option.id;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable
                                  key={option.id}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected }}
                                  aria-pressed={selected}
                                  onPress={() => setSummarySide(option.id)}
                                  style={[
                                    styles.summaryFilterChip,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID={`player-summary-side-${option.id}`}
                                >
                                  <Text style={[styles.summaryFilterText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        <InsetDivider testID="stats-filter-divider-minimum" />
                        <View style={styles.summaryFilterGroup}>
                          <Text style={[styles.summaryFilterLabel, { color: colors.foreground }]}>Minimum Appearances</Text>
                          <View style={styles.summaryFilterChoices}>
                            {[0, 1, 3, 5].map((minimum) => {
                              const selected = summaryMinimumApps === minimum;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable
                                  key={minimum}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Minimum ${minimum} apps`}
                                  accessibilityState={{ selected }}
                                  aria-pressed={selected}
                                  onPress={() => setSummaryMinimumApps(minimum)}
                                  style={[
                                    styles.summaryFilterChip,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID={`player-summary-min-apps-${minimum}`}
                                >
                                  <Text style={[styles.summaryFilterText, { color: palette.textColor }]}>
                                    {minimum === 0 ? 'Any' : `${minimum}+`}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          </View>
                          <View style={styles.summaryFilterChoices}>
                            {(() => {
                              const palette = submenuChoicePalette(colors, summaryAllPlayers);
                              return (
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel="Include players with no recorded stats"
                                  accessibilityState={{ selected: summaryAllPlayers }}
                                  aria-pressed={summaryAllPlayers}
                                  onPress={() => setSummaryAllPlayers((value) => !value)}
                                  style={[
                                    styles.summaryFilterChip,
                                    styles.summaryFilterFullRow,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID="player-summary-all-players"
                                >
                                  <Text style={[styles.summaryFilterText, { color: palette.textColor }]}>
                                    Include zero-stat players
                                  </Text>
                                </Pressable>
                              );
                            })()}
                          </View>
                        </View>
                      </View>
                      </>
                    ) : null}
                    {filterOptions.length ? <>
                      {hasSummaryFilters || positionPicker ? <InsetDivider testID="stats-filter-divider-options" /> : null}
                      <View style={styles.statsFilterList}>
                      {filterOptions.map((option, index) => {
                        const expanded = expandedFilter === option.id;
                        const palette = submenuTogglePalette(colors, expanded);
                        return (
                          <Fragment key={option.id}>
                          {index > 0 ? <InsetDivider testID={`stats-filter-divider-${option.id}`} /> : null}
                          <View style={styles.statsFilterGroup}>
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel={`${option.label}: ${option.value}`}
                              accessibilityState={{ expanded }}
                              aria-expanded={expanded}
                              onPress={() => setExpandedFilter((current) => current === option.id ? null : option.id)}
                              style={[
                                styles.statsFilterRow,
                                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                              ]}
                              testID={`stats-filter-${option.id}`}
                            >
                              <Text style={[styles.statsFilterLabel, { color: colors.foreground }]} numberOfLines={1}>{option.label}</Text>
                              <Text style={[styles.statsFilterValue, { color: colors.mutedForeground }]} numberOfLines={1}>{option.value}</Text>
                              <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={palette.chevronColor} />
                            </Pressable>
                            {expanded ? renderFilterChoices() : null}
                          </View>
                          </Fragment>
                        );
                      })}
                      </View>
                    </> : null}
                  </View>
                  </ExpandedMenuContent>
                ) : null}
      
                {expandedMenu === 'filters' && (contextOptions.length || landscapePlayerCompareEnabled) ? (
                  <View style={styles.contextSelectors} testID="stats-context-selectors">
                    {contextOptions.map((option) => {
                      const expanded = expandedFilter === option.id;
                      const palette = submenuTogglePalette(colors, expanded && option.interactive);
                      return (
                        <View key={option.id} style={styles.statsFilterGroup}>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`${option.label}: ${option.value}`}
                            accessibilityState={{ expanded, disabled: !option.interactive }}
                            aria-expanded={expanded}
                            disabled={!option.interactive}
                            onPress={() => {
                              setExpandedMenu('filters');
                              setExpandedFilter((current) => current === option.id ? null : option.id);
                            }}
                            style={[
                              styles.statsFilterRow,
                              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                            ]}
                            testID={`stats-context-${option.id}`}
                          >
                            <Feather name={option.icon} size={15} color={palette.iconColor} />
                            <Text style={[styles.statsFilterLabel, { color: colors.foreground }]} numberOfLines={1}>{option.label}</Text>
                            <Text style={[styles.statsFilterValue, { color: colors.mutedForeground }]} numberOfLines={1}>{option.value}</Text>
                            {option.interactive ? <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={palette.chevronColor} /> : null}
                          </Pressable>
                          {expanded ? renderFilterChoices() : null}
                        </View>
                      );
                    })}
                    {landscapePlayerCompareEnabled ? (
                      <View style={styles.playerCompareControls} testID="stats-player-compare-controls">
                        <View style={styles.playerCompareSelectorRow}>
                          {renderLandscapePlayerPicker('primary', selectedPlayer)}
                          {renderLandscapePlayerPicker('compare', selectedComparePlayer)}
                        </View>
                        {expandedFilter === 'player' ? renderFilterChoices() : null}
                      </View>
                    ) : null}
                  </View>
                ) : null}
    </>
  );
}
