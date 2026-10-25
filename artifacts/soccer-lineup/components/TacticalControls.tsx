import React, { useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { Feather } from '@expo/vector-icons';
import { FormationSelector } from '@/components/FormationSelector';
import { SubsectionHeader } from '@/components/SubsectionHeader';
import { FORMATIONS } from '@/data/squad';
import { useSquad } from '@/store/SquadContext';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { ATTACK_SHAPES, TRANSITION_STYLES, DEFENSE_STYLES, type PhaseSettings } from '@/data/phases';
import type { TacticalSettings } from '@/data/tactics';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';

export function TacticalControls({ showFormation = true, initiallyOpen = false, embedded = false, model, onModelChange, onEdit }: {
  showFormation?: boolean;
  initiallyOpen?: boolean;
  embedded?: boolean;
  model?: { formationId: string; tactics: TacticalSettings; phases?: PhaseSettings };
  onModelChange?: (model: { formationId: string; tactics: TacticalSettings; phases: PhaseSettings }) => void;
  onEdit?: (phase?: 'attack' | 'defense') => void;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const squad = useSquad();
  const formation = model ? FORMATIONS.find((item) => item.id === model.formationId) ?? squad.formation : squad.formation;
  const tactics = model?.tactics ?? squad.tactics;
  const phases = model?.phases ?? squad.phases;
  const [open, setOpen] = useState(initiallyOpen);
  const [sections, setSections] = useState({ attackShape: false, transition: false, defense: false });
  const [help, setHelp] = useState<'attackShape' | 'transition' | 'defense' | null>(null);
  const setFormation = (formationId: string) => {
    if (model && onModelChange) onModelChange({ ...model, formationId, phases });
    else squad.setFormation(formationId);
  };
  const setPhases = (next: PhaseSettings, changedPhase: 'attack' | 'defense') => {
    const nextTactics = { ...tactics, highPressing: next.defense === 'high-press' };
    if (model && onModelChange) onModelChange({ ...model, tactics: nextTactics, phases: next });
    else squad.setPhases(next);
    onEdit?.(changedPhase);
  };
  const attackLabel = ATTACK_SHAPES.find((item) => item.id === phases.attackShape)?.label ?? 'Balanced';
  const transitionLabel = TRANSITION_STYLES.find((item) => item.id === phases.transition)?.label ?? 'Keep shape';
  const defenseLabel = DEFENSE_STYLES.find((item) => item.id === phases.defense)?.label ?? 'Mid block';
  const active = `${attackLabel} · ${transitionLabel} · ${defenseLabel}`;
  if (embedded) {
    const groups = [
      { id: 'attackShape', title: 'Attacking shape', summary: attackLabel,
        help: 'Choose how narrow or wide the team should be in its attacking reference shape. This changes the guide, not the players assigned to the lineup.',
        choices: ATTACK_SHAPES.map((style) => ({
          id: `tactic-attack-shape-${style.id}`, label: style.label, selected: phases.attackShape === style.id,
          select: () => setPhases({ ...phases, attackShape: style.id }, 'attack'),
        })) },
      { id: 'transition', title: 'Transition', summary: transitionLabel,
        help: 'Choose whether the attacking guide keeps its shape or shows forward runners, advancing support, and defenders held back for a quick counter.',
        choices: TRANSITION_STYLES.map((style) => ({
          id: `tactic-transition-${style.id}`, label: style.label, selected: phases.transition === style.id,
          select: () => setPhases({ ...phases, transition: style.id }, 'attack'),
        })) },
      { id: 'defense', title: 'Defense', summary: defenseLabel,
        help: 'Choose the team’s defensive block. It changes the defensive reference and role guidance, not the players assigned to the working lineup. High press also affects suitability analysis.',
        choices: DEFENSE_STYLES.map((style) => ({
          id: `tactic-defense-${style.id}`, label: style.label, selected: phases.defense === style.id,
          select: () => setPhases({ ...phases, defense: style.id }, 'defense'),
        })) },
    ] as const;
    const activeHelp = groups.find((group) => group.id === help);
    return <View style={[compactCardStyle([styles.card, styles.embeddedCard]), { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.menuSections}>
        {groups.map((group) => <React.Fragment key={group.id}>
          <View style={[styles.disclosureRow, { backgroundColor: colors.secondary, borderColor: colors.primarySoft }]}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: sections[group.id] }}
              aria-expanded={sections[group.id]} testID={`lineup-adjust-section-${group.id}`}
              onPress={() => setSections({ ...sections, [group.id]: !sections[group.id] })}
              style={styles.disclosure}>
              <Text style={[styles.disclosureLabel, { color: colors.foreground }]}>{group.title}</Text>
              <Text numberOfLines={1} style={[styles.disclosureSummary, { color: colors.mutedForeground }]}>{group.summary}</Text>
              <Feather name={sections[group.id] ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`Help with ${group.title.toLowerCase()}`}
              testID={`lineup-adjust-help-${group.id}`} onPress={() => setHelp(group.id)}
              hitSlop={6} style={styles.helpButton}>
              <Feather name="info" size={17} color={colors.mutedForeground} />
            </Pressable>
          </View>
          {sections[group.id] && <View style={styles.menuChoices}>{group.choices.map((choice) => {
            const palette = submenuChoicePalette(colors, choice.selected);
            return (
              <Pressable key={choice.id} accessibilityRole="button" accessibilityState={{ selected: choice.selected }}
                aria-pressed={choice.selected} testID={choice.id} onPress={choice.select}
                style={[styles.menuChip, {
                  backgroundColor: palette.backgroundColor,
                  borderColor: palette.borderColor,
                }]}>
                <Text style={[styles.menuChipText, { color: palette.textColor }]}>{choice.label}</Text>
              </Pressable>
            );
          })}</View>}
        </React.Fragment>)}
      </View>
      <Modal visible={help !== null} transparent animationType="fade" onRequestClose={() => setHelp(null)}>
        <View style={styles.helpOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss help" onPress={() => setHelp(null)}
            testID="lineup-adjust-help-backdrop"
            style={[StyleSheet.absoluteFill, { backgroundColor: colors.background, opacity: 0.8 }]} />
          <View accessibilityViewIsModal style={[styles.helpCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.helpHeader}>
              <Text style={[styles.title, { color: colors.foreground }]}>{activeHelp ? titleCaseHeader(activeHelp.title) : ''}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close help" testID="lineup-adjust-help-close"
                onPress={() => setHelp(null)} hitSlop={8} style={styles.helpButton}>
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <Text style={[styles.helpText, { color: colors.foreground }]}>{activeHelp?.help}</Text>
          </View>
        </View>
      </Modal>
    </View>;
  }
  return <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
    <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} testID="tactical-controls-toggle" style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Tactical mode')}</Text>
        <Text style={[styles.copy, { color: colors.mutedForeground }]}>{formation.shape} · {active}</Text>
      </View>
      <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
    </Pressable>
    {open && <View style={styles.details}>
      {showFormation && <FormationSelector formationId={formation.id} onChange={setFormation} testPrefix="model-formation" />}
      <View style={[styles.group, { borderTopColor: colors.border }]}>
        <SubsectionHeader title="Attacking shape" testID="lineup-tactic-attack-shape-heading" />
        <View style={styles.wrap}>{ATTACK_SHAPES.map((style) => {
          const selected = phases.attackShape === style.id;
          const palette = submenuChoicePalette(colors, selected);
          return <Pressable key={style.id} accessibilityRole="button"
            accessibilityState={{ selected }} aria-pressed={selected}
            accessibilityLabel={`Attacking shape: ${style.label}`}
            onPress={() => setPhases({ ...phases, attackShape: style.id }, 'attack')}
            testID={`tactic-attack-shape-${style.id}`} style={[
              styles.chip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}>
            <Text style={[styles.chipText, { color: palette.textColor }]}>{style.label}</Text>
          </Pressable>;
        })}</View>
      </View>
      <View style={[styles.group, { borderTopColor: colors.border }]}>
        <SubsectionHeader title="Transition" testID="lineup-tactic-transition-heading" />
        <View style={styles.wrap}>{TRANSITION_STYLES.map((style) => {
          const selected = phases.transition === style.id;
          const palette = submenuChoicePalette(colors, selected);
          return <Pressable key={style.id} accessibilityRole="button"
            accessibilityState={{ selected }} aria-pressed={selected}
            accessibilityLabel={`Transition: ${style.label}`}
            onPress={() => setPhases({ ...phases, transition: style.id }, 'attack')}
            testID={`tactic-transition-${style.id}`} style={[
              styles.chip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}>
            <Text style={[styles.chipText, { color: palette.textColor }]}>{style.label}</Text>
          </Pressable>;
        })}</View>
      </View>
      <View style={[styles.group, { borderTopColor: colors.border }]}>
        <SubsectionHeader title="Defensive block" testID="lineup-tactic-defense-heading" />
        <View style={styles.wrap}>{DEFENSE_STYLES.map((style) => {
          const selected = phases.defense === style.id;
          const palette = submenuChoicePalette(colors, selected);
          return <Pressable key={style.id} accessibilityRole="button"
            accessibilityState={{ selected }} aria-pressed={selected}
            accessibilityLabel={`Defensive style: ${style.label}`}
            onPress={() => setPhases({ ...phases, defense: style.id }, 'defense')}
            testID={`tactic-defense-${style.id}`} style={[
              styles.chip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}>
            <Text style={[styles.chipText, { color: palette.textColor }]}>{style.label}</Text>
          </Pressable>;
        })}</View>
      </View>
      <Text style={[styles.copy, { color: colors.mutedForeground }]}>
        Shape and transition choices update the attacking guide; the defensive block updates the defensive guide. They do not change player assignments. High press also affects suitability analysis. Set fullback foot preference in Team Settings → Auto-Fill.{' '}
        {model
          ? 'This analysis does not change the working lineup.'
          : 'Select Edit to change player assignments; save a named lineup to keep the current formation and assignments.'}
      </Text>
    </View>}
  </View>;
}
const styles = StyleSheet.create({
  embeddedCard: { marginBottom: 0 },
  menuSections: { marginTop: 9, gap: 6 },
  disclosureRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, paddingVertical: 4, minHeight: 42 },
  disclosure: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  disclosureLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  disclosureSummary: { flex: 1, textAlign: 'right', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  menuChoices: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, paddingVertical: 2 },
  menuChip: { minHeight: 38, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 9, borderWidth: 1, justifyContent: 'center' },
  menuChipText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  helpButton: { padding: 6, alignItems: 'center', justifyContent: 'center' },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  helpCard: { width: '100%', maxWidth: 340, padding: 16, borderWidth: 1, borderRadius: 12 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22, marginTop: 8 },
  card: { padding: 12, borderWidth: 1, borderRadius: 14, marginBottom: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40 },
  title: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  copy: { fontSize: TEXT_SIZE.small, lineHeight: 18, marginTop: 3 },
  details: { gap: 12, marginTop: 12 },
  group: { borderTopWidth: 1, paddingTop: 12, gap: 9 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { minHeight: 38, paddingHorizontal: 11, paddingVertical: 5, borderRadius: 9, borderWidth: 1, justifyContent: 'center' },
  chipText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
