import React from 'react';
import type { StyleProp, TextStyle } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { getMatchElapsedSeconds, type GameDayMatch } from '@/data/gameday';
import { useMatchNow } from '@/hooks/useMatchNow';

/**
 * The live match clock text. It keeps its own 1-second timer, so the Game Day
 * screen does not redraw every second.
 */
export const MatchClockText = React.memo(function MatchClockText({
  match,
  style,
}: {
  match: GameDayMatch | null;
  style: StyleProp<TextStyle>;
}) {
  const now = useMatchNow(match);
  const seconds = match ? getMatchElapsedSeconds(match, now) : 0;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <Text style={style} testID="gameday-match-time">
      {clock}
    </Text>
  );
});
