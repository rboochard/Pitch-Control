import { getPlayerSeasonStats, getPlayerStatMetricAttempts, getPlayerStatMetricValue, type PlayerStatsRoster, type PlayerStatValues } from './playerStats';
import {
  isValidDateValue,
  normalizeOpponents,
  type ClubRecord,
  type OpponentRecord,
  type SeasonRecord,
  type TeamRecord,
} from './organizations';
import { getNextGameNumber, normalizeGameDayMatches, type GameDayMatch } from './gameday';
import type { Player } from './squad';

export const TRANSFER_FORMATS = {
  games: 'pitch-control-games',
  seasons: 'pitch-control-seasons',
  backup: 'pitch-control-backup',
} as const;

const TRANSFER_VERSION = 1;

export interface GamesTransferFile {
  format: typeof TRANSFER_FORMATS.games;
  version: number;
  exportedAt: string;
  roster: {
    id: string | null;
    name: string;
    season: string;
    players: { id: string; identityId: string; firstName: string; lastName: string; nickname: string; jerseyNumber: string }[];
  };
  matches: GameDayMatch[];
  opponents: OpponentRecord[];
  nextGameNumber: number;
}

export interface SeasonsTransferFile {
  format: typeof TRANSFER_FORMATS.seasons;
  version: number;
  exportedAt: string;
  clubs: unknown[];
  teams: unknown[];
  seasons: unknown[];
  rosters: unknown[];
  opponents: OpponentRecord[];
}

export interface BackupTransferFile {
  format: typeof TRANSFER_FORMATS.backup;
  version: number;
  exportedAt: string;
  data: Record<string, unknown>;
}

export function createGamesTransferFile(
  roster: GamesTransferFile['roster'],
  matches: GameDayMatch[],
  nextGameNumber?: number,
  opponents: OpponentRecord[] = [],
): string {
  const normalizedMatches = normalizeGameDayMatches(matches);
  const usedOpponentIds = new Set(normalizedMatches.flatMap((match) => match.opponentId ? [match.opponentId] : []));
  return JSON.stringify({
    format: TRANSFER_FORMATS.games,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    roster,
    matches: normalizedMatches,
    opponents: normalizeOpponents(opponents).filter((opponent) => usedOpponentIds.has(opponent.id)),
    nextGameNumber: getNextGameNumber(normalizedMatches, nextGameNumber),
  }, null, 2);
}

export function createSeasonsTransferFile(
  data: Omit<SeasonsTransferFile, 'format' | 'version' | 'exportedAt' | 'opponents'> & { opponents?: OpponentRecord[] },
): string {
  return JSON.stringify({
    format: TRANSFER_FORMATS.seasons,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    ...data,
    opponents: normalizeOpponents(data.opponents),
  }, null, 2);
}

export function createBackupTransferFile(data: Record<string, unknown>): string {
  return JSON.stringify({
    format: TRANSFER_FORMATS.backup,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  }, null, 2);
}

function parseEnvelope(json: string, format: string): Record<string, unknown> {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('This file is not valid JSON.');
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('This file does not contain a Pitch Control data package.');
  }
  const record = value as Record<string, unknown>;
  if (record.format !== format || record.version !== TRANSFER_VERSION) {
    throw new Error('This file is for a different data type or an unsupported version.');
  }
  return record;
}

