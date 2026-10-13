import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { FIELD_APPEARANCES, type LineupDisplay } from '@/data/lineupDisplay';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';

const OPTIONS: { key: Exclude<keyof LineupDisplay, 'markerShape' | 'fieldAppearance'>; label: string }[] = [
  { key: 'firstName', label: 'Name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'number', label: 'Number' },
  { key: 'position', label: 'Position' },
];
const HELP = {
  labels: { title: 'Labels', text: 'Choose any combination. Name uses the nickname when set, otherwise the first name. Empty positions remain labeled.' },
  shape: { title: 'Player shape', text: 'Choose one marker style. Both styles use your team’s jersey colors.' },
  field: { title: 'Field', text: 'Choose one surface. Theme is translucent and follows your app colors. Grass restores the original pitch.' },
};
export function LineupDisplayControls({ initiallyOpen = false, embedded = false }: { initiallyOpen?: boolean; embedded?: boolean }) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const { lineupDisplay, setLineupDisplay } = useSquad();
  const [open, setOpen] = useState(initiallyOpen);
  const [sections, setSections] = useState({ labels: false, shape: false, field: false });
  const [help, setHelp] = useState<keyof typeof HELP | null>(null);
  const labels = OPTIONS.filter((option) => lineupDisplay[option.key]).map((option) =>
    option.key === 'firstName' ? 'Name' : option.label);
  const summary = [
    labels.length ? labels.join(' · ') : 'Labels off',
    lineupDisplay.markerShape === 'jersey' ? 'Jersey' : 'Circle',
  ].join(' · ');
  const fieldLabel = lineupDisplay.fieldAppearance === 'theme' ? 'Theme' :
    FIELD_APPEARANCES.find((option) => option.id === lineupDisplay.fieldAppearance)?.label ?? 'Grass';
  const sectionHeader = (id: 'labels' | 'shape' | 'field', title: string, value: string) => (
    <View style={[styles.sectionRow, { borderColor: colors.border }]}>
    <Pressable onPress={() => setSections({ ...sections, [id]: !sections[id] })}
      accessibilityRole="button" accessibilityState={{ expanded: sections[id] }}
      aria-expanded={sections[id]} testID={`lineup-display-section-${id}`}
      style={styles.sectionHeader}>
      <Text style={[styles.label, { color: colors.foreground }]}>{title}</Text>
      <Text numberOfLines={1} style={[styles.sectionSummary, { color: colors.mutedForeground }]}>{value}</Text>
      <Feather name={sections[id] ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
    </Pressable>
    <Pressable onPress={() => setHelp(id)} accessibilityRole="button"
      accessibilityLabel={`Help with ${title.toLowerCase()}`} testID={`lineup-display-help-${id}`}
      hitSlop={6} style={styles.helpButton}>
      <Feather name="info" size={17} color={colors.mutedForeground} />
    </Pressable>
    </View>
  );
  const optionStyle = (selected: boolean) => ({
    backgroundColor: selected ? colors.primary : colors.secondary,
    borderColor: selected ? colors.primary : colors.border,
  });
  const optionButton = (id: string, label: string, selected: boolean, onPress: () => void, accessibilityLabel: string) => (
    <Pressable key={id} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }} aria-pressed={selected}
      testID={id} onPress={onPress}
      style={[styles.option, optionStyle(selected)]}>
      <Text style={[styles.optionLabel, { color: selected ? colors.primaryForeground : colors.foreground }]}>{label}</Text>
    </Pressable>
  );
  return <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
    {embedded ? <Text style={[styles.panelTitle, { color: colors.foreground }]}>Display</Text> : <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}
      aria-expanded={open} testID="lineup-display-toggle" style={styles.header}>
      <Feather name="eye" size={18} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>Lineup display</Text>
        {!open && <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>{summary}</Text>}
      </View>
      <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
    </Pressable>}
    {(embedded || open) && <View style={styles.sections}>
      {sectionHeader('labels', 'Labels', labels.length ? labels.join(' · ') : 'Off')}
      {sections.labels && <View style={styles.options}>
        {OPTIONS.map((option) => optionButton(
          `lineup-display-${option.key}`, option.label, lineupDisplay[option.key],
          () => setLineupDisplay({ ...lineupDisplay, [option.key]: !lineupDisplay[option.key] }),
          option.key === 'firstName' ? 'Show first name or nickname' : `Show ${option.label.toLowerCase()}`,
        ))}
      </View>}
      {sectionHeader('shape', 'Player shape', lineupDisplay.markerShape === 'jersey' ? 'Jersey' : 'Circle')}
      {sections.shape && <View style={styles.options}>
        {([
          { id: 'jersey', label: 'Jersey' },
          { id: 'circle', label: 'Circle' },
        ] as const).map((option) => optionButton(
          `lineup-marker-${option.id}`, option.label, lineupDisplay.markerShape === option.id,
          () => setLineupDisplay({ ...lineupDisplay, markerShape: option.id }),
          `${option.label} player marker`,
        ))}
      </View>}
      {sectionHeader('field', 'Field', fieldLabel)}
      {sections.field && <View style={styles.options}>
         {FIELD_APPEARANCES.map((option) => optionButton(
           `lineup-field-${option.id}`, option.id === 'theme' ? 'Theme' : option.label,
           lineupDisplay.fieldAppearance === option.id,
           () => setLineupDisplay({ ...lineupDisplay, fieldAppearance: option.id }),
           option.id === 'theme' ? 'Translucent theme field' : `${option.label} field`,
         ))}
       </View>}
    </View>}
    <Modal visible={help !== null} transparent animationType="fade"
      onRequestClose={() => setHelp(null)}>
      <View style={styles.helpOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss help"
          testID="lineup-display-help-backdrop" onPress={() => setHelp(null)}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: 0.8 }]} />
        <View accessibilityViewIsModal style={[styles.helpCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.helpHeader}>
            <Text style={[styles.title, { color: colors.foreground }]}>{help ? HELP[help].title : ''}</Text>
            <Pressable onPress={() => setHelp(null)} accessibilityRole="button"
              accessibilityLabel="Close help" testID="lineup-display-help-close" hitSlop={8} style={styles.helpButton}>
              <Feather name="x" size={20} color={colors.foreground} />
            </Pressable>
          </View>
          <Text style={[styles.helpText, { color: colors.foreground }]}>{help ? HELP[help].text : ''}</Text>
        </View>
      </View>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 14, padding: 12 },
  panelTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  sections: { marginTop: 9, gap: 6 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 4, minHeight: 42 },
  sectionHeader: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionSummary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  options: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 2 },
  option: { minHeight: 34, justifyContent: 'center', borderWidth: 1, borderRadius: 9, paddingHorizontal: 11 },
  optionLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  helpButton: { padding: 6, alignItems: 'center', justifyContent: 'center' },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  helpCard: { width: '100%', maxWidth: 340, padding: 16, borderWidth: 1, borderRadius: 12 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22, marginTop: 8 },
  label: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
});
