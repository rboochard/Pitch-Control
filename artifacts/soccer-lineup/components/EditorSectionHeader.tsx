import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { HelpTooltip } from '@/components/HelpTooltip';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';

export function EditorSectionHeader({ title, summary, expanded, onPress, testID, summaryTestID, help }: {
  title: string; summary: string; expanded: boolean; onPress: () => void; testID: string;
  summaryTestID?: string;
  help?: { title: string; message: string; testID: string };
}) {
  const colors = useColors();
  const palette = submenuTogglePalette(colors, expanded);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${title}`}
      accessibilityState={{ expanded }} aria-expanded={expanded} testID={testID}
      style={[
        styles.row,
        {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
          borderWidth: 1,
          borderRadius: 9,
          paddingHorizontal: 12,
          paddingVertical: 6,
        },
      ]}>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
          {help ? <HelpTooltip title={help.title} message={help.message} testID={help.testID} /> : null}
        </View>
        <Text testID={summaryTestID} style={[styles.summary, { color: colors.mutedForeground }]}>{summary}</Text>
      </View>
      <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={palette.chevronColor} />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 38 },
  copy: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: {
    fontFamily: TEXT_ROLE_FONT_FAMILY.heading,
    fontSize: TEXT_ROLE_SIZE.subsectionHeading,
    fontWeight: TEXT_WEIGHT.bold,
  },
  summary: { fontSize: TEXT_SIZE.small, lineHeight: 17 },
});
