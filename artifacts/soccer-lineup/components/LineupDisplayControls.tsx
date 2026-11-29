import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { DisclosureContent } from '@/components/DisclosureContent';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { FIELD_APPEARANCES, type LineupDisplay } from '@/data/lineupDisplay';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { nestedSubmenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { HelpTooltip } from '@/components/HelpTooltip';
import { InsetDivider } from '@/components/InsetDivider';

const OPTIONS: { key: Exclude<keyof LineupDisplay, 'markerShape' | 'fieldAppearance' | 'fieldFit'>; label: string }[] = [
  { key: 'firstName', label: 'First name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'number', label: 'Number' },
  { key: 'position', label: 'Position' },
];
const HELP = {
  labels: { title: 'Labels', text: 'Choose any combination. First name uses the nickname when set, otherwise the player’s first name. Empty positions remain labeled.' },
  shape: { title: 'Player shape', text: 'Choose one marker style. Both styles use your team’s jersey colors.' },
  field: { title: 'Field', text: 'Choose one surface. Theme is translucent and follows your app colors. Grass restores the original pitch.' },
  fit: { title: 'Field fit', text: 'In landscape, choose whether the upright field uses the available height or width.' },
};
export function LineupDisplayControls({
  initiallyOpen = false,
  embedded = false,
  showFitControl = false,
}: {
  initiallyOpen?: boolean;
  embedded?: boolean;
  showFitControl?: boolean;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const { lineupDisplay, setLineupDisplay } = useSquad();
  const [open, setOpen] = useState(initiallyOpen);
  const [sections, setSections] = useState({ labels: false, shape: false, field: false, fit: false });
  const labels = OPTIONS.filter((option) => lineupDisplay[option.key]).map((option) => option.label);
  const summary = [
    labels.length ? labels.join(' · ') : 'Labels off',
    lineupDisplay.markerShape === 'jersey' ? 'Jersey' : 'Circle',
  ].join(' · ');
  const fieldLabel = lineupDisplay.fieldAppearance === 'theme' ? 'Theme' :
    FIELD_APPEARANCES.find((option) => option.id === lineupDisplay.fieldAppearance)?.label ?? 'Grass';
  const sectionHeader = (id: 'labels' | 'shape' | 'field' | 'fit', title: string, value: string) => {
    const palette = submenuTogglePalette(colors, sections[id]);
    return (
      <Pressable onPress={() => setSections({ ...sections, [id]: !sections[id] })}
        accessibilityRole="button" accessibilityState={{ expanded: sections[id] }}
        aria-expanded={sections[id]} testID={`lineup-display-section-${id}`}
        style={[styles.sectionHeader, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}>
        <Text style={[styles.label, { color: palette.textColor }]}>{title}</Text>
        <HelpTooltip title={HELP[id].title} message={HELP[id].text} testID={`lineup-display-help-${id}`} />
        <Text numberOfLines={1} style={[styles.sectionSummary, { color: colors.mutedForeground }]}>{value}</Text>
        <DisclosureChevron expanded={sections[id]} size={16} color={palette.chevronColor} />
      </Pressable>
    );
  };
  const headerPalette = submenuTogglePalette(colors, open);
  const optionButton = (id: string, label: string, selected: boolean, onPress: () => void, accessibilityLabel: string) => {
    const palette = nestedSubmenuChoicePalette(colors, selected);
    return (
      <Pressable key={id} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
        accessibilityState={{ selected }} aria-pressed={selected}
        testID={id} onPress={onPress}
        style={[styles.option, {
          backgroundColor: palette.backgroundColor,
          borderColor: palette.borderColor,
        }]}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}
          style={[styles.optionLabel, { color: palette.textColor }]}>{label}</Text>
      </Pressable>
    );
  };
  return <View style={embedded ? undefined : [compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
    {!embedded ? <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}
      aria-expanded={open} testID="lineup-display-toggle"
      style={[styles.header, { backgroundColor: headerPalette.backgroundColor, borderColor: headerPalette.borderColor }]}>
      <Feather name="eye" size={18} color={headerPalette.iconColor} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Lineup display')}</Text>
        {!open && <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>{summary}</Text>}
      </View>
       <DisclosureChevron expanded={open} size={18} color={headerPalette.chevronColor} />
   </Pressable> : null}
    <DisclosureContent expanded={embedded || open} contentStyle={[styles.sections, embedded ? styles.embeddedSections : null]}>
      {sectionHeader('labels', 'Labels', labels.length ? labels.join(' · ') : 'Off')}
      <DisclosureContent expanded={sections.labels}>
        <View style={styles.options}>
        {OPTIONS.map((option) => optionButton(
          `lineup-display-${option.key}`, option.label, lineupDisplay[option.key],
          () => setLineupDisplay({ ...lineupDisplay, [option.key]: !lineupDisplay[option.key] }),
          option.key === 'firstName' ? 'Show first name or nickname' : `Show ${option.label.toLowerCase()}`,
        ))}
        </View>
      </DisclosureContent>
      <InsetDivider testID="lineup-display-divider-shape" />
      {sectionHeader('shape', 'Player shape', lineupDisplay.markerShape === 'jersey' ? 'Jersey' : 'Circle')}
      <DisclosureContent expanded={sections.shape}>
        <View style={styles.options}>
        {([
          { id: 'jersey', label: 'Jersey' },
          { id: 'circle', label: 'Circle' },
        ] as const).map((option) => optionButton(
          `lineup-marker-${option.id}`, option.label, lineupDisplay.markerShape === option.id,
          () => setLineupDisplay({ ...lineupDisplay, markerShape: option.id }),
          `${option.label} player marker`,
        ))}
        </View>
      </DisclosureContent>
      <InsetDivider testID="lineup-display-divider-field" />
      {sectionHeader('field', 'Field', fieldLabel)}
      <DisclosureContent expanded={sections.field}>
        <View style={styles.options}>
         {FIELD_APPEARANCES.map((option) => optionButton(
           `lineup-field-${option.id}`, option.id === 'theme' ? 'Theme' : option.label,
           lineupDisplay.fieldAppearance === option.id,
           () => setLineupDisplay({ ...lineupDisplay, fieldAppearance: option.id }),
           option.id === 'theme' ? 'Translucent theme field' : `${option.label} field`,
         ))}
        </View>
      </DisclosureContent>
      {showFitControl ? <>
        <InsetDivider testID="lineup-display-divider-fit" />
        {sectionHeader('fit', 'Field fit', lineupDisplay.fieldFit === 'width' ? 'Width' : 'Height')}
        <DisclosureContent expanded={sections.fit}>
          <View style={styles.options}>
            {([
              { id: 'height' as const, label: 'Height' },
              { id: 'width' as const, label: 'Width' },
            ]).map((option) => optionButton(
              `lineup-field-fit-${option.id}`,
              option.label,
              lineupDisplay.fieldFit === option.id,
              () => setLineupDisplay({ ...lineupDisplay, fieldFit: option.id }),
              `Fit field to ${option.id}`,
            ))}
          </View>
        </DisclosureContent>
      </> : null}
    </DisclosureContent>
  </View>;
}
const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  sections: { marginTop: 9, gap: 6 },
  embeddedSections: { marginTop: 0 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6, minHeight: 44 },
  sectionSummary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  options: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: 6, paddingVertical: 2 },
  option: { flex: 1, minWidth: 0, minHeight: 38, paddingHorizontal: 4, paddingVertical: 5, borderRadius: 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  optionLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  label: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
});