export function parseGamesTransferFile(json: string): GamesTransferFile {
  const record = parseEnvelope(json, TRANSFER_FORMATS.games);
  if (!Array.isArray(record.matches)) {
    throw new Error('The games file is missing its match list.');
  }
  if (!record.matches.length) {
    throw new Error('This games file contains no matches.');
  }
  const rawMatches = record.matches as unknown[];
  const missingDetails = rawMatches.some((match) => {
    if (!match || typeof match !== 'object' || Array.isArray(match)) return true;
    const item = match as Record<string, unknown>;
    return (
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.date !== 'string' ||
      !isValidDateValue(item.date)
    );
  });
  if (missingDetails) {
    throw new Error('Every imported match needs an ID and a valid date so its events can be attached to a season.');
  }
  const matches = normalizeGameDayMatches(rawMatches);
  const nextGameNumber = getNextGameNumber(matches, record.nextGameNumber);
  const lostEvents = rawMatches.some((match, index) => {
    const item = match as Record<string, unknown>;
    const normalized = matches[index];
    if (!normalized) return true;
    const preservedCollections: [string, unknown[]][] = [
      ['goals', normalized.goals],
      ['actions', normalized.actions],
      ['opponentEvents', normalized.opponentEvents],
      ['startingLineup', normalized.startingLineup],
      ['lineupPlans', normalized.lineupPlans ?? []],
      ['lineupChanges', normalized.lineupChanges ?? []],
      ['substitutions', normalized.substitutions],
      ['absentPlayerIds', normalized.absentPlayerIds],
    ];
    return preservedCollections.some(([key, normalizedItems]) => {
      const rawItems = Array.isArray(item[key]) ? item[key] as unknown[] : [];
      return rawItems.length !== normalizedItems.length;
    });
  });
  if (matches.length !== rawMatches.length || lostEvents) {
    throw new Error('The file contains duplicate or invalid match data. No matches were imported.');
  }
  const roster = record.roster && typeof record.roster === 'object'
    ? record.roster as GamesTransferFile['roster']
    : { id: null, name: 'Imported games', season: '', players: [] };
  const rosterPlayers = Array.isArray(roster.players)
    ? roster.players
        .filter((player) =>
          player && typeof player.id === 'string' && typeof player.identityId === 'string',
        )
        .map((player) => ({
          id: player.id,
          identityId: player.identityId,
          firstName: typeof player.firstName === 'string' ? player.firstName : '',
          lastName: typeof player.lastName === 'string' ? player.lastName : '',
          nickname: typeof player.nickname === 'string' ? player.nickname : '',
          jerseyNumber: typeof player.jerseyNumber === 'string' ? player.jerseyNumber : '',
        }))
    : [];
  return {
    format: TRANSFER_FORMATS.games,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    roster: { ...roster, players: rosterPlayers },
    matches,
    opponents: normalizeOpponents(record.opponents),
    nextGameNumber,
  };
}

export function mapImportedMatchPlayers(
  matches: GameDayMatch[],
  sourcePlayers: Pick<Player, 'id' | 'identityId'>[],
  targetPlayers: Pick<Player, 'id' | 'identityId'>[],
): { matches: GameDayMatch[]; unmatchedPlayerIds: string[] } {
  const targetByIdentity = new Map<string, string>();
  const targetIds = new Set(targetPlayers.map((player) => player.id));
  for (const player of targetPlayers) {
    if (player.identityId && !targetByIdentity.has(player.identityId)) {
      targetByIdentity.set(player.identityId, player.id);
    }
  }
  const sourceToTarget = new Map<string, string>();
  for (const player of sourcePlayers) {
    const targetId = targetIds.has(player.id)
      ? player.id
      : player.identityId
        ? targetByIdentity.get(player.identityId)
        : undefined;
    if (targetId) sourceToTarget.set(player.id, targetId);
  }
  const referencedIds = new Set<string>();
  for (const match of matches) {
    for (const id of match.absentPlayerIds ?? []) {
      if (id) referencedIds.add(id);
    }
    for (const player of match.startingLineup ?? []) {
      if (player.playerId) referencedIds.add(player.playerId);
    }
    for (const plan of match.lineupPlans ?? []) {
      for (const player of plan.players) {
        if (player.playerId) referencedIds.add(player.playerId);
      }
    }
    for (const change of match.lineupChanges ?? []) {
      for (const player of change.players) {
        if (player.playerId) referencedIds.add(player.playerId);
      }
    }
    for (const substitution of match.substitutions ?? []) {
      if (substitution.playerOffId) referencedIds.add(substitution.playerOffId);
      if (substitution.playerOnId) referencedIds.add(substitution.playerOnId);
    }
    for (const goal of match.goals) {
      if (goal.scorerPlayerId) referencedIds.add(goal.scorerPlayerId);
      if (goal.assisterPlayerId) referencedIds.add(goal.assisterPlayerId);
    }
    for (const event of match.opponentEvents ?? []) {
      if (event.goalkeeperPlayerId) referencedIds.add(event.goalkeeperPlayerId);
    }
    for (const action of match.actions) {
      if (action.goalkeeperPlayerId) referencedIds.add(action.goalkeeperPlayerId);
      if (action.type === 'good-pass') {
        if (action.fromPlayerId) referencedIds.add(action.fromPlayerId);
        if (action.toPlayerId) referencedIds.add(action.toPlayerId);
      } else if (action.playerId) {
        referencedIds.add(action.playerId);
      }
    }
  }
  const unmatchedPlayerIds = [...referencedIds].filter(
    (id) => !targetIds.has(id) && !sourceToTarget.has(id),
  );
  const mapId = (id: string | null) => (id ? sourceToTarget.get(id) ?? id : null);
  const mapLineupSnapshot = <T extends { players: { playerId: string }[] }>(snapshot: T): T => ({
    ...snapshot,
    players: snapshot.players.map((player) => ({
      ...player,
      playerId: mapId(player.playerId) ?? player.playerId,
    })),
  });
  return {
    unmatchedPlayerIds,
    matches: matches.map((match) => ({
      ...match,
      absentPlayerIds: (match.absentPlayerIds ?? []).map((id) => mapId(id) ?? id),
      startingLineup: (match.startingLineup ?? []).map((player) => ({
        ...player,
        playerId: mapId(player.playerId) ?? player.playerId,
      })),
      ...(match.lineupPlans
        ? { lineupPlans: match.lineupPlans.map(mapLineupSnapshot) }
        : {}),
      ...(match.lineupChanges
        ? { lineupChanges: match.lineupChanges.map(mapLineupSnapshot) }
        : {}),
      substitutions: (match.substitutions ?? []).map((substitution) => ({
        ...substitution,
        playerOffId: mapId(substitution.playerOffId) ?? substitution.playerOffId,
        playerOnId: mapId(substitution.playerOnId) ?? substitution.playerOnId,
      })),
      goals: match.goals.map((goal) => ({
        ...goal,
        scorerPlayerId: mapId(goal.scorerPlayerId),
        assisterPlayerId: mapId(goal.assisterPlayerId),
      })),
      actions: match.actions.map((action) => ({
        ...action,
        ...(action.goalkeeperPlayerId !== undefined
          ? { goalkeeperPlayerId: mapId(action.goalkeeperPlayerId) }
          : {}),
        ...(action.type === 'good-pass'
          ? {
              fromPlayerId: mapId(action.fromPlayerId),
              toPlayerId: mapId(action.toPlayerId),
            }
          : { playerId: mapId(action.playerId) }),
      })),
      opponentEvents: match.opponentEvents.map((event) => ({
        ...event,
        ...(event.goalkeeperPlayerId !== undefined
          ? { goalkeeperPlayerId: mapId(event.goalkeeperPlayerId) }
          : {}),
      })),
    })),
  };
}

