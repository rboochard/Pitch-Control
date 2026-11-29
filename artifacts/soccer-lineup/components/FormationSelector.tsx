import React from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { DisclosureContent } from '@/components/DisclosureContent';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { FORMATIONS, FORMATION_FAMILIES, formationFamilyFor, type FormationFamily } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { nestedSubmenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { InsetDivider } from '@/components/InsetDivider';

export function FormationSelector({ formationId, onChange, testPrefix = 'formation', onCustomize }: {
  formationId: string;
  onChange: (id: string) => void;
  testPrefix?: string;
  onCustomize?: () => void;
}) {
  const colors = useColors();
  const [baseExpanded, setBaseExpanded] = React.useState(false);
  const [variationExpanded, setVariationExpanded] = React.useState(false);
  const [customExpanded, setCustomExpanded] = React.useState(false);
  const activeFamily = formationFamilyFor(formationId);
  const activeFormation = FORMATIONS.find((formation) => formation.id === formationId);
  const customFormations = FORMATIONS.filter((formation) => formation.custom);
  const families = FORMATION_FAMILIES.filter((family) => !family.legacy || family.id === activeFamily?.id);
  const multipleVariations = (activeFamily?.variations.length ?? 0) > 1;
  const activeVariation = activeFamily?.variations.find((variation) => variation.id === formationId);

  const familyChip = (family: FormationFamily) => {
    const selected = family.id === activeFamily?.id;
    const palette = nestedSubmenuChoicePalette(colors, selected);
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
      accessibilityLabel={`Base formation: ${activeFamily?.label ?? activeFormation?.name ?? 'Select formation'}`}
      accessibilityState={{ expanded: baseExpanded }}
      aria-expanded={baseExpanded}
      testID={`${testPrefix}-base-toggle`}
      onPress={() => setBaseExpanded((expanded) => !expanded)}
      style={[styles.disclosure, { backgroundColor: submenuTogglePalette(colors, baseExpanded).backgroundColor, borderColor: submenuTogglePalette(colors, baseExpanded).borderColor }]}
    >
      <Text style={[styles.label, { color: colors.foreground }]}>Base formation</Text>
      <View style={styles.disclosureSummary}>
        <Text style={[styles.summaryText, { color: colors.mutedForeground }]}>
          {activeFamily?.label ?? activeFormation?.name ?? 'Select formation'}
        </Text>
        <DisclosureChevron expanded={baseExpanded} size={16} color={submenuTogglePalette(colors, baseExpanded).chevronColor} />
      </View>
    </Pressable>
    <DisclosureContent expanded={baseExpanded}>
      <View style={styles.choices} testID={`${testPrefix}-base-choices`}>
      {families.map(familyChip)}
      {onCustomize ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Customize ${activeFormation?.name ?? 'current formation'}`}
          onPress={onCustomize}
          testID={`${testPrefix}-customize`}
          style={[styles.customizeButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
        >
          <Feather name="edit-2" size={14} color={colors.primary} />
          <Text style={[styles.customizeText, { color: colors.foreground }]}>Customize Current Formation</Text>
        </Pressable>
      ) : null}
      </View>
    </DisclosureContent>
    {multipleVariations && activeFamily && <>
      <InsetDivider testID={`${testPrefix}-divider-variation`} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Formation variation: ${activeVariation?.label ?? 'Select variation'}`}
        accessibilityState={{ expanded: variationExpanded }}
        aria-expanded={variationExpanded}
        testID={`${testPrefix}-variation-toggle`}
        onPress={() => setVariationExpanded((expanded) => !expanded)}
        style={[styles.disclosure, { backgroundColor: submenuTogglePalette(colors, variationExpanded).backgroundColor, borderColor: submenuTogglePalette(colors, variationExpanded).borderColor }]}
      >
        <Text style={[styles.label, { color: colors.foreground }]}>Variation</Text>
        <View style={styles.disclosureSummary}>
          <Text style={[styles.summaryText, { color: colors.mutedForeground }]}>
            {activeVariation?.label ?? 'Select variation'}
          </Text>
          <DisclosureChevron expanded={variationExpanded} size={16} color={submenuTogglePalette(colors, variationExpanded).chevronColor} />
        </View>
      </Pressable>
      <DisclosureContent expanded={variationExpanded}>
        <View style={styles.choices}>
        {activeFamily.variations.map((variation) => {
          const selected = variation.id === formationId;
          const palette = nestedSubmenuChoicePalette(colors, selected);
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
        </View>
      </DisclosureContent>
    </>}
    {customFormations.length > 0 && <>
      <InsetDivider testID={`${testPrefix}-divider-custom`} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Custom formations: ${customFormations.length} saved`}
        accessibilityState={{ expanded: customExpanded }}
        aria-expanded={customExpanded}
        testID={`${testPrefix}-custom-toggle`}
        onPress={() => setCustomExpanded((expanded) => !expanded)}
        style={[styles.disclosure, { backgroundColor: submenuTogglePalette(colors, customExpanded).backgroundColor, borderColor: submenuTogglePalette(colors, customExpanded).borderColor }]}
      >
        <Text style={[styles.label, { color: colors.foreground }]}>Custom Formations</Text>
        <View style={styles.disclosureSummary}>
          <Text style={[styles.summaryText, { color: colors.mutedForeground }]}>
            {activeFormation?.custom ? activeFormation.name : `${customFormations.length} saved`}
          </Text>
          <DisclosureChevron expanded={customExpanded} size={16} color={submenuTogglePalette(colors, customExpanded).chevronColor} />
        </View>
      </Pressable>
      <DisclosureContent expanded={customExpanded}>
        <View style={styles.choices}>
        {customFormations.map((custom) => {
          const selected = custom.id === formationId;
          const palette = nestedSubmenuChoicePalette(colors, selected);
          return <Pressable key={custom.id} accessibilityRole="button"
            accessibilityLabel={`Use custom formation ${custom.name}`}
            accessibilityState={{ selected }} aria-pressed={selected}
            testID={`${testPrefix}-custom-${custom.id}`}
            onPress={() => { if (!selected) onChange(custom.id); }}
            style={[
              styles.variationChip,
              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}>
            <Text style={[styles.variationText, { color: palette.textColor }]}>{custom.name}</Text>
          </Pressable>;
        })}
        </View>
      </DisclosureContent>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  container: { gap: 6 },
  label: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  disclosure: { minHeight: 44, paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  disclosureSummary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  choices: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 2 },
  familyChip: { flexGrow: 1, flexBasis: '22%', minWidth: 65, minHeight: 38, paddingHorizontal: 11, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 9 },
  familyText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  variationChip: { flexGrow: 1, flexBasis: '30%', minHeight: 38, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 9, borderWidth: 1, justifyContent: 'center' },
  variationText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  customizeButton: { flexBasis: '100%', minHeight: 38, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  customizeText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
