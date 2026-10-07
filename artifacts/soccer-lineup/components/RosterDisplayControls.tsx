import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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
  const [open, setOpen] = useState(false);
  const selectedGroups = ROSTER_RATING_GROUPS.filter((group) => rosterDisplay.attributeGroups[group]).length;
  const summary = [
    'Nickname / first name',
    rosterDisplay.number ? 'Number' : null,
    rosterDisplay.overall ? 'Overall' : null,
    rosterDisplay.positions ? 'Position' : null,
    selectedGroups ? `${selectedGroups} rating groups` : null,
  ].filter(Boolean).join(' · ');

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
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Roster display: ${summary}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen((current) => !current)}
        style={styles.header}
        testID="roster-display-toggle"
      >
        <Feather name="eye" size={17} color={colors.primary} />
        <View style={styles.headerCopy}>
          <Text style={[styles.title, { color: colors.foreground }]}>Roster display</Text>
          <Text numberOfLines={1} style={[styles.summary, { color: colors.mutedForeground }]}>{summary}</Text>
        </View>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
      </Pressable>
      {open ? (
        <View style={[styles.controls, { borderTopColor: colors.border }]}>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            Nickname replaces first name when set. Choose which details appear on every player row.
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
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 13, overflow: 'hidden' },
  header: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, paddingVertical: 8 },
  headerCopy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  summary: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  controls: { borderTopWidth: 1, paddingHorizontal: 12, paddingTop: 9, paddingBottom: 11, gap: 8 },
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
