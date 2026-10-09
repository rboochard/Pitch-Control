import { getPlayerSeasonStats, type PlayerStatsRoster, type PlayerStatValues } from './playerStats';
import type { ClubRecord, SeasonRecord, TeamRecord } from './organizations';
import type { GameDayMatch } from './gameday';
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
  roster: { id: string | null; name: string; season: string };
  matches: GameDayMatch[];
}

export interface SeasonsTransferFile {
  format: typeof TRANSFER_FORMATS.seasons;
  version: number;
  exportedAt: string;
  clubs: unknown[];
  teams: unknown[];
  seasons: unknown[];
  rosters: unknown[];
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
): string {
  return JSON.stringify({
    format: TRANSFER_FORMATS.games,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    roster,
    matches,
  }, null, 2);
}

export function createSeasonsTransferFile(data: Omit<SeasonsTransferFile, 'format' | 'version' | 'exportedAt'>): string {
  return JSON.stringify({
    format: TRANSFER_FORMATS.seasons,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    ...data,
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
  const roster = record.roster && typeof record.roster === 'object'
    ? record.roster as GamesTransferFile['roster']
    : { id: null, name: 'Imported games', season: '' };
  return {
    format: TRANSFER_FORMATS.games,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    roster,
    matches: record.matches as GameDayMatch[],
  };
}

export function parseSeasonsTransferFile(json: string): SeasonsTransferFile {
  const record = parseEnvelope(json, TRANSFER_FORMATS.seasons);
  if (!Array.isArray(record.rosters) || record.rosters.length === 0) {
    throw new Error('The season file contains no saved season rosters.');
  }
  return {
    format: TRANSFER_FORMATS.seasons,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    clubs: Array.isArray(record.clubs) ? record.clubs : [],
    teams: Array.isArray(record.teams) ? record.teams : [],
    seasons: Array.isArray(record.seasons) ? record.seasons : [],
    rosters: record.rosters,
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

const STAT_COLUMNS: (keyof PlayerStatValues)[] = [
  'goals',
  'assists',
  'goodPassesMade',
  'goodPassesReceived',
  'tackles',
  'saves',
];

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
    'Assists',
    'Good passes made',
    'Good passes received',
    'Tackles',
    'Saves',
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
        const club = roster ? clubs.find((item) => item.name === roster.clubName) : undefined;
        const team = roster ? teams.find((item) => item.name === roster.teamName) : undefined;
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
          ...STAT_COLUMNS.map((key) => rosterStats.stats[key]),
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
        ...STAT_COLUMNS.map((key) => player.totals[key]),
      ]);
    }
  }
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}
