import {
  getMatchGoalkeepingStats,
  getMatchShotStatsByPlayer,
  getPlayerStatMetricAttempts,
  getPlayerStatMetricValue,
  getPlayerSeasonStats,
  PLAYER_STAT_METRICS,
  type GoalkeeperMatchStats,
  type PlayerSeasonStats,
  type PlayerStatsRoster,
  type PlayerStatMetric,
  type PlayerStatValues,
} from '@/data/playerStats';
import { getMatchPlayerMinutes, type GameDayMatch } from '@/data/gameday';
import { getPrimaryPositionGroup, type Player } from '@/data/squad';

export type ExtraMetric = 'fouls' | 'interceptions' | 'yellowCards' | 'redCards';
export type StatMetric = PlayerStatMetric;
export type ReportScope = 'club' | 'team' | 'season' | 'player' | 'match';
export type ReportSubview = 'total' | 'player' | 'club' | 'team' | 'match' | 'summary' | 'card';
export type StatsReport = 'summary' | 'match' | 'card';
export type ExtraStats = Record<ExtraMetric, number>;
export type ReportStats = PlayerStatValues & ExtraStats;
export type StatRow = {
  id: string;
  label: string;
  detail: string;
  value: number;
  sortKey?: string;
  shots?: number;
  shotsOnTarget?: number;
  goals?: number;
  attempts?: number;
};
export type StatsMenu = 'report' | 'filters';
export type StatsFilter = 'season' | 'player' | 'stat' | 'match';
export type SummaryCategory = 'summary' | 'defensive' | 'offensive' | 'passing' | 'goalkeeping' | 'detailed';
export type SummarySide = 'overall' | 'home' | 'away';
export type SummaryColumnMetric = StatMetric | 'apps';
export type PlayerSummaryRow = {
  id: string;
  name: string;
  jerseyNumber: string;
  apps: number;
  stats: ReportStats;
};
export type MatchHighlight = {
  id: string;
  label: string;
  detail: string;
  side: 'us' | 'them';
  minuteLabel?: string;
  recordedAt: string;
  icon: 'target' | 'repeat' | 'alert-triangle' | 'activity' | 'shield';
};
export type MatchLeader = {
  id: string;
  category: string;
  name: string;
  value: number;
};

export const EXTRA_METRICS: ExtraMetric[] = ['fouls', 'interceptions', 'yellowCards', 'redCards'];
export const SUMMARY_CATEGORIES: { id: SummaryCategory; label: string }[] = [
  { id: 'summary', label: 'Overview' },
  { id: 'defensive', label: 'Defense' },
  { id: 'offensive', label: 'Offense' },
  { id: 'passing', label: 'Passing' },
  { id: 'goalkeeping', label: 'GK' },
  { id: 'detailed', label: 'All Stats' },
];
export const SUMMARY_CATEGORY_SHORT_LABELS: Record<SummaryCategory, string> = {
  summary: 'Overview',
  defensive: 'Def.',
  offensive: 'Off.',
  passing: 'Pass',
  goalkeeping: 'GK',
  detailed: 'All',
};
export const SUMMARY_COLUMNS: Record<SummaryCategory, { label: string; metric: SummaryColumnMetric }[]> = {
  summary: [
    { label: 'Apps', metric: 'apps' },
    { label: 'Mins', metric: 'minutesPlayed' },
    { label: 'Goals', metric: 'goals' },
    { label: 'Assists', metric: 'assists' },
    { label: 'Yel', metric: 'yellowCards' },
    { label: 'Red', metric: 'redCards' },
  ],
  defensive: [
    { label: 'Tackles', metric: 'tackles' },
    { label: 'Interceptions', metric: 'interceptions' },
    { label: 'Turnovers Lost', metric: 'turnoversLost' },
    { label: 'Fouls', metric: 'fouls' },
    { label: 'Yel', metric: 'yellowCards' },
    { label: 'Red', metric: 'redCards' },
  ],
  offensive: [
    { label: 'Goals', metric: 'goals' },
    { label: 'Assists', metric: 'assists' },
    { label: 'Shots', metric: 'shots' },
    { label: 'On Target', metric: 'shotsOnTarget' },
    { label: 'Accuracy', metric: 'shootingAccuracy' },
    { label: 'Conversion', metric: 'goalConversion' },
  ],
  passing: [
    { label: 'Key Passes', metric: 'goodPassesMade' },
    { label: 'Received', metric: 'goodPassesReceived' },
  ],
  goalkeeping: [
    { label: 'Saves', metric: 'saves' },
    { label: 'Goals Against', metric: 'goalsConceded' },
    { label: 'On Target Against', metric: 'shotsFaced' },
    { label: 'Save %', metric: 'savePercentage' },
  ],
  detailed: [
    { label: 'Apps', metric: 'apps' },
    ...PLAYER_STAT_METRICS.map(({ key, label }) => ({ label, metric: key })),
  ],
};
export const SCOPES: { id: ReportScope; label: string }[] = [
  { id: 'club', label: 'Club' },
  { id: 'team', label: 'Team' },
  { id: 'season', label: 'Season' },
  { id: 'player', label: 'Player' },
  { id: 'match', label: 'Match' },
];

