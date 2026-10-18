import { getMatchPlayerMinutes, type GameDayMatch } from './gameday';
import { getMatchLineupHistory } from './matchLineups';
import type { Player } from './squad';
import type { SeasonRecord } from './organizations';

export interface PlayerStatValues {
  goals: number;
  goalsConceded: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  goodPassesMade: number;
  goodPassesReceived: number;
  tackles: number;
  saves: number;
  minutesPlayed: number;
}

export interface PlayerStatsRoster {
  id: string;
  clubName: string;
  clubAbbreviation: string;
  teamName: string;
  teamAbbreviation: string;
  rosterName: string;
  players: Player[];
  matches: GameDayMatch[];
}

export interface PlayerSeasonRosterStats {
  rosterId: string;
  rosterLabel: string;
  stats: PlayerStatValues;
}

export interface PlayerSeasonStats {
  identityId: string;
  playerName: string;
  jerseyNumber: string;
  rosters: PlayerSeasonRosterStats[];
  totals: PlayerStatValues;
}

export interface PlayerIdentityOption {
  identityId: string;
  name: string;
  rosterLabels: string[];
}

export interface PlayerSeasonMembership {
  id: string;
  seasonId: string;
  players: Player[];
}

function emptyStats(): PlayerStatValues {
  return {
    goals: 0,
    goalsConceded: 0,
    assists: 0,
    shots: 0,
    shotsOnTarget: 0,
    goodPassesMade: 0,
    goodPassesReceived: 0,
    tackles: 0,
    saves: 0,
    minutesPlayed: 0,
  };
}

export interface PlayerMatchShotStats {
  shots: number;
  shotsOnTarget: number;
}

/**
 * Count each attempt once. Goals are always on target; a matching shot action
 * at the same timestamp is the same attempt, not an additional shot.
 */
export function getMatchShotStatsByPlayer(match: GameDayMatch): Map<string, PlayerMatchShotStats> {
  const result = new Map<string, PlayerMatchShotStats>();
  const goalAttemptKeys = new Set<string>();
  const ensure = (playerId: string) => {
    if (!result.has(playerId)) result.set(playerId, { shots: 0, shotsOnTarget: 0 });
    return result.get(playerId)!;
  };
  for (const goal of match.goals ?? []) {
    if (!goal.scorerPlayerId) continue;
    const stats = ensure(goal.scorerPlayerId);
    stats.shots += 1;
    stats.shotsOnTarget += 1;
    if (goal.recordedAt) goalAttemptKeys.add(`${goal.scorerPlayerId}:${goal.recordedAt}`);
  }
  for (const action of match.actions ?? []) {
    if (action.type !== 'shot' || !action.playerId) continue;
    const attemptKey = action.recordedAt ? `${action.playerId}:${action.recordedAt}` : null;
    if (attemptKey && goalAttemptKeys.has(attemptKey)) continue;
    const stats = ensure(action.playerId);
    stats.shots += 1;
    if (action.onTarget === true) stats.shotsOnTarget += 1;
  }
  return result;
}

function playerDisplayName(player: Player): string {
  return player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Unnamed player';
}

export function seasonRosterLabel(roster: PlayerStatsRoster): string {
  const team = roster.teamAbbreviation || roster.teamName || 'Team';
  const club = roster.clubAbbreviation || roster.clubName;
  return club ? `${club} · ${team}` : team;
}

