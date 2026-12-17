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
import { HelpTooltip } from '@/components/HelpTooltip';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';
import { InsetDivider } from '@/components/InsetDivider';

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

type DisplaySection = 'wideViewMode' | 'fields' | 'ratings' | 'mainLabel';

export function RosterDisplayControls({
  includeRatings = true,
  embedded = false,
  showWideViewMode = false,
  openSections: controlledOpenSections,
  onOpenSectionsChange,
}: {
  includeRatings?: boolean;
  embedded?: boolean;
  showWideViewMode?: boolean;
  openSections?: Set<DisplaySection>;
  onOpenSectionsChange?: (sections: Set<DisplaySection>) => void;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const { rosterDisplay, setRosterDisplay } = useSquad();
  const [localOpenSections, setLocalOpenSections] = React.useState<Set<DisplaySection>>(
    () => new Set(),
  );
  const openSections = controlledOpenSections ?? localOpenSections;
  const updateOpenSections = (updater: (current: Set<DisplaySection>) => Set<DisplaySection>) => {
    const next = updater(openSections);
    if (onOpenSectionsChange) onOpenSectionsChange(next);
    else setLocalOpenSections(next);
  };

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

  const sectionHeader = (section: DisplaySection, title: string, summary: string) => {
    const expanded = openSections.has(section);
    return (
      <RosterDisclosureHeader
        title={title}
        summary={summary}
        expanded={expanded}
        onPress={() => updateOpenSections((current) => {
          const next = new Set(current);
          if (next.has(section)) next.delete(section);
          else next.add(section);
          return next;
        })}
        testID={`roster-display-section-${section}`}
        accessory={section === 'fields' && rosterDisplay.positionGroup ? (
          <HelpTooltip
            title="Position group"
            message="The roster combines player-selected and coach-approved positions, counting each position once. It shows the group or groups with the most selected positions. Ties display together, such as DEF/MID. Groups are compared by position count, not percentage."
            testID="roster-position-group-help"
          />
        ) : null}
      />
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
      <View style={embedded ? styles.embeddedControls : compactCardStyle(styles.controls)}>
        {showWideViewMode ? (
          <>
            {sectionHeader(
              'wideViewMode',
              'Wide-screen view',
              rosterDisplay.wideViewMode === 'details' ? 'Player details' : 'Two-column list',
            )}
            {openSections.has('wideViewMode') ? (
              <View style={styles.wideViewChoices} testID="roster-wide-view-options">
                {([
                  { id: 'details', label: 'Player details', icon: 'user' },
                  { id: 'grid', label: 'Two-column list', icon: 'grid' },
                ] as const).map((option) => {
                  const selected = rosterDisplay.wideViewMode === option.id;
                  const palette = submenuChoicePalette(colors, selected);
                  return (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Show roster as ${option.label.toLowerCase()}`}
                      accessibilityState={{ selected }}
                      aria-pressed={selected}
                      onPress={() => setRosterDisplay({ ...rosterDisplay, wideViewMode: option.id })}
                      style={[
                        styles.wideViewChoice,
                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                      ]}
                      testID={`roster-wide-layout-${option.id}`}
                    >
                      <Feather name={option.icon} size={14} color={palette.textColor} />
                      <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
            <InsetDivider testID="roster-display-divider-wideView" />
          </>
        ) : null}
        {sectionHeader('fields', 'Player details', `${selectedFields} shown`)}
        {openSections.has('fields') ? (
          <View style={styles.fieldOptions}>
            {fieldOptions.map((option) => displayOption(option, false))}
          </View>
        ) : null}

        {includeRatings ? <>
          <InsetDivider testID="roster-display-divider-ratings" />
          {sectionHeader('ratings', 'Ratings', ratingSummary)}
          {openSections.has('ratings') ? (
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
                      accessibilityLabel={`Use ${option.accessibleLabel} for overall and attribute-group ratings`}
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

        <InsetDivider testID="roster-display-divider-mainLabel" />
        {sectionHeader('mainLabel', 'Main Label', mainLabel)}
        {openSections.has('mainLabel') ? (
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
  embeddedControls: { width: '100%', paddingVertical: 10, gap: 6 },
  ratingSettings: { gap: 5 },
  subLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, marginTop: 2 },
  ratingColorOptions: { flexDirection: 'row', gap: 6 },
  wideViewChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  wideViewChoice: { flex: 1, minWidth: 100, minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8 },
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
