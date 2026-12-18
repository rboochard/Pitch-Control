import type { GameDayMatch } from './gameday';
import type {
  ClubRecord,
  OpponentRecord,
  SeasonRecord,
  TeamRecord,
} from './organizations';
import type { Formation } from './squad';
import type { PracticeSession } from './practices';
import type { SavedLineup } from './lineups';

export const TRANSFER_FORMATS = {
  games: 'pitch-control-games',
  seasons: 'pitch-control-seasons',
  practices: 'pitch-control-practices',
  lineups: 'pitch-control-lineups',
  backup: 'pitch-control-backup',
} as const;

export const TRANSFER_VERSION = 1;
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

export function parseEnvelope(json: string, format: string): Record<string, unknown> {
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

export function assertTransferSize(json: string): void {
  if (json.length > MAX_TRANSFER_IMPORT_CHARS) {
    throw new Error('This data file is too large (maximum 25 MB).');
  }
}