/** Attribute goals against to the goalkeeper on the field when the goal was recorded. */
export function getMatchGoalsConcededByPlayer(match: GameDayMatch): Map<string, number> {
  const history = getMatchLineupHistory(match);
  const concededByPlayer = new Map<string, number>();
  for (const goal of match.opponentEvents?.filter((event) => event.type === 'goal') ?? []) {
    const goalTime = Date.parse(goal.recordedAt);
    const timedHistory = history.filter((snapshot) =>
      snapshot.recordedAt && Number.isFinite(goalTime) &&
      Date.parse(snapshot.recordedAt) <= goalTime);
    const snapshot = Number.isFinite(goalTime)
      ? timedHistory.at(-1) ?? history[0]
      : [...history].reverse().find((item) => item.elapsedSeconds <= goal.minute * 60) ?? history[0];
    const goalkeeperId = snapshot?.players.find((entry) => entry.positionCode === 'GK')?.playerId;
    if (goalkeeperId) concededByPlayer.set(goalkeeperId, (concededByPlayer.get(goalkeeperId) ?? 0) + 1);
  }
  return concededByPlayer;
}

export function getPlayerSeasonStats(
  season: SeasonRecord,
  rosters: PlayerStatsRoster[],
): PlayerSeasonStats[] {
  if (!season.startDate || !season.endDate) return [];

  const players = new Map<string, { name: string; jerseyNumber: string }>();
  const rosterStats = new Map<string, Map<string, PlayerStatValues>>();
  const identityByPlayerId = new Map<string, string>();
  for (const roster of rosters) {
    for (const player of roster.players) {
      identityByPlayerId.set(player.id, player.identityId || player.id);
    }
  }

  const addEventPlayer = (
    roster: PlayerStatsRoster,
    playerId: string | null,
    fallbackName: string,
  ): string => {
    const rosterPlayer = playerId ? roster.players.find((player) => player.id === playerId) : undefined;
    const identityId =
      rosterPlayer?.identityId ||
      (playerId ? identityByPlayerId.get(playerId) : undefined) ||
      playerId ||
      `unknown:${roster.id}:${fallbackName.toLowerCase()}`;
    const name = rosterPlayer ? playerDisplayName(rosterPlayer) : fallbackName || 'Unknown player';
    const existing = players.get(identityId);
    if (!existing || (!existing.jerseyNumber && rosterPlayer?.jerseyNumber)) {
      players.set(identityId, {
        name: existing?.name || name,
        jerseyNumber: existing?.jerseyNumber || rosterPlayer?.jerseyNumber || '',
      });
    }
    let byPlayer = rosterStats.get(roster.id);
    if (!byPlayer) {
      byPlayer = new Map();
      rosterStats.set(roster.id, byPlayer);
    }
    if (!byPlayer.has(identityId)) byPlayer.set(identityId, emptyStats());
    return identityId;
  };

  for (const roster of rosters) {
    for (const player of roster.players) {
      addEventPlayer(roster, player.id, playerDisplayName(player));
    }
    for (const match of roster.matches) {
      if (match.date < season.startDate || match.date > season.endDate) continue;
      for (const goal of match.goals) {
        const scorerId = addEventPlayer(roster, goal.scorerPlayerId, goal.scorerName);
        const scorerStats = rosterStats.get(roster.id)?.get(scorerId);
        if (scorerStats) scorerStats.goals += 1;
        if (goal.assisterName) {
          const assisterId = addEventPlayer(roster, goal.assisterPlayerId, goal.assisterName);
          rosterStats.get(roster.id)!.get(assisterId)!.assists += 1;
        }
      }
      for (const [playerId, shotStats] of getMatchShotStatsByPlayer(match)) {
        const identityId = addEventPlayer(roster, playerId, 'Unknown player');
        const stats = rosterStats.get(roster.id)!.get(identityId)!;
        stats.shots += shotStats.shots;
        stats.shotsOnTarget += shotStats.shotsOnTarget;
      }
      for (const [goalkeeperId, count] of getMatchGoalsConcededByPlayer(match)) {
        const goalkeeperIdentity = addEventPlayer(roster, goalkeeperId, 'Goalkeeper');
        rosterStats.get(roster.id)!.get(goalkeeperIdentity)!.goalsConceded += count;
      }
      for (const action of match.actions) {
        if (action.type === 'good-pass') {
          const passerId = addEventPlayer(roster, action.fromPlayerId, action.fromPlayerName ?? 'Unknown passer');
          const receiverId = addEventPlayer(roster, action.toPlayerId, action.toPlayerName ?? 'Unknown receiver');
          rosterStats.get(roster.id)!.get(passerId)!.goodPassesMade += 1;
          rosterStats.get(roster.id)!.get(receiverId)!.goodPassesReceived += 1;
        } else if (action.type === 'good-tackle') {
          const playerId = addEventPlayer(roster, action.playerId, action.playerName ?? 'Unknown player');
          rosterStats.get(roster.id)!.get(playerId)!.tackles += 1;
        } else if (action.type === 'good-save') {
          const playerId = addEventPlayer(roster, action.playerId, action.playerName ?? 'Unknown player');
          rosterStats.get(roster.id)!.get(playerId)!.saves += 1;
        }
      }
      for (const [playerId, minutes] of getMatchPlayerMinutes(match)) {
        const player = roster.players.find((candidate) => candidate.id === playerId);
        const identityId = addEventPlayer(roster, playerId, player ? playerDisplayName(player) : 'Unknown player');
        rosterStats.get(roster.id)!.get(identityId)!.minutesPlayed += minutes;
      }
    }
  }

  return [...players.entries()]
    .map(([identityId, identity]) => {
      const perRoster: PlayerSeasonRosterStats[] = rosters.flatMap((roster) => {
        const stats = rosterStats.get(roster.id)?.get(identityId);
        return stats
          ? [{ rosterId: roster.id, rosterLabel: seasonRosterLabel(roster), stats }]
          : [];
      });
      const totals = perRoster.reduce((sum, roster) => {
        for (const key of Object.keys(sum) as (keyof PlayerStatValues)[]) {
          sum[key] += roster.stats[key];
        }
        return sum;
      }, emptyStats());
      return {
        identityId,
        playerName: identity.name,
        jerseyNumber: identity.jerseyNumber,
        rosters: perRoster,
        totals,
      };
    })
    .sort((first, second) => first.playerName.localeCompare(second.playerName));
}