export function parseSeasonsTransferFile(json: string): SeasonsTransferFile {
  const record = parseEnvelope(json, TRANSFER_FORMATS.seasons);
  if (!Array.isArray(record.rosters) || record.rosters.length === 0) {
    throw new Error('The season file contains no saved season rosters.');
  }
  if (!Array.isArray(record.clubs) || !Array.isArray(record.teams) || !Array.isArray(record.seasons)) {
    throw new Error('The season file is missing its club, team, or season records.');
  }
  return {
    format: TRANSFER_FORMATS.seasons,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    clubs: record.clubs,
    teams: record.teams,
    seasons: record.seasons,
    rosters: record.rosters,
    opponents: normalizeOpponents(record.opponents),
  };
}

export function parseBackupTransferFile(json: string): BackupTransferFile {
  const record = parseEnvelope(json, TRANSFER_FORMATS.backup);
  if (!record.data || typeof record.data !== 'object' || Array.isArray(record.data)) {
    throw new Error('The backup file is missing its saved data.');
  }
  return {
    format: TRANSFER_FORMATS.backup,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    data: record.data as Record<string, unknown>,
  };
}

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
  'saves',
];

function csvPercentage(stats: PlayerStatValues, metric: 'shootingAccuracy' | 'goalConversion' | 'goalsPerShotOnTarget'): string {
  return getPlayerStatMetricAttempts(stats, metric) > 0
    ? getPlayerStatMetricValue(stats, metric).toFixed(1)
    : '';
}

function csvCell(value: string | number): string {
  const text = String(value);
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
    'Shots faced',
    'Good passes made',
    'Good passes received',
    'Tackles',
    'Saves',
    'Save percentage (saves / (saves + goals conceded))',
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
    for (const player of seasonStats) {
      for (const rosterStats of player.rosters) {
        const roster = seasonRosters.find((item) => item.id === rosterStats.rosterId);
        const sourceRoster = savedTeams.find((item) => item.id === rosterStats.rosterId);
        const club = sourceRoster ? clubs.find((item) => item.id === sourceRoster.clubId) : undefined;
        const team = sourceRoster ? teams.find((item) => item.id === sourceRoster.teamId) : undefined;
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
          rosterStats.stats.saves + rosterStats.stats.goalsConceded
            ? ((rosterStats.stats.saves / (rosterStats.stats.saves + rosterStats.stats.goalsConceded)) * 100).toFixed(1)
            : '',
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
        player.totals.saves + player.totals.goalsConceded
          ? ((player.totals.saves / (player.totals.saves + player.totals.goalsConceded)) * 100).toFixed(1)
          : '',
      ]);
    }
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}
