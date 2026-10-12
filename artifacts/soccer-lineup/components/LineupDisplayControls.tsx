import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { FIELD_APPEARANCES, fieldAppearanceColors, type LineupDisplay } from '@/data/lineupDisplay';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { PlayerMarker } from './KitColors';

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
export function LineupDisplayControls({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const colors = useColors();
  const { lineupDisplay, setLineupDisplay, kit } = useSquad();
  const [open, setOpen] = useState(initiallyOpen);
  const [section, setSection] = useState<'labels' | 'shape' | 'field' | null>(null);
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
    <Pressable onPress={() => setSection(section === id ? null : id)}
      accessibilityRole="button" accessibilityState={{ expanded: section === id }}
      aria-expanded={section === id} testID={`lineup-display-section-${id}`}
      style={styles.sectionHeader}>
      <Text style={[styles.label, { color: colors.foreground }]}>{title}</Text>
      <Text numberOfLines={1} style={[styles.sectionSummary, { color: colors.mutedForeground }]}>{value}</Text>
      <Feather name={section === id ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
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
  const indicator = (selected: boolean) => <Feather name="check" size={14}
    style={{ opacity: selected ? 1 : 0 }}
    color={selected ? colors.primaryForeground : colors.foreground} />;
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}
      aria-expanded={open} testID="lineup-display-toggle" style={styles.header}>
      <Feather name="eye" size={18} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>Lineup display</Text>
        {!open && <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>{summary}</Text>}
      </View>
      <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
    </Pressable>
    {open && <View style={styles.sections}>
      {sectionHeader('labels', 'Labels', labels.length ? labels.join(' · ') : 'Off')}
      {section === 'labels' && <View style={styles.options}>
        {OPTIONS.map((option) => {
          const selected = lineupDisplay[option.key];
          return <Pressable key={option.key} accessibilityRole="button"
            accessibilityLabel={option.key === 'firstName' ? 'Show first name or nickname' : `Show ${option.label.toLowerCase()}`}
            accessibilityState={{ selected }} aria-pressed={selected}
            testID={`lineup-display-${option.key}`}
            onPress={() => setLineupDisplay({ ...lineupDisplay, [option.key]: !selected })}
            style={[styles.option, optionStyle(selected)]}>
            <View style={styles.preview}>
            <Feather name={option.key === 'firstName' ? 'user' : option.key === 'lastName' ? 'users' : option.key === 'number' ? 'hash' : 'map-pin'} size={18}
              color={selected ? colors.primaryForeground : colors.foreground} />
            </View>
            <Text style={[styles.optionLabel, { color: selected ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
            {indicator(selected)}
          </Pressable>;
        })}
      </View>}
      {sectionHeader('shape', 'Player shape', lineupDisplay.markerShape === 'jersey' ? 'Jersey' : 'Circle')}
      {section === 'shape' && <View style={styles.options}>
        {([
          { id: 'jersey', label: 'Jersey' },
          { id: 'circle', label: 'Circle' },
        ] as const).map((option) => {
          const selected = lineupDisplay.markerShape === option.id;
          return <Pressable key={option.id} accessibilityRole="button"
            accessibilityLabel={`${option.label} player marker`}
            accessibilityState={{ selected }} aria-pressed={selected}
            onPress={() => setLineupDisplay({ ...lineupDisplay, markerShape: option.id })}
            testID={`lineup-marker-${option.id}`}
            style={[styles.option, optionStyle(selected)]}>
            <View style={styles.preview}>
              <PlayerMarker shape={option.id} color={kit.outfield} number="7" size={22} />
            </View>
            <Text style={[styles.optionLabel, { color: selected ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
            {indicator(selected)}
          </Pressable>;
        })}
      </View>}
      {sectionHeader('field', 'Field', fieldLabel)}
      {section === 'field' && <View style={styles.options}>
         {FIELD_APPEARANCES.map((option) => {
           const selected = lineupDisplay.fieldAppearance === option.id;
           return <Pressable key={option.id} accessibilityRole="button"
             accessibilityState={{ selected }} aria-pressed={selected}
             testID={`lineup-field-${option.id}`}
             onPress={() => setLineupDisplay({ ...lineupDisplay, fieldAppearance: option.id })}
             accessibilityLabel={option.id === 'theme' ? 'Translucent theme field' : `${option.label} field`}
             style={[styles.option, optionStyle(selected)]}>
             <View style={styles.preview}>
               <View style={[styles.swatch, {
                 backgroundColor: fieldAppearanceColors(option.id, colors).pitch,
                 borderColor: selected ? colors.primaryForeground : colors.foreground,
               }]} />
             </View>
             <Text style={[styles.optionLabel, { color: selected ? colors.primaryForeground : colors.foreground }]}>
               {option.id === 'theme' ? 'Theme' : option.label}
             </Text>
             {indicator(selected)}
           </Pressable>;
         })}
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
  card: { borderWidth: 1, borderRadius: 15, padding: 12, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  sections: { marginTop: 6, gap: 6 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  sectionHeader: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  sectionSummary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 4 },
  option: { width: '48%', minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6 },
  optionLabel: { flex: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  preview: { width: 22, height: 22, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 18, height: 18, borderWidth: 1, borderRadius: 4 },
  helpButton: { padding: 6, alignItems: 'center', justifyContent: 'center' },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  helpCard: { width: '100%', maxWidth: 340, padding: 16, borderWidth: 1, borderRadius: 12 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22, marginTop: 8 },
  label: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
});
