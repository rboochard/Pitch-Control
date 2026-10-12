import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { FIELD_APPEARANCES, type LineupDisplay } from '@/data/lineupDisplay';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { PlayerMarker } from './KitColors';

const OPTIONS: { key: Exclude<keyof LineupDisplay, 'markerShape' | 'fieldAppearance'>; label: string }[] = [
  { key: 'firstName', label: 'Name' },
  { key: 'lastName', label: 'Last name' },
  { key: 'number', label: 'Number' },
  { key: 'position', label: 'Position' },
];
export function LineupDisplayControls({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const colors = useColors();
  const { lineupDisplay, setLineupDisplay, kit } = useSquad();
  const [open, setOpen] = useState(initiallyOpen);
  const [section, setSection] = useState<'labels' | 'shape' | 'field' | null>(null);
  const labels = OPTIONS.filter((option) => lineupDisplay[option.key]).map((option) =>
    option.key === 'firstName' ? 'Name' : option.label);
  const summary = [
    labels.length ? labels.join(' · ') : 'Labels off',
    lineupDisplay.markerShape === 'jersey' ? 'Jersey' : 'Circle',
  ].join(' · ');
  const fieldLabel = lineupDisplay.fieldAppearance === 'theme' ? 'Theme' :
    FIELD_APPEARANCES.find((option) => option.id === lineupDisplay.fieldAppearance)?.label ?? 'Grass';
  const sectionHeader = (id: 'labels' | 'shape' | 'field', title: string, value: string) => (
    <Pressable onPress={() => setSection(section === id ? null : id)}
      accessibilityRole="button" accessibilityState={{ expanded: section === id }}
      aria-expanded={section === id} testID={`lineup-display-section-${id}`}
      style={styles.sectionHeader}>
      <Text style={[styles.label, { color: colors.foreground }]}>{title}</Text>
      <Text numberOfLines={1} style={[styles.sectionSummary, { color: colors.mutedForeground }]}>{value}</Text>
      <Feather name={section === id ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
    </Pressable>
  );
  const optionStyle = (selected: boolean) => ({
    backgroundColor: selected ? colors.primary : colors.secondary,
    borderColor: selected ? colors.primary : colors.border,
  });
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
            <Feather name={selected ? 'check' : 'plus'} size={14}
              color={selected ? colors.primaryForeground : colors.foreground} />
            <Text style={[styles.shapeLabel, { color: selected ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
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
            <PlayerMarker shape={option.id} color={kit.outfield} number="7" size={24} />
            <Text style={[styles.shapeLabel, { color: selected ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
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
             <Text style={[styles.shapeLabel, { color: selected ? colors.primaryForeground : colors.foreground }]}>
               {option.id === 'theme' ? 'Theme' : option.label}
             </Text>
           </Pressable>;
         })}
       </View>}
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 15, padding: 12, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  sections: { marginTop: 6, gap: 6 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  sectionSummary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 4 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  shapeLabel: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  label: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
});
