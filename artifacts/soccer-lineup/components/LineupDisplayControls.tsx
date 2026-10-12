import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, Switch, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { FIELD_APPEARANCES, type LineupDisplay } from '@/data/lineupDisplay';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { PlayerMarker } from './KitColors';

const OPTIONS: { key: Exclude<keyof LineupDisplay, 'markerShape' | 'fieldAppearance'>; label: string }[] = [
  { key: 'firstName', label: 'First name / nickname' },
  { key: 'lastName', label: 'Last name' },
  { key: 'number', label: 'Jersey number' },
  { key: 'position', label: 'Position' },
];
export function LineupDisplayControls({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const colors = useColors();
  const { lineupDisplay, setLineupDisplay, kit } = useSquad();
  const [open, setOpen] = useState(initiallyOpen);
  const labels = OPTIONS.filter((option) => lineupDisplay[option.key]).map((option) =>
    option.key === 'firstName' ? 'Name' : option.label);
  const summary = [
    labels.length ? labels.join(' · ') : 'Labels off',
    lineupDisplay.markerShape === 'jersey' ? 'Jersey' : 'Circle',
  ].join(' · ');
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }}
      aria-expanded={open} testID="lineup-display-toggle" style={styles.header}>
      <Feather name="eye" size={18} color={colors.primary} />
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>Lineup display</Text>
        <Text style={[styles.hint, { color: colors.mutedForeground }]}>{summary}</Text>
      </View>
      <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
    </Pressable>
    {open && <View>
       <Text style={[styles.hint, { color: colors.mutedForeground }]}>Nickname replaces first name when set. These choices save on this device and apply to all pitch views, across teams. Empty slots stay labeled so you can identify them.</Text>
       <Text style={[styles.label, styles.shapeHeading, { color: colors.foreground }]}>Field appearance</Text>
       <View style={styles.fieldOptions}>
         {FIELD_APPEARANCES.map((option) => {
           const selected = lineupDisplay.fieldAppearance === option.id;
           return <Pressable key={option.id} accessibilityRole="button"
             accessibilityState={{ selected }} aria-pressed={selected}
             testID={`lineup-field-${option.id}`}
             onPress={() => setLineupDisplay({ ...lineupDisplay, fieldAppearance: option.id })}
             style={[styles.fieldOption, {
               backgroundColor: selected ? colors.primarySoft : colors.background,
               borderColor: selected ? colors.primary : colors.border,
             }]}>
             <Text style={[styles.shapeLabel, { color: colors.foreground }]}>{option.label}</Text>
           </Pressable>;
         })}
       </View>
       <Text style={[styles.hint, { color: colors.mutedForeground }]}>Theme adds a translucent tint that follows your app theme. Grass restores the original field colors. Applies to lineup and tactics, including full screen.</Text>
       <Text style={[styles.label, styles.shapeHeading, { color: colors.foreground }]}>Player shape</Text>
       <View style={styles.shapeOptions}>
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
             style={[styles.shapeOption, {
                backgroundColor: selected ? colors.primarySoft : colors.background,
               borderColor: selected ? colors.primary : colors.border,
             }]}>
             <PlayerMarker shape={option.id} color={kit.outfield} number="7" size={27} />
             <Text style={[styles.shapeLabel, { color: colors.foreground }]}>{option.label}</Text>
           </Pressable>;
         })}
       </View>
      {OPTIONS.map((option) => <View key={option.key} style={styles.row}>
        <Text style={[styles.label, { color: colors.foreground }]}>{option.label}</Text>
        <Switch value={lineupDisplay[option.key]} onValueChange={(value) => setLineupDisplay({ ...lineupDisplay, [option.key]: value })}
          accessibilityLabel={`Show ${option.label.toLowerCase()}`} testID={`lineup-display-${option.key}`}
          trackColor={{ false: colors.border, true: colors.primary }} />
      </View>)}
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 15, padding: 12, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  shapeHeading: { marginTop: 4 },
  fieldOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  fieldOption: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  shapeOptions: { flexDirection: 'row', gap: 8 },
  shapeOption: { flex: 1, minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8 },
  shapeLabel: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46 },
  label: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
});
