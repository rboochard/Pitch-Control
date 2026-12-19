import { RATING_ATTRIBUTES, type AttributeKey, type Player } from './squad';

export type PracticeAttendanceStatus = 'present' | 'absent' | 'excused';

export interface PracticeAttendanceEntry {
  playerId: string;
  playerName: string;
  jerseyNumber: string;
  status: PracticeAttendanceStatus | null;
}

export interface PracticeDrill {
  id: string;
  name: string;
  notes: string;
  skillKeys: AttributeKey[];
}

export interface PracticeSkillObservation {
  id: string;
  playerId: string;
  playerName: string;
  skillKey: AttributeKey | null;
  rating: number | null;
  notes: string;
  drillId: string | null;
  recordedAt: string;
  ratingSuggestionAppliedAt?: string;
}

export interface PracticeSession {
  id: string;
  date: string;
  time: string | null;
  title: string;
  notes: string;
  attendance: PracticeAttendanceEntry[];
  drills: PracticeDrill[];
  observations: PracticeSkillObservation[];
  createdAt: string;
  updatedAt: string;
}

export const PRACTICE_ATTENDANCE_OPTIONS: {
  id: PracticeAttendanceStatus;
  label: string;
}[] = [
  { id: 'present', label: 'Present' },
  { id: 'absent', label: 'Absent' },
  { id: 'excused', label: 'Excused' },
];

export const PRACTICE_SKILL_RATINGS = [
  { value: 1, label: 'Starting' },
  { value: 2, label: 'Developing' },
  { value: 3, label: 'Practicing' },
  { value: 4, label: 'Consistent' },
  { value: 5, label: 'Strong' },
] as const;

const VALID_SKILL_KEYS = new Set(
  Object.values(RATING_ATTRIBUTES).flat().map(({ key }) => key),
);
const VALID_ATTENDANCE_STATUSES = new Set<PracticeAttendanceStatus>(
  PRACTICE_ATTENDANCE_OPTIONS.map(({ id }) => id),
);

function boundedText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

