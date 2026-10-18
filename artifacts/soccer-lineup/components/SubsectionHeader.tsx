import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

export function SubsectionHeader({ title, testID, expanded, onPress }: {
  title: string;
  testID: string;
  expanded?: boolean;
  onPress?: () => void;
}) {
  const colors = useColors();
  const content = (
    <>
      <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
      {expanded !== undefined ? (
        <Feather
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.mutedForeground}
        />
      ) : null}
    </>
  );
  const rowStyle = [
    styles.row,
    { backgroundColor: colors.secondary, borderColor: colors.primarySoft },
  ];

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: Boolean(expanded) }}
        aria-expanded={Boolean(expanded)}
        onPress={onPress}
        testID={testID}
        style={rowStyle}
      >
        {content}
      </Pressable>
    );
  }

  return <View testID={testID} style={rowStyle}>{content}</View>;
}

const styles = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderWidth: 1,
    borderRadius: 9,
  },
  title: {
    flex: 1,
    fontFamily: 'Inter_700Bold',
    fontSize: TEXT_SIZE.subsection,
    fontWeight: TEXT_WEIGHT.bold,
    letterSpacing: 0.1,
  },
});
