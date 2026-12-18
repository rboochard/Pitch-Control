import { normalizeOpponents, type OpponentRecord } from './organizations';
import { normalizeCustomFormations, type Formation } from './squad';
import { normalizePracticeSessions, type PracticeSession } from './practices';
import type { SavedLineup } from './lineups';
import {
  TRANSFER_FORMATS,
  TRANSFER_VERSION,
  assertTransferSize,
  parseEnvelope,
  type BackupTransferFile,
  type LineupsTransferFile,
  type PracticeTransferFile,
  type SeasonsTransferFile,
} from './transferFormat';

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
