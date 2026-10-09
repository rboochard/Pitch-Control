import React, { useState } from 'react';
import { Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';
import { getPhasePositions, type PlayPhase, type PhasePosition } from '@/data/phases';
import { PlayerMarker } from './KitColors';
import { positionLabel } from '@/data/recommendations';
import { lineupPlayerName } from '@/data/lineupDisplay';
import { formationDisplayName } from '@/data/squad';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { PITCH_ASPECT_RATIO, PitchMarkings, type PitchSize } from './PitchMarkings';

export function PhaseBoard({
  phase,
  onPhaseChange,
  compact = false,
  pitchSize,
}: {
  phase: PlayPhase;
  onPhaseChange: (phase: PlayPhase) => void;
  compact?: boolean;
  pitchSize?: PitchSize;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { formation, phases, tactics, keeperAtTop, assignments, players, kit, lineupDisplay } = useSquad();
  const [detail, setDetail] = useState<PhasePosition | null>(null);
  const positions = getPhasePositions(formation, phase, phases, tactics, keeperAtTop);
  const phaseStyle = phase === 'attack'
    ? phases.attack === 'wide' ? 'Wide' : phases.attack === 'counter' ? 'Quick counter' : 'Balanced'
    : phases.defense === 'mid-block' ? 'Mid block' : phases.defense === 'low-block' ? 'Low block' : 'High press';
  const name = (item: PhasePosition) => {
    const player = players.find((player) => player.id === assignments[item.slot.id]);
    return player ? player.nickname || player.firstName || 'Player' : positionLabel(item.slot.code);
  };
  return <View>
    <View
      accessibilityRole="tablist"
      style={[styles.options, { backgroundColor: colors.secondary, borderColor: colors.border }]}
    >
      {([
        { id: 'attack' as const, label: 'Offense' },
        { id: 'defense' as const, label: 'Defense' },
      ]).map((item) => <Pressable key={item.id} accessibilityRole="button"
        accessibilityLabel={`Show ${item.id === 'attack' ? 'offensive' : 'defensive'} positioning`}
        aria-pressed={phase === item.id}
        accessibilityState={{ selected: phase === item.id }}
        testID={`tactical-preview-${item.id}`}
        onPress={() => onPhaseChange(item.id)}
        style={[styles.option, { backgroundColor: phase === item.id ? colors.primary : 'transparent' }]}>
        <Text style={[styles.optionText, { color: phase === item.id ? colors.primaryForeground : colors.foreground }]}>{item.label}</Text>
      </Pressable>)}
    </View>
    <Text style={[styles.copy, { color: colors.mutedForeground }]}>
      {phase === 'attack' ? 'With the ball' : 'Without the ball'} · {phaseStyle} · {formationDisplayName(formation.id)}. Tap a player marker for their positioning guide.
    </Text>
    <View style={[styles.pitch, { backgroundColor: colors.pitch, borderColor: colors.pitchLine }]} testID={`phase-pitch-${phase}`}>
      <View pointerEvents="none" style={[styles.boundary, { borderColor: colors.pitchLine }]} />
      <View pointerEvents="none" style={[styles.halfway, { backgroundColor: colors.pitchLine }]} />
      <View pointerEvents="none" style={[styles.circle, { borderColor: colors.pitchLine }]} />
      <View pointerEvents="none" style={[styles.box, { borderColor: colors.pitchLine, top: 0 }]} />
      <View pointerEvents="none" style={[styles.box, { borderColor: colors.pitchLine, bottom: 0 }]} />
      <Text style={[styles.direction, { color: colors.pitchText, top: keeperAtTop ? undefined : 8, bottom: keeperAtTop ? 8 : undefined }]}>{keeperAtTop ? '↓' : '↑'} ATTACKING GOAL</Text>
      {positions.map((item) => {
        const player = players.find((player) => player.id === assignments[item.slot.id]);
        const label = player ? lineupPlayerName(player, lineupDisplay) : positionLabel(item.slot.code);
        return <Pressable key={item.slot.id} accessibilityRole="button" accessibilityLabel={`${name(item)}, ${item.slot.code}, ${phase === 'attack' ? 'attacking' : 'defending'} positioning`}
          onPress={() => setDetail(item)} testID={`phase-player-${item.slot.id}`}
          style={[styles.player, { left: `${item.x}%`, top: `${item.y}%` }]}>
          <PlayerMarker shape={lineupDisplay.markerShape} color={item.slot.code === 'GK' ? kit.keeper : kit.outfield}
            number={lineupDisplay.number ? player?.jerseyNumber : ''} size={34} />
          {!!label && <Text numberOfLines={1} style={[styles.name, { color: colors.pitchText }]}>{label}</Text>}
          {(lineupDisplay.position || !player) && <Text style={[styles.role, { color: colors.pitchText }]}>{item.slot.code}</Text>}
        </Pressable>;
      })}
    </View>
    <Text style={[styles.copy, { color: colors.mutedForeground }]}>Reference zones—not live tracking or fixed instructions for every match. Shift with the ball and teammates. Wide/counter options change this guide; High press also updates tactical scoring. Save or update a named lineup to keep its phase styles.</Text>
    {detail && <Modal visible animationType="slide" onRequestClose={() => setDetail(null)}>
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 24 : insets.top }}>
        <View style={styles.modalHeader}>
          <Text style={[styles.heading, { flex: 1, color: colors.foreground }]}>Player positioning</Text>
          <Pressable onPress={() => setDetail(null)} accessibilityRole="button" accessibilityLabel="Close positioning guide" testID="phase-detail-close" style={{ padding: 12 }}>
            <Feather name="x" size={24} color={colors.foreground} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: insets.bottom + 40 }} testID="phase-player-guide">
          <PlayerMarker shape={lineupDisplay.markerShape} color={detail.slot.code === 'GK' ? kit.keeper : kit.outfield}
            number={players.find((player) => player.id === assignments[detail.slot.id])?.jerseyNumber || detail.slot.code} size={72} />
          <Text style={[styles.heading, { color: colors.foreground, marginTop: 14 }]}>{name(detail)}</Text>
          <Text style={[styles.copy, { color: colors.primary }]}>{detail.slot.code} · {positionLabel(detail.slot.code)}</Text>
          <Text style={[styles.copy, { color: colors.mutedForeground }]}>{formationDisplayName(formation.id)} · {phase === 'attack' ? 'With the ball' : 'Without the ball'} · {phases[phase]}</Text>
          <Text style={[styles.instructions, { color: colors.foreground }]}>{detail.instruction}</Text>
          {tactics.invertedFullbacks && phase === 'defense' && ['LB', 'RB', 'LWB', 'RWB'].includes(detail.slot.code) &&
            <Text style={[styles.instructions, { color: colors.foreground }]}>After inverting in possession, recover to your flank when the team sets its defensive block.</Text>}
          <Text style={[styles.copy, { color: colors.mutedForeground }]}>A coaching reference for sharing with players. Adapt to the ball, opposition and coach’s instructions.</Text>
        </ScrollView>
      </View>
    </Modal>}
  </View>;
}
const styles = StyleSheet.create({
  options: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, borderWidth: 1, marginTop: 8 },
  option: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  optionText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  copy: { fontSize: TEXT_SIZE.small, lineHeight: 18, marginVertical: 8 },
  pitch: { height: 540, borderWidth: 1, borderRadius: 18, position: 'relative', overflow: 'hidden', marginTop: 6 },
  boundary: { position: 'absolute', top: 8, left: 8, right: 8, bottom: 8, borderWidth: 1, borderRadius: 10, opacity: 0.5 },
  halfway: { position: 'absolute', height: 1, left: 8, right: 8, top: '50%', opacity: 0.5 },
  circle: { position: 'absolute', width: 94, height: 94, left: '50%', top: '50%', marginLeft: -47, marginTop: -47, borderWidth: 1, borderRadius: 47, opacity: 0.5 },
  box: { position: 'absolute', width: '44%', height: 65, left: '28%', borderWidth: 1, opacity: 0.5 },
  player: { position: 'absolute', width: 68, marginLeft: -34, marginTop: -27, alignItems: 'center', minHeight: 54 },
  name: { fontSize: 10, fontWeight: '800', lineHeight: 13, maxWidth: 52 },
  role: { fontSize: 9, fontWeight: '600', lineHeight: 12 },
  direction: { position: 'absolute', alignSelf: 'center', fontSize: 8, fontWeight: '800', opacity: 0.7 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  heading: { fontSize: TEXT_SIZE.page - 4, fontWeight: TEXT_WEIGHT.heavy },
  instructions: { fontSize: TEXT_SIZE.body, lineHeight: 23, marginVertical: 18 },
});
