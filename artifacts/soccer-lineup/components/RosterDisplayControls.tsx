import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { ROSTER_RATING_GROUPS, type RosterDisplay } from '@/data/rosterDisplay';
import { CATEGORY_LABELS, type RatingCategory } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad } from '@/store/SquadContext';
import { submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { HelpTooltip } from '@/components/HelpTooltip';

type DisplayOption =
  | { kind: 'field'; key: 'number' | 'positions' | 'primaryPosition' | 'positionGroup'; label: string; accessibleLabel: string }
  | { kind: 'group'; key: RatingCategory; label: string; accessibleLabel: string };

const RATING_VISIBILITY_OPTIONS = [
  { id: 'overall', label: 'Overall' },
  { id: 'groupRatings', label: 'Group ratings' },
] as const;

const MAIN_LABEL_OPTIONS = [
  { id: 'number', label: 'Jersey Number' },
  { id: 'primaryPosition', label: 'Primary Position' },
  { id: 'overall', label: 'Overall' },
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

export function RosterDisplayControls({
  includeRatings = true,
  embedded = false,
}: {
  includeRatings?: boolean;
  embedded?: boolean;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const { rosterDisplay, setRosterDisplay } = useSquad();
  const [openSection, setOpenSection] = React.useState<'fields' | 'ratings' | 'mainLabel' | null>('fields');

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

  const effectiveMainLabel = !includeRatings && rosterDisplay.mainLabel === 'overall'
    ? 'number'
    : rosterDisplay.mainLabel;
  const mainLabelOptions = MAIN_LABEL_OPTIONS.filter((option) => includeRatings || option.id !== 'overall');
  const fieldOptions = OPTIONS.filter((option) => option.kind === 'field'
    && !(effectiveMainLabel === 'number' && option.key === 'number')
    && !(effectiveMainLabel === 'primaryPosition' && option.key === 'primaryPosition'));
  const ratingGroupOptions = OPTIONS.filter((option) => option.kind === 'group');
  const selectedFields = fieldOptions.filter((option) => isSelected(rosterDisplay, option)).length;
  const selectedGroups = ratingGroupOptions.filter((option) => isSelected(rosterDisplay, option)).length;
  const mainLabel = MAIN_LABEL_OPTIONS.find((option) => option.id === effectiveMainLabel)?.label ?? 'Jersey Number';
  const ratingSummary = [
    rosterDisplay.overall ? 'Overall' : null,
    rosterDisplay.groupRatings ? `${selectedGroups} groups` : null,
  ].filter(Boolean).join(' + ') || 'Off';

  const sectionHeader = (section: 'fields' | 'ratings' | 'mainLabel', title: string, summary: string) => {
    const expanded = openSection === section;
    const palette = submenuTogglePalette(colors, expanded);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${summary}`}
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={() => setOpenSection((current) => current === section ? null : section)}
        style={[styles.sectionHeader, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
        testID={`roster-display-section-${section}`}
      >
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
        {section === 'fields' && rosterDisplay.positionGroup ? (
          <HelpTooltip
            title="Position group"
            message="The roster combines player-selected and coach-approved positions, counting each position once. It shows the group or groups with the most selected positions. Ties display together, such as DEF/MID. Groups are compared by position count, not percentage."
            testID="roster-position-group-help"
          />
        ) : null}
        <Text numberOfLines={1} style={[styles.sectionSummary, { color: colors.mutedForeground }]}>{summary}</Text>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={palette.chevronColor} />
      </Pressable>
    );
  };

  const displayOption = (option: DisplayOption, showCheckbox = true) => {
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
        {showCheckbox ? (
          <Feather
            name={selected ? 'check-square' : 'square'}
            size={13}
            color={selected ? colors.primaryForeground : colors.mutedForeground}
          />
        ) : null}
        <Text
          numberOfLines={2}
          style={[
            styles.optionText,
            !showCheckbox ? styles.fieldOptionText : null,
            { color: palette.textColor },
          ]}
        >
          {option.label}
        </Text>
      </Pressable>
    );
  };

  const controls = (
      <View style={[compactCardStyle(styles.controls), embedded ? styles.embeddedControls : null]}>
        {sectionHeader('fields', 'Player details', `${selectedFields} shown`)}
        {openSection === 'fields' ? (
          <View style={styles.fieldOptions}>
            {fieldOptions.map((option) => displayOption(option, false))}
          </View>
        ) : null}

        {includeRatings ? <>
          {sectionHeader('ratings', 'Ratings', ratingSummary)}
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
                {RATING_VISIBILITY_OPTIONS.map((option) => {
                  const selected = option.id === 'overall' ? rosterDisplay.overall : rosterDisplay.groupRatings;
                  const palette = submenuChoicePalette(colors, selected);
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${selected ? 'Hide' : 'Show'} ${option.label.toLowerCase()} on roster rows`}
                      accessibilityState={{ selected }}
                      aria-pressed={selected}
                      onPress={() => {
                        if (option.id === 'overall') {
                          const overall = !rosterDisplay.overall;
                          setRosterDisplay({
                            ...rosterDisplay,
                            overall,
                            mainLabel: !overall && rosterDisplay.mainLabel === 'overall' ? 'number' : rosterDisplay.mainLabel,
                          });
                        } else {
                          setRosterDisplay({ ...rosterDisplay, groupRatings: !rosterDisplay.groupRatings });
                        }
                      }}
                      style={[
                        styles.ratingColorOption,
                        {
                          backgroundColor: palette.backgroundColor,
                          borderColor: palette.borderColor,
                        },
                      ]}
                      testID={`roster-rating-visibility-${option.id}`}
                    >
                      <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              {rosterDisplay.groupRatings ? (
                <>
                  <Text style={[styles.subLabel, { color: colors.mutedForeground }]}>Groups · {selectedGroups}/{ratingGroupOptions.length}</Text>
                  <View style={styles.options}>
                    {ratingGroupOptions.map((option) => displayOption(option))}
                  </View>
                </>
              ) : null}
            </View>
          ) : null}
        </> : null}

        {sectionHeader('mainLabel', 'Main Label', mainLabel)}
        {openSection === 'mainLabel' ? (
          <View style={styles.ratingColorOptions}>
            {mainLabelOptions.map((option) => {
              const selected = effectiveMainLabel === option.id;
              const palette = submenuChoicePalette(colors, selected);
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Use ${option.label.toLowerCase()} as the main player label`}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => setRosterDisplay({
                    ...rosterDisplay,
                    mainLabel: option.id,
                    overall: option.id === 'overall' ? true : rosterDisplay.overall,
                  })}
                  style={[
                    styles.ratingColorOption,
                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                  ]}
                  testID={`roster-main-label-${option.id}`}
                >
                  <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
  );

  if (embedded) return controls;

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {controls}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 13, overflow: 'hidden' },
  controls: { width: '100%', paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  embeddedControls: { paddingHorizontal: 0 },
  sectionHeader: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderRadius: 10 },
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
  fieldOptions: { flexDirection: 'row', flexWrap: 'nowrap', gap: 6 },
  fieldOption: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, paddingHorizontal: 5 },
  fieldOptionText: { flexShrink: 1, textAlign: 'center' },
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
