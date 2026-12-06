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
import {
  getCustomFormations,
  normalizeCustomFormations,
  registerCustomFormations,
  type Formation,
  type Player,
} from './squad';
import {
  normalizeAppButtonOutline,
  normalizeAppButtonShape,
  normalizeAppButtonTexture,
} from '@/constants/uiPreferences';
import { normalizePracticeSessions, type PracticeSession } from './practices';
import type { SavedLineup } from './lineups';

export const TRANSFER_FORMATS = {
  games: 'pitch-control-games',
  seasons: 'pitch-control-seasons',
  practices: 'pitch-control-practices',
  lineups: 'pitch-control-lineups',
  backup: 'pitch-control-backup',
} as const;

const TRANSFER_VERSION = 1;
const MAX_TRANSFER_IMPORT_CHARS = 25 * 1024 * 1024;

export interface GamesTransferFile {
  format: typeof TRANSFER_FORMATS.games;
  version: number;
  exportedAt: string;
  organization?: {
    club: Pick<ClubRecord, 'id' | 'name' | 'abbreviation'>;
    team: Pick<TeamRecord, 'id' | 'name' | 'abbreviation' | 'clubId'>;
    season: SeasonRecord;
  };
  roster: {
    id: string | null;
    name: string;
    season: string;
    players: { id: string; identityId: string; firstName: string; lastName: string; nickname: string; jerseyNumber: string }[];
  };
  matches: GameDayMatch[];
  opponents: OpponentRecord[];
  customFormations: Formation[];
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
  customFormations: Formation[];
}

export interface PracticeTransferFile {
  format: typeof TRANSFER_FORMATS.practices;
  version: number;
  exportedAt: string;
  roster: {
    id: string;
    name: string;
  };
  sessions: PracticeSession[];
}

export interface LineupsTransferFile {
  format: typeof TRANSFER_FORMATS.lineups;
  version: number;
  exportedAt: string;
  roster: {
    id: string;
    name: string;
  };
  savedLineups: SavedLineup[];
  customFormations: Formation[];
}

export interface BackupTransferFile {
  format: typeof TRANSFER_FORMATS.backup;
  version: number;
  exportedAt: string;
  data: Record<string, unknown>;
}

export interface BackupRestorePreviewItem {
  key: string;
  id: string;
  before?: string;
  after?: string;
  changedFields?: string[];
}

export interface BackupRestorePreviewSection {
  label: string;
  replaced: BackupRestorePreviewItem[];
  added: BackupRestorePreviewItem[];
  removed: BackupRestorePreviewItem[];
  unchanged: number;
}

export interface BackupRestorePreview {
  sections: BackupRestorePreviewSection[];
  replaced: number;
  added: number;
  removed: number;
  unchanged: number;
}

export function createGamesTransferFile(
  roster: GamesTransferFile['roster'],
  matches: GameDayMatch[],
  nextGameNumber?: number,
  opponents: OpponentRecord[] = [],
  customFormations: Formation[] = getCustomFormations(),
  organization?: GamesTransferFile['organization'],
): string {
  const normalizedMatches = normalizeGameDayMatches(matches);
  const usedOpponentIds = new Set(normalizedMatches.flatMap((match) => match.opponentId ? [match.opponentId] : []));
  return JSON.stringify({
    format: TRANSFER_FORMATS.games,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    ...(organization ? { organization } : {}),
    roster,
    matches: normalizedMatches,
    opponents: normalizeOpponents(opponents).filter((opponent) => usedOpponentIds.has(opponent.id)),
    customFormations: normalizeCustomFormations(customFormations),
    nextGameNumber: getNextGameNumber(normalizedMatches, nextGameNumber),
  }, null, 2);
}

export function createSeasonsTransferFile(
  data: Omit<SeasonsTransferFile, 'format' | 'version' | 'exportedAt' | 'opponents' | 'customFormations'> & {
    opponents?: OpponentRecord[];
    customFormations?: Formation[];
  },
): string {
  return JSON.stringify({
    format: TRANSFER_FORMATS.seasons,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    ...data,
    opponents: normalizeOpponents(data.opponents),
    customFormations: normalizeCustomFormations(data.customFormations),
  }, null, 2);
}

export function createPracticeTransferFile(
  roster: PracticeTransferFile['roster'],
  sessions: PracticeSession[],
): string {
  return JSON.stringify({
    format: TRANSFER_FORMATS.practices,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    roster,
    sessions: normalizePracticeSessions(sessions),
  }, null, 2);
}

