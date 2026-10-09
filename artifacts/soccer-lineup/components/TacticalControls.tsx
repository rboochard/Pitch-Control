import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { Feather } from '@expo/vector-icons';
import { FormationSelector } from '@/components/FormationSelector';
import { FORMATIONS } from '@/data/squad';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { ATTACK_STYLES, DEFENSE_STYLES, type PhaseSettings } from '@/data/phases';
import type { TacticalSettings } from '@/data/tactics';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';

export function TacticalControls({ showFormation = true, initiallyOpen = false, model, onModelChange, onEdit }: {
  showFormation?: boolean;
  initiallyOpen?: boolean;
  model?: { formationId: string; tactics: TacticalSettings; phases?: PhaseSettings };
  onModelChange?: (model: { formationId: string; tactics: TacticalSettings; phases: PhaseSettings }) => void;
  onEdit?: (phase?: 'attack' | 'defense') => void;
}) {
  const colors = useColors();
  const squad = useSquad();
  const formation = model ? FORMATIONS.find((item) => item.id === model.formationId) ?? squad.formation : squad.formation;
  const tactics = model?.tactics ?? squad.tactics;
  const phases = model?.phases ?? squad.phases;
  const [open, setOpen] = useState(initiallyOpen);
  const setFormation = (formationId: string) => {
    if (model && onModelChange) onModelChange({ ...model, formationId, phases });
    else squad.setFormation(formationId);
  };
  const setTactics = (next: TacticalSettings) => {
    if (model && onModelChange) onModelChange({ ...model, tactics: next, phases });
    else squad.setTactics(next);
    onEdit?.();
  };
  const setPhases = (next: PhaseSettings, changedPhase: 'attack' | 'defense') => {
    const nextTactics = { ...tactics, highPressing: next.defense === 'high-press' };
    if (model && onModelChange) onModelChange({ ...model, tactics: nextTactics, phases: next });
    else squad.setPhases(next);
    onEdit?.(changedPhase);
  };
  const attackLabel = ATTACK_STYLES.find((item) => item.id === phases.attack)?.label ?? 'Balanced';
  const defenseLabel = DEFENSE_STYLES.find((item) => item.id === phases.defense)?.label ?? 'Mid block';
  const active = `${attackLabel} attack · ${defenseLabel}${tactics.invertedFullbacks ? ' · Inverted backs' : ''}`;
  return <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} testID="tactical-controls-toggle" style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>Tactical mode</Text>
        <Text style={[styles.copy, { color: colors.mutedForeground }]}>{formation.shape} · {active}</Text>
      </View>
      <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
    </Pressable>
    {open && <View style={styles.details}>
      {showFormation && <FormationSelector formationId={formation.id} onChange={setFormation} testPrefix="model-formation" />}
      <View style={[styles.group, { borderTopColor: colors.border }]}>
        <Text style={[styles.groupTitle, { color: colors.foreground }]}>In possession · attacking shape</Text>
        <View style={styles.wrap}>{ATTACK_STYLES.map((style) => {
          const selected = phases.attack === style.id;
          return <Pressable key={style.id} accessibilityRole="button"
            accessibilityState={{ selected }} aria-pressed={selected}
            accessibilityLabel={`Attacking style: ${style.label}`}
            onPress={() => setPhases({ ...phases, attack: style.id }, 'attack')}
            testID={`tactic-attack-${style.id}`} style={[
              styles.chip, { backgroundColor: selected ? colors.primary : colors.secondary, borderColor: selected ? colors.primary : colors.border },
            ]}>
            <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{style.label}</Text>
          </Pressable>;
        })}</View>
      </View>
      <View style={[styles.group, { borderTopColor: colors.border }]}>
        <Text style={[styles.groupTitle, { color: colors.foreground }]}>Out of possession · defensive shape</Text>
        <View style={styles.wrap}>{DEFENSE_STYLES.map((style) => {
          const selected = phases.defense === style.id;
          return <Pressable key={style.id} accessibilityRole="button"
            accessibilityState={{ selected }} aria-pressed={selected}
            accessibilityLabel={`Defensive style: ${style.label}`}
            onPress={() => setPhases({ ...phases, defense: style.id }, 'defense')}
            testID={`tactic-defense-${style.id}`} style={[
              styles.chip, { backgroundColor: selected ? colors.primary : colors.secondary, borderColor: selected ? colors.primary : colors.border },
            ]}>
            <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{style.label}</Text>
          </Pressable>;
        })}</View>
      </View>
      <Pressable accessibilityRole="checkbox" aria-checked={tactics.invertedFullbacks}
        accessibilityLabel="Inverted fullbacks" onPress={() => setTactics({ ...tactics, invertedFullbacks: !tactics.invertedFullbacks })}
        testID="tactic-invertedFullbacks" style={styles.principle}>
        <Feather name={tactics.invertedFullbacks ? 'check-square' : 'square'} size={18} color={tactics.invertedFullbacks ? colors.primary : colors.mutedForeground} />
        <Text style={[styles.chipText, { color: colors.foreground }]}>Inverted fullbacks</Text>
        <Text style={[styles.copy, { color: colors.mutedForeground }]}>Inside in attack</Text>
      </Pressable>
      <Text style={[styles.copy, { color: colors.mutedForeground }]}>
        Pressing raises work-rate and teamwork weights in player fit. Inverted fullbacks shift inside in the attacking shape and adjust role weights.{' '}
        {model
          ? 'Analysis only: these choices do not change the working lineup.'
          : 'Outside Edit mode, the pitch shows the attacking shape and these choices as information. Select Edit to assign players; save a named lineup to keep these settings.'}
      </Text>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  card: { padding: 12, borderWidth: 1, borderRadius: 14, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
  title: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  copy: { fontSize: TEXT_SIZE.small, lineHeight: 18, marginTop: 3 },
  details: { gap: 12, marginTop: 12 },
  group: { borderTopWidth: 1, paddingTop: 12, gap: 9 },
  groupTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 36, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 9, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  principle: { flexDirection: 'row', alignItems: 'center', minHeight: 38, gap: 7, marginTop: 2 },
});
