import { FORMATIONS } from './squad';

export const GOAL_TYPE_OPTIONS = [
  { id: 'open-play', label: 'Open play' },
  { id: 'penalty', label: 'Penalty' },
  { id: 'free-kick', label: 'Free kick' },
  { id: 'corner', label: 'Corner' },
  { id: 'header', label: 'Header' },
  { id: 'other', label: 'Other' },
] as const;

export type GoalType = (typeof GOAL_TYPE_OPTIONS)[number]['id'];

export const MATCH_ACTION_OPTIONS = [
  { id: 'good-pass', label: 'Good pass' },
  { id: 'good-tackle', label: 'Good tackle' },
  { id: 'good-save', label: 'Good save' },
] as const;

export type MatchActionType = (typeof MATCH_ACTION_OPTIONS)[number]['id'];

export type MatchStatus = 'scheduled' | 'first-half' | 'halftime' | 'second-half' | 'ended';

export interface MatchStarter {
  playerId: string;
  playerName: string;
  slotId: string;
  positionCode: string;
}

export interface MatchSubstitution {
  id: string;
  playerOffId: string;
  playerOffName: string;
  playerOnId: string;
  playerOnName: string;
  slotId: string;
  minute: number;
  recordedAt: string;
}

export interface OpponentMatchEvent {
  id: string;
  type: 'shot' | 'goal';
  minute: number;
  recordedAt: string;
}

export interface MatchGoal {
  id: string;
  scorerPlayerId: string | null;
  scorerName: string;
  assisterPlayerId: string | null;
  assisterName: string | null;
  type: GoalType;
  notes: string;
  recordedAt: string;
}

export interface MatchAction {
  id: string;
  type: MatchActionType;
  playerId: string | null;
  playerName: string | null;
  fromPlayerId: string | null;
  fromPlayerName: string | null;
  toPlayerId: string | null;
  toPlayerName: string | null;
  notes: string;
  recordedAt: string;
}

export type NewMatchAction =
  | { type: 'good-pass'; fromPlayerId: string; toPlayerId: string; notes?: string }
  | { type: 'good-tackle' | 'good-save'; playerId: string; notes?: string };

export interface GameDayMatch {
  id: string;
  gameNumber: number;
  opponentName: string;
  date: string;
  time: string;
  location: string;
  opponentFormationId: string | null;
  opponentRoster: string[];
  goals: MatchGoal[];
  actions: MatchAction[];
  absentPlayerIds: string[];
  selectedStarterPlayerIds: string[];
  status: MatchStatus;
  elapsedSeconds: number;
  clockStartedAt: string | null;
  startingLineup: MatchStarter[];
  substitutions: MatchSubstitution[];
  opponentEvents: OpponentMatchEvent[];
}

const validGoalTypes = new Set<string>(GOAL_TYPE_OPTIONS.map(({ id }) => id));
const validActionTypes = new Set<string>(MATCH_ACTION_OPTIONS.map(({ id }) => id));
const validFormationIds = new Set(FORMATIONS.map(({ id }) => id));

