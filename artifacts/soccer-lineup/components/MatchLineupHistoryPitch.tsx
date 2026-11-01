import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { PlayerMarker } from '@/components/KitColors';
import { PitchMarkings } from '@/components/PitchMarkings';
import { getFormationSlotCoordinates, toPitchScreenPoint } from '@/data/formationLayout';
import type { MatchLineupHistoryEntry } from '@/data/matchLineups';
import { FORMATIONS } from '@/data/squad';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';

export function MatchLineupHistoryPitch({ snapshot }: { snapshot: MatchLineupHistoryEntry }) {
  const colors = useColors();
  const pitchColors = usePitchColors();
  const { customFormations, displayKit, lineupDisplay, keeperAtTop, players } = useSquad();
  const formation = [...FORMATIONS, ...customFormations].find((item) => item.id === snapshot.formationId);

  if (!formation) {
    return (
      <Text style={[styles.unavailable, { color: colors.mutedForeground }]}>
        The saved formation layout is unavailable. The match still retains the player and position history.
      </Text>
    );
  }

  const formationCoordinates = getFormationSlotCoordinates(formation);

  return (
    <View
      style={[styles.pitch, { backgroundColor: pitchColors.pitch, borderColor: pitchColors.pitchLine }]}
      testID="match-lineup-history-pitch"
    >
      <PitchMarkings color={pitchColors.pitchLine} testID="match-lineup-history-markings" />
      <View pointerEvents="none" style={styles.slots}>
        {formationCoordinates.map(({ slot, longitudinal, lateral }) => {
          const entry = snapshot.players.find((player) => player.slotId === slot.id);
          if (!entry) return null;
          const player = players.find((candidate) => candidate.id === entry.playerId);
          const point = toPitchScreenPoint({ longitudinal, lateral }, keeperAtTop);
          const isKeeper = slot.code === 'GK' || entry.positionCode === 'GK';
          return (
            <View
              key={slot.id}
              style={[
                styles.playerSlot,
                {
                  left: `${point.left}%`,
                  top: `${point.top}%`,
                },
              ]}
            >
              <PlayerMarker
                shape={lineupDisplay.markerShape}
                color={isKeeper ? displayKit.keeper : displayKit.outfield}
                number={lineupDisplay.number ? player?.jerseyNumber ?? '' : ''}
                size={38}
              />
              <Text numberOfLines={1} style={[styles.playerName, { color: pitchColors.pitchText }]}>
                {entry.playerName}
              </Text>
              {lineupDisplay.position ? (
                <Text numberOfLines={1} style={[styles.positionName, { color: pitchColors.pitchLine }]}>
                  {entry.positionCode}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  unavailable: { fontSize: 13, lineHeight: 18, paddingHorizontal: 8, paddingVertical: 4 },
  pitch: {
    width: '100%',
    maxWidth: 280,
    aspectRatio: 68 / 105,
    alignSelf: 'center',
    borderWidth: 1,
    borderRadius: 18,
    overflow: 'hidden',
    position: 'relative',
  },
  slots: { ...StyleSheet.absoluteFill, zIndex: 1 },
  playerSlot: {
    position: 'absolute',
    width: 68,
    maxWidth: 68,
    marginLeft: -34,
    marginTop: -27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerName: { maxWidth: '100%', fontSize: 10, fontWeight: '600', marginTop: 4, textAlign: 'center' },
  positionName: { fontSize: 10, fontWeight: '600', marginTop: 1, textAlign: 'center' },
});
