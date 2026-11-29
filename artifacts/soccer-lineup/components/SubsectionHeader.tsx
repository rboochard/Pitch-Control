import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';

export function SubsectionHeader({ title, testID, expanded, onPress }: {
  title: string;
  testID: string;
  expanded?: boolean;
  onPress?: () => void;
}) {
  const colors = useColors();
  const palette = onPress ? submenuTogglePalette(colors, Boolean(expanded)) : null;
  const content = (
    <>
      <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
      {expanded !== undefined ? (
        <DisclosureChevron
          expanded={Boolean(expanded)}
          size={18}
          color={palette?.chevronColor ?? colors.mutedForeground}
        />
      ) : null}
    </>
  );
  const rowStyle = [
    styles.row,
    {
      backgroundColor: palette?.backgroundColor ?? colors.secondary,
      borderColor: palette?.borderColor ?? colors.secondary,
      borderWidth: onPress ? 1 : 0,
    },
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
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 9,
  },
  title: {
    flex: 1,
    fontFamily: TEXT_ROLE_FONT_FAMILY.heading,
    fontSize: TEXT_ROLE_SIZE.sectionHeading,
    fontWeight: TEXT_WEIGHT.bold,
    letterSpacing: 0.1,
  },
});
