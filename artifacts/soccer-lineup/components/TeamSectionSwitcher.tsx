import { Feather } from '@expo/vector-icons';
import { router, usePathname } from 'expo-router';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

const sections = [
  { id: 'overview', label: 'Overview', icon: 'grid' as const, path: '/team' },
  { id: 'roster', label: 'Roster', icon: 'users' as const, path: '/team/roster' },
  { id: 'stats', label: 'Stats', icon: 'bar-chart-2' as const, path: '/team/stats' },
] as const;

export function TeamSectionSwitcher() {
  const colors = useColors();
  const pathname = usePathname();
  const activeId = pathname.endsWith('/roster')
    ? 'roster'
    : pathname.endsWith('/stats')
      ? 'stats'
      : 'overview';

  return (
    <View style={[styles.row, { backgroundColor: colors.card, borderColor: colors.border }]} testID="team-section-switcher">
      {sections.map((section) => {
        const selected = section.id === activeId;
        const palette = submenuTogglePalette(colors, selected);
        return (
          <Pressable
            key={section.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              if (!selected) router.replace(section.path);
            }}
            style={[
              styles.option,
              {
                backgroundColor: palette.backgroundColor,
                borderColor: palette.borderColor,
              },
            ]}
            testID={`team-section-${section.id}`}
          >
            <Feather name={section.icon} size={15} color={palette.textColor} />
            <Text numberOfLines={1} style={[styles.label, { color: palette.textColor }]}>
              {section.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    width: '100%',
    flexDirection: 'row',
    gap: 6,
    padding: 5,
    borderWidth: 1,
    borderRadius: 14,
  },
  option: {
    minWidth: 0,
    minHeight: 38,
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 5,
  },
  label: {
    fontSize: TEXT_SIZE.small,
    fontWeight: TEXT_WEIGHT.bold,
  },
});
