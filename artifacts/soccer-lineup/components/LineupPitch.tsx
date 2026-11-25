import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useColors } from '@/hooks/useColors';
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
  pitchSize,
  pitchActions,
  previewFormation,
  previewAssignments,
  captainPlayerIds,
  onSelectCaptain,
  captainLimitReached = false,
  testIdPrefix = 'lineup',
}: {
  onSelectSlot: (slot: FormationSlot) => void;
  pitchSize?: PitchSize;
  pitchActions?: React.ReactNode;
  previewFormation?: Formation;
  previewAssignments?: Record<string, string | null>;
  captainPlayerIds?: string[];
  onSelectCaptain?: (playerId: string) => void;
  captainLimitReached?: boolean;
  testIdPrefix?: string;
}) {
  const colors = usePitchColors();
  const theme = useColors();
  const squad = useSquad();
  const formation = previewFormation ?? squad.formation;
  const assignments = previewAssignments ?? squad.assignments;
  const { keeperAtTop, players, displayKit, lineupDisplay } = squad;
  const captainSelectionMode = !!onSelectCaptain;
  const formationPositions = getFormationSlotCoordinates(formation);
  const renderSlot = (slot: FormationSlot, longitudinal: number, lateral: number) => {
    const player = players.find((candidate) => candidate.id === assignments[slot.id]);
    const isCaptain = !!player && (captainPlayerIds ?? []).includes(player.id);
    const name = player
      ? lineupPlayerName(player, lineupDisplay)
      : captainSelectionMode ? '' : 'Add player';
    const role = slot.displayName || slot.code;
    const point = toPitchScreenPoint({ longitudinal, lateral }, keeperAtTop);
    return (
      <Pressable
        key={slot.id}
        accessibilityRole="button"
        accessibilityState={{
          selected: isCaptain,
          disabled: captainSelectionMode && (!player || (captainLimitReached && !isCaptain)),
        }}
        disabled={captainSelectionMode && (!player || (captainLimitReached && !isCaptain))}
        accessibilityLabel={
          player
            ? `${role}, ${accessiblePlayerName(player)}, number ${player.jerseyNumber || 'not set'}${captainSelectionMode ? `, ${isCaptain ? 'selected as' : 'not selected as'} match captain` : ''}`
            : `Choose a player for ${role}`
        }
        onPress={() => {
          if (captainSelectionMode && player) onSelectCaptain(player.id);
          else onSelectSlot(slot);
        }}
        testID={`${testIdPrefix}-slot-${slot.id}`}
        style={({ pressed }) => [
          styles.fieldSlot,
          {
            left: `${point.left}%`,
            top: `${point.top}%`,
            opacity: pressed ? 0.78 : 1,
            transform: [{ scale: pressed ? 0.96 : 1 }],
          },
        ]}
      >
        {player ? (
          <View style={styles.markerWrap}>
            <PlayerMarker
              shape={lineupDisplay.markerShape}
              color={slot.code === 'GK' ? displayKit.keeper : displayKit.outfield}
              number={lineupDisplay.number ? player.jerseyNumber : ''}
              size={38}
            />
            {isCaptain ? (
              <View style={[styles.captainBadge, { backgroundColor: theme.primary }]}>
                <Text style={[styles.captainBadgeText, { color: theme.primaryForeground }]}>C</Text>
              </View>
            ) : null}
          </View>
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
        pitchSize ? { ...pitchSize, alignSelf: 'center' } : null,
      ]}
      testID="lineup-pitch"
    >
      <PitchMarkings
        color={colors.pitchLine}
        backgroundColor={colors.pitch}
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
  markerWrap: { position: 'relative' },
  captainBadge: {
    position: 'absolute',
    top: -5,
    right: -7,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    zIndex: 2,
  },
  captainBadgeText: { fontSize: 11, fontWeight: '900', lineHeight: 13 },
  fieldPlayerName: { maxWidth: '100%', fontSize: 10, fontWeight: '600', marginTop: 4 },
  fieldPosition: { fontSize: 10, fontWeight: '600', marginTop: 1 },
});
