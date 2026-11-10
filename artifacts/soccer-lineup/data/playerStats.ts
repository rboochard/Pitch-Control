import { getMatchPlayerMinutes, type GameDayMatch } from './gameday';
import { getMatchGoalkeeperAtMoment, getMatchLineupHistory } from './matchLineups';
import type { Player } from './squad';
import type { SeasonRecord } from './organizations';

export interface PlayerStatValues {
  goals: number;
  goalsConceded: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  shotsFaced: number;
  goodPassesMade: number;
  goodPassesReceived: number;
  tackles: number;
  turnoversLost: number;
  saves: number;
  minutesPlayed: number;
}

export type PlayerStatMetric =
  | keyof PlayerStatValues
  | 'fouls'
  | 'interceptions'
  | 'yellowCards'
  | 'redCards'
  | 'shootingAccuracy'
  | 'goalConversion'
  | 'goalsPerShotOnTarget'
  | 'savePercentage';

export const PLAYER_STAT_METRICS: { key: PlayerStatMetric; label: string }[] = [
  { key: 'goals', label: 'Goals' },
  { key: 'goalsConceded', label: 'Goals conceded' },
  { key: 'assists', label: 'Assists' },
  { key: 'shots', label: 'Shots' },
  { key: 'shotsOnTarget', label: 'Shots on target' },
  { key: 'shootingAccuracy', label: 'Shooting accuracy' },
  { key: 'goalConversion', label: 'Goal conversion' },
  { key: 'goalsPerShotOnTarget', label: 'Goals per shot on target' },
  { key: 'shotsFaced', label: 'Shots on target against' },
  { key: 'savePercentage', label: 'Save percentage' },
  { key: 'goodPassesMade', label: 'Key passes made' },
  { key: 'goodPassesReceived', label: 'Key passes received' },
  { key: 'tackles', label: 'Tackles' },
  { key: 'turnoversLost', label: 'Turnovers lost' },
  { key: 'saves', label: 'Saves' },
  { key: 'fouls', label: 'Fouls' },
  { key: 'interceptions', label: 'Interceptions' },
  { key: 'yellowCards', label: 'Yellow cards' },
  { key: 'redCards', label: 'Red cards' },
  { key: 'minutesPlayed', label: 'Minutes' },
];

export const PLAYER_STAT_GROUPS: { label: string; keys: PlayerStatMetric[] }[] = [
  {
    label: 'Scoring',
    keys: ['goals', 'assists', 'shots', 'shotsOnTarget', 'shootingAccuracy', 'goalConversion', 'goalsPerShotOnTarget'],
  },
  { label: 'Passing', keys: ['goodPassesMade', 'goodPassesReceived'] },
  { label: 'Defense', keys: ['tackles', 'interceptions', 'turnoversLost', 'fouls', 'yellowCards', 'redCards'] },
  { label: 'Goalkeeping', keys: ['shotsFaced', 'saves', 'goalsConceded', 'savePercentage'] },
  { label: 'Playing time', keys: ['minutesPlayed'] },
];

export function formatPlayerStatMetricValue(value: number, metric: PlayerStatMetric, attempts = 0): string {
  if (
    metric === 'shootingAccuracy' ||
    metric === 'goalConversion' ||
    metric === 'goalsPerShotOnTarget' ||
    metric === 'savePercentage'
  ) {
    return attempts > 0 ? `${value.toFixed(1)}%` : '—';
  }
  return String(Math.round(value));
}

export function getPlayerStatMetricValue(stats: PlayerStatValues, metric: PlayerStatMetric): number {
  if (metric === 'shootingAccuracy') {
    return stats.shots ? (stats.shotsOnTarget / stats.shots) * 100 : 0;
  }
  if (metric === 'goalConversion') {
    return stats.shots ? (stats.goals / stats.shots) * 100 : 0;
  }
  if (metric === 'goalsPerShotOnTarget') {
    return stats.shotsOnTarget ? (stats.goals / stats.shotsOnTarget) * 100 : 0;
  }
  if (metric === 'savePercentage') {
    const attempts = stats.shotsFaced;
    return attempts ? (stats.saves / attempts) * 100 : 0;
  }
  return stats[metric as keyof PlayerStatValues] ?? 0;
}

