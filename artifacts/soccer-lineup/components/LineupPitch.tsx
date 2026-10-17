import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useSquad } from '@/store/SquadContext';
import { lineupPlayerName } from '@/data/lineupDisplay';
import { PlayerMarker } from './KitColors';
import { PitchMarkings, type PitchSize } from './PitchMarkings';
import type { FormationSlot, Player } from '@/data/squad';

function accessiblePlayerName(player: Player) {
  return (
    player.nickname ||
    [player.firstName, player.lastName].filter(Boolean).join(' ') ||
    'Player'
  );
}

export function LineupPitch({
  onSelectSlot,
  pitchSize,
  pitchActions,
}: {
  onSelectSlot: (slot: FormationSlot) => void;
  pitchSize?: PitchSize;
  pitchActions?: React.ReactNode;
}) {
  const colors = usePitchColors();
  const { formation, keeperAtTop, assignments, players, displayKit, lineupDisplay } = useSquad();
  const fieldRows = keeperAtTop ? formation.rows : [...formation.rows].reverse();

  return (
    <View
      style={[
        styles.pitch,
        { backgroundColor: colors.pitch, borderColor: colors.pitchLine },
        pitchSize ? { ...pitchSize, alignSelf: 'center' } : null,
      ]}
      testID="lineup-pitch"
    >
      <PitchMarkings color={colors.pitchLine} testID="lineup-pitch-markings" />
      {fieldRows.map((formationRow, rowIndex) => (
        <View key={`${formation.id}-${formationRow.label}`} style={styles.fieldRow}>
          <View style={styles.fieldSlots}>
            {(keeperAtTop ? [...formationRow.slots].reverse() : formationRow.slots).map((slot) => {
              const player = players.find((candidate) => candidate.id === assignments[slot.id]);
              const name = player ? lineupPlayerName(player, lineupDisplay) : 'Add player';
              return (
                <Pressable
                  key={slot.id}
                  accessibilityRole="button"
                  accessibilityLabel={
                    player
                      ? `${slot.code}, ${accessiblePlayerName(player)}, number ${player.jerseyNumber || 'not set'}`
                      : `Choose a player for ${slot.code}`
                  }
                  onPress={() => onSelectSlot(slot)}
                  style={({ pressed }) => [
                    styles.fieldSlot,
                    {
                      opacity: pressed ? 0.78 : 1,
                      transform: [{ scale: pressed ? 0.96 : 1 }],
                    },
                  ]}
                  testID={`lineup-slot-${slot.id}`}
                >
                  {player ? (
                    <PlayerMarker
                      shape={lineupDisplay.markerShape}
                      color={slot.code === 'GK' ? displayKit.keeper : displayKit.outfield}
                      number={lineupDisplay.number ? player.jerseyNumber : ''}
                      size={38}
                    />
                  ) : (
                    <View style={styles.emptySlotMarker}>
                      <Feather name="plus" size={14} color={colors.pitchText} />
                    </View>
                  )}
                  {!!name && (
                    <Text numberOfLines={1} style={[styles.fieldPlayerName, { color: colors.pitchText }]}>
                      {name}
                    </Text>
                  )}
                  {(lineupDisplay.position || !player) && (
                    <Text style={[styles.fieldPosition, { color: colors.pitchLine }]}>
                      {slot.code}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
          {rowIndex < fieldRows.length - 1 ? <View style={styles.rowSpace} /> : null}
        </View>
      ))}
      {pitchActions ? <View style={styles.pitchActions}>{pitchActions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pitch: {
    width: '100%',
    aspectRatio: 68 / 105,
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 18,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  pitchActions: {
    position: 'absolute',
    top: 6,
    left: 7,
    right: 7,
    zIndex: 10,
    elevation: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldRow: { flex: 1, zIndex: 1 },
  fieldSlots: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  rowSpace: { height: 1 },
  fieldSlot: {
    flex: 1,
    maxWidth: 68,
    minWidth: 43,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptySlotMarker: {
    width: 31,
    height: 31,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.42)',
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldPlayerName: { maxWidth: '100%', fontSize: 10, fontWeight: '600', marginTop: 4 },
  fieldPosition: { fontSize: 10, fontWeight: '600', marginTop: 1 },
});
