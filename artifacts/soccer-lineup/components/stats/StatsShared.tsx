import React from 'react';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpQuestionMark } from '@/components/HelpTooltip';
import { contentCardPalette } from '@/components/surfacePalette';
import { titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import type { GoalkeeperMatchStats } from '@/data/playerStats';
import { styles } from './statsStyles';

export function InfoButton({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress} hitSlop={6} style={styles.helpButton} testID={testID}>
      <HelpQuestionMark />
    </Pressable>
  );
}

export function StatsReportTitle({
  title,
  activeScopeLabel,
  activeSubviewLabel,
  context,
  onHelp,
}: {
  title: string;
  activeScopeLabel: string;
  activeSubviewLabel: string;
  context: string;
  onHelp: () => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.reportTitleGroup} testID="stats-report-title-group">
      <View style={styles.reportTitleHeading}>
        <Text
          style={[styles.sectionTitle, styles.reportTitleText, { color: colors.foreground }]}
          numberOfLines={1}
          testID="stats-report-heading"
        >
          {titleCaseHeader(title)}
        </Text>
        <InfoButton
          label={`About ${activeScopeLabel} ${activeSubviewLabel}`}
          onPress={onHelp}
          testID="stats-help"
        />
      </View>
      <Text
        style={[styles.reportContextText, { color: colors.mutedForeground }]}
        numberOfLines={1}
        testID="stats-report-context"
      >
        {context}
      </Text>
    </View>
  );
}

export function UnassignedGoalkeeping({
  stats,
  testID = 'stats-unassigned-goalkeeper',
}: {
  stats?: GoalkeeperMatchStats;
  testID?: string;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  if (!stats || !(stats.shotsFaced > 0 || stats.saves > 0 || stats.goalsConceded > 0)) return null;
  return (
    <View
      style={[compactCardStyle(styles.metricListCard), contentCardPalette(colors)]}
      testID={testID}
    >
      <Text style={[styles.statListLabel, { color: colors.foreground }]}>Unassigned goalkeeper</Text>
      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
        {stats.shotsFaced} shots on target against · {stats.saves} saves · {stats.goalsConceded} goals conceded
      </Text>
    </View>
  );
}
