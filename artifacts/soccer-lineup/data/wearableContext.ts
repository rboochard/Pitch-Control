import { getMatchOnField, isMatchInProgress, type GameDayMatch } from '@/data/gameday';
import type { Player } from '@/data/squad';
import type { WearableLayout } from '@/data/wearableLayout';

export interface WearableContextInput {
  teamName: string;
  teamAbbreviation: string;
  scoreboardLabelMode: string;
  ourScoreSide: string;
  wearableLayout: WearableLayout;
  activeMatchId: string | null;
  players: Player[];
  matches: GameDayMatch[];
}

export function buildWearableContextJson(data: WearableContextInput): string {
  const toWatchMatch = (item: GameDayMatch) => {
    const onField = getMatchOnField(item);
    const currentKeeperId = onField.find((entry) => entry.positionCode === 'GK')?.playerId ?? null;
    const availablePlayers = data.players.filter((player) =>
      !item.absentPlayerIds.includes(player.id),
    );
    return {
      id: item.id,
      gameNumber: item.gameNumber,
      opponentName: item.opponentName || 'Opponent',
      opponentAbbreviation: item.opponentAbbreviation,
      teamSide: item.teamSide,
      date: item.date,
      time: item.time,
      status: item.status,
      ourScore: item.goals.length,
      theirScore: item.opponentEvents.filter((event) => event.type === 'goal').length,
      elapsedSeconds: item.elapsedSeconds,
      clockStartedAt: item.clockStartedAt,
      clockPauseReason: item.clockPauseReason,
      periodFormat: item.periodFormat,
      isInProgress: isMatchInProgress(item.status),
      currentKeeperId,
      opponentRoster: (item.opponentRoster ?? []).slice(0, 100),
      goalEventIds: [
        ...item.goals.map((goal) => goal.id),
        ...item.opponentEvents
          .filter((event) => event.type === 'goal')
          .map((event) => event.id),
      ].slice(-500),
      players: availablePlayers.slice(0, 100).map((player) => ({
        id: player.id,
        name: player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player',
        isOnField: onField.some((entry) => entry.playerId === player.id),
        isGoalkeeper: currentKeeperId === player.id,
      })),
    };
  };
  const activeMatches = data.matches.filter((item) => item.id === data.activeMatchId);
  const otherMatches = data.matches.filter((item) =>
    item.id !== data.activeMatchId &&
    (isMatchInProgress(item.status) || item.status === 'scheduled'),
  );
  const matchList = [...activeMatches, ...otherMatches.slice(-99)];
  const watchMatches = matchList.map(toWatchMatch);
  const selectedWatchMatch = watchMatches.find((item) => item.id === data.activeMatchId) ?? null;
  return JSON.stringify({
    version: 3,
    teamName: data.teamName,
    teamAbbreviation: data.teamAbbreviation,
    scoreboardLabelMode: data.scoreboardLabelMode,
    ourScoreSide: data.ourScoreSide,
    wearableLayout: data.wearableLayout,
    activeMatchId: data.activeMatchId,
    match: selectedWatchMatch,
    matches: watchMatches,
    players: selectedWatchMatch?.players ?? [],
  });
}