export function parsePracticeTransferFile(json: string): PracticeTransferFile {
  assertTransferSize(json);
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('The practice file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The practice file must contain a JSON object.');
  }
  const record = parsed as Record<string, unknown>;
  const roster = record.roster && typeof record.roster === 'object' && !Array.isArray(record.roster)
    ? record.roster as Record<string, unknown>
    : null;
  if (
    record.format !== TRANSFER_FORMATS.practices ||
    record.version !== TRANSFER_VERSION ||
    !roster ||
    typeof roster.id !== 'string' ||
    !roster.id ||
    typeof roster.name !== 'string' ||
    !Array.isArray(record.sessions) ||
    record.sessions.length === 0
  ) {
    throw new Error('This is not a supported practice archive.');
  }
  const sessions = normalizePracticeSessions(record.sessions);
  if (sessions.length !== record.sessions.length) {
    throw new Error('Some practice sessions are invalid or duplicated. No practices were imported.');
  }
  return {
    format: TRANSFER_FORMATS.practices,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    roster: { id: roster.id, name: roster.name },
    sessions,
  };
}

export function createLineupsTransferFile(
  roster: LineupsTransferFile['roster'],
  savedLineups: SavedLineup[],
  customFormations: Formation[],
): string {
  return JSON.stringify({
    format: TRANSFER_FORMATS.lineups,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    roster,
    savedLineups,
    customFormations: normalizeCustomFormations(customFormations),
  }, null, 2);
}

export function parseLineupsTransferFile(json: string): LineupsTransferFile {
  assertTransferSize(json);
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('The lineup file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('The lineup file must contain a JSON object.');
  }
  const record = parsed as Record<string, unknown>;
  const roster = record.roster && typeof record.roster === 'object' && !Array.isArray(record.roster)
    ? record.roster as Record<string, unknown>
    : null;
  const savedLineups = Array.isArray(record.savedLineups) ? record.savedLineups : null;
  const rawFormations = Array.isArray(record.customFormations) ? record.customFormations : null;
  const customFormations = rawFormations ? normalizeCustomFormations(rawFormations) : [];
  if (
    record.format !== TRANSFER_FORMATS.lineups ||
    record.version !== TRANSFER_VERSION ||
    !roster ||
    typeof roster.id !== 'string' ||
    !roster.id ||
    typeof roster.name !== 'string' ||
    !savedLineups ||
    !rawFormations ||
    (savedLineups.length === 0 && rawFormations.length === 0) ||
    savedLineups.some((lineup) => !lineup || typeof lineup !== 'object' || Array.isArray(lineup)) ||
    customFormations.length !== rawFormations.length
  ) {
    throw new Error('This is not a supported lineup archive.');
  }
  return {
    format: TRANSFER_FORMATS.lineups,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    roster: { id: roster.id, name: roster.name },
    savedLineups: savedLineups as SavedLineup[],
    customFormations,
  };
}

export function createBackupTransferFile(data: Record<string, unknown>): string {
  return JSON.stringify({
    format: TRANSFER_FORMATS.backup,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    data,
  }, null, 2);
}

const REDACTED_PII_FIELDS = new Set([
  'firstName',
  'lastName',
  'nickname',
  'playerName',
  'scorerName',
  'assisterName',
  'fromPlayerName',
  'toPlayerName',
  'turnoverLostPlayerName',
  'playerOffName',
  'playerOnName',
  'opponentPlayerName',
  'fouledPlayerName',
  'restartTakerName',
  'contactName',
  'contactPhone',
  'contactEmail',
  'coachName',
  'coachPhone',
  'coachEmail',
  'notes',
  'description',
]);

function redactBackupPii(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redactBackupPii);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, child]) => [
    key,
    REDACTED_PII_FIELDS.has(key) && typeof child === 'string'
      ? ''
      : redactBackupPii(child),
  ]));
}

export function createRedactedBackupTransferFile(data: Record<string, unknown>): string {
  return createBackupTransferFile(redactBackupPii(data) as Record<string, unknown>);
}

