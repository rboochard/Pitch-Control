import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { usePitchColors } from '@/hooks/usePitchColors';

export interface EventChoiceOption {
  id: string;
  label: string;
  hint?: string;
}

interface EventChoiceMenuProps {
  id: string;
  label: string;
  value: string | null;
  options: readonly EventChoiceOption[];
  expanded: boolean;
  onToggle: (id: string) => void;
  onSelect: (id: string) => void;
  optional?: boolean;
  placeholder?: string;
  testIDPrefix?: string;
}

export function EventChoiceMenu({
  id,
  label,
  value,
  options,
  expanded,
  onToggle,
  onSelect,
  optional = false,
  placeholder = 'Choose',
  testIDPrefix = `event-choice-${id}`,
}: EventChoiceMenuProps) {
  const colors = usePitchColors();
  const selectedLabel = options.find((option) => option.id === value)?.label ?? placeholder;

  return (
    <View style={styles.section}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${expanded ? 'Close' : 'Change'} ${label.toLowerCase()}`}
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={() => onToggle(id)}
        style={[styles.disclosureRow, { backgroundColor: colors.secondary, borderColor: colors.primarySoft }]}
        testID={`${testIDPrefix}-toggle`}
      >
        <Text style={[styles.disclosureLabel, { color: colors.foreground }]} numberOfLines={1}>
          {label}{optional ? <Text style={{ color: colors.mutedForeground }}> · optional</Text> : null}
        </Text>
        <View style={styles.disclosureValue}>
          <Text numberOfLines={1} style={[styles.disclosureSummary, { color: colors.mutedForeground }]}>
            {selectedLabel}
          </Text>
          <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
        </View>
      </Pressable>
      {expanded ? (
        <View style={styles.options}>
          {options.map((option) => {
            const selected = option.id === value;
            const palette = submenuChoicePalette(colors, selected);
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityHint={option.hint}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                accessibilityLabel={option.label}
                onPress={() => onSelect(option.id)}
                style={[styles.option, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                testID={`${testIDPrefix}-option-${option.id}`}
              >
                <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                {selected ? <Feather name="check" size={15} color={palette.textColor} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 6 },
  disclosureRow: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderWidth: 1,
    borderRadius: 10,
  },
  disclosureLabel: { flexShrink: 0, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  disclosureValue: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 1 },
  disclosureSummary: { flexShrink: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'right' },
  options: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 2 },
  option: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderWidth: 1,
    borderRadius: 9,
  },
  optionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
