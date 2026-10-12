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
  | { kind: 'field'; key: 'number' | 'positions' | 'primaryPosition' | 'positionGroup'; label: string; accessibleLabel: string }
  | { kind: 'group'; key: RatingCategory; label: string; accessibleLabel: string };

const RATING_DISPLAY_MODES = [
  { id: 'all', label: 'Overall + groups' },
  { id: 'groups', label: 'Groups only' },
  { id: 'none', label: 'Hide ratings' },
] as const;

const RATING_COLOR_MODES = [
  { id: 'theme', label: 'Theme color' },
  { id: 'gradient', label: 'Rating gradient' },
] as const;

const OPTIONS: DisplayOption[] = [
  { kind: 'field', key: 'number', label: 'No.', accessibleLabel: 'jersey number' },
  { kind: 'field', key: 'positions', label: 'POS', accessibleLabel: 'positions' },
  { kind: 'field', key: 'primaryPosition', label: 'Primary Position', accessibleLabel: 'primary position' },
  { kind: 'field', key: 'positionGroup', label: 'Position Group', accessibleLabel: 'position group' },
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

export function RosterDisplayControls({ includeRatings = true }: { includeRatings?: boolean }) {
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
        {includeRatings ? <>
        <Text style={[styles.panelTitle, { color: colors.foreground }]}>Attribute rating color</Text>
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>
          Choose the active theme color or the color that reflects each rating.
        </Text>
        <View style={styles.ratingColorOptions}>
          {RATING_COLOR_MODES.map((option) => {
            const selected = rosterDisplay.attributeColorMode === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityLabel={`Use ${option.label.toLowerCase()} for attribute-group ratings`}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                onPress={() => setRosterDisplay({ ...rosterDisplay, attributeColorMode: option.id })}
                style={[
                  styles.ratingColorOption,
                  {
                    backgroundColor: selected ? colors.secondary : colors.background,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
                testID={`roster-rating-color-${option.id}`}
              >
                <Text style={[styles.optionText, { color: colors.foreground }]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={[styles.panelTitle, { color: colors.foreground }]}>Player ratings</Text>
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>
          Choose whether roster rows show the overall rating, attribute-group ratings, or no ratings. Group choices below are kept when ratings are hidden.
        </Text>
        <View style={styles.ratingColorOptions}>
          {RATING_DISPLAY_MODES.map((option) => {
            const selected = rosterDisplay.ratingMode === option.id;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityLabel={`Show ${option.label.toLowerCase()} on roster rows`}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                onPress={() => setRosterDisplay({
                  ...rosterDisplay,
                  ratingMode: option.id,
                  overall: option.id === 'all',
                })}
                style={[
                  styles.ratingColorOption,
                  {
                    backgroundColor: selected ? colors.secondary : colors.background,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
                testID={`roster-rating-mode-${option.id}`}
              >
                <Text style={[styles.optionText, { color: colors.foreground }]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
        </> : null}
        <View style={styles.options}>
          {OPTIONS.filter((option) => includeRatings || option.kind === 'field').map((option) => {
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
                  option.kind === 'field' ? { flexBasis: '47%' } : null,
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
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>
          Position Group counts each chosen position once across Player and Coach. Tied groups show together.
        </Text>
        <Text style={[styles.panelTitle, { color: colors.foreground }]}>Number / position box</Text>
        <View style={styles.ratingColorOptions}>
          {([
            { id: 'number', label: 'Jersey number' },
            { id: 'primaryPosition', label: 'Primary position' },
          ] as const).map((option) => (
            <Pressable key={option.id} accessibilityRole="button"
              accessibilityLabel={`Put ${option.label.toLowerCase()} in the player box`}
              accessibilityState={{ selected: rosterDisplay.identityBox === option.id }}
              aria-pressed={rosterDisplay.identityBox === option.id}
              onPress={() => setRosterDisplay({
                ...rosterDisplay,
                identityBox: option.id,
                primaryPosition: option.id === 'primaryPosition' ? true : rosterDisplay.primaryPosition,
              })}
              style={[styles.ratingColorOption, {
                backgroundColor: rosterDisplay.identityBox === option.id ? colors.secondary : colors.background,
                borderColor: rosterDisplay.identityBox === option.id ? colors.primary : colors.border,
              }]}
              testID={`roster-identity-box-${option.id}`}>
              <Text style={[styles.optionText, { color: colors.foreground }]}>{option.label}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>
          With primary position in the box, the number appears beside it with #. Unassigned primary positions show —. Visibility controls still apply.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 13, overflow: 'hidden' },
  controls: { paddingHorizontal: 12, paddingVertical: 11, gap: 8 },
  panelTitle: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 16 },
  ratingColorOptions: { flexDirection: 'row', gap: 6 },
  ratingColorOption: {
    flex: 1,
    minHeight: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
  },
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