function cleanText(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function localDateValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createGameDayMatch(now = new Date()): GameDayMatch {
  return {
    id: makeId('match'),
    gameNumber: 1,
    opponentName: '',
    date: localDateValue(now),
    time: '',
    location: '',
    opponentFormationId: '4-3-3',
    opponentRoster: [],
    goals: [],
    actions: [],
    absentPlayerIds: [],
    selectedStarterPlayerIds: [],
    status: 'scheduled',
    elapsedSeconds: 0,
    clockStartedAt: null,
    startingLineup: [],
    substitutions: [],
    opponentEvents: [],
  };
}

function normalizeGoal(value: unknown): MatchGoal | null {
  if (!value || typeof value !== 'object') return null;
  const goal = value as Partial<MatchGoal>;
  const scorerName = cleanText(goal.scorerName, 72);
  if (
    typeof goal.id !== 'string' ||
    !goal.id ||
    !scorerName ||
    typeof goal.type !== 'string' ||
    !validGoalTypes.has(goal.type)
  ) {
    return null;
  }
  const assisterName = cleanText(goal.assisterName, 72);
  return {
    id: goal.id,
    scorerPlayerId: typeof goal.scorerPlayerId === 'string' ? goal.scorerPlayerId : null,
    scorerName,
    assisterPlayerId: typeof goal.assisterPlayerId === 'string' ? goal.assisterPlayerId : null,
    assisterName: assisterName || null,
    type: goal.type as GoalType,
    notes: cleanText(goal.notes, 240),
    recordedAt: cleanText(goal.recordedAt, 40),
  };
}

function normalizeAction(value: unknown): MatchAction | null {
  if (!value || typeof value !== 'object') return null;
  const action = value as Partial<MatchAction>;
  if (
    typeof action.id !== 'string' ||
    !action.id ||
    typeof action.type !== 'string' ||
    !validActionTypes.has(action.type)
  ) {
    return null;
  }

  const playerName = cleanText(action.playerName, 72);
  const fromPlayerName = cleanText(action.fromPlayerName, 72);
  const toPlayerName = cleanText(action.toPlayerName, 72);
  const type = action.type as MatchActionType;
  if (
    type === 'good-pass'
      ? !fromPlayerName ||
        !toPlayerName ||
        (typeof action.fromPlayerId === 'string' &&
          action.fromPlayerId === action.toPlayerId)
      : !playerName
  ) {
    return null;
  }

  return {
    id: action.id,
    type,
    playerId: typeof action.playerId === 'string' ? action.playerId : null,
    playerName: playerName || null,
    fromPlayerId: typeof action.fromPlayerId === 'string' ? action.fromPlayerId : null,
    fromPlayerName: fromPlayerName || null,
    toPlayerId: typeof action.toPlayerId === 'string' ? action.toPlayerId : null,
    toPlayerName: toPlayerName || null,
    notes: cleanText(action.notes, 240),
    recordedAt: cleanText(action.recordedAt, 40),
  };
}

function normalizeMatch(value: unknown): GameDayMatch | null {
  if (!value || typeof value !== 'object') return null;
  const match = value as Partial<GameDayMatch>;
  if (typeof match.id !== 'string' || !match.id) return null;

  const opponentRoster = Array.isArray(match.opponentRoster)
    ? match.opponentRoster
        .map((name) => cleanText(name, 48))
        .filter(Boolean)
        .filter((name, index, names) =>
          names.findIndex((candidate) => candidate.toLowerCase() === name.toLowerCase()) === index,
        )
    : [];
  const goals = Array.isArray(match.goals)
    ? match.goals.map(normalizeGoal).filter((goal): goal is MatchGoal => goal !== null)
    : [];
  const actions = Array.isArray(match.actions)
    ? match.actions.map(normalizeAction).filter((action): action is MatchAction => action !== null)
    : [];
  const absentPlayerIds = Array.isArray(match.absentPlayerIds)
    ? [...new Set(match.absentPlayerIds.filter((id): id is string => typeof id === 'string' && !!id))]
    : [];
  const selectedStarterPlayerIds = Array.isArray(match.selectedStarterPlayerIds)
    ? [...new Set(match.selectedStarterPlayerIds.filter((id): id is string => typeof id === 'string' && !!id))]
    : [];
  const validStatuses = new Set<MatchStatus>(['scheduled', 'first-half', 'halftime', 'second-half', 'ended']);
  const status = typeof match.status === 'string' && validStatuses.has(match.status as MatchStatus)
    ? match.status as MatchStatus
    : 'scheduled';
  const startingLineup = Array.isArray(match.startingLineup)
    ? match.startingLineup.filter((entry): entry is MatchStarter =>
        !!entry && typeof entry.playerId === 'string' && typeof entry.slotId === 'string')
      .map((entry) => ({
        playerId: entry.playerId,
        playerName: cleanText(entry.playerName, 72),
        slotId: entry.slotId,
        positionCode: cleanText(entry.positionCode, 8),
      }))
    : [];
  const substitutions = Array.isArray(match.substitutions)
    ? match.substitutions.filter((entry): entry is MatchSubstitution =>
        !!entry && typeof entry.id === 'string' && typeof entry.playerOffId === 'string' &&
        typeof entry.playerOnId === 'string' && typeof entry.slotId === 'string')
      .map((entry) => ({
        id: entry.id,
        playerOffId: entry.playerOffId,
        playerOffName: cleanText(entry.playerOffName, 72),
        playerOnId: entry.playerOnId,
        playerOnName: cleanText(entry.playerOnName, 72),
        slotId: entry.slotId,
        minute: Number.isFinite(entry.minute) ? Math.max(0, Math.floor(entry.minute)) : 0,
        recordedAt: cleanText(entry.recordedAt, 40),
      }))
    : [];
  const opponentEvents = Array.isArray(match.opponentEvents)
    ? match.opponentEvents.filter((event): event is OpponentMatchEvent =>
        !!event && typeof event.id === 'string' && (event.type === 'shot' || event.type === 'goal'))
      .map((event) => ({
        id: event.id,
        type: event.type,
        minute: Number.isFinite(event.minute) ? Math.max(0, Math.floor(event.minute)) : 0,
        recordedAt: cleanText(event.recordedAt, 40),
      }))
    : [];
  const seenGoalIds = new Set<string>();
  const seenActionIds = new Set<string>();

  return {
    id: match.id,
    gameNumber:
      Number.isSafeInteger(match.gameNumber) && (match.gameNumber ?? 0) > 0
        ? match.gameNumber!
        : 0,
    opponentName: cleanText(match.opponentName, 72),
    date: cleanText(match.date, 20),
    time: cleanText(match.time, 12),
    location: cleanText(match.location, 120),
    opponentFormationId:
      typeof match.opponentFormationId === 'string' && validFormationIds.has(match.opponentFormationId)
        ? match.opponentFormationId
        : null,
    opponentRoster,
    goals: goals.filter((goal) => {
      if (seenGoalIds.has(goal.id)) return false;
      seenGoalIds.add(goal.id);
      return true;
    }),
    actions: actions.filter((action) => {
      if (seenActionIds.has(action.id)) return false;
      seenActionIds.add(action.id);
      return true;
    }),
    absentPlayerIds,
    selectedStarterPlayerIds,
    status,
    elapsedSeconds: Number.isFinite(match.elapsedSeconds) ? Math.max(0, Math.floor(match.elapsedSeconds!)) : 0,
    clockStartedAt: typeof match.clockStartedAt === 'string' ? match.clockStartedAt : null,
    startingLineup,
    substitutions,
    opponentEvents,
  };
}

export function normalizeGameDayMatches(value: unknown): GameDayMatch[] {
  if (!Array.isArray(value)) return [];
  const matches = value.map(normalizeMatch).filter((match): match is GameDayMatch => match !== null);
  const seenIds = new Set<string>();
  const uniqueMatches = matches.filter((match) => {
    if (seenIds.has(match.id)) return false;
    seenIds.add(match.id);
    return true;
  });

  // Existing saves contain matches newest-first. Give legacy records stable
  // numbers in creation order on their first normalization.
  if (uniqueMatches.every((match) => match.gameNumber === 0)) {
    return uniqueMatches.map((match, index) => ({
      ...match,
      gameNumber: uniqueMatches.length - index,
    }));
  }

  const usedNumbers = new Set<number>();
  const highestExistingNumber = uniqueMatches.reduce(
    (highest, match) => Math.max(highest, match.gameNumber),
    0,
  );
  let nextNumber = highestExistingNumber + 1;
  return uniqueMatches.map((match) => {
    if (match.gameNumber > 0 && !usedNumbers.has(match.gameNumber)) {
      usedNumbers.add(match.gameNumber);
      return match;
    }
    while (usedNumbers.has(nextNumber)) nextNumber += 1;
    const numberedMatch = { ...match, gameNumber: nextNumber };
    usedNumbers.add(nextNumber);
    nextNumber += 1;
    return numberedMatch;
  });
}

export function getNextGameNumber(
  matches: Pick<GameDayMatch, 'gameNumber'>[],
  requestedNextNumber?: unknown,
): number {
  const highestAssignedNumber = matches.reduce(
    (highest, match) =>
      Number.isSafeInteger(match.gameNumber) && match.gameNumber > highest
        ? match.gameNumber
        : highest,
    0,
  );
  const storedNextNumber =
    Number.isSafeInteger(requestedNextNumber) && typeof requestedNextNumber === 'number' && requestedNextNumber > 0
      ? requestedNextNumber
      : 1;
  return Math.max(storedNextNumber, highestAssignedNumber + 1);
}

export function normalizeActiveMatchId(matches: GameDayMatch[], value: unknown): string | null {
  if (typeof value === 'string' && matches.some((match) => match.id === value)) return value;
  return matches[0]?.id ?? null;
}

export function getMatchPlayerMinutes(match: GameDayMatch): Map<string, number> {
  const totalSeconds = match.elapsedSeconds + (match.clockStartedAt
    ? Math.max(0, Math.floor((Date.now() - new Date(match.clockStartedAt).getTime()) / 1000))
    : 0);
  const endMinute = Math.floor(totalSeconds / 60);
  const totals = new Map<string, number>();
  const entered = new Map(match.startingLineup.map((entry) => [entry.playerId, 0]));
  for (const substitution of match.substitutions) {
    const startedAt = entered.get(substitution.playerOffId);
    if (startedAt !== undefined) {
      totals.set(substitution.playerOffId, (totals.get(substitution.playerOffId) ?? 0) + Math.max(0, substitution.minute - startedAt));
      entered.delete(substitution.playerOffId);
    }
    entered.set(substitution.playerOnId, substitution.minute);
  }
  for (const [playerId, startedAt] of entered) {
    totals.set(playerId, (totals.get(playerId) ?? 0) + Math.max(0, endMinute - startedAt));
  }
  return totals;
}
