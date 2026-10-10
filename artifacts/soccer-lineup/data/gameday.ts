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
  { id: 'shot', label: 'Shot' },
  { id: 'good-tackle', label: 'Good tackle' },
  { id: 'foul', label: 'Foul / infraction' },
  { id: 'interception', label: 'Interception' },
  { id: 'good-save', label: 'Good save' },
  { id: 'card', label: 'Card' },
] as const;

export const FOUL_INFRACTION_OPTIONS = [
  { id: 'kick', label: 'Kick / attempted kick', group: 'Foul', description: 'Kicking or swinging a foot at an opponent.', category: 'physical' },
  { id: 'trip', label: 'Trip / attempted trip', group: 'Foul', description: 'Tripping or using the legs to bring down an opponent.', category: 'physical' },
  { id: 'push-charge', label: 'Push / charge', group: 'Foul', description: 'Shoving or running into a player with body weight.', category: 'physical' },
  { id: 'hold', label: 'Hold / shirt pull', group: 'Foul', description: 'Grabbing a player or jersey to slow them down.', category: 'physical' },
  { id: 'dangerous-play', label: 'Dangerous play', group: 'Foul', description: 'A high kick near an opponent or a studs-up sliding challenge.', category: 'physical' },
  { id: 'handball', label: 'Handball', group: 'Foul', description: 'A non-goalkeeper deliberately or unnaturally handles the ball.', category: 'physical' },
  { id: 'offside', label: 'Offside', group: 'Infraction', description: 'An attacker ahead of the ball and second-to-last defender becomes involved in play.', category: 'technical' },
  { id: 'bad-throw-in', label: 'Bad throw-in', group: 'Infraction', description: 'A foot is lifted or the ball is not brought completely overhead.', category: 'technical' },
  { id: 'double-touch', label: 'Double touch', group: 'Infraction', description: 'A player touches the ball twice in a row on a kickoff, corner, free kick, or throw-in.', category: 'technical' },
  { id: 'keeper-back-pass', label: 'Keeper back-pass', group: 'Infraction', description: 'The goalkeeper handles a ball deliberately kicked to them by a teammate.', category: 'keeper' },
  { id: 'keeper-six-seconds', label: 'Keeper 6-second', group: 'Infraction', description: 'The goalkeeper holds the ball for longer than six seconds.', category: 'keeper' },
  { id: 'other', label: 'Other', group: 'Infraction', description: 'Another foul or infraction not listed.', category: null },
] as const;

export type FoulInfractionType = (typeof FOUL_INFRACTION_OPTIONS)[number]['id'];
export const FOUL_CATEGORY_OPTIONS = [
  { id: 'physical', label: 'Contact & handling', description: 'Contact fouls and handball' },
  { id: 'technical', label: 'Technical & restart', description: 'Offside and restart violations' },
  { id: 'keeper', label: 'Goalkeeper', description: 'Goalkeeper-specific infractions' },
] as const;
export type FoulCategoryType = (typeof FOUL_CATEGORY_OPTIONS)[number]['id'];
export type MatchActionType = (typeof MATCH_ACTION_OPTIONS)[number]['id'];
export type CardType = 'yellow' | 'red';
export const RESTART_OPTIONS = [
  { id: 'direct-free-kick', label: 'Direct free kick' },
  { id: 'indirect-free-kick', label: 'Indirect free kick' },
  { id: 'penalty', label: 'Penalty' },
  { id: 'throw-in', label: 'Throw-in' },
  { id: 'corner', label: 'Corner' },
  { id: 'goal-kick', label: 'Goal kick' },
] as const;
export type RestartType = (typeof RESTART_OPTIONS)[number]['id'];

export type MatchStatus = 'scheduled' | 'first-half' | 'halftime' | 'second-half' | 'ended';

export interface MatchStarter {
  playerId: string;
  playerName: string;
  slotId: string;
  positionCode: string;
}

export interface MatchLineupPlayer {
  id: string;
  nickname?: string;
  firstName?: string;
  lastName?: string;
}

export interface MatchLineupSlot {
  id: string;
  code: string;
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
  type: 'shot' | 'goal' | 'foul' | 'interception' | 'good-save' | 'good-tackle' | 'card';
  minute: number;
  recordedAt: string;
  onTarget: boolean | null;
  playerName: string | null;
  infractionType: FoulInfractionType | null;
  card: CardType | null;
  fouledPlayerName: string | null;
  restartType: RestartType | null;
  restartTakerName: string | null;
  restartTakerNumber: string | null;
  notes: string;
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
  onTarget: boolean | null;
  infractionType: FoulInfractionType | null;
  card: CardType | null;
  fouledPlayerName: string | null;
  restartType: RestartType | null;
  restartTakerName: string | null;
  restartTakerNumber: string | null;
  spectacular: boolean;
  diving: boolean;
  notes: string;
  recordedAt: string;
}

