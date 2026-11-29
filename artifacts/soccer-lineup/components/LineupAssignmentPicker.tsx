import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { DisclosureContent } from '@/components/DisclosureContent';
import { selectableCardPalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { PitchMarkings, PITCH_ASPECT_RATIO } from '@/components/PitchMarkings';
import { PlayerMarker } from '@/components/KitColors';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useSquad } from '@/store/SquadContext';
import { lineupPlayerName } from '@/data/lineupDisplay';
import { getFormationSlotCoordinates, toPitchScreenPoint } from '@/data/formationLayout';
import type { FormationSlot, Player } from '@/data/squad';
import { TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';

export function LineupAssignmentPicker({
  slot,
  rosterPlayers,
  eligiblePlayers,
  assignments,
  slots,
  onClose,
  onChoose,
}: {
  slot: FormationSlot | null;
  rosterPlayers: Player[];
  eligiblePlayers: Player[];
  assignments: Record<string, string | null>;
  slots: FormationSlot[];
  onClose: () => void;
  onChoose: (playerId: string | null) => void;
}) {
  const colors = usePitchColors();
  const insets = useSafeAreaInsets();
  const { formation, displayKit, lineupDisplay, keeperAtTop } = useSquad();
  const [benchExpanded, setBenchExpanded] = useState(true);

  const eligibleIds = useMemo(() => new Set(eligiblePlayers.map((player) => player.id)), [eligiblePlayers]);
  const assignedIds = useMemo(() => new Set(Object.values(assignments).filter((id): id is string => !!id)), [assignments]);
  const benchPlayers = eligiblePlayers.filter((player) => !assignedIds.has(player.id));
  const fieldPlayersById = useMemo(
    () => new Map(rosterPlayers.map((player) => [player.id, player])),
    [rosterPlayers],
  );
  const currentPlayerId = slot ? assignments[slot.id] : null;
  const currentPlayer = currentPlayerId ? fieldPlayersById.get(currentPlayerId) : null;
  const slotName = slot ? slot.displayName || slot.code : 'Position';
  const visibleRows = keeperAtTop ? formation.rows : [...formation.rows].reverse();
  const slotCoordinates = useMemo(() => new Map(
    getFormationSlotCoordinates(formation).map((coordinate) => [coordinate.slot.id, coordinate]),
  ), [formation]);

  const choose = (player: Player) => {
    if (!slot || !eligibleIds.has(player.id) || player.id === currentPlayerId) return;
    onChoose(player.id);
  };

  function renderEmptySlot(slotToRender: FormationSlot, absolute = false) {
    const coordinate = slotCoordinates.get(slotToRender.id);
    const point = coordinate ? toPitchScreenPoint(coordinate, keeperAtTop) : null;
    return (
      <View
        key={slotToRender.id}
        style={[
          styles.player,
          absolute && point ? {
            position: 'absolute',
            left: `${point.left}%`,
            top: `${point.top}%`,
            width: 82,
            marginLeft: -41,
            marginTop: -26,
          } : null,
        ]}
      >
        <View style={[styles.emptyMarker, { borderColor: colors.pitchLine, backgroundColor: 'rgba(255,255,255,0.08)' }]}>
          <Feather name="plus" size={14} color={colors.pitchText} />
        </View>
        <Text numberOfLines={1} style={[styles.fieldPlayerName, { color: colors.pitchText }]}>
          {slotToRender.displayName || slotToRender.code}
        </Text>
      </View>
    );
  }

  function renderFieldPlayer(slotToRender: FormationSlot, absolute = false) {
    const playerId = assignments[slotToRender.id];
    const player = playerId ? fieldPlayersById.get(playerId) : null;
    if (!player) return renderEmptySlot(slotToRender, absolute);

    const isCurrent = slotToRender.id === slot?.id;
    const canChoose = eligibleIds.has(player.id) && !isCurrent;
    const coordinate = slotCoordinates.get(slotToRender.id);
    const point = coordinate ? toPitchScreenPoint(coordinate, keeperAtTop) : null;
    const name = lineupPlayerName(player, lineupDisplay) || player.nickname || player.firstName || 'Player';
    return (
      <Pressable
        key={slotToRender.id}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${slotToRender.displayName || slotToRender.code}${isCurrent ? ', current player' : canChoose ? ', choose to swap' : ', not eligible for this position'}`}
        accessibilityState={{ selected: isCurrent, disabled: !canChoose }}
        disabled={!canChoose}
        onPress={() => choose(player)}
        style={({ pressed }) => [
          styles.player,
          absolute && point ? {
            position: 'absolute',
            left: `${point.left}%`,
            top: `${point.top}%`,
            width: 82,
            marginLeft: -41,
            marginTop: -28,
            zIndex: 2,
          } : null,
          { opacity: !eligibleIds.has(player.id) ? 0.42 : pressed ? 0.72 : 1 },
        ]}
        testID={`lineup-replacement-field-${player.id}`}
      >
        <View style={[
          styles.markerWrap,
          isCurrent ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null,
        ]}>
          <PlayerMarker
            shape={lineupDisplay.markerShape}
            color={slotToRender.code === 'GK' ? displayKit.keeper : displayKit.outfield}
            number={lineupDisplay.number ? player.jerseyNumber : ''}
            size={38}
          />
          {isCurrent ? (
            <View style={[styles.currentBadge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.currentBadgeText, { color: colors.primaryForeground }]}>NOW</Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} style={[styles.fieldPlayerName, { color: colors.pitchText }]}>
          {name} · {slotToRender.displayName || slotToRender.code}
        </Text>
      </Pressable>
    );
  }

  function renderBenchPlayer(player: Player) {
    const palette = selectableCardPalette(colors, false);
    return (
      <Pressable
        key={player.id}
        accessibilityRole="button"
        accessibilityLabel={`Replace ${slotName} with ${player.nickname || player.firstName || 'player'}${player.goalkeeper ? ', goalkeeper' : ''}`}
        onPress={() => choose(player)}
        style={({ pressed }) => [styles.benchPlayer, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor, opacity: pressed ? 0.72 : 1 }]}
        testID={`lineup-replacement-bench-${player.id}`}
      >
        <PlayerMarker
          shape={lineupDisplay.markerShape}
          color={player.goalkeeper ? displayKit.keeper : displayKit.outfield}
          number={lineupDisplay.number ? player.jerseyNumber : ''}
          size={38}
        />
        <Text numberOfLines={1} style={[styles.benchPlayerName, { color: colors.foreground }]}>
          {lineupPlayerName(player, lineupDisplay) || player.nickname || player.firstName || 'Player'}
        </Text>
        {player.goalkeeper ? <Text style={[styles.benchPlayerMeta, { color: colors.mutedForeground }]}>GK</Text> : null}
      </Pressable>
    );
  }

  return (
    <Modal visible={slot !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={[
        styles.overlay,
        {
          paddingTop: Math.max(insets.top, 12),
          paddingBottom: Math.max(insets.bottom, 12),
        },
      ]}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close player picker" onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>LINEUP EDIT</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader(`Replace ${slotName}`)}</Text>
              <Text style={[styles.subtitle, { color: colors.mutedForeground }]} numberOfLines={2}>
                {currentPlayer
                  ? `Current: ${lineupPlayerName(currentPlayer, lineupDisplay) || currentPlayer.nickname || currentPlayer.firstName}. Tap a field player to swap, or choose from the bench.`
                  : 'Tap a field player to move them here, or choose a player from the bench.'}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close player picker" onPress={onClose} style={styles.closeButton}>
              <Feather name="x" size={20} color={colors.foreground} />
            </Pressable>
          </View>

          {currentPlayer ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Clear ${slotName}`}
              onPress={() => onChoose(null)}
              style={[styles.clearButton, { backgroundColor: colors.secondary }]}
              testID="lineup-replacement-clear"
            >
              <Feather name="user-x" size={15} color={colors.secondaryForeground} />
              <Text style={[styles.clearText, { color: colors.secondaryForeground }]}>Clear {slotName}</Text>
            </Pressable>
          ) : null}

          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={[styles.benchSection, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: benchExpanded }}
                accessibilityLabel={`Bench, ${benchPlayers.length} available players`}
                onPress={() => setBenchExpanded((expanded) => !expanded)}
                style={[
                  styles.benchHeader,
                  {
                    backgroundColor: submenuTogglePalette(colors, benchExpanded).backgroundColor,
                    borderColor: submenuTogglePalette(colors, benchExpanded).borderColor,
                    borderWidth: 1,
                    borderRadius: 8,
                  },
                ]}
                testID="lineup-replacement-bench-toggle"
              >
                <Text style={[styles.benchTitle, { color: submenuTogglePalette(colors, benchExpanded).textColor }]}>
                  Bench · {benchPlayers.length}
                </Text>
                <DisclosureChevron expanded={benchExpanded} size={16} color={submenuTogglePalette(colors, benchExpanded).chevronColor} />
              </Pressable>
              <DisclosureContent expanded={benchExpanded}>
                {benchPlayers.length ? (
                  <View style={styles.benchPlayers}>{benchPlayers.map(renderBenchPlayer)}</View>
                ) : (
                  <Text style={[styles.emptyBench, { color: colors.mutedForeground }]}>
                    {slot?.code === 'GK' ? 'No eligible goalkeepers are available on the bench.' : 'No players are available on the bench.'}
                  </Text>
                )}
              </DisclosureContent>
            </View>

            <View style={[
              styles.formationPitch,
              formation.custom ? styles.customFormationPitch : null,
              { backgroundColor: colors.pitch, borderColor: colors.pitchLine },
            ]}>
              {formation.custom ? (
                <>
                  <PitchMarkings color={colors.pitchLine} testID="lineup-replacement-pitch-markings" />
                  {formation.rows.flatMap((row) => row.slots.map((formationSlot) => renderFieldPlayer(formationSlot, true)))}
                </>
              ) : visibleRows.map((row) => {
                const rowSlots = keeperAtTop ? [...row.slots].reverse() : row.slots;
                return (
                  <View key={row.label} style={styles.formationLine}>
                    <View style={styles.formationLinePlayers}>
                      {rowSlots.map((formationSlot) => renderFieldPlayer(formationSlot))}
                    </View>
                  </View>
                );
              })}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, backgroundColor: MODAL_SCRIM_COLOR },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '90%', borderRadius: 20, borderWidth: 1, paddingTop: 12, paddingHorizontal: 13, paddingBottom: 10 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 8 },
  headerCopy: { flex: 1, gap: 2 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1 },
  title: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  subtitle: { fontSize: TEXT_SIZE.small, lineHeight: 16, marginTop: 2 },
  closeButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  clearButton: { minHeight: 34, flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 10, borderRadius: 9, marginBottom: 7 },
  clearText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  scrollContent: { gap: 7, paddingBottom: 2 },
  formationPitch: { borderWidth: 1, borderRadius: 14, overflow: 'hidden', paddingHorizontal: 3, paddingVertical: 1 },
  customFormationPitch: { aspectRatio: PITCH_ASPECT_RATIO, position: 'relative', paddingHorizontal: 0, paddingVertical: 0 },
  formationLine: { minHeight: 58, justifyContent: 'center' },
  formationLinePlayers: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center' },
  player: { flex: 1, minWidth: 48, maxWidth: 88, minHeight: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  markerWrap: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  currentBadge: { position: 'absolute', right: -9, top: -3, borderRadius: 6, paddingHorizontal: 3, paddingVertical: 1 },
  currentBadgeText: { fontSize: 7, fontWeight: TEXT_WEIGHT.heavy },
  emptyMarker: { width: 31, height: 31, borderWidth: 1, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  fieldPlayerName: { maxWidth: '100%', fontSize: 9, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center', marginTop: 1 },
  benchSection: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 },
  benchHeader: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 3 },
  benchTitle: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  benchPlayers: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 6, paddingVertical: 3 },
  benchPlayer: { width: '31.5%', minHeight: 62, alignItems: 'center', justifyContent: 'center', gap: 1, borderWidth: 1, borderRadius: 9, paddingHorizontal: 3, paddingVertical: 3 },
  benchPlayerName: { maxWidth: '100%', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  benchPlayerMeta: { fontSize: 8, fontWeight: TEXT_WEIGHT.semibold },
  emptyBench: { fontSize: TEXT_SIZE.small, paddingHorizontal: 4, paddingBottom: 5 },
});
