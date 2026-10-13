import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { ROSTER_RATING_GROUPS, type RosterDisplay } from '@/data/rosterDisplay';
import { CATEGORY_LABELS, type RatingCategory } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad } from '@/store/SquadContext';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';

type DisplayOption =
  | { kind: 'field'; key: 'number' | 'positions' | 'primaryPosition' | 'positionGroup'; label: string; accessibleLabel: string }
  | { kind: 'group'; key: RatingCategory; label: string; accessibleLabel: string };

const RATING_DISPLAY_MODES = [
  { id: 'all', label: 'Overall + groups' },
  { id: 'groups', label: 'Groups only' },
  { id: 'none', label: 'Hide ratings' },
] as const;

const RATING_COLOR_MODES = [
  { id: 'theme', label: 'Theme', accessibleLabel: 'theme color' },
  { id: 'gradient', label: 'Gradient', accessibleLabel: 'rating gradient' },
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
  const compactCardStyle = useCompactCardStyle();
  const { rosterDisplay, setRosterDisplay } = useSquad();
  const [openSection, setOpenSection] = React.useState<'fields' | 'ratings' | 'box' | null>('fields');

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

  const fieldOptions = OPTIONS.filter((option) => option.kind === 'field');
  const ratingGroupOptions = OPTIONS.filter((option) => option.kind === 'group');
  const selectedFields = fieldOptions.filter((option) => isSelected(rosterDisplay, option)).length;
  const selectedGroups = ratingGroupOptions.filter((option) => isSelected(rosterDisplay, option)).length;
  const ratingModeLabel = RATING_DISPLAY_MODES.find((option) => option.id === rosterDisplay.ratingMode)?.label ?? 'Overall + groups';
  const boxLabel = rosterDisplay.identityBox === 'primaryPosition' ? 'Primary position' : 'Number';

  const sectionHeader = (section: 'fields' | 'ratings' | 'box', title: string, summary: string) => {
    const expanded = openSection === section;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${summary}`}
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={() => setOpenSection((current) => current === section ? null : section)}
        style={[styles.sectionHeader, { backgroundColor: colors.secondary, borderColor: colors.primarySoft }]}
        testID={`roster-display-section-${section}`}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
        <Text numberOfLines={1} style={[styles.sectionSummary, { color: colors.mutedForeground }]}>{summary}</Text>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
      </Pressable>
    );
  };

  const displayOption = (option: DisplayOption) => {
    const selected = isSelected(rosterDisplay, option);
    const palette = submenuChoicePalette(colors, selected);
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
          option.kind === 'field' ? styles.fieldOption : null,
          {
            backgroundColor: palette.backgroundColor,
            borderColor: palette.borderColor,
          },
        ]}
        testID={`roster-display-${option.kind}-${option.key}`}
      >
        <Feather
          name={selected ? 'check-square' : 'square'}
          size={13}
          color={selected ? colors.primaryForeground : colors.mutedForeground}
        />
        <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={compactCardStyle(styles.controls)}>
        {sectionHeader('fields', 'Player details', `${selectedFields} shown`)}
        {openSection === 'fields' ? (
          <View style={styles.options}>{fieldOptions.map(displayOption)}</View>
        ) : null}

        {includeRatings ? <>
          {sectionHeader('ratings', 'Ratings', rosterDisplay.ratingMode === 'none' ? 'Off' : ratingModeLabel)}
          {openSection === 'ratings' ? (
            <View style={styles.ratingSettings}>
              <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>Color</Text>
              <View style={styles.ratingColorOptions}>
                {RATING_COLOR_MODES.map((option) => {
                  const selected = rosterDisplay.attributeColorMode === option.id;
                  const palette = submenuChoicePalette(colors, selected);
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Use ${option.accessibleLabel} for attribute-group ratings`}
                      accessibilityState={{ selected }}
                      aria-pressed={selected}
                      onPress={() => setRosterDisplay({ ...rosterDisplay, attributeColorMode: option.id })}
                      style={[
                        styles.ratingColorOption,
                        {
                          backgroundColor: palette.backgroundColor,
                          borderColor: palette.borderColor,
                        },
                      ]}
                      testID={`roster-rating-color-${option.id}`}
                    >
                      <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>Show</Text>
              <View style={styles.ratingColorOptions}>
                {RATING_DISPLAY_MODES.map((option) => {
                  const selected = rosterDisplay.ratingMode === option.id;
                  const palette = submenuChoicePalette(colors, selected);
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
                          backgroundColor: palette.backgroundColor,
                          borderColor: palette.borderColor,
                        },
                      ]}
                      testID={`roster-rating-mode-${option.id}`}
                    >
                      <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>Groups · {selectedGroups}/{ratingGroupOptions.length}</Text>
              <View style={styles.options}>{ratingGroupOptions.map(displayOption)}</View>
            </View>
          ) : null}
        </> : null}

        {sectionHeader('box', 'Number / position', boxLabel)}
        {openSection === 'box' ? (
          <View style={styles.ratingColorOptions}>
            {([
              { id: 'number', label: 'Jersey number' },
              { id: 'primaryPosition', label: 'Primary position' },
            ] as const).map((option) => {
              const selected = rosterDisplay.identityBox === option.id;
              const palette = submenuChoicePalette(colors, selected);
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Put ${option.label.toLowerCase()} in the player box`}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => setRosterDisplay({
                    ...rosterDisplay,
                    identityBox: option.id,
                    primaryPosition: option.id === 'primaryPosition' ? true : rosterDisplay.primaryPosition,
                  })}
                  style={[
                    styles.ratingColorOption,
                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                  ]}
                  testID={`roster-identity-box-${option.id}`}
                >
                  <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 13, overflow: 'hidden' },
  controls: { paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  sectionHeader: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 4, borderWidth: 1, borderRadius: 10 },
  sectionTitle: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  sectionSummary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  ratingSettings: { gap: 5 },
  subLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, marginTop: 2 },
  ratingColorOptions: { flexDirection: 'row', gap: 6 },
  ratingColorOption: {
    flex: 1,
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fieldOption: { flexBasis: '47%' },
  option: {
    flexBasis: '31%',
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 11,
  },
  optionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
