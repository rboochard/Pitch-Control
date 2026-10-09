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

export interface MatchGoal {
  id: string;
  scorerPlayerId: string | null;
  scorerName: string;
  assisterPlayerId: string | null;
  assisterName: string | null;
  type: GoalType;
  recordedAt: string;
}

export interface GameDayMatch {
  id: string;
  opponentName: string;
  date: string;
  time: string;
  location: string;
  opponentFormationId: string | null;
  opponentRoster: string[];
  goals: MatchGoal[];
}

const validGoalTypes = new Set<string>(GOAL_TYPE_OPTIONS.map(({ id }) => id));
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
    opponentName: '',
    date: localDateValue(now),
    time: '',
    location: '',
    opponentFormationId: '4-3-3',
    opponentRoster: [],
    goals: [],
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
    recordedAt: cleanText(goal.recordedAt, 40),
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
  const seenGoalIds = new Set<string>();

  return {
    id: match.id,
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
  };
}

export function normalizeGameDayMatches(value: unknown): GameDayMatch[] {
  if (!Array.isArray(value)) return [];
  const matches = value.map(normalizeMatch).filter((match): match is GameDayMatch => match !== null);
  const seenIds = new Set<string>();
  return matches.filter((match) => {
    if (seenIds.has(match.id)) return false;
    seenIds.add(match.id);
    return true;
  });
}

export function normalizeActiveMatchId(matches: GameDayMatch[], value: unknown): string | null {
  if (typeof value === 'string' && matches.some((match) => match.id === value)) return value;
  return matches[0]?.id ?? null;
}