export function isPracticeDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function localPracticeDate(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function createPracticeId(prefix = 'practice'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

export function createPracticeSession(
  players: Pick<Player, 'id' | 'firstName' | 'lastName' | 'nickname' | 'jerseyNumber'>[],
  date = localPracticeDate(),
): PracticeSession {
  const now = new Date().toISOString();
  return {
    id: createPracticeId(),
    date: isPracticeDate(date) ? date : localPracticeDate(),
    time: null,
    title: '',
    notes: '',
    attendance: players.map((player) => ({
      playerId: player.id,
      playerName: player.nickname.trim() || [player.firstName, player.lastName].filter(Boolean).join(' ').trim(),
      jerseyNumber: player.jerseyNumber,
      status: null,
    })),
    drills: [],
    observations: [],
    createdAt: now,
    updatedAt: now,
  };
}

function normalizeSkillKeys(value: unknown): AttributeKey[] {
  if (!Array.isArray(value)) return [];
  const keys = new Set<AttributeKey>();
  for (const item of value) {
    if (typeof item === 'string' && VALID_SKILL_KEYS.has(item as AttributeKey)) {
      keys.add(item as AttributeKey);
    }
  }
  return [...keys];
}

function normalizeAttendance(value: unknown): PracticeAttendanceEntry[] {
  if (!Array.isArray(value)) return [];
  const byPlayer = new Map<string, PracticeAttendanceEntry>();
  for (const item of value.slice(0, 100)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const entry = item as Partial<PracticeAttendanceEntry>;
    const playerId = boundedText(entry.playerId, 100);
    if (!playerId || byPlayer.has(playerId)) continue;
    const status = typeof entry.status === 'string' &&
      VALID_ATTENDANCE_STATUSES.has(entry.status as PracticeAttendanceStatus)
      ? entry.status as PracticeAttendanceStatus
      : null;
    byPlayer.set(playerId, {
      playerId,
      playerName: boundedText(entry.playerName, 100) || 'Former player',
      jerseyNumber: boundedText(entry.jerseyNumber, 12),
      status,
    });
  }
  return [...byPlayer.values()];
}

function normalizeDrills(value: unknown): PracticeDrill[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  const drills: PracticeDrill[] = [];
  for (const item of value.slice(0, 80)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const candidate = item as Partial<PracticeDrill>;
    const id = boundedText(candidate.id, 100);
    const name = boundedText(candidate.name, 100);
    if (!id || ids.has(id) || !name) continue;
    ids.add(id);
    drills.push({
      id,
      name,
      notes: boundedText(candidate.notes, 1000),
      skillKeys: normalizeSkillKeys(candidate.skillKeys),
    });
  }
  return drills;
}

function normalizeObservations(value: unknown, drillIds: Set<string>): PracticeSkillObservation[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  const observations: PracticeSkillObservation[] = [];
  for (const item of value.slice(0, 500)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const candidate = item as Partial<PracticeSkillObservation>;
    const id = boundedText(candidate.id, 100);
    const playerId = boundedText(candidate.playerId, 100);
    const skillKey = typeof candidate.skillKey === 'string' &&
      VALID_SKILL_KEYS.has(candidate.skillKey as AttributeKey)
      ? candidate.skillKey as AttributeKey
      : null;
    const notes = boundedText(candidate.notes, 1000);
    if (
      !id ||
      ids.has(id) ||
      !playerId ||
      (!skillKey && !notes)
    ) continue;
    ids.add(id);
    const rating = typeof candidate.rating === 'number' &&
      Number.isInteger(candidate.rating) &&
      candidate.rating >= 1 &&
      candidate.rating <= 5
      ? candidate.rating
      : null;
    if (!skillKey && rating !== null) continue;
    observations.push({
      id,
      playerId,
      playerName: boundedText(candidate.playerName, 100) || 'Former player',
      skillKey,
      rating,
      notes,
      drillId: skillKey && typeof candidate.drillId === 'string' && drillIds.has(candidate.drillId)
        ? candidate.drillId
        : null,
      recordedAt: typeof candidate.recordedAt === 'string' && !Number.isNaN(Date.parse(candidate.recordedAt))
        ? candidate.recordedAt
        : '',
      ...(typeof candidate.ratingSuggestionAppliedAt === 'string' &&
        !Number.isNaN(Date.parse(candidate.ratingSuggestionAppliedAt))
        ? { ratingSuggestionAppliedAt: candidate.ratingSuggestionAppliedAt }
        : {}),
    });
  }
  return observations;
}

export function normalizePracticeSessions(value: unknown): PracticeSession[] {
  if (!Array.isArray(value)) return [];
  const ids = new Set<string>();
  const sessions: PracticeSession[] = [];
  for (const item of value.slice(0, 500)) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const candidate = item as Partial<PracticeSession>;
    const id = boundedText(candidate.id, 100);
    if (!id || ids.has(id) || !isPracticeDate(candidate.date)) continue;
    ids.add(id);
    const drills = normalizeDrills(candidate.drills);
    const drillIds = new Set(drills.map(({ id: drillId }) => drillId));
    const fallbackTimestamp = `${candidate.date}T12:00:00.000Z`;
    const createdAt = typeof candidate.createdAt === 'string' && !Number.isNaN(Date.parse(candidate.createdAt))
      ? candidate.createdAt
      : fallbackTimestamp;
    const updatedAt = typeof candidate.updatedAt === 'string' && !Number.isNaN(Date.parse(candidate.updatedAt))
      ? candidate.updatedAt
      : createdAt;
    sessions.push({
      id,
      date: candidate.date,
      time: typeof candidate.time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(candidate.time)
        ? candidate.time
        : null,
      title: boundedText(candidate.title, 100),
      notes: boundedText(candidate.notes, 2000),
      attendance: normalizeAttendance(candidate.attendance),
      drills,
      observations: normalizeObservations(candidate.observations, drillIds),
      createdAt,
      updatedAt,
    });
  }
  return sessions.sort((first, second) =>
    second.date.localeCompare(first.date) || second.createdAt.localeCompare(first.createdAt),
  );
}

export function mergePracticeSessions(
  existingValue: unknown,
  incomingValue: unknown,
): { sessions: PracticeSession[]; added: number; skipped: number } {
  const existing = normalizePracticeSessions(existingValue);
  const incoming = normalizePracticeSessions(incomingValue);
  const existingIds = new Set(existing.map(({ id }) => id));
  const additions = incoming.filter(({ id }) => !existingIds.has(id));
  return {
    sessions: normalizePracticeSessions([...existing, ...additions]),
    added: additions.length,
    skipped: incoming.length - additions.length,
  };
}

/**
 * Returns the inclusive dates selected by a weekly practice schedule.
 * Weekdays use JavaScript's Sunday=0 through Saturday=6 convention.
 */
export function generatePracticeDates(
  startDate: string,
  endDate: string,
  weekdays: number[],
): string[] {
  if (!isPracticeDate(startDate) || !isPracticeDate(endDate) || startDate > endDate) return [];
  const selectedDays = new Set(weekdays.filter((day) => Number.isInteger(day) && day >= 0 && day <= 6));
  if (!selectedDays.size) return [];

  const dates: string[] = [];
  const current = new Date(`${startDate}T12:00:00`);
  const last = new Date(`${endDate}T12:00:00`);
  while (current <= last) {
    if (selectedDays.has(current.getDay())) {
      dates.push(localPracticeDate(current));
      if (dates.length > 500) return [];
    }
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export interface PracticeSkillHistoryEntry {
  sessionId: string;
  observationId: string;
  date: string;
  drillName: string;
  rating: number | null;
  notes: string;
  recordedAt: string;
  ratingSuggestionAppliedAt?: string;
}

/** Groups skill check-ins by player and skill in one pass over the sessions. */
export function buildPracticeSkillHistoryIndex(
  sessions: PracticeSession[],
): Map<string, PracticeSkillHistoryEntry[]> {
  const drillNames = new Map(
    sessions.flatMap((session) => session.drills.map((drill) => [drill.id, drill.name] as const)),
  );
  const index = new Map<string, PracticeSkillHistoryEntry[]>();
  sessions.forEach((session) => {
    session.observations.forEach((observation) => {
      if (!observation.skillKey) return;
      const key = `${observation.playerId}:${observation.skillKey}`;
      const entries = index.get(key) ?? [];
      entries.push({
        sessionId: session.id,
        observationId: observation.id,
        date: session.date,
        drillName: observation.drillId ? drillNames.get(observation.drillId) ?? '' : '',
        rating: observation.rating,
        notes: observation.notes,
        recordedAt: observation.recordedAt,
        ...(observation.ratingSuggestionAppliedAt
          ? { ratingSuggestionAppliedAt: observation.ratingSuggestionAppliedAt }
          : {}),
      });
      index.set(key, entries);
    });
  });
  index.forEach((entries) => {
    entries.sort((first, second) =>
      second.date.localeCompare(first.date) ||
      second.recordedAt.localeCompare(first.recordedAt) ||
      second.sessionId.localeCompare(first.sessionId),
    );
  });
  return index;
}

export function getPracticeSkillHistory(
  sessions: PracticeSession[],
  playerId: string,
  skillKey: AttributeKey,
): PracticeSkillHistoryEntry[] {
  return buildPracticeSkillHistoryIndex(sessions).get(`${playerId}:${skillKey}`) ?? [];
}

export function skillLabelForPractice(skillKey: AttributeKey): string {
  for (const attributes of Object.values(RATING_ATTRIBUTES)) {
    const match = attributes.find((attribute) => attribute.key === skillKey);
    if (match) return match.label;
  }
  return skillKey;
}