export function getPlayerStatMetricAttempts(stats: PlayerStatValues, metric: PlayerStatMetric): number {
  if (metric === 'shootingAccuracy' || metric === 'goalConversion') return stats.shots;
  if (metric === 'goalsPerShotOnTarget') return stats.shotsOnTarget;
  if (metric === 'savePercentage') return stats.shotsFaced;
  return 0;
}

export interface MatchTeamStats {
  goals: number;
  shots: number;
  shotsOnTarget: number;
  saves: number;
  tackles: number;
  fouls: number;
  interceptions: number;
  turnoversLost?: number;
  yellowCards: number;
  redCards: number;
}

function countAttempts(
  goals: { recordedAt: string }[],
  shots: { recordedAt: string; onTarget: boolean | null }[],
  saves: { recordedAt: string }[] = [],
): Pick<MatchTeamStats, 'shots' | 'shotsOnTarget'> {
  const attemptsByTime = new Map<string, number>();
  for (const goal of goals) {
    if (goal.recordedAt) attemptsByTime.set(goal.recordedAt, (attemptsByTime.get(goal.recordedAt) ?? 0) + 1);
  }
  for (const save of saves) {
    if (save.recordedAt) attemptsByTime.set(save.recordedAt, (attemptsByTime.get(save.recordedAt) ?? 0) + 1);
  }
  let shotsTotal = goals.length + saves.length;
  let onTargetTotal = goals.length + saves.length;
  for (const shot of shots) {
    const pairedAttempts = shot.recordedAt ? attemptsByTime.get(shot.recordedAt) ?? 0 : 0;
    if (pairedAttempts > 0) {
      attemptsByTime.set(shot.recordedAt, pairedAttempts - 1);
      continue;
    }
    shotsTotal += 1;
    if (shot.onTarget === true) onTargetTotal += 1;
  }
  return { shots: shotsTotal, shotsOnTarget: onTargetTotal };
}

/** Count the recorded team-level match events for the side-by-side match report. */
export function getMatchTeamStats(match: GameDayMatch): { us: MatchTeamStats; them: MatchTeamStats } {
  const ownGoals = match.goals ?? [];
  const ownShots = (match.actions ?? []).filter((action) => action.type === 'shot');
  const opposingGoals = (match.opponentEvents ?? []).filter((event) => event.type === 'goal');
  const opposingShots = (match.opponentEvents ?? []).filter((event) => event.type === 'shot');
  const ownSaves = (match.actions ?? []).filter((action) => action.type === 'good-save');
  const opposingSaves = (match.opponentEvents ?? []).filter((event) => event.type === 'good-save');
  const ownAttempts = countAttempts(ownGoals, ownShots, opposingSaves);
  const opposingAttempts = countAttempts(opposingGoals, opposingShots, ownSaves);

  const us: MatchTeamStats = {
    goals: ownGoals.length,
    ...ownAttempts,
    saves: 0,
    tackles: 0,
    fouls: 0,
    interceptions: 0,
    turnoversLost: (match.opponentEvents ?? []).filter((event) =>
      (event.type === 'good-tackle' || event.type === 'interception') &&
      !!event.turnoverLostPlayerId).length,
    yellowCards: 0,
    redCards: 0,
  };
  for (const action of match.actions ?? []) {
    if (action.type === 'good-save') us.saves += 1;
    if (action.type === 'good-tackle') us.tackles += 1;
    if (action.type === 'foul') us.fouls += 1;
    if (action.type === 'interception') us.interceptions += 1;
    if (action.card === 'yellow') us.yellowCards += 1;
    if (action.card === 'red') us.redCards += 1;
  }

  const them: MatchTeamStats = {
    goals: opposingGoals.length,
    ...opposingAttempts,
    saves: 0,
    tackles: 0,
    fouls: 0,
    interceptions: 0,
    yellowCards: 0,
    redCards: 0,
  };
  for (const event of match.opponentEvents ?? []) {
    if (event.type === 'good-save') them.saves += 1;
    if (event.type === 'good-tackle') them.tackles += 1;
    if (event.type === 'foul') them.fouls += 1;
    if (event.type === 'interception') them.interceptions += 1;
    if (event.card === 'yellow') them.yellowCards += 1;
    if (event.card === 'red') them.redCards += 1;
  }
  return { us, them };
}

