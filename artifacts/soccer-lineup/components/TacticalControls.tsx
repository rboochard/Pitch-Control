import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { FORMATIONS } from '@/data/squad';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import type { TacticalSettings } from '@/data/tactics';

export function TacticalControls({ showFormation = true, model, onModelChange }: {
  showFormation?: boolean;
  model?: { formationId: string; tactics: TacticalSettings };
  onModelChange?: (model: { formationId: string; tactics: TacticalSettings }) => void;
}) {
  const colors = useColors();
  const squad = useSquad();
  const formation = model ? FORMATIONS.find((item) => item.id === model.formationId) ?? squad.formation : squad.formation;
  const tactics = model?.tactics ?? squad.tactics;
  const setFormation = (formationId: string) => model && onModelChange ? onModelChange({ ...model, formationId }) : squad.setFormation(formationId);
  const setTactics = (next: TacticalSettings) => model && onModelChange ? onModelChange({ ...model, tactics: next }) : squad.setTactics(next);
  const [open, setOpen] = useState(false);
  const active = [tactics.highPressing && 'High pressing', tactics.invertedFullbacks && 'Inverted backs'].filter(Boolean).join(' · ') || 'Balanced';
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} testID="tactical-controls-toggle" style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>Tactical model</Text>
        <Text style={[styles.copy, { color: colors.mutedForeground }]}>{formation.name} · {active}</Text>
      </View>
      <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
    </Pressable>
    {open && <View style={{ gap: 10, marginTop: 10 }}>
      {showFormation && <View style={styles.wrap}>{FORMATIONS.filter((item) => !item.legacy || item.id === formation.id).map((item) =>
        <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Evaluate ${item.name}`} aria-pressed={formation.id === item.id}
          onPress={() => setFormation(item.id)} testID={`model-formation-${item.id}`}
          style={[styles.chip, { backgroundColor: formation.id === item.id ? colors.primary : colors.secondary }]}>
          <Text style={[styles.chipText, { color: formation.id === item.id ? colors.primaryForeground : colors.foreground }]}>{item.name}</Text>
        </Pressable>)}</View>}
      <View style={styles.wrap}>{([
        ['highPressing', 'High pressing'], ['invertedFullbacks', 'Inverted fullbacks'],
      ] as const).map(([key, label]) => <Pressable key={key} accessibilityRole="checkbox" aria-checked={tactics[key]}
        accessibilityLabel={label} onPress={() => setTactics({ ...tactics, [key]: !tactics[key] })}
        testID={`tactic-${key}`} style={[styles.chip, { backgroundColor: tactics[key] ? colors.primary : colors.secondary }]}>
        <Text style={[styles.chipText, { color: tactics[key] ? colors.primaryForeground : colors.foreground }]}>{tactics[key] ? '✓ ' : ''}{label}</Text>
      </Pressable>)}</View>
      <Text style={[styles.copy, { color: colors.mutedForeground }]}>Pressing favors work rate, teamwork, decisions and technical execution over raw speed. Inverted full/wing backs prioritize midfield passing and control. {model ? 'Analysis only: these comparisons do not change your working or saved lineups. Set the tactical model in Lineup to use it for autofill and save it.' : 'These settings are part of this team’s working lineup; save or update a named lineup to keep them.'}</Text>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  card: { padding: 12, borderWidth: 1, borderRadius: 14, marginVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
  title: { fontSize: 15, fontWeight: '800' },
  copy: { fontSize: 11, lineHeight: 17, marginTop: 3 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 9, borderRadius: 9 },
  chipText: { fontSize: 11, fontWeight: '700' },
});
