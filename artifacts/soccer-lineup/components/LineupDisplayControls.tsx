import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import type { LineupDisplay } from '@/data/lineupDisplay';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';

const OPTIONS: { key: keyof LineupDisplay; label: string }[] = [
  { key: 'firstName', label: 'First name / nickname' },
  { key: 'lastName', label: 'Last name' },
  { key: 'number', label: 'Jersey number' },
  { key: 'position', label: 'Position' },
];
export function LineupDisplayControls({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const colors = useColors();
  const { lineupDisplay, setLineupDisplay } = useSquad();
  const [open, setOpen] = useState(initiallyOpen);
  const summary = OPTIONS.filter((option) => lineupDisplay[option.key]).map((option) =>
    option.key === 'firstName' ? 'Name' : option.label).join(' · ') || 'Jerseys only';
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
      <Text style={[styles.hint, { color: colors.mutedForeground }]}>Nickname replaces first name when set. These choices save on this device and apply to all three pitch views, across teams. Empty slots stay labeled so you can identify them.</Text>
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
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 46 },
  label: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
});