export const SUBVIEWS: Record<ReportScope, { id: ReportSubview; label: string }[]> = {
  match: [
    { id: 'total', label: 'Match Stats' },
  ],
  player: [
    { id: 'card', label: 'Player Card' },
    { id: 'match', label: 'Match Stats' },
  ],
  team: [
    { id: 'summary', label: 'Player Summary' },
    { id: 'total', label: 'Match Stats' },
    { id: 'card', label: 'Player Card' },
  ],
  season: [
    { id: 'summary', label: 'Player Summary' },
    { id: 'card', label: 'Player Card' },
  ],
  club: [
    { id: 'summary', label: 'Player Summary' },
    { id: 'card', label: 'Player Card' },
  ],
};

export const REPORT_OPTIONS: { id: StatsReport; label: string }[] = [
  { id: 'summary', label: 'Player Summary' },
  { id: 'match', label: 'Match Stats' },
  { id: 'card', label: 'Player Card' },
];

export const POSITION_FILTERS = [
  { id: 'GK', label: 'GK' },
  { id: 'DEF', label: 'DEF' },
  { id: 'MID', label: 'MID' },
  { id: 'FOR', label: 'FOR' },
] as const;
export const MATCH_COMPARISON_ROWS: { label: string; metric: StatMetric }[] = [
  { label: 'Goals', metric: 'goals' },
  { label: 'Shots', metric: 'shots' },
  { label: 'Shots On Target', metric: 'shotsOnTarget' },
  { label: 'Shooting Accuracy', metric: 'shootingAccuracy' },
  { label: 'Goal Conversion', metric: 'goalConversion' },
  { label: 'Goals Per Shot On Target', metric: 'goalsPerShotOnTarget' },
  { label: 'Saves', metric: 'saves' },
  { label: 'Tackles', metric: 'tackles' },
  { label: 'Interceptions', metric: 'interceptions' },
  { label: 'Turnovers Lost', metric: 'turnoversLost' },
  { label: 'Fouls', metric: 'fouls' },
  { label: 'Yellow Cards', metric: 'yellowCards' },
  { label: 'Red Cards', metric: 'redCards' },
];

export function emptyExtraStats(): ExtraStats {
  return { fouls: 0, interceptions: 0, yellowCards: 0, redCards: 0 };
}

export function emptyReportValues(): PlayerStatValues & ExtraStats {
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
    ...emptyExtraStats(),
  };
}

export function getReportMetricValue(stats: ReportStats, metric: StatMetric): number {
  if (EXTRA_METRICS.includes(metric as ExtraMetric)) return stats[metric as ExtraMetric];
  return getPlayerStatMetricValue(stats, metric);
}

export function sumGoalkeeperStats(target: GoalkeeperMatchStats, source?: GoalkeeperMatchStats): void {
  if (!source) return;
  target.shotsFaced += source.shotsFaced;
  target.saves += source.saves;
  target.goalsConceded += source.goalsConceded;
}

export function getUnassignedGoalkeepingStats(
  rosters: PlayerStatsRoster[],
  season: { startDate: string; endDate: string } | null,
): GoalkeeperMatchStats {
  const total: GoalkeeperMatchStats = { shotsFaced: 0, saves: 0, goalsConceded: 0 };
  for (const roster of rosters) {
    for (const match of roster.matches) {
      if (season && (match.date < season.startDate || match.date > season.endDate)) continue;
      sumGoalkeeperStats(total, getMatchGoalkeepingStats(match).get(null));
    }
  }
  return total;
}