export type NewMatchAction =
  | { type: 'good-pass'; fromPlayerId: string; toPlayerId: string; notes?: string }
  | { type: 'shot'; playerId: string; onTarget?: boolean | null; notes?: string }
  | { type: 'foul'; playerId: string; infractionType: FoulInfractionType; card: CardType | null; fouledPlayerName?: string | null; restartType?: RestartType | null; restartTakerName?: string | null; restartTakerNumber?: string; notes?: string }
  | { type: 'good-tackle' | 'interception'; playerId: string; notes?: string }
  | { type: 'good-save'; playerId: string; spectacular: boolean; diving: boolean; notes?: string }
  | { type: 'card'; playerId: string; card: CardType | null; notes?: string };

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
  status: MatchStatus;
  elapsedSeconds: number;
  clockStartedAt: string | null;
  clockPauseReason: ClockPauseReason | null;
  startingLineup: MatchStarter[];
  substitutions: MatchSubstitution[];
  opponentEvents: OpponentMatchEvent[];
}

export type ClockPauseReason = 'goal' | 'injury' | 'substitution' | 'other';
export const CLOCK_PAUSE_REASONS: { id: ClockPauseReason; label: string }[] = [
  { id: 'goal', label: 'Goal' },
  { id: 'injury', label: 'Injury' },
  { id: 'substitution', label: 'Substitution' },
  { id: 'other', label: 'Other' },
];

const validGoalTypes = new Set<string>(GOAL_TYPE_OPTIONS.map(({ id }) => id));
const validActionTypes = new Set<string>([...MATCH_ACTION_OPTIONS.map(({ id }) => id), 'yellow-card', 'red-card']);
const validInfractionTypes = new Set<string>(FOUL_INFRACTION_OPTIONS.map(({ id }) => id));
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
    status: 'scheduled',
    elapsedSeconds: 0,
    clockStartedAt: null,
    clockPauseReason: null,
    startingLineup: [],
    substitutions: [],
    opponentEvents: [],
  };
}

export function getAvailableMatchPlayers<T extends { id: string }>(
  players: T[],
  absentPlayerIds: string[],
): T[] {
  const absent = new Set(absentPlayerIds);
  return players.filter((player) => !absent.has(player.id));
}

export function getMatchStartingLineup(
  slots: MatchLineupSlot[],
  assignments: Record<string, string | null | undefined>,
  players: MatchLineupPlayer[],
  absentPlayerIds: string[],
): MatchStarter[] {
  const available = new Set(getAvailableMatchPlayers(players, absentPlayerIds).map((player) => player.id));
  const playersById = new Map(players.map((player) => [player.id, player]));
  return slots.flatMap((slot) => {
    const playerId = assignments[slot.id];
    const player = playerId ? playersById.get(playerId) : undefined;
    if (!player || !available.has(player.id)) return [];
    const playerName = [player.nickname, player.firstName, player.lastName]
      .find((name) => typeof name === 'string' && name.trim())?.trim() || 'Player';
    return [{ playerId: player.id, playerName, slotId: slot.id, positionCode: slot.code }];
  });
}

export function getMatchElapsedSeconds(match: GameDayMatch, now = Date.now()): number {
  const elapsedSeconds = Number.isFinite(match.elapsedSeconds)
    ? Math.max(0, Math.floor(match.elapsedSeconds))
    : 0;
  if (!match.clockStartedAt) return elapsedSeconds;
  const startedAt = new Date(match.clockStartedAt).getTime();
  return Number.isFinite(startedAt)
    ? elapsedSeconds + Math.max(0, Math.floor((now - startedAt) / 1000))
    : elapsedSeconds;
}

export function pauseMatchClock(
  match: GameDayMatch,
  reason: ClockPauseReason,
  now = new Date(),
): GameDayMatch {
  if (match.status !== 'first-half' && match.status !== 'second-half') return match;
  if (!match.clockStartedAt) {
    return match.clockPauseReason === reason ? match : { ...match, clockPauseReason: reason };
  }
  return {
    ...match,
    elapsedSeconds: getMatchElapsedSeconds(match, now.getTime()),
    clockStartedAt: null,
    clockPauseReason: reason,
  };
}

export function resumeMatchClock(match: GameDayMatch, now = new Date()): GameDayMatch {
  if (
    (match.status !== 'first-half' && match.status !== 'second-half') ||
    match.clockStartedAt ||
    !match.clockPauseReason
  ) return match;
  return { ...match, clockStartedAt: now.toISOString(), clockPauseReason: null };
}