export interface PlayerStatsRoster {
  id: string;
  clubId?: string;
  teamId?: string;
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

export interface PlayerSeasonGroupStats {
  groupId: string;
  groupLabel: string;
  rosterIds: string[];
  stats: PlayerStatValues;
}

export interface PlayerIdentityOption {
  identityId: string;
  name: string;
  rosterLabels: string[];
}

export interface SeasonMatchRecord {
  roster: PlayerStatsRoster;
  match: GameDayMatch;
}

export interface PlayerSeasonMatchRecord extends SeasonMatchRecord {
  player: Player;
  playerIds: string[];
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
    shotsFaced: 0,
    goodPassesMade: 0,
    goodPassesReceived: 0,
    tackles: 0,
    turnoversLost: 0,
    saves: 0,
    minutesPlayed: 0,
  };
}

export interface PlayerMatchShotStats {
  shots: number;
  shotsOnTarget: number;
}

export interface GoalkeeperMatchStats {
  shotsFaced: number;
  saves: number;
  goalsConceded: number;
}

export interface MatchGoalkeepingEvent {
  id: string;
  source: 'action' | 'opponent';
  type: 'shot' | 'goal' | 'save';
  minute: number | null;
  recordedAt: string;
  goalkeeperPlayerId: string | null;
}

function opponentEventGoalkeeperId(
  match: GameDayMatch,
  event: { goalkeeperPlayerId?: string | null; recordedAt: string; minute: number },
): string | null {
  return event.goalkeeperPlayerId !== undefined
    ? event.goalkeeperPlayerId
    : getMatchGoalkeeperAtMoment(match, event);
}

