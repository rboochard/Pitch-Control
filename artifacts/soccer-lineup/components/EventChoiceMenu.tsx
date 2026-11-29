import { StyleSheet, View } from 'react-native';
import type { ReactNode } from 'react';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { DisclosureContent } from '@/components/DisclosureContent';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';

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
  onSelect?: (id: string) => void;
  optional?: boolean;
  placeholder?: string;
  testIDPrefix?: string;
  children?: ReactNode;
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
  children,
}: EventChoiceMenuProps) {
  const colors = usePitchColors();
  const compactCardStyle = useCompactCardStyle();
  const selectedLabel = options.find((option) => option.id === value)?.label ?? placeholder;
  const sectionPalette = submenuTogglePalette(colors, expanded);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={compactCardStyle(styles.controls)}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? 'Close' : 'Change'} ${label.toLowerCase()}`}
          accessibilityState={{ expanded }}
          aria-expanded={expanded}
          onPress={() => onToggle(id)}
          style={[styles.sectionHeader, { backgroundColor: sectionPalette.backgroundColor, borderColor: sectionPalette.borderColor }]}
          testID={`${testIDPrefix}-toggle`}
        >
          <Text style={[styles.sectionTitle, { color: colors.foreground }]} numberOfLines={1}>
            {titleCaseHeader(label)}{optional ? <Text style={{ color: colors.mutedForeground }}> · Optional</Text> : null}
          </Text>
          <Text numberOfLines={1} style={[styles.sectionSummary, { color: colors.mutedForeground }]}>{selectedLabel}</Text>
          <DisclosureChevron expanded={expanded} size={16} color={sectionPalette.chevronColor} />
        </Pressable>
        <DisclosureContent expanded={expanded}>
          {children ? (
            <View style={styles.customContent}>{children}</View>
          ) : (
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
                    onPress={() => onSelect?.(option.id)}
                    style={[
                      styles.option,
                      { flexBasis: options.length <= 2 ? '47%' : '31%' },
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]}
                    testID={`${testIDPrefix}-option-${option.id}`}
                  >
                    <Text style={[styles.optionText, { color: palette.textColor }]}>{option.label}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </DisclosureContent>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 13, overflow: 'hidden', marginBottom: 6 },
  controls: { paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  sectionHeader: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderRadius: 10,
  },
  sectionTitle: { flexShrink: 0, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  sectionSummary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  customContent: { gap: 6 },
  option: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  optionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
});
