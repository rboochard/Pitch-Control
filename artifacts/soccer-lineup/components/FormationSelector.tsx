import React from 'react';
import { Feather } from '@expo/vector-icons';
import { ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { FORMATION_FAMILIES, formationFamilyFor, type FormationFamily } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';

export function FormationSelector({ formationId, onChange, testPrefix = 'formation' }: {
  formationId: string;
  onChange: (id: string) => void;
  testPrefix?: string;
}) {
  const colors = useColors();
  const [baseExpanded, setBaseExpanded] = React.useState(false);
  const [variationExpanded, setVariationExpanded] = React.useState(false);
  const activeFamily = formationFamilyFor(formationId);
  const families = FORMATION_FAMILIES.filter((family) => !family.legacy || family.id === activeFamily?.id);
  const multipleVariations = (activeFamily?.variations.length ?? 0) > 1;
  const activeVariation = activeFamily?.variations.find((variation) => variation.id === formationId);

  const familyChip = (family: FormationFamily) => {
    const selected = family.id === activeFamily?.id;
    const palette = submenuChoicePalette(colors, selected);
    return <Pressable key={family.id} accessibilityRole="button"
      accessibilityLabel={`Formation ${family.label}`} accessibilityState={{ selected }}
      aria-pressed={selected} testID={`${testPrefix}-family-${family.id}`}
      onPress={() => {
        if (!selected) onChange(family.defaultId);
      }} style={[
        styles.familyChip,
        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
      ]}>
      <Text style={[styles.familyText, { color: palette.textColor }]}>
        {family.label}
      </Text>
    </Pressable>;
  };

  return <View style={styles.container}>
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Base formation: ${activeFamily?.label ?? 'Select formation'}`}
      accessibilityState={{ expanded: baseExpanded }}
      aria-expanded={baseExpanded}
      testID={`${testPrefix}-base-toggle`}
      onPress={() => setBaseExpanded((expanded) => !expanded)}
      style={[styles.disclosure, { backgroundColor: colors.secondary, borderColor: colors.primarySoft }]}
    >
      <Text style={[styles.label, { color: colors.foreground }]}>Base formation</Text>
      <View style={styles.disclosureSummary}>
        <Text style={[styles.summaryText, { color: colors.mutedForeground }]}>
          {activeFamily?.label ?? 'Select formation'}
        </Text>
        <Feather name={baseExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
      </View>
    </Pressable>
    {baseExpanded && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choices}>
      {families.map(familyChip)}
    </ScrollView>}
    {multipleVariations && activeFamily && <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Formation variation: ${activeVariation?.label ?? 'Select variation'}`}
        accessibilityState={{ expanded: variationExpanded }}
        aria-expanded={variationExpanded}
        testID={`${testPrefix}-variation-toggle`}
        onPress={() => setVariationExpanded((expanded) => !expanded)}
        style={[styles.disclosure, { backgroundColor: colors.secondary, borderColor: colors.primarySoft }]}
      >
        <Text style={[styles.label, { color: colors.foreground }]}>Variation</Text>
        <View style={styles.disclosureSummary}>
          <Text style={[styles.summaryText, { color: colors.mutedForeground }]}>
            {activeVariation?.label ?? 'Select variation'}
          </Text>
          <Feather name={variationExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
        </View>
      </Pressable>
      {variationExpanded && <View style={styles.choices}>
        {activeFamily.variations.map((variation) => {
          const selected = variation.id === formationId;
          const palette = submenuChoicePalette(colors, selected);
          return <Pressable key={variation.id} accessibilityRole="button"
            accessibilityLabel={`${activeFamily.label} ${variation.label}`}
            accessibilityState={{ selected }} aria-pressed={selected}
            testID={`${testPrefix}-variation-${variation.id}`}
            onPress={() => { if (!selected) onChange(variation.id); }}
            style={[
              styles.variationChip,
              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}>
            <Text style={[styles.variationText, { color: palette.textColor }]}>
              {variation.label}
            </Text>
          </Pressable>;
        })}
      </View>}
    </>}
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  disclosure: { minHeight: 42, paddingHorizontal: 11, paddingVertical: 4, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  disclosureSummary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  choices: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 2 },
  familyChip: { minWidth: 65, minHeight: 38, paddingHorizontal: 11, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 9 },
  familyText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  variationChip: { minHeight: 38, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 9, borderWidth: 1, justifyContent: 'center' },
  variationText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