/** Return the on-target attempts, goals, and saves used by keeper reports. */
export function getMatchGoalkeepingEvents(match: GameDayMatch): MatchGoalkeepingEvent[] {
  const goals = (match.opponentEvents ?? []).filter((event) => event.type === 'goal');
  const onTargetShots = (match.opponentEvents ?? []).filter((event) =>
    event.type === 'shot' && event.onTarget === true);
  const remainingGoalPairs = new Map<string, number>();
  for (const goal of goals) {
    if (goal.recordedAt) {
      remainingGoalPairs.set(goal.recordedAt, (remainingGoalPairs.get(goal.recordedAt) ?? 0) + 1);
    }
  }

  const pairedShotIds = new Set<string>();
  for (const shot of onTargetShots) {
    const paired = shot.recordedAt ? remainingGoalPairs.get(shot.recordedAt) ?? 0 : 0;
    if (paired > 0) {
      pairedShotIds.add(shot.id);
      remainingGoalPairs.set(shot.recordedAt, paired - 1);
    }
  }

  const events: MatchGoalkeepingEvent[] = [
    ...goals.map((event) => ({
      id: event.id,
      source: 'opponent' as const,
      type: 'goal' as const,
      minute: event.minute,
      recordedAt: event.recordedAt,
      goalkeeperPlayerId: opponentEventGoalkeeperId(match, event),
    })),
    ...onTargetShots.filter((event) => !pairedShotIds.has(event.id)).map((event) => ({
      id: event.id,
      source: 'opponent' as const,
      type: 'shot' as const,
      minute: event.minute,
      recordedAt: event.recordedAt,
      goalkeeperPlayerId: opponentEventGoalkeeperId(match, event),
    })),
    ...(match.actions ?? []).filter((action) => action.type === 'good-save').map((action) => ({
      id: action.id,
      source: 'action' as const,
      type: 'save' as const,
      minute: null,
      recordedAt: action.recordedAt,
      goalkeeperPlayerId: action.goalkeeperPlayerId !== undefined
        ? action.goalkeeperPlayerId
        : action.playerId,
    })),
  ];

  return events
    .map((event, index) => ({ event, index, time: Date.parse(event.recordedAt) }))
    .sort((first, second) =>
      (Number.isFinite(first.time) ? first.time : Number.POSITIVE_INFINITY) -
        (Number.isFinite(second.time) ? second.time : Number.POSITIVE_INFINITY) ||
      first.index - second.index)
    .map(({ event }) => event);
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

/** Count on-target opponent attempts once, then attribute each to the keeper active at that time. */
export function getMatchGoalkeepingStats(match: GameDayMatch): Map<string | null, GoalkeeperMatchStats> {
  const statsByGoalkeeper = new Map<string | null, GoalkeeperMatchStats>();
  const ensure = (goalkeeperId: string | null) => {
    if (!statsByGoalkeeper.has(goalkeeperId)) {
      statsByGoalkeeper.set(goalkeeperId, { shotsFaced: 0, saves: 0, goalsConceded: 0 });
    }
    return statsByGoalkeeper.get(goalkeeperId)!;
  };
  const addShotFaced = (event: { goalkeeperPlayerId?: string | null; recordedAt: string; minute: number }) => {
    const goalkeeperId = opponentEventGoalkeeperId(match, event);
    ensure(goalkeeperId).shotsFaced += 1;
  };

  const onTargetShots = (match.opponentEvents ?? []).filter((event) =>
    event.type === 'shot' && event.onTarget === true);
  const availableShotsByTime = new Map<string, number>();
  for (const shot of onTargetShots) {
    if (shot.recordedAt) {
      availableShotsByTime.set(shot.recordedAt, (availableShotsByTime.get(shot.recordedAt) ?? 0) + 1);
    }
  }
  for (const goal of (match.opponentEvents ?? []).filter((event) => event.type === 'goal')) {
    const pairedShotCount = goal.recordedAt ? availableShotsByTime.get(goal.recordedAt) ?? 0 : 0;
    if (pairedShotCount > 0) availableShotsByTime.set(goal.recordedAt, pairedShotCount - 1);
    addShotFaced(goal);
    ensure(opponentEventGoalkeeperId(match, goal)).goalsConceded += 1;
  }
  for (const action of match.actions ?? []) {
    if (action.type !== 'good-save') continue;
    const goalkeeperId = action.goalkeeperPlayerId !== undefined ? action.goalkeeperPlayerId : action.playerId || null;
    ensure(goalkeeperId).saves += 1;
    ensure(goalkeeperId).shotsFaced += 1;
    const pairedShotCount = action.recordedAt ? availableShotsByTime.get(action.recordedAt) ?? 0 : 0;
    if (pairedShotCount > 0) {
      availableShotsByTime.set(action.recordedAt, pairedShotCount - 1);
    }
  }
  for (const shot of onTargetShots) {
    const remaining = shot.recordedAt ? availableShotsByTime.get(shot.recordedAt) ?? 0 : 0;
    if (remaining > 0) {
      availableShotsByTime.set(shot.recordedAt, remaining - 1);
      addShotFaced(shot);
    }
  }
  return statsByGoalkeeper;
}

export function getMatchGoalsConcededByPlayer(match: GameDayMatch): Map<string, number> {
  return new Map([...getMatchGoalkeepingStats(match)]
    .filter(([goalkeeperId, stats]) => goalkeeperId !== null && stats.goalsConceded > 0)
    .map(([goalkeeperId, stats]) => [goalkeeperId!, stats.goalsConceded]));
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
        if (scorerStats) {
          scorerStats.goals += 1;
          if (!goal.scorerPlayerId) {
            scorerStats.shots += 1;
            scorerStats.shotsOnTarget += 1;
          }
        }
        if (goal.assisterPlayerId || goal.assisterName) {
          const assisterId = addEventPlayer(roster, goal.assisterPlayerId, goal.assisterName ?? 'Unknown player');
          rosterStats.get(roster.id)!.get(assisterId)!.assists += 1;
        }
      }
      for (const [playerId, shotStats] of getMatchShotStatsByPlayer(match)) {
        const identityId = addEventPlayer(roster, playerId, 'Unknown player');
        const stats = rosterStats.get(roster.id)!.get(identityId)!;
        stats.shots += shotStats.shots;
        stats.shotsOnTarget += shotStats.shotsOnTarget;
      }
      for (const [goalkeeperId, goalkeeperStats] of getMatchGoalkeepingStats(match)) {
        if (!goalkeeperId) continue;
        const goalkeeperIdentity = addEventPlayer(roster, goalkeeperId, 'Goalkeeper');
        const playerStats = rosterStats.get(roster.id)!.get(goalkeeperIdentity)!;
        playerStats.shotsFaced += goalkeeperStats.shotsFaced;
        playerStats.saves += goalkeeperStats.saves;
        playerStats.goalsConceded += goalkeeperStats.goalsConceded;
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
        }
      }
      for (const event of match.opponentEvents ?? []) {
        if (
          (event.type === 'good-tackle' || event.type === 'interception') &&
          event.turnoverLostPlayerId
        ) {
          const playerId = addEventPlayer(
            roster,
            event.turnoverLostPlayerId,
            event.turnoverLostPlayerName ?? 'Unknown player',
          );
          rosterStats.get(roster.id)!.get(playerId)!.turnoversLost += 1;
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

export function getSeasonMatchRecords(
  season: SeasonRecord,
  rosters: PlayerStatsRoster[],
): SeasonMatchRecord[] {
  if (!season.startDate || !season.endDate) return [];
  return rosters.flatMap((roster) => roster.matches
    .filter((match) => match.date >= season.startDate && match.date <= season.endDate)
    .map((match) => ({ roster, match })));
}

export function getPlayerSeasonMatchRecords(
  season: SeasonRecord,
  rosters: PlayerStatsRoster[],
  identityId: string,
): PlayerSeasonMatchRecord[] {
  const playerIds = [...new Set(rosters.flatMap((roster) => roster.players
    .filter((player) => (player.identityId || player.id) === identityId)
    .map((player) => player.id)))];
  return getSeasonMatchRecords(season, rosters).flatMap(({ roster, match }) => {
    const player = roster.players.find((candidate) => (candidate.identityId || candidate.id) === identityId);
    return player ? [{ roster, match, player, playerIds }] : [];
  });
}

/** Sum each roster's player lines once into its parent club or team. */
export function getPlayerSeasonGroupStats(
  players: PlayerSeasonStats[],
  rosters: PlayerStatsRoster[],
  groupBy: 'club' | 'team',
): PlayerSeasonGroupStats[] {
  const groups = new Map<string, PlayerSeasonGroupStats>();
  for (const roster of rosters) {
    const groupId = groupBy === 'club' ? roster.clubId : roster.teamId || roster.id;
    if (!groupId) continue;
    const groupLabel = groupBy === 'club'
      ? roster.clubAbbreviation || roster.clubName
      : roster.teamAbbreviation || roster.teamName;
    let group = groups.get(groupId);
    if (!group) {
      group = { groupId, groupLabel, rosterIds: [], stats: emptyStats() };
      groups.set(groupId, group);
    }
    group.rosterIds.push(roster.id);
    for (const player of players) {
      const rosterStats = player.rosters.find((item) => item.rosterId === roster.id)?.stats;
      if (!rosterStats) continue;
      for (const key of Object.keys(group.stats) as (keyof PlayerStatValues)[]) {
        group.stats[key] += rosterStats[key];
      }
    }
  }
  return [...groups.values()];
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
