import { getMatchOnField, isMatchInProgress, type GameDayMatch } from '@/data/gameday';
import { localPracticeDate, skillLabelForPractice, type PracticeSession } from '@/data/practices';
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
  practiceSessions: PracticeSession[];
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
  const watchPracticeSessions = [...data.practiceSessions]
    .sort((first, second) =>
      second.date.localeCompare(first.date) || (second.time ?? '').localeCompare(first.time ?? ''))
    .slice(0, 12)
    .map((session) => ({
      id: session.id,
      date: session.date,
      time: session.time ?? '',
      title: session.title.trim() || 'Practice',
      drills: session.drills.slice(0, 40).map((drill) => ({
        id: drill.id,
        name: drill.name,
        notes: drill.notes.slice(0, 160),
        skillLabels: drill.skillKeys.map(skillLabelForPractice),
      })),
      attendance: session.attendance.slice(0, 100).map((entry) => ({
        playerId: entry.playerId,
        playerName: entry.playerName,
        jerseyNumber: entry.jerseyNumber,
        status: entry.status ?? '',
      })),
    }));
  return JSON.stringify({
    version: 4,
    today: localPracticeDate(),
    teamName: data.teamName,
    teamAbbreviation: data.teamAbbreviation,
    scoreboardLabelMode: data.scoreboardLabelMode,
    ourScoreSide: data.ourScoreSide,
    wearableLayout: data.wearableLayout,
    activeMatchId: data.activeMatchId,
    match: selectedWatchMatch,
    matches: watchMatches,
    players: selectedWatchMatch?.players ?? [],
    practice: { sessions: watchPracticeSessions },
  });
}
