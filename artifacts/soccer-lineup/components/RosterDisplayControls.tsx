import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { ROSTER_RATING_GROUPS, type RosterDisplay } from '@/data/rosterDisplay';
import { CATEGORY_LABELS, type RatingCategory } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';

type DisplayOption =
  | { kind: 'field'; key: 'number' | 'overall' | 'positions'; label: string; accessibleLabel: string }
  | { kind: 'group'; key: RatingCategory; label: string; accessibleLabel: string };

const OPTIONS: DisplayOption[] = [
  { kind: 'field', key: 'number', label: 'No.', accessibleLabel: 'jersey number' },
  { kind: 'field', key: 'overall', label: 'OVR', accessibleLabel: 'overall rating' },
  { kind: 'field', key: 'positions', label: 'POS', accessibleLabel: 'positions' },
  ...ROSTER_RATING_GROUPS.map((group) => ({
    kind: 'group' as const,
    key: group,
    label: group === 'goalkeeper' ? 'GK' : group.slice(0, 3).toUpperCase(),
    accessibleLabel: `${CATEGORY_LABELS[group]} rating`,
  })),
];

function isSelected(display: RosterDisplay, option: DisplayOption): boolean {
  return option.kind === 'group'
    ? display.attributeGroups[option.key]
    : display[option.key];
}

export function RosterDisplayControls() {
  const colors = useColors();
  const { rosterDisplay, setRosterDisplay } = useSquad();

  const toggleOption = (option: DisplayOption) => {
    if (option.kind === 'group') {
      setRosterDisplay({
        ...rosterDisplay,
        attributeGroups: {
          ...rosterDisplay.attributeGroups,
          [option.key]: !rosterDisplay.attributeGroups[option.key],
        },
      });
      return;
    }
    setRosterDisplay({
      ...rosterDisplay,
      [option.key]: !rosterDisplay[option.key],
    });
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.controls}>
        <Text style={[styles.panelTitle, { color: colors.foreground }]}>Visible player details</Text>
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>
          Nickname replaces first name when set. These choices apply to every roster row, across teams, and save on this device.
        </Text>
        <View style={styles.options}>
          {OPTIONS.map((option) => {
            const selected = isSelected(rosterDisplay, option);
            return (
              <Pressable
                key={`${option.kind}-${option.key}`}
                accessibilityRole="button"
                accessibilityLabel={`Show ${option.accessibleLabel} on roster rows`}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                onPress={() => toggleOption(option)}
                style={[
                  styles.option,
                  {
                    backgroundColor: selected ? colors.secondary : colors.background,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
                testID={`roster-display-${option.kind}-${option.key}`}
              >
                <Feather
                  name={selected ? 'check-square' : 'square'}
                  size={13}
                  color={selected ? colors.primary : colors.mutedForeground}
                />
                <Text style={[styles.optionText, { color: colors.foreground }]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 13, overflow: 'hidden' },
  controls: { paddingHorizontal: 12, paddingVertical: 11, gap: 8 },
  panelTitle: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 16 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    flexBasis: '31%',
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 5,
  },
  optionText: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold },
});
