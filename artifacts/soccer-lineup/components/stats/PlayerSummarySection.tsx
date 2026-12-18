import React from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { InsetDivider } from '@/components/InsetDivider';
import { nestedSubmenuTogglePalette, submenuChoicePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { VIRTUALIZED_LIST_PROPS } from '@/constants/listVirtualization';
import { formatPlayerStatMetricValue } from '@/data/playerStats';
import { formatIsoDate, type AppDateFormat } from '@/data/dateFormat';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import {
  getReportMetricValue,
  metricAttempts,
  SUMMARY_CATEGORIES,
  SUMMARY_CATEGORY_SHORT_LABELS,
  SUMMARY_COLUMNS,
  type PlayerSummaryRow,
  type ReportScope,
  type SummaryCategory,
  type SummaryColumnMetric,
} from './statsModel';
import { styles } from './statsStyles';
import { SummarySnapshot, type SummaryMatchSnapshot } from './StatsSummarySections';

export function PlayerSummarySection({
  scope,
  activeScopeLabel,
  renderReportTitle,
  summaryCardWidth,
  setSummaryCardWidth,
  summaryCategory,
  setSummaryCategory,
  summaryCategoryExpanded,
  setSummaryCategoryExpanded,
  summarySortMetric,
  setSummarySortMetric,
  summarySortDirection,
  setSummarySortDirection,
  summaryColumns,
  summaryGridWidth,
  summaryTableMaxHeight,
  visibleSummaryRows,
  summaryPlayerColumnStyle,
  summaryMetricColumnStyle,
  summaryMetricHeadingStyle,
  positionGroupsByIdentity,
  showingAllSeasons,
  seasonName,
  summaryMatchSnapshot,
  dateFormat,
  useWideStatGrid,
}: {
  scope: ReportScope;
  activeScopeLabel: string;
  renderReportTitle: (title: string) => React.ReactNode;
  summaryCardWidth: number;
  setSummaryCardWidth: React.Dispatch<React.SetStateAction<number>>;
  summaryCategory: SummaryCategory;
  setSummaryCategory: React.Dispatch<React.SetStateAction<SummaryCategory>>;
  summaryCategoryExpanded: boolean;
  setSummaryCategoryExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  summarySortMetric: SummaryColumnMetric;
  setSummarySortMetric: React.Dispatch<React.SetStateAction<SummaryColumnMetric>>;
  summarySortDirection: 'asc' | 'desc';
  setSummarySortDirection: React.Dispatch<React.SetStateAction<'asc' | 'desc'>>;
  summaryColumns: { label: string; metric: SummaryColumnMetric }[];
  summaryGridWidth: number;
  summaryTableMaxHeight: number;
  visibleSummaryRows: PlayerSummaryRow[];
  summaryPlayerColumnStyle: { width: number } | null;
  summaryMetricColumnStyle: { width: number } | null;
  summaryMetricHeadingStyle: { fontSize: number } | null;
  positionGroupsByIdentity: Map<string, Set<string>>;
  showingAllSeasons: boolean;
  seasonName?: string;
  summaryMatchSnapshot: SummaryMatchSnapshot;
  dateFormat: AppDateFormat;
  useWideStatGrid: boolean;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  return (
    <View
      style={[compactCardStyle(styles.playerSummaryCard), contentCardPalette(colors)]}
      onLayout={(event) => {
        const nextWidth = Math.round(event.nativeEvent.layout.width);
        setSummaryCardWidth((current) => current === nextWidth ? current : nextWidth);
      }}
      testID="player-summary-table"
    >
      {renderReportTitle(`Player Summary by ${activeScopeLabel}`)}
      <View style={[styles.summaryBody, summaryCardWidth >= 760 && styles.summaryBodyWide]}>
      <View style={styles.summaryTableColumn}>
      <View style={styles.summaryCategoryGroup} testID="player-summary-category-options">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Category: ${SUMMARY_CATEGORIES.find((item) => item.id === summaryCategory)?.label ?? 'Overview'}`}
          accessibilityState={{ expanded: summaryCategoryExpanded }}
          aria-expanded={summaryCategoryExpanded}
          onPress={() => setSummaryCategoryExpanded((expanded) => !expanded)}
          style={[
            styles.summaryCategorySelect,
            nestedSubmenuTogglePalette(colors, summaryCategoryExpanded),
          ]}
          testID="player-summary-category-dropdown"
        >
          <Text
            style={[styles.statsFilterLabel, { color: colors.foreground }]}
            testID="player-summary-category-label"
          >
            Category
          </Text>
          <Feather
            name={summaryCategoryExpanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={nestedSubmenuTogglePalette(colors, summaryCategoryExpanded).iconColor}
          />
        </Pressable>
        {summaryCategoryExpanded ? (
          <>
            <View style={styles.summaryCategoryChoices} testID="player-summary-category-choices">
              {SUMMARY_CATEGORIES.map((category) => {
                const selected = summaryCategory === category.id;
                const palette = submenuChoicePalette(colors, selected);
                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityLabel={category.label}
                    accessibilityState={{ selected }}
                    aria-pressed={selected}
                    onPress={() => {
                      setSummaryCategory(category.id);
                      const firstSort = category.id === 'summary'
                        ? 'goals' as const
                        : SUMMARY_COLUMNS[category.id][0].metric;
                      setSummarySortMetric(firstSort);
                      setSummarySortDirection('desc');
                      setSummaryCategoryExpanded(false);
                    }}
                    style={[
                      styles.statsChoiceButton,
                      styles.summaryCategoryChoice,
                      {
                        backgroundColor: palette.backgroundColor,
                        borderColor: palette.borderColor,
                      },
                    ]}
                    testID={`player-summary-category-${category.id}`}
                  >
                    <Text style={[styles.statsChoiceText, { color: palette.textColor }]}>
                      {SUMMARY_CATEGORY_SHORT_LABELS[category.id]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <InsetDivider testID="player-summary-category-divider" />
          </>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.summaryTableScroll}>
        <View
          style={[
            styles.summaryTable,
            { width: summaryGridWidth },
          ]}
          testID="player-summary-table-grid"
        >
          <FlatList
            {...VIRTUALIZED_LIST_PROPS}
            style={[
              { width: summaryGridWidth },
              visibleSummaryRows.length > 8 ? { maxHeight: summaryTableMaxHeight } : null,
            ]}
            data={visibleSummaryRows}
            keyExtractor={(row) => row.id}
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={visibleSummaryRows.length > 8}
            ListHeaderComponent={(
              <View style={[
                styles.summaryTableRow,
                useWideStatGrid && styles.summaryTableRowWide,
                styles.summaryTableHeader,
                useWideStatGrid && styles.summaryTableHeaderWide,
                { borderBottomColor: colors.border },
              ]}>
                <Text style={[
                  useWideStatGrid ? styles.summaryPlayerColumnWide : styles.summaryPlayerColumn,
                  summaryPlayerColumnStyle,
                  styles.summaryTableHeading,
                  { color: colors.mutedForeground },
                ]}>Player</Text>
                {summaryColumns.map((column) => {
                  const sorted = summarySortMetric === column.metric;
                  return (
                    <Pressable
                      key={`${column.metric}-${column.label}`}
                      accessibilityRole="button"
                      accessibilityLabel={`Sort by ${column.label}`}
                      onPress={() => {
                        if (summarySortMetric === column.metric) {
                          setSummarySortDirection((direction) => direction === 'desc' ? 'asc' : 'desc');
                        } else {
                          setSummarySortMetric(column.metric);
                          setSummarySortDirection('desc');
                        }
                      }}
                      style={[
                        useWideStatGrid ? styles.summaryMetricColumnWide : styles.summaryMetricColumn,
                        summaryMetricColumnStyle,
                        styles.summarySortButton,
                      ]}
                      testID={`player-summary-sort-${column.metric}`}
                    >
                      <Text numberOfLines={2} style={[styles.summaryTableHeading, summaryMetricHeadingStyle, { color: sorted ? colors.primary : colors.mutedForeground }]}>
                        {column.label}
                      </Text>
                      {sorted ? (
                        <Feather name={summarySortDirection === 'desc' ? 'arrow-down' : 'arrow-up'} size={11} color={colors.primary} />
                      ) : null}
                    </Pressable>
                  );
                })}
              </View>
            )}
            ListEmptyComponent={(
              <Text style={[styles.summaryEmptyText, { color: colors.mutedForeground }]}>
                No player stats match these filters yet.
              </Text>
            )}
            renderItem={({ item: row }) => (
              <View style={[
                styles.summaryTableRow,
                useWideStatGrid && styles.summaryTableRowWide,
                { borderBottomColor: colors.border },
              ]}
                testID={`player-summary-row-${row.id}`}>
                <View style={[
                  useWideStatGrid ? styles.summaryPlayerColumnWide : styles.summaryPlayerColumn,
                  summaryPlayerColumnStyle,
                ]}>
                  {row.jerseyNumber ? (
                    <Text style={[styles.summaryJersey, { color: colors.primary }]}>{`#${row.jerseyNumber}`}</Text>
                  ) : null}
                  <View style={styles.summaryPlayerCopy}>
                    <Text numberOfLines={1} style={[styles.summaryPlayerName, { color: colors.foreground }]}>{row.name}</Text>
                    <Text numberOfLines={1} style={[styles.summaryPlayerPosition, { color: colors.mutedForeground }]}>
                      {[...(positionGroupsByIdentity.get(row.id) ?? [])].join(' · ') || '—'}
                    </Text>
                  </View>
                </View>
                {summaryColumns.map((column) => {
                  const value = column.metric === 'apps'
                    ? String(row.apps)
                    : formatPlayerStatMetricValue(
                        getReportMetricValue(row.stats, column.metric),
                        column.metric,
                        metricAttempts(row.stats, column.metric),
                      );
                  return (
                    <Text
                      key={`${row.id}-${column.metric}-${column.label}`}
                      numberOfLines={1}
                      style={[
                        useWideStatGrid ? styles.summaryMetricColumnWide : styles.summaryMetricColumn,
                        summaryMetricColumnStyle,
                        styles.summaryTableValue,
                        { color: colors.foreground },
                      ]}
                    >
                      {value}
                    </Text>
                  );
                })}
              </View>
            )}
          />
        </View>
      </ScrollView>
      </View>
      <SummarySnapshot
        scope={scope}
        summaryCardWidth={summaryCardWidth}
        showingAllSeasons={showingAllSeasons}
        seasonName={seasonName}
        snapshot={summaryMatchSnapshot}
        dateFormat={dateFormat}
      />
      </View>
    </View>
  );
}
