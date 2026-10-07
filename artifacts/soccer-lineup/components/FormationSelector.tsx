import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FORMATION_FAMILIES, formationFamilyFor, type FormationFamily } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';

export function FormationSelector({ formationId, onChange, testPrefix = 'formation' }: {
  formationId: string;
  onChange: (id: string) => void;
  testPrefix?: string;
}) {
  const colors = useColors();
  const activeFamily = formationFamilyFor(formationId);
  const families = FORMATION_FAMILIES.filter((family) => !family.legacy || family.id === activeFamily?.id);
  const multipleVariations = (activeFamily?.variations.length ?? 0) > 1;

  const familyChip = (family: FormationFamily) => {
    const selected = family.id === activeFamily?.id;
    return <Pressable key={family.id} accessibilityRole="button"
      accessibilityLabel={`Formation ${family.label}`} accessibilityState={{ selected }}
      aria-pressed={selected} testID={`${testPrefix}-family-${family.id}`}
      onPress={() => {
        if (!selected) onChange(family.defaultId);
      }} style={[
        styles.familyChip,
        { backgroundColor: selected ? colors.primary : colors.secondary, borderColor: selected ? colors.primary : colors.border },
      ]}>
      <Text style={[styles.familyText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
        {family.label}
      </Text>
    </Pressable>;
  };

  return <View style={styles.container}>
    <Text style={[styles.label, { color: colors.mutedForeground }]}>Base formation</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.choices}>
      {families.map(familyChip)}
    </ScrollView>
    {multipleVariations && activeFamily && <>
      <Text style={[styles.label, { color: colors.mutedForeground, marginTop: 5 }]}>Variation</Text>
      <View style={styles.choices}>
        {activeFamily.variations.map((variation) => {
          const selected = variation.id === formationId;
          return <Pressable key={variation.id} accessibilityRole="button"
            accessibilityLabel={`${activeFamily.label} ${variation.label}`}
            accessibilityState={{ selected }} aria-pressed={selected}
            testID={`${testPrefix}-variation-${variation.id}`}
            onPress={() => { if (!selected) onChange(variation.id); }}
            style={[
              styles.variationChip,
              { backgroundColor: selected ? colors.primary : colors.secondary, borderColor: selected ? colors.primary : colors.border },
            ]}>
            <Text style={[styles.variationText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
              {variation.label}
            </Text>
          </Pressable>;
        })}
      </View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 5 },
  label: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  choices: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 2 },
  familyChip: { minWidth: 65, minHeight: 38, paddingHorizontal: 11, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 10 },
  familyText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  variationChip: { minHeight: 34, paddingHorizontal: 11, justifyContent: 'center', borderWidth: 1, borderRadius: 9 },
  variationText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
