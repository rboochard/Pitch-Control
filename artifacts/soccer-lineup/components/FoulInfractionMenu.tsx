import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { EventChoiceMenu } from '@/components/EventChoiceMenu';
import { FOUL_CATEGORY_OPTIONS, FOUL_INFRACTION_OPTIONS, type FoulInfractionType } from '@/data/gameday';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { usePitchColors } from '@/hooks/usePitchColors';

interface FoulInfractionMenuProps {
  value: FoulInfractionType | null;
  expanded: boolean;
  onToggle: (id: string) => void;
  onSelect: (id: FoulInfractionType) => void;
  testIDPrefix?: string;
}

export function FoulInfractionMenu({
  value,
  expanded,
  onToggle,
  onSelect,
  testIDPrefix = 'event-choice-infraction',
}: FoulInfractionMenuProps) {
  const colors = usePitchColors();
  const selectedLabel = FOUL_INFRACTION_OPTIONS.find((option) => option.id === value)?.label;
  const categories = [
    ...FOUL_CATEGORY_OPTIONS.map((category) => ({
      id: category.id,
      label: category.label,
      options: FOUL_INFRACTION_OPTIONS.filter((option) => option.category === category.id),
    })),
  ];
  const otherOption = FOUL_INFRACTION_OPTIONS.find((option) => option.id === 'other');
  const otherPalette = otherOption ? submenuChoicePalette(colors, value === otherOption.id) : null;

  return (
    <EventChoiceMenu
      id="infraction"
      label="Infraction"
      value={value}
      options={FOUL_INFRACTION_OPTIONS.map(({ id, label }) => ({ id, label }))}
      expanded={expanded}
      onToggle={onToggle}
      onSelect={() => {}}
      placeholder={selectedLabel ?? 'Choose infraction'}
      testIDPrefix={testIDPrefix}
    >
      <View style={styles.groups}>
        {categories.map((category) => (
          <View key={category.id} style={styles.group}>
            <Text style={[styles.groupLabel, { color: colors.mutedForeground }]}>{category.label}</Text>
            <View style={styles.options}>
              {category.options.map((option) => {
                const selected = option.id === value;
                const palette = submenuChoicePalette(colors, selected);
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityHint={option.description}
                    accessibilityState={{ selected }}
                    aria-pressed={selected}
                    onPress={() => onSelect(option.id)}
                    style={[
                      styles.option,
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]}
                    testID={`${testIDPrefix}-option-${option.id}`}
                  >
                    <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ))}
        {otherOption ? (
          <Pressable
            accessibilityRole="button"
            accessibilityHint={otherOption.description}
            accessibilityState={{ selected: value === otherOption.id }}
            aria-pressed={value === otherOption.id}
            onPress={() => onSelect(otherOption.id)}
            style={[
              styles.option,
              styles.otherOption,
              { backgroundColor: otherPalette?.backgroundColor, borderColor: otherPalette?.borderColor },
            ]}
            testID={`${testIDPrefix}-option-${otherOption.id}`}
          >
            <Text style={[styles.optionText, { color: otherPalette?.textColor }]}>{otherOption.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </EventChoiceMenu>
  );
}

const styles = StyleSheet.create({
  groups: { gap: 10 },
  group: { gap: 5 },
  groupLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.2 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  option: {
    flexBasis: '48%',
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 5,
    justifyContent: 'center',
  },
  otherOption: { flexBasis: '100%' },
  optionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
