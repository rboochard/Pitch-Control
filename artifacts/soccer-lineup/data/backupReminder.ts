export const BACKUP_REMINDER_INTERVAL_DAYS = 30;
export const BACKUP_REMINDER_SNOOZE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface BackupReminderState {
  lastBackupAt: string | null;
  snoozedUntil: string | null;
}

export function emptyBackupReminderState(): BackupReminderState {
  return { lastBackupAt: null, snoozedUntil: null };
}

function normalizeDate(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  return Number.isFinite(Date.parse(value)) ? value : null;
}

export function normalizeBackupReminderState(value: unknown): BackupReminderState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return emptyBackupReminderState();
  }
  const record = value as Record<string, unknown>;
  return {
    lastBackupAt: normalizeDate(record.lastBackupAt),
    snoozedUntil: normalizeDate(record.snoozedUntil),
  };
}

export function parseBackupReminderState(raw: string | null): BackupReminderState {
  if (!raw) return emptyBackupReminderState();
  try {
    return normalizeBackupReminderState(JSON.parse(raw));
  } catch {
    return emptyBackupReminderState();
  }
}

export function isBackupReminderDue(
  state: BackupReminderState,
  now: Date = new Date(),
): boolean {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) return false;
  if (state.snoozedUntil) {
    const snoozedUntil = Date.parse(state.snoozedUntil);
    if (Number.isFinite(snoozedUntil) && snoozedUntil > nowMs) return false;
  }
  if (state.lastBackupAt) {
    const lastBackupAt = Date.parse(state.lastBackupAt);
    if (Number.isFinite(lastBackupAt)) {
      if (nowMs - lastBackupAt < BACKUP_REMINDER_INTERVAL_DAYS * DAY_MS) return false;
    }
  }
  return true;
}

export function hasBackupData(data: {
  players: readonly unknown[];
  savedTeams: readonly unknown[];
  matches: readonly unknown[];
  practiceSessions: readonly unknown[];
  savedLineups: readonly unknown[];
  customFormations: readonly unknown[];
  clubs: readonly unknown[];
  teams: readonly unknown[];
  seasons: readonly unknown[];
  opponents: readonly unknown[];
}): boolean {
  return data.players.length > 0
    || data.savedTeams.length > 0
    || data.matches.length > 0
    || data.practiceSessions.length > 0
    || data.savedLineups.length > 0
    || data.customFormations.length > 0
    || data.clubs.length > 0
    || data.teams.length > 0
    || data.seasons.length > 0
    || data.opponents.length > 0;
}

export function markBackupCompletedState(
  now: Date = new Date(),
): BackupReminderState {
  return {
    lastBackupAt: now.toISOString(),
    snoozedUntil: null,
  };
}

export function snoozeBackupReminderState(
  state: BackupReminderState,
  now: Date = new Date(),
): BackupReminderState {
  return {
    ...state,
    snoozedUntil: new Date(now.getTime() + BACKUP_REMINDER_SNOOZE_DAYS * DAY_MS).toISOString(),
  };
}
