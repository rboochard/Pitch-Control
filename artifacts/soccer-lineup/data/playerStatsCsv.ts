import {
  getPlayerSeasonStats,
  getPlayerStatMetricAttempts,
  getPlayerStatMetricValue,
  type PlayerStatsRoster,
  type PlayerStatValues,
} from './playerStats';
import type { ClubRecord, SeasonRecord, TeamRecord } from './organizations';
import type { GameDayMatch } from './gameday';
import type { Player } from './squad';

interface StatsRosterSource {
  id: string;
  name: string;
  clubId: string;
  teamId: string;
  seasonId: string;
  players: Player[];
  matches: GameDayMatch[];
}

const BASE_SCORING_COLUMNS: (keyof PlayerStatValues)[] = [
  'goals',
  'goalsConceded',
  'assists',
  'shots',
  'shotsOnTarget',
];
const REMAINING_STAT_COLUMNS: (keyof PlayerStatValues)[] = [
  'shotsFaced',
  'goodPassesMade',
  'goodPassesReceived',
  'tackles',
  'turnoversLost',
  'saves',
];
type ExtraPlayerStat = 'fouls' | 'interceptions' | 'yellowCards' | 'redCards';
type ExtraPlayerStats = Record<ExtraPlayerStat, number>;

function collectSeasonExtraPlayerStats(
  season: SeasonRecord,
  rosters: Pick<PlayerStatsRoster, 'id' | 'players' | 'matches'>[],
): Map<string, ExtraPlayerStats> {
  const byRosterIdentity = new Map<string, ExtraPlayerStats>();
  const add = (
    roster: Pick<PlayerStatsRoster, 'id' | 'players'>,
    playerId: string | null | undefined,
    metric: ExtraPlayerStat,
  ) => {
    if (!playerId) return;
    const player = roster.players.find((candidate) => candidate.id === playerId);
    const identityId = player?.identityId || playerId;
    const key = `${roster.id}:${identityId}`;
    if (!byRosterIdentity.has(key)) {
      byRosterIdentity.set(key, { fouls: 0, interceptions: 0, yellowCards: 0, redCards: 0 });
    }
    byRosterIdentity.get(key)![metric] += 1;
  };

  for (const roster of rosters) {
    for (const match of roster.matches) {
      if (match.date < season.startDate || match.date > season.endDate) continue;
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
  return byRosterIdentity;
}

function csvPercentage(
  stats: PlayerStatValues,
  metric: 'shootingAccuracy' | 'goalConversion' | 'goalsPerShotOnTarget' | 'savePercentage',
): string {
  return getPlayerStatMetricAttempts(stats, metric) > 0
    ? getPlayerStatMetricValue(stats, metric).toFixed(1)
    : '';
}

function csvCell(value: string | number): string {
  const rawText = String(value);
  const text = typeof value === 'string' && /^[\u0000-\u0020\uFEFF]*[=+\-@]/.test(rawText)
    ? `'${rawText}`
    : rawText;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function createPlayerStatsCsv(
  seasons: SeasonRecord[],
  savedTeams: StatsRosterSource[],
  clubs: ClubRecord[],
  teams: TeamRecord[],
): string {
  const rows: (string | number)[][] = [[
    'Season',
    'Start date',
    'End date',
    'Scope',
    'Club',
    'Team',
    'Roster',
    'Player',
    'Player identity ID',
    'Jersey number',
    'Goals',
    'Goals conceded',
    'Assists',
    'Shots',
    'Shots on target',
    'Shooting accuracy (shots on target / shots)',
    'Goal conversion (goals / shots)',
    'Goals per shot on target (goals / shots on target)',
    'Shots on target against',
    'Key passes made',
    'Key passes received',
    'Tackles',
    'Turnovers lost',
    'Saves',
    'Fouls',
    'Interceptions',
    'Yellow cards',
    'Red cards',
    'Minutes played',
    'Save percentage (saves / shots on target against)',
  ]];

  for (const season of seasons) {
    if (!season.startDate || !season.endDate) continue;
    const seasonRosters: PlayerStatsRoster[] = savedTeams
      .filter((roster) => roster.seasonId === season.id)
      .map((roster) => {
        const club = clubs.find((item) => item.id === roster.clubId);
        const team = teams.find((item) => item.id === roster.teamId);
        return {
          id: roster.id,
          clubName: club?.name ?? 'Club',
          clubAbbreviation: club?.abbreviation ?? '',
          teamName: team?.name ?? roster.name,
          teamAbbreviation: team?.abbreviation ?? '',
          rosterName: roster.name,
          players: roster.players,
          matches: roster.matches,
        };
      });
    const seasonStats = getPlayerSeasonStats(season, seasonRosters);
    const extraStats = collectSeasonExtraPlayerStats(season, seasonRosters);
    for (const player of seasonStats) {
      const totalExtras = player.rosters.reduce<ExtraPlayerStats>(
        (total, rosterStats) => {
          const extras = extraStats.get(`${rosterStats.rosterId}:${player.identityId}`);
          if (extras) {
            total.fouls += extras.fouls;
            total.interceptions += extras.interceptions;
            total.yellowCards += extras.yellowCards;
            total.redCards += extras.redCards;
          }
          return total;
        },
        { fouls: 0, interceptions: 0, yellowCards: 0, redCards: 0 },
      );
      for (const rosterStats of player.rosters) {
        const roster = seasonRosters.find((item) => item.id === rosterStats.rosterId);
        const sourceRoster = savedTeams.find((item) => item.id === rosterStats.rosterId);
        const club = sourceRoster ? clubs.find((item) => item.id === sourceRoster.clubId) : undefined;
        const team = sourceRoster ? teams.find((item) => item.id === sourceRoster.teamId) : undefined;
        const rosterExtras = extraStats.get(`${rosterStats.rosterId}:${player.identityId}`) ?? {
          fouls: 0, interceptions: 0, yellowCards: 0, redCards: 0,
        };
        rows.push([
          season.name,
          season.startDate,
          season.endDate,
          'Roster',
          club?.name ?? roster?.clubName ?? '',
          team?.name ?? roster?.teamName ?? '',
          rosterStats.rosterLabel,
          player.playerName,
          player.identityId,
          player.jerseyNumber,
          ...BASE_SCORING_COLUMNS.map((key) => rosterStats.stats[key]),
          csvPercentage(rosterStats.stats, 'shootingAccuracy'),
          csvPercentage(rosterStats.stats, 'goalConversion'),
          csvPercentage(rosterStats.stats, 'goalsPerShotOnTarget'),
          ...REMAINING_STAT_COLUMNS.map((key) => rosterStats.stats[key]),
          rosterExtras.fouls,
          rosterExtras.interceptions,
          rosterExtras.yellowCards,
          rosterExtras.redCards,
          rosterStats.stats.minutesPlayed,
          csvPercentage(rosterStats.stats, 'savePercentage'),
        ]);
      }
      rows.push([
        season.name,
        season.startDate,
        season.endDate,
        'Season total',
        '',
        '',
        '',
        player.playerName,
        player.identityId,
        player.jerseyNumber,
        ...BASE_SCORING_COLUMNS.map((key) => player.totals[key]),
        csvPercentage(player.totals, 'shootingAccuracy'),
        csvPercentage(player.totals, 'goalConversion'),
        csvPercentage(player.totals, 'goalsPerShotOnTarget'),
        ...REMAINING_STAT_COLUMNS.map((key) => player.totals[key]),
        totalExtras.fouls,
        totalExtras.interceptions,
        totalExtras.yellowCards,
        totalExtras.redCards,
        player.totals.minutesPlayed,
        csvPercentage(player.totals, 'savePercentage'),
      ]);
    }
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}