export function startMatchClock(
  match: GameDayMatch,
  startingLineup: MatchStarter[],
  now = new Date(),
): GameDayMatch {
  if (match.status !== 'scheduled') return match;
  return {
    ...match,
    startingLineup: [...startingLineup],
    status: 'first-half',
    elapsedSeconds: 0,
    clockStartedAt: now.toISOString(),
    clockPauseReason: null,
  };
}

export function transitionMatchStatus(
  match: GameDayMatch,
  status: MatchStatus,
  now = new Date(),
): GameDayMatch {
  if (match.status === status) return match;
  const allowedTransitions: Record<MatchStatus, MatchStatus | null> = {
    scheduled: 'first-half',
    'first-half': 'halftime',
    halftime: 'second-half',
    'second-half': 'ended',
    ended: null,
  };
  if (allowedTransitions[match.status] !== status) return match;

  if (status === 'first-half') {
    return { ...match, status, elapsedSeconds: 0, clockStartedAt: now.toISOString(), clockPauseReason: null };
  }
  const elapsedSeconds = getMatchElapsedSeconds(match, now.getTime());
  return {
    ...match,
    status,
    elapsedSeconds,
    clockStartedAt: status === 'second-half' ? now.toISOString() : null,
    clockPauseReason: null,
  };
}

