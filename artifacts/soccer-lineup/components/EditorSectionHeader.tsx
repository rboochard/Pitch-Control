import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { HelpTooltip } from '@/components/HelpTooltip';

export function EditorSectionHeader({ title, summary, expanded, onPress, testID, help }: {
  title: string; summary: string; expanded: boolean; onPress: () => void; testID: string;
  help?: { title: string; message: string; testID: string };
}) {
  const colors = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${title}`}
      accessibilityState={{ expanded }} aria-expanded={expanded} testID={testID} style={styles.row}>
      <View style={styles.copy}>
        <View style={styles.titleRow}>
          <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
          {help ? <HelpTooltip title={help.title} message={help.message} testID={help.testID} /> : null}
        </View>
        <Text style={[styles.summary, { color: colors.mutedForeground }]}>{summary}</Text>
      </View>
      <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.primary} />
    </Pressable>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 42 },
  copy: { flex: 1, gap: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.bold },
  summary: { fontSize: TEXT_SIZE.small, lineHeight: 17 },
});
