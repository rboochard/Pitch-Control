import React, { type ReactNode } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';

type Props = {
  title: string;
  summary: string;
  expanded: boolean;
  onPress: () => void;
  testID: string;
  titleTestID?: string;
  accessory?: ReactNode;
  showSummary?: boolean;
};

export function RosterDisclosureHeader({
  title,
  summary,
  expanded,
  onPress,
  testID,
  titleTestID,
  accessory,
  showSummary = true,
}: Props) {
  const colors = useColors();
  const palette = submenuTogglePalette(colors, expanded);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${summary}`}
      accessibilityState={{ expanded }}
      aria-expanded={expanded}
      onPress={onPress}
      style={[
        styles.header,
        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
      ]}
      testID={testID}
    >
      <Text testID={titleTestID} style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
      {accessory}
      {showSummary ? (
        <Text numberOfLines={1} style={[styles.summary, { color: colors.mutedForeground }]}>
          {summary}
        </Text>
      ) : null}
      <View style={styles.chevron}>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={palette.chevronColor} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 10,
  },
  title: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, textAlign: 'left' },
  summary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  chevron: { width: 16, alignItems: 'flex-end' },
});