export function getMatchOnField(match: GameDayMatch): MatchStarter[] {
  const slots = new Map(match.startingLineup.map((entry) => [entry.slotId, { ...entry }]));
  const activePlayers = new Set([...slots.values()].map((entry) => entry.playerId));
  for (const substitution of match.substitutions) {
    const current = slots.get(substitution.slotId);
    if (
      current?.playerId === substitution.playerOffId &&
      substitution.playerOnId !== substitution.playerOffId &&
      !activePlayers.has(substitution.playerOnId)
    ) {
      slots.set(substitution.slotId, {
        ...current,
        playerId: substitution.playerOnId,
        playerName: substitution.playerOnName,
      });
      activePlayers.delete(substitution.playerOffId);
      activePlayers.add(substitution.playerOnId);
    }
  }
  return [...slots.values()];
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
  const rawType = (value as { type?: unknown }).type;
  if (
    typeof action.id !== 'string' ||
    !action.id ||
    typeof rawType !== 'string' ||
    !validActionTypes.has(rawType)
  ) {
    return null;
  }

  const playerName = cleanText(action.playerName, 72);
  const fromPlayerName = cleanText(action.fromPlayerName, 72);
  const toPlayerName = cleanText(action.toPlayerName, 72);
  const legacyCard = rawType === 'yellow-card' || rawType === 'red-card';
  const type = (legacyCard ? 'foul' : rawType) as MatchActionType;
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
    onTarget: type === 'shot' && typeof action.onTarget === 'boolean' ? action.onTarget : null,
    infractionType: typeof action.infractionType === 'string' && validInfractionTypes.has(action.infractionType)
      ? action.infractionType as FoulInfractionType
      : null,
    card: legacyCard
      ? rawType === 'yellow-card' ? 'yellow' : 'red'
      : action.card === 'yellow' || action.card === 'red' ? action.card : null,
    fouledPlayerName: cleanText(action.fouledPlayerName, 72) || null,
    restartType: RESTART_OPTIONS.some(({ id }) => id === action.restartType) ? action.restartType as RestartType : null,
    restartTakerName: cleanText(action.restartTakerName, 72) || null,
    restartTakerNumber: cleanText(action.restartTakerNumber, 8) || null,
    spectacular: action.spectacular === true,
    diving: action.diving === true,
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
  const validStatuses = new Set<MatchStatus>(['scheduled', 'first-half', 'halftime', 'second-half', 'ended']);
  const status = typeof match.status === 'string' && validStatuses.has(match.status as MatchStatus)
    ? match.status as MatchStatus
    : 'scheduled';
  const startingLineup = Array.isArray(match.startingLineup)
    ? match.startingLineup.filter((entry): entry is MatchStarter =>
        !!entry && typeof entry.playerId === 'string' && !!entry.playerId &&
        typeof entry.slotId === 'string' && !!entry.slotId)
      .map((entry) => ({
        playerId: entry.playerId,
        playerName: cleanText(entry.playerName, 72),
        slotId: entry.slotId,
        positionCode: cleanText(entry.positionCode, 8),
      }))
      .filter((entry, index, entries) =>
        entries.findIndex((candidate) =>
          candidate.playerId === entry.playerId || candidate.slotId === entry.slotId) === index)
    : [];
  const substitutions = Array.isArray(match.substitutions)
    ? match.substitutions.filter((entry): entry is MatchSubstitution =>
        !!entry && typeof entry.id === 'string' && !!entry.id &&
        typeof entry.playerOffId === 'string' && !!entry.playerOffId &&
        typeof entry.playerOnId === 'string' && !!entry.playerOnId &&
        entry.playerOnId !== entry.playerOffId &&
        typeof entry.slotId === 'string' && !!entry.slotId &&
        Number.isFinite(entry.minute))
      .map((entry) => ({
        id: entry.id,
        playerOffId: entry.playerOffId,
        playerOffName: cleanText(entry.playerOffName, 72),
        playerOnId: entry.playerOnId,
        playerOnName: cleanText(entry.playerOnName, 72),
        slotId: entry.slotId,
        minute: Math.max(0, Math.floor(entry.minute)),
        recordedAt: cleanText(entry.recordedAt, 40),
      }))
      .filter((entry, index, entries) =>
        entries.findIndex((candidate) => candidate.id === entry.id) === index)
    : [];
  const opponentEvents = Array.isArray(match.opponentEvents)
    ? match.opponentEvents.filter((event): event is OpponentMatchEvent =>
        !!event && typeof event.id === 'string' && !!event.id &&
        ['shot', 'goal', 'foul', 'interception', 'good-save', 'good-tackle', 'card'].includes(event.type) && Number.isFinite(event.minute))
      .map((event) => ({
        id: event.id,
        type: event.type,
        minute: Math.max(0, Math.floor(event.minute)),
        recordedAt: cleanText(event.recordedAt, 40),
        onTarget: event.type === 'shot' && typeof event.onTarget === 'boolean' ? event.onTarget : null,
        playerName: cleanText(event.playerName, 72) || null,
        infractionType: event.type === 'foul' &&
          FOUL_INFRACTION_OPTIONS.some(({ id }) => id === event.infractionType)
          ? event.infractionType
          : null,
        card: event.card === 'yellow' || event.card === 'red' ? event.card : null,
        fouledPlayerName: cleanText(event.fouledPlayerName, 72) || null,
        restartType: RESTART_OPTIONS.some(({ id }) => id === event.restartType) ? event.restartType : null,
        restartTakerName: cleanText(event.restartTakerName, 72) || null,
        restartTakerNumber: cleanText(event.restartTakerNumber, 8) || null,
        notes: cleanText(event.notes, 240),
      }))
      .filter((event, index, events) =>
        events.findIndex((candidate) => candidate.id === event.id) === index)
    : [];
  const seenGoalIds = new Set<string>();
  const seenActionIds = new Set<string>();

  const clockStartedAt = typeof match.clockStartedAt === 'string' &&
    Number.isFinite(new Date(match.clockStartedAt).getTime())
    ? match.clockStartedAt
    : null;
  const pauseReason = CLOCK_PAUSE_REASONS.some(({ id }) => id === match.clockPauseReason)
    ? match.clockPauseReason as ClockPauseReason
    : null;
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
    status,
    elapsedSeconds: Number.isFinite(match.elapsedSeconds) ? Math.max(0, Math.floor(match.elapsedSeconds!)) : 0,
    clockStartedAt: status === 'first-half' || status === 'second-half' ? clockStartedAt : null,
    clockPauseReason: !clockStartedAt && (status === 'first-half' || status === 'second-half')
      ? pauseReason
      : null,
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

export function getMatchPlayerMinutes(match: GameDayMatch, now = Date.now()): Map<string, number> {
  const endMinute = Math.floor(getMatchElapsedSeconds(match, now) / 60);
  const totals = new Map<string, number>();
  const enteredBySlot = new Map<string, { playerId: string; minute: number }>();
  const activePlayers = new Set<string>();
  for (const starter of match.startingLineup ?? []) {
    if (activePlayers.has(starter.playerId) || enteredBySlot.has(starter.slotId)) continue;
    enteredBySlot.set(starter.slotId, { playerId: starter.playerId, minute: 0 });
    activePlayers.add(starter.playerId);
  }
  for (const substitution of match.substitutions ?? []) {
    const current = enteredBySlot.get(substitution.slotId);
    if (
      !current ||
      current.playerId !== substitution.playerOffId ||
      current.playerId === substitution.playerOnId ||
      activePlayers.has(substitution.playerOnId) ||
      !Number.isFinite(substitution.minute)
    ) continue;
    const minute = Math.min(endMinute, Math.max(current.minute, Math.floor(substitution.minute)));
    totals.set(current.playerId, (totals.get(current.playerId) ?? 0) + minute - current.minute);
    activePlayers.delete(current.playerId);
    enteredBySlot.set(substitution.slotId, { playerId: substitution.playerOnId, minute });
    activePlayers.add(substitution.playerOnId);
  }
  for (const { playerId, minute } of enteredBySlot.values()) {
    totals.set(playerId, (totals.get(playerId) ?? 0) + Math.max(0, endMinute - minute));
  }
  return totals;
}