export function metricAttempts(stats: ReportStats, metric: StatMetric): number {
  return getPlayerStatMetricAttempts(stats, metric);
}

export function isCalculatedMetric(
  metric: StatMetric,
): metric is 'shootingAccuracy' | 'goalConversion' | 'goalsPerShotOnTarget' | 'savePercentage' {
  return metric === 'shootingAccuracy' ||
    metric === 'goalConversion' ||
    metric === 'goalsPerShotOnTarget' ||
    metric === 'savePercentage';
}

export function getMatchReportStats(
  match: GameDayMatch,
  players: Player[],
  minutes = getMatchPlayerMinutes(match),
): Map<string, ReportStats> {
  const values = new Map<string, ReportStats>();
  const ensure = (id: string) => {
    if (!values.has(id)) values.set(id, emptyReportValues());
    return values.get(id)!;
  };
  players.forEach((player) => ensure(player.id));
  for (const goal of match.goals) {
    if (goal.scorerPlayerId) {
      ensure(goal.scorerPlayerId).goals += 1;
    }
    if (goal.assisterPlayerId) ensure(goal.assisterPlayerId).assists += 1;
  }
  for (const [playerId, shotStats] of getMatchShotStatsByPlayer(match)) {
    const stats = ensure(playerId);
    stats.shots += shotStats.shots;
    stats.shotsOnTarget += shotStats.shotsOnTarget;
  }
  for (const [goalkeeperId, goalkeeperStats] of getMatchGoalkeepingStats(match)) {
    if (!goalkeeperId) continue;
    const stats = ensure(goalkeeperId);
    stats.shotsFaced += goalkeeperStats.shotsFaced;
    stats.saves += goalkeeperStats.saves;
    stats.goalsConceded += goalkeeperStats.goalsConceded;
  }
  for (const action of match.actions) {
    if (action.type === 'good-pass') {
      if (action.fromPlayerId) ensure(action.fromPlayerId).goodPassesMade += 1;
      if (action.toPlayerId) ensure(action.toPlayerId).goodPassesReceived += 1;
      continue;
    }
    if (!action.playerId) continue;
    const stats = ensure(action.playerId);
    if (action.type === 'foul') stats.fouls += 1;
    if (action.type === 'interception') stats.interceptions += 1;
    if (action.type === 'good-tackle') stats.tackles += 1;
    const cardAssignedToPlayer = action.cardRecipientType === 'player' ||
      (action.cardRecipientType == null && !!action.card);
    if (cardAssignedToPlayer && action.card === 'yellow') stats.yellowCards += 1;
    if (cardAssignedToPlayer && action.card === 'red') stats.redCards += 1;
  }
  for (const event of match.opponentEvents ?? []) {
    if (
      (event.type === 'good-tackle' || event.type === 'interception') &&
      event.turnoverLostPlayerId
    ) {
      ensure(event.turnoverLostPlayerId).turnoversLost += 1;
    }
  }
  for (const [playerId, playerMinutes] of minutes) {
    ensure(playerId).minutesPlayed = playerMinutes;
  }
  return values;
}

export function sumMatchReportStats(statsByPlayerId: Map<string, ReportStats>, playerIds: string[]): ReportStats {
  const total = emptyReportValues();
  for (const playerId of playerIds) {
    const stats = statsByPlayerId.get(playerId);
    if (!stats) continue;
    for (const key of Object.keys(total) as (keyof ReportStats)[]) {
      total[key] += stats[key];
    }
  }
  return total;
}