function parseEnvelope(json: string, format: string): Record<string, unknown> {
  assertTransferSize(json);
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

function assertTransferSize(json: string): void {
  if (json.length > MAX_TRANSFER_IMPORT_CHARS) {
    throw new Error('This data file is too large (maximum 25 MB).');
  }
}

export function parseGamesTransferFile(json: string): GamesTransferFile {
  const record = parseEnvelope(json, TRANSFER_FORMATS.games);
  if (!Array.isArray(record.matches)) {
    throw new Error('The match file is missing its match list.');
  }
  if (!record.matches.length) {
    throw new Error('This match file contains no matches.');
  }
  const rawMatches = record.matches as unknown[];
  if (rawMatches.length > 5000) {
    throw new Error('This match archive contains too many matches (maximum 5,000).');
  }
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
  const customFormations = normalizeCustomFormations(record.customFormations);
  const matches = (() => {
    const previous = getCustomFormations();
    try {
      registerCustomFormations([...previous, ...customFormations]);
      return normalizeGameDayMatches(rawMatches);
    } finally {
      registerCustomFormations(previous);
    }
  })();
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
      ['substitutionPlans', normalized.substitutionPlans ?? []],
      ['lineupEditPlans', normalized.lineupEditPlans ?? []],
      ['absentPlayerIds', normalized.absentPlayerIds],
      ['captainPlayerIds', normalized.captainPlayerIds],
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
  let organization: GamesTransferFile['organization'];
  if (record.organization !== undefined) {
    const rawOrganization = record.organization as Record<string, unknown> | null;
    const rawClub = rawOrganization?.club as Record<string, unknown> | null;
    const rawTeam = rawOrganization?.team as Record<string, unknown> | null;
    const rawSeason = rawOrganization?.season as Record<string, unknown> | null;
    const clubId = typeof rawClub?.id === 'string' ? rawClub.id.trim() : '';
    const teamId = typeof rawTeam?.id === 'string' ? rawTeam.id.trim() : '';
    const seasonId = typeof rawSeason?.id === 'string' ? rawSeason.id.trim() : '';
    const clubName = typeof rawClub?.name === 'string' ? rawClub.name.trim() : '';
    const teamName = typeof rawTeam?.name === 'string' ? rawTeam.name.trim() : '';
    const seasonName = typeof rawSeason?.name === 'string' ? rawSeason.name.trim() : '';
    const startDate = typeof rawSeason?.startDate === 'string' ? rawSeason.startDate : '';
    const endDate = typeof rawSeason?.endDate === 'string' ? rawSeason.endDate : '';
    if (
      !rawOrganization ||
      !rawClub ||
      !rawTeam ||
      !rawSeason ||
      !clubId ||
      !teamId ||
      !seasonId ||
      !clubName ||
      !teamName ||
      !seasonName ||
      rawTeam.clubId !== clubId ||
      !isValidDateValue(startDate) ||
      !isValidDateValue(endDate) ||
      startDate > endDate
    ) {
      throw new Error('The match file contains incomplete club, team, or season details.');
    }
    organization = {
      club: {
        id: clubId,
        name: clubName,
        abbreviation: typeof rawClub.abbreviation === 'string' ? rawClub.abbreviation : '',
      },
      team: {
        id: teamId,
        name: teamName,
        abbreviation: typeof rawTeam.abbreviation === 'string' ? rawTeam.abbreviation : '',
        clubId,
      },
      season: { id: seasonId, name: seasonName, startDate, endDate },
    };
  }
  return {
    format: TRANSFER_FORMATS.games,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    ...(organization ? { organization } : {}),
    roster: { ...roster, players: rosterPlayers },
    matches,
    opponents: normalizeOpponents(record.opponents),
    customFormations,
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
    for (const id of match.captainPlayerIds ?? []) {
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
    for (const plan of match.substitutionPlans ?? []) {
      if (plan.playerOffId) referencedIds.add(plan.playerOffId);
      if (plan.playerOnId) referencedIds.add(plan.playerOnId);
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
      captainPlayerIds: (match.captainPlayerIds ?? []).map((id) => mapId(id) ?? id),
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
      substitutionPlans: (match.substitutionPlans ?? []).map((plan) => ({
        ...plan,
        playerOffId: mapId(plan.playerOffId) ?? plan.playerOffId,
        playerOnId: mapId(plan.playerOnId) ?? plan.playerOnId,
      })),
      lineupEditPlans: (match.lineupEditPlans ?? []).map((batch) => ({
        ...batch,
        edits: batch.edits.map((edit) => edit.kind === 'substitution'
          ? {
              ...edit,
              playerOffId: mapId(edit.playerOffId) ?? edit.playerOffId,
              playerOnId: mapId(edit.playerOnId) ?? edit.playerOnId,
            }
          : {
              ...edit,
              playerAId: mapId(edit.playerAId) ?? edit.playerAId,
              playerBId: mapId(edit.playerBId) ?? edit.playerBId,
            }),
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
        ...(event.turnoverLostPlayerId !== undefined
          ? { turnoverLostPlayerId: mapId(event.turnoverLostPlayerId) }
          : {}),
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
  if (
    record.rosters.length > 2000 ||
    record.clubs.length > 2000 ||
    record.teams.length > 5000 ||
    record.seasons.length > 5000
  ) {
    throw new Error('This season archive contains too many records.');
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
    customFormations: normalizeCustomFormations(record.customFormations),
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

function transferRecords(value: unknown): Record<string, unknown>[] {
  return Array.isArray(value)
    ? value.filter((item): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item))
    : [];
}

function transferRecordId(record: Record<string, unknown>): string {
  return typeof record.id === 'string' ? record.id : '';
}

function backupItemLabel(record: Record<string, unknown>, fallback: string): string {
  if (typeof record._previewLabel === 'string') return record._previewLabel;
  const scorer = typeof record.scorerName === 'string' ? record.scorerName.trim() : '';
  const player = typeof record.playerName === 'string' ? record.playerName.trim() : '';
  const passer = typeof record.fromPlayerName === 'string' ? record.fromPlayerName.trim() : '';
  const receiver = typeof record.toPlayerName === 'string' ? record.toPlayerName.trim() : '';
  const playerOff = typeof record.playerOffName === 'string' ? record.playerOffName.trim() : '';
  const playerOn = typeof record.playerOnName === 'string' ? record.playerOnName.trim() : '';
  const type = typeof record.type === 'string'
    ? record.type.replace(/-/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
    : '';
  const eventTypeLabel = record.type === 'good-pass' ? 'Key pass' : type;
  if (scorer) return `Goal · ${scorer}`;
  if (playerOff || playerOn) return `Substitution · ${playerOff || 'Unknown'} → ${playerOn || 'Unknown'}`;
  if (passer || receiver) return `Pass · ${passer || 'Unknown'} → ${receiver || 'Unknown'}`;
  if (eventTypeLabel && player) return `${eventTypeLabel} · ${player}`;
  const nickname = typeof record.nickname === 'string' ? record.nickname.trim() : '';
  const firstName = typeof record.firstName === 'string' ? record.firstName.trim() : '';
  const lastName = typeof record.lastName === 'string' ? record.lastName.trim() : '';
  const playerName = [firstName, lastName].filter(Boolean).join(' ');
  if (nickname || playerName) {
    const jersey = typeof record.jerseyNumber === 'string' && record.jerseyNumber
      ? ` #${record.jerseyNumber}`
      : '';
    return `${nickname || playerName}${jersey}`;
  }
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  const opponent = typeof record.opponentName === 'string' ? record.opponentName.trim() : '';
  const date = typeof record.date === 'string' ? record.date.trim() : '';
  if (opponent) return [date, `vs ${opponent}`].filter(Boolean).join(' · ');
  return name || (typeof record.label === 'string' ? record.label : '') || `${fallback} ${transferRecordId(record)}`;
}

function stableSerialize(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (Array.isArray(value)) return `[${value.map(stableSerialize).join(',')}]`;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map((key) => `${JSON.stringify(key)}:${stableSerialize(record[key])}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

function changedRecordFields(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
): string[] {
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((key) => (
    !key.startsWith('_') &&
    key !== 'id' &&
    stableSerialize(before[key]) !== stableSerialize(after[key])
  ));
}

function compareBackupRecords(
  label: string,
  existingValue: unknown,
  backupValue: unknown,
  fallback: string,
): BackupRestorePreviewSection {
  const existing = new Map(
    transferRecords(existingValue)
      .filter((record) => transferRecordId(record))
      .map((record) => [transferRecordId(record), record]),
  );
  const incoming = new Map(
    transferRecords(backupValue)
      .filter((record) => transferRecordId(record))
      .map((record) => [transferRecordId(record), record]),
  );
  const section: BackupRestorePreviewSection = {
    label,
    replaced: [],
    added: [],
    removed: [],
    unchanged: 0,
  };

  for (const [id, after] of incoming) {
    const before = existing.get(id);
    if (!before) {
      section.added.push({
        key: id,
        id: typeof after._previewId === 'string' ? after._previewId : id,
        after: backupItemLabel(after, fallback),
      });
      continue;
    }
    const changedFields = changedRecordFields(before, after);
    if (!changedFields.length) {
      section.unchanged += 1;
      continue;
    }
    section.replaced.push({
      key: id,
      id: typeof after._previewId === 'string' ? after._previewId : id,
      before: backupItemLabel(before, fallback),
      after: backupItemLabel(after, fallback),
      changedFields,
    });
  }

  for (const [id, before] of existing) {
    if (!incoming.has(id)) {
      section.removed.push({
        key: id,
        id: typeof before._previewId === 'string' ? before._previewId : id,
        before: backupItemLabel(before, fallback),
      });
    }
  }
  return section;
}

function scopedRosterRecords(data: Record<string, unknown>, field: string, fallback: string) {
  const rosters = transferRecords(data.savedTeams);
  const activeTeamId = typeof data.activeTeamId === 'string' ? data.activeTeamId : '';
  if (!rosters.some((roster) => transferRecordId(roster) === activeTeamId) && Array.isArray(data[field])) {
    rosters.push({ id: '__current-roster__', name: 'Current roster', [field]: data[field] });
  }
  return rosters.flatMap((roster) => {
    const rosterId = transferRecordId(roster);
    const rosterName = typeof roster.name === 'string' && roster.name ? roster.name : 'Season roster';
    return transferRecords(roster[field]).flatMap((record) => {
      const id = transferRecordId(record);
      if (!id) return [];
      return [{
        ...record,
        id: JSON.stringify([rosterId, id]),
        _previewId: id,
        _previewLabel: `${rosterName} · ${backupItemLabel(record, fallback)}`,
      }];
    });
  });
}

function scopedMatchRecords(data: Record<string, unknown>, field: string, fallback: string) {
  const rosters = transferRecords(data.savedTeams);
  const activeTeamId = typeof data.activeTeamId === 'string' ? data.activeTeamId : '';
  if (!rosters.some((roster) => transferRecordId(roster) === activeTeamId) && Array.isArray(data.matches)) {
    rosters.push({ id: '__current-roster__', name: 'Current roster', matches: data.matches });
  }
  return rosters.flatMap((roster) => {
    const rosterId = transferRecordId(roster);
    const rosterName = typeof roster.name === 'string' && roster.name ? roster.name : 'Season roster';
    return transferRecords(roster.matches).flatMap((match) => {
      const matchId = transferRecordId(match);
      if (!matchId) return [];
      return transferRecords(match[field]).flatMap((record) => {
        const eventId = transferRecordId(record);
        if (!eventId) return [];
        return [{
          ...record,
          id: JSON.stringify([rosterId, matchId, eventId]),
          _previewId: eventId,
          _previewLabel: `${rosterName} · ${backupItemLabel(match, 'Match')} · ${backupItemLabel(record, fallback)}`,
        }];
      });
    });
  });
}

const BACKUP_SETTING_LABELS: Record<string, string> = {
  activeTeamId: 'Selected team',
  activeMatchId: 'Selected match',
  darkMode: 'Dark mode',
  colorTheme: 'Color theme',
  dateFormat: 'Date format',
  scoreboardLabelMode: 'Scoreboard labels',
  ourScoreSide: 'Scoreboard side',
  scoreboardLayout: 'Scoreboard layout',
  scoreboardShowPeriod: 'Show half or quarter',
  scoreboardQuickStats: 'Scoreboard counters',
  showEventTrackingHeader: 'Show Track Events heading',
  centerEventTeamLabels: 'Center event team labels',
  otherEventsHeaderMode: 'Other Events heading',
  eventPlayerView: 'Event player view',
  wearableLayout: 'Wear OS layout',
  textSize: 'Text size',
  buttonSpacing: 'Button spacing',
  buttonShape: 'Button shape',
  buttonTexture: 'Button texture',
  buttonOutline: 'Button outline',
  interfaceScale: 'Interface scale',
  tabBarSpacing: 'Tab bar spacing',
  lineupDisplay: 'Lineup display',
  rosterDisplay: 'Roster display',
  clubRestartRules: 'Club restart rules',
};

function backupSettingValueLabel(value: unknown): string {
  if (typeof value === 'boolean') return value ? 'On' : 'Off';
  if (typeof value === 'string') return value || 'Not set';
  if (typeof value === 'number') return String(value);
  if (Array.isArray(value)) return `${value.length} entries`;
  if (value && typeof value === 'object') return `${Object.keys(value).length} settings`;
  return 'Not set';
}

function backupSettingsRecords(data: Record<string, unknown>) {
  const legacyButtonStyle = data.buttonStyle;
  const settings: Record<string, unknown> = {
    ...data,
    buttonShape: normalizeAppButtonShape(data.buttonShape, legacyButtonStyle),
    buttonTexture: normalizeAppButtonTexture(data.buttonTexture, legacyButtonStyle),
    buttonOutline: normalizeAppButtonOutline(data.buttonOutline, legacyButtonStyle),
  };
  return Object.entries(BACKUP_SETTING_LABELS).map(([key, label]) => ({
    id: key,
    value: settings[key],
    _previewLabel: `${label}: ${backupSettingValueLabel(settings[key])}`,
  }));
}

export function buildBackupRestorePreview(
  existingData: Record<string, unknown>,
  backupData: Record<string, unknown>,
): BackupRestorePreview {
  const currentRosters = transferRecords(existingData.savedTeams);
  const backupRosters = transferRecords(backupData.savedTeams);
  const sections = [
    compareBackupRecords('Season rosters', currentRosters, backupRosters, 'Roster'),
    compareBackupRecords('Custom formations', existingData.customFormations, backupData.customFormations, 'Formation'),
    compareBackupRecords('Clubs', existingData.clubs, backupData.clubs, 'Club'),
    compareBackupRecords('Teams', existingData.teams, backupData.teams, 'Team'),
    compareBackupRecords('Seasons', existingData.seasons, backupData.seasons, 'Season'),
    compareBackupRecords('Players', scopedRosterRecords(existingData, 'players', 'Player'), scopedRosterRecords(backupData, 'players', 'Player'), 'Player'),
    compareBackupRecords('Saved lineups', scopedRosterRecords(existingData, 'savedLineups', 'Lineup'), scopedRosterRecords(backupData, 'savedLineups', 'Lineup'), 'Lineup'),
    compareBackupRecords('Matches', scopedRosterRecords(existingData, 'matches', 'Match'), scopedRosterRecords(backupData, 'matches', 'Match'), 'Match'),
    compareBackupRecords('Goals', scopedMatchRecords(existingData, 'goals', 'Goal'), scopedMatchRecords(backupData, 'goals', 'Goal'), 'Goal'),
    compareBackupRecords('Team events', scopedMatchRecords(existingData, 'actions', 'Event'), scopedMatchRecords(backupData, 'actions', 'Event'), 'Event'),
    compareBackupRecords('Opponent events', scopedMatchRecords(existingData, 'opponentEvents', 'Event'), scopedMatchRecords(backupData, 'opponentEvents', 'Event'), 'Event'),
    compareBackupRecords('Substitutions', scopedMatchRecords(existingData, 'substitutions', 'Substitution'), scopedMatchRecords(backupData, 'substitutions', 'Substitution'), 'Substitution'),
    compareBackupRecords('Planned substitutions', scopedMatchRecords(existingData, 'substitutionPlans', 'Substitution plan'), scopedMatchRecords(backupData, 'substitutionPlans', 'Substitution plan'), 'Substitution plan'),
    compareBackupRecords('Queued lineup changes', scopedMatchRecords(existingData, 'lineupEditPlans', 'Queued lineup change'), scopedMatchRecords(backupData, 'lineupEditPlans', 'Queued lineup change'), 'Queued lineup change'),
    compareBackupRecords('Lineup plans', scopedMatchRecords(existingData, 'lineupPlans', 'Lineup plan'), scopedMatchRecords(backupData, 'lineupPlans', 'Lineup plan'), 'Lineup plan'),
    compareBackupRecords('Lineup changes', scopedMatchRecords(existingData, 'lineupChanges', 'Lineup change'), scopedMatchRecords(backupData, 'lineupChanges', 'Lineup change'), 'Lineup change'),
    compareBackupRecords('Opponents', existingData.opponents, backupData.opponents, 'Opponent'),
    compareBackupRecords('App settings', backupSettingsRecords(existingData), backupSettingsRecords(backupData), 'Setting'),
  ].filter((section) => section.replaced.length || section.added.length || section.removed.length || section.unchanged);
  return {
    sections,
    replaced: sections.reduce((sum, section) => sum + section.replaced.length, 0),
    added: sections.reduce((sum, section) => sum + section.added.length, 0),
    removed: sections.reduce((sum, section) => sum + section.removed.length, 0),
    unchanged: sections.reduce((sum, section) => sum + section.unchanged, 0),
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
