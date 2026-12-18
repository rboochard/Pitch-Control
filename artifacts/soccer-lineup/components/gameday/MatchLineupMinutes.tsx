import React, { useMemo } from 'react';
import { View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import { useMatchNow } from '@/hooks/useMatchNow';
import { getMatchOnField, getMatchPlayerMinutes, type GameDayMatch } from '@/data/gameday';
import { styles } from './gamedayStyles';

export const MatchLineupMinutes = React.memo(function MatchLineupMinutes({
  match,
  participants,
  onField,
}: {
  match: GameDayMatch;
  participants: { id: string; name: string }[];
  onField: ReturnType<typeof getMatchOnField>;
}) {
  const colors = useColors();
  const matchNow = useMatchNow(match, 'minute');
  const playerMinutes = useMemo(() => getMatchPlayerMinutes(match, matchNow), [match, matchNow]);
  return (
    <View style={styles.lineupMinutesRows} testID="gameday-lineup-minutes-list">
      {participants.map((participant) => {
        const position = onField.find((entry) => entry.playerId === participant.id)?.positionCode;
        return (
          <View key={participant.id} style={[styles.lineupMinuteRow, { borderBottomColor: colors.border }]}
            testID={`gameday-lineup-minute-${participant.id}`}>
            <Text style={[styles.lineupMinutePosition, { color: position ? colors.primary : colors.mutedForeground }]}>
              {position ?? 'SUB'}
            </Text>
            <View style={styles.lineupMinuteNameWrap}>
              <Text numberOfLines={1} style={[styles.lineupMinuteName, { color: colors.foreground }]}>{participant.name}</Text>
              {match.captainPlayerIds.includes(participant.id) ? (
                <View style={[styles.captainMark, { backgroundColor: colors.primarySoft }]} testID={`gameday-captain-mark-${participant.id}`}>
                  <Text style={[styles.captainMarkText, { color: colors.primary }]}>C</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.lineupMinuteValue, { color: colors.foreground }]}>{playerMinutes.get(participant.id) ?? 0}′</Text>
          </View>
        );
      })}
    </View>
  );
});
