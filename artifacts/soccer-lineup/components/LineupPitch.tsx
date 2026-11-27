import { Feather } from '@expo/vector-icons';
import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useSquad } from '@/store/SquadContext';
import { lineupPlayerName } from '@/data/lineupDisplay';
import { PlayerMarker } from './KitColors';
import { PitchMarkings, type PitchSize } from './PitchMarkings';
import { getFormationSlotCoordinates, toPitchScreenPoint } from '@/data/formationLayout';
import type { Formation, FormationSlot, Player } from '@/data/squad';

function accessiblePlayerName(player: Player) {
  return (
    player.nickname ||
    [player.firstName, player.lastName].filter(Boolean).join(' ') ||
    'Player'
  );
}

export function LineupPitch({
  onSelectSlot,
  landscape = false,
  pitchSize,
  onPitchLayout,
  pitchActions,
  previewFormation,
  previewAssignments,
}: {
  onSelectSlot: (slot: FormationSlot) => void;
  landscape?: boolean;
  pitchSize?: PitchSize;
  onPitchLayout?: (top: number) => void;
  pitchActions?: React.ReactNode;
  previewFormation?: Formation;
  previewAssignments?: Record<string, string | null>;
}) {
  const colors = usePitchColors();
  const squad = useSquad();
  const pitchRef = useRef<View>(null);
  const formation = previewFormation ?? squad.formation;
  const assignments = previewAssignments ?? squad.assignments;
  const { keeperAtTop, players, displayKit, lineupDisplay } = squad;
  const formationPositions = getFormationSlotCoordinates(formation);
  const renderSlot = (slot: FormationSlot, longitudinal: number, lateral: number) => {
    const player = players.find((candidate) => candidate.id === assignments[slot.id]);
    const name = player ? lineupPlayerName(player, lineupDisplay) : 'Add player';
    const role = slot.displayName || slot.code;
    const point = toPitchScreenPoint({ longitudinal, lateral }, keeperAtTop);
    const screenPoint = landscape
      ? { left: point.top, top: point.left }
      : point;
    return (
      <Pressable
        key={slot.id}
        accessibilityRole="button"
        accessibilityLabel={
          player
            ? `${role}, ${accessiblePlayerName(player)}, number ${player.jerseyNumber || 'not set'}`
            : `Choose a player for ${role}`
        }
        onPress={() => onSelectSlot(slot)}
        testID={`lineup-slot-${slot.id}`}
        style={({ pressed }) => [
          styles.fieldSlot,
          {
            left: `${screenPoint.left}%`,
            top: `${screenPoint.top}%`,
            opacity: pressed ? 0.78 : 1,
            transform: [{ scale: pressed ? 0.96 : 1 }],
          },
        ]}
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
          <Text numberOfLines={1} style={[styles.fieldPosition, { color: colors.pitchLine }]}>
            {role}
          </Text>
        )}
      </Pressable>
    );
  };

  return (
    <View
      style={[
        styles.pitch,
        landscape && styles.pitchLandscape,
        pitchSize ? { ...pitchSize, alignSelf: 'center' } : null,
      ]}
      ref={pitchRef}
      onLayout={() => {
        pitchRef.current?.measureInWindow((_x, top) => onPitchLayout?.(top));
      }}
      testID="lineup-pitch"
    >
      <PitchMarkings
        color={colors.pitchLine}
        backgroundColor={colors.pitch}
        landscape={landscape}
        testID="lineup-pitch-markings"
      />
      <View pointerEvents="box-none" style={styles.customSlots}>
        {formationPositions.map(({ slot, longitudinal, lateral }) =>
          renderSlot(slot, longitudinal, lateral),
        )}
      </View>
      {pitchActions ? <View style={styles.pitchActions}>{pitchActions}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  pitch: {
    width: '100%',
    aspectRatio: 68 / 105,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 18,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  pitchLandscape: { aspectRatio: 105 / 68 },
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
  customSlots: { ...StyleSheet.absoluteFill, zIndex: 1 },
  fieldSlot: {
    position: 'absolute',
    width: 68,
    maxWidth: 68,
    minWidth: 43,
    minHeight: 54,
    marginLeft: -34,
    marginTop: -27,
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