export function collectExtraStats(rosters: PlayerStatsRoster[], season: { startDate: string; endDate: string } | null) {
  const byIdentity = new Map<string, ExtraStats>();
  const byRosterIdentity = new Map<string, ExtraStats>();
  const add = (roster: PlayerStatsRoster, playerId: string | null, metric: ExtraMetric) => {
    if (!playerId) return;
    const player = roster.players.find((candidate) => candidate.id === playerId);
    const identity = player?.identityId || playerId;
    if (!byIdentity.has(identity)) byIdentity.set(identity, emptyExtraStats());
    byIdentity.get(identity)![metric] += 1;
    const rosterKey = `${roster.id}:${identity}`;
    if (!byRosterIdentity.has(rosterKey)) byRosterIdentity.set(rosterKey, emptyExtraStats());
    byRosterIdentity.get(rosterKey)![metric] += 1;
  };
  for (const roster of rosters) {
    for (const match of roster.matches) {
      if (season && (match.date < season.startDate || match.date > season.endDate)) continue;
      for (const action of match.actions) {
        if (action.type === 'foul') add(roster, action.playerId, 'fouls');
        if (action.type === 'interception') add(roster, action.playerId, 'interceptions');
        const cardAssignedToPlayer = action.cardRecipientType === 'player' ||
          (action.cardRecipientType == null && !!action.playerId && !!action.card);
        if (cardAssignedToPlayer && action.card === 'yellow') add(roster, action.playerId, 'yellowCards');
        if (cardAssignedToPlayer && action.card === 'red') add(roster, action.playerId, 'redCards');
      }
    }
  }
  return { byIdentity, byRosterIdentity };
}

export function collectExtraStatsAcrossSeasons(
  rosters: (PlayerStatsRoster & { seasonId: string })[],
  seasons: { id: string; name: string; startDate: string; endDate: string }[],
) {
  const combined = { byIdentity: new Map<string, ExtraStats>(), byRosterIdentity: new Map<string, ExtraStats>() };
  for (const season of seasons) {
    const result = collectExtraStats(
      rosters.filter((roster) => roster.seasonId === season.id),
      season,
    );
    for (const [identity, stats] of result.byIdentity) {
      if (!combined.byIdentity.has(identity)) combined.byIdentity.set(identity, emptyExtraStats());
      const total = combined.byIdentity.get(identity)!;
      for (const metric of EXTRA_METRICS) total[metric] += stats[metric];
    }
    for (const [rosterIdentity, stats] of result.byRosterIdentity) {
      if (!combined.byRosterIdentity.has(rosterIdentity)) {
        combined.byRosterIdentity.set(rosterIdentity, emptyExtraStats());
      }
      const total = combined.byRosterIdentity.get(rosterIdentity)!;
      for (const metric of EXTRA_METRICS) total[metric] += stats[metric];
    }
  }
  return combined;
}

export function getUnassignedGoalkeepingStatsAcrossSeasons(
  rosters: (PlayerStatsRoster & { seasonId: string })[],
  seasons: { id: string; name: string; startDate: string; endDate: string }[],
): GoalkeeperMatchStats {
  const total: GoalkeeperMatchStats = { shotsFaced: 0, saves: 0, goalsConceded: 0 };
  const seasonById = new Map(seasons.map((season) => [season.id, season]));
  for (const roster of rosters) {
    const season = seasonById.get(roster.seasonId);
    if (!season) continue;
    for (const match of roster.matches) {
      if (match.date < season.startDate || match.date > season.endDate) continue;
      sumGoalkeeperStats(total, getMatchGoalkeepingStats(match).get(null));
    }
  }
  return total;
}

export function getPlayerSeasonStatsAcrossSeasons(
  seasons: { id: string; name: string; startDate: string; endDate: string }[],
  rosters: (PlayerStatsRoster & { seasonId: string })[],
): PlayerSeasonStats[] {
  const merged = new Map<string, PlayerSeasonStats>();
  for (const season of seasons) {
    const seasonStats = getPlayerSeasonStats(
      season,
      rosters.filter((roster) => roster.seasonId === season.id),
    );
    for (const player of seasonStats) {
      const existing = merged.get(player.identityId);
      if (!existing) {
        merged.set(player.identityId, {
          ...player,
          totals: { ...player.totals },
          rosters: [...player.rosters],
        });
        continue;
      }
      for (const metric of Object.keys(existing.totals) as (keyof PlayerStatValues)[]) {
        existing.totals[metric] += player.totals[metric];
      }
      existing.rosters.push(...player.rosters);
      if (!existing.jerseyNumber && player.jerseyNumber) existing.jerseyNumber = player.jerseyNumber;
    }
  }
  return [...merged.values()].sort((first, second) => first.playerName.localeCompare(second.playerName));
}

export function getPositionGroups(player: Player): Set<string> {
  const positions = [
    player.primaryPosition,
    ...player.preferredPositions,
    ...player.coachPositions,
  ].filter(Boolean);
  return new Set(positions.map((position) => getPrimaryPositionGroup(position)).filter((group): group is string => !!group));
}