export function getSeasonPlayerIdentityOptions(
  rosters: PlayerStatsRoster[],
): PlayerIdentityOption[] {
  const identities = new Map<string, { name: string; rosterLabels: Set<string> }>();
  for (const roster of rosters) {
    const label = seasonRosterLabel(roster);
    for (const player of roster.players) {
      const identityId = player.identityId || player.id;
      const existing = identities.get(identityId);
      if (existing) {
        existing.rosterLabels.add(label);
      } else {
        identities.set(identityId, {
          name: playerDisplayName(player),
          rosterLabels: new Set([label]),
        });
      }
    }
  }
  return [...identities.entries()].map(([identityId, identity]) => ({
    identityId,
    name: identity.name,
    rosterLabels: [...identity.rosterLabels],
  }));
}

export function getPlayerStatsSeasonId(
  player: Pick<Player, 'id' | 'identityId'>,
  activeRosterId: string | null,
  rosters: PlayerSeasonMembership[],
  seasons: SeasonRecord[],
): string | null {
  const datedSeasonIds = new Set(
    seasons.filter((season) => season.startDate && season.endDate).map((season) => season.id),
  );
  const identityId = player.identityId || player.id;
  const matchingRosters = rosters
    .filter((roster) =>
      datedSeasonIds.has(roster.seasonId) &&
      roster.players.some((candidate) => (candidate.identityId || candidate.id) === identityId),
    )
    .sort((first, second) => {
      if (first.id === activeRosterId) return -1;
      if (second.id === activeRosterId) return 1;
      const firstSeason = seasons.find((season) => season.id === first.seasonId);
      const secondSeason = seasons.find((season) => season.id === second.seasonId);
      return (secondSeason?.startDate ?? '').localeCompare(firstSeason?.startDate ?? '');
    });
  return matchingRosters[0]?.seasonId ?? null;
}
