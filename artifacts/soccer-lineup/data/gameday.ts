import { FORMATIONS } from './squad';
import { generateTeamAbbreviation, normalizeTeamAbbreviation } from './organizations';
import { getMatchLineupHistory, matchLineupMinutes, normalizeLineupChanges, normalizeLineupPlans,
  type MatchLineupPlan, type MatchLineupChange } from './matchLineups';
import { normalizeKitChoice, type KitChoice } from './kit';
import type { TacticalAgeGroup } from './weightProfiles';

const DEFAULT_HALF_LENGTH_MINUTES: Record<TacticalAgeGroup, number> = {
  '8U': 20,
  '10U': 25,
  '12U': 30,
  '14U': 35,
  '16U': 40,
  '18U': 45,
  '20U': 45,
};

export function getDefaultHalfLengthMinutes(ageGroup: TacticalAgeGroup | null | undefined): number {
  return ageGroup ? DEFAULT_HALF_LENGTH_MINUTES[ageGroup] : DEFAULT_HALF_LENGTH_MINUTES['14U'];
}

export const GOAL_TYPE_OPTIONS = [
  { id: 'corner', label: 'Corner' },
  { id: 'free-kick', label: 'Free kick' },
  { id: 'header', label: 'Header' },
  { id: 'open-play', label: 'Open play' },
  { id: 'other', label: 'Other' },
  { id: 'penalty', label: 'Penalty' },
] as const;

export type GoalType = (typeof GOAL_TYPE_OPTIONS)[number]['id'];

export const ASSIST_TYPE_OPTIONS = [
  { id: 'corner', label: 'Corner' },
  { id: 'free-kick', label: 'Free kick' },
  { id: 'open-play', label: 'Open play' },
  { id: 'other', label: 'Other' },
  { id: 'penalty', label: 'Penalty' },
  { id: 'throw-in', label: 'Throw-in' },
] as const;

export type AssistType = (typeof ASSIST_TYPE_OPTIONS)[number]['id'];

export const MATCH_ACTION_OPTIONS = [
  { id: 'good-pass', label: 'Key pass', description: 'Record a pass that leads directly to a shot. Skip routine passes.' },
  { id: 'shot', label: 'Shot' },
  { id: 'good-tackle', label: 'Good tackle' },
  { id: 'foul', label: 'Foul / violation' },
  { id: 'interception', label: 'Interception' },
  { id: 'good-save', label: 'Save' },
  { id: 'card', label: 'Card' },
] as const;

export const SAVE_TYPE_OPTIONS = [
  { id: 'block', label: 'Block' },
  { id: 'catch', label: 'Catch' },
  { id: 'kick-save', label: 'Kick save' },
  { id: 'parry', label: 'Parry' },
  { id: 'punch', label: 'Punch' },
  { id: 'smother', label: 'Smother' },
] as const;
export type SaveType = (typeof SAVE_TYPE_OPTIONS)[number]['id'];

export const SAVE_STANCE_OPTIONS = [
  { id: 'standing', label: 'Standing' },
  { id: 'kneeling', label: 'Kneeling' },
  { id: 'jumping', label: 'Jumping' },
  { id: 'diving', label: 'Diving' },
  { id: 'sliding', label: 'Sliding' },
  { id: 'rolling', label: 'Rolling' },
  { id: 'other', label: 'Other' },
] as const;
export type SaveStance = (typeof SAVE_STANCE_OPTIONS)[number]['id'];

export const TACKLE_TYPE_OPTIONS = [
  { id: 'standing', label: 'Standing tackle' },
  { id: 'sliding', label: 'Sliding tackle' },
  { id: 'block', label: 'Block tackle' },
  { id: 'poke', label: 'Poke tackle' },
  { id: 'other', label: 'Other' },
] as const;
export type TackleType = (typeof TACKLE_TYPE_OPTIONS)[number]['id'];

export const CARD_RECIPIENT_OPTIONS = [
  { id: 'player', label: 'Player' },
  { id: 'coach', label: 'Coach' },
  { id: 'assistant-coach', label: 'Assistant coach' },
] as const;
export type CardRecipientType = (typeof CARD_RECIPIENT_OPTIONS)[number]['id'];

export const FOUL_INFRACTION_OPTIONS = [
  { id: 'kick', label: 'Kick / attempted kick', group: 'Foul', description: 'Kicking or swinging a foot at an opponent.', category: 'physical' },
  { id: 'trip', label: 'Trip / attempted trip', group: 'Foul', description: 'Tripping or using the legs to bring down an opponent.', category: 'physical' },
  { id: 'push-charge', label: 'Push / charge', group: 'Foul', description: 'Shoving or running into a player with body weight.', category: 'physical' },
  { id: 'hold', label: 'Hold / shirt pull', group: 'Foul', description: 'Grabbing a player or jersey to slow them down.', category: 'physical' },
  { id: 'dangerous-play-no-contact', label: 'Dangerous play', group: 'Foul', description: 'No-contact play that risks injury, such as a high foot near an opponent; choose Studs-up challenge when there is contact.', category: 'physical' },
  { id: 'studs-up-challenge', label: 'Studs-up challenge', group: 'Foul', description: 'A contact tackle with studs raised or excessive force; may also warrant a card.', category: 'physical' },
  { id: 'handball', label: 'Handball', group: 'Foul', description: 'A non-goalkeeper deliberately or unnaturally handles the ball.', category: 'physical' },
  { id: 'offside', label: 'Offside', group: 'Infraction', description: 'At the moment a teammate plays or touches the ball, an attacker in the opponents’ half is in an offside position if nearer the goal line than both the ball and the second-last opponent; it is an offence only if they then become involved in active play.', category: 'technical' },
  { id: 'illegal-throw-in', label: 'Illegal throw-in', group: 'Infraction', description: 'A player does not use both hands to throw the ball from behind and over the head, or does not keep part of each foot on the touchline or on the ground outside it.', category: 'technical' },
  { id: 'double-touch', label: 'Double touch', group: 'Infraction', description: 'A player touches the ball twice in a row on a kickoff, corner, free kick, or throw-in.', category: 'technical' },
  { id: 'goalkeeper-back-pass', label: 'Goalkeeper back-pass', group: 'Infraction', description: 'The goalkeeper handles a ball deliberately kicked by a teammate or received directly from a teammate’s throw-in.', category: 'keeper' },
  { id: 'goalkeeper-eight-seconds', label: 'Goalkeeper 8-second violation', group: 'Infraction', description: 'The goalkeeper controls the ball with their hands or arms for more than eight seconds before releasing it.', category: 'keeper' },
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
  { id: 'penalty', label: 'Penalty kick' },
  { id: 'throw-in', label: 'Throw-in' },
  { id: 'corner', label: 'Corner kick' },
  { id: 'goal-kick', label: 'Goal kick' },
] as const;
export type RestartType = (typeof RESTART_OPTIONS)[number]['id'];

export type MatchPeriodFormat = 'halves' | 'quarters';
export const MATCH_PERIOD_OPTIONS: { id: MatchPeriodFormat; label: string }[] = [
  { id: 'halves', label: '2 halves' },
  { id: 'quarters', label: '4 quarters' },
];

export type MatchStatus =
  | 'scheduled'
  | 'first-half' | 'halftime' | 'second-half'
  | 'first-quarter' | 'quarter-break' | 'second-quarter' | 'third-quarter' | 'three-quarter-break' | 'fourth-quarter'
  | 'ended';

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
  elapsedSeconds?: number;
}
export interface PlannedMatchSubstitution {
  id: string;
  playerOffId: string;
  playerOffName: string;
  playerOnId: string;
  playerOnName: string;
  /** Null means the sub is waiting for a referee call rather than a match-minute trigger. */
  minute: number | null;
  appliedAt: string | null;
}
export type PlannedMatchLineupEdit = (
  | {
    kind: 'substitution';
    playerOffId: string;
    playerOffName: string;
    playerOnId: string;
    playerOnName: string;
  }
  | {
    kind: 'position-swap';
    playerAId: string;
    playerAName: string;
    playerBId: string;
    playerBName: string;
  }
  ) & {
  /** Stable identity and approval state for each independently reviewed edit. */
  id?: string;
  appliedAt?: string | null;
};
export interface PlannedMatchLineupEditBatch {
  id: string;
  edits: PlannedMatchLineupEdit[];
  appliedAt: string | null;
}

export interface OpponentMatchEvent {
  id: string;
  type: 'shot' | 'goal' | 'foul' | 'interception' | 'good-save' | 'good-tackle' | 'card';
  minute: number;
  recordedAt: string;
  goalkeeperPlayerId?: string | null;
  onTarget: boolean | null;
  playerName: string | null;
  infractionType: FoulInfractionType | null;
  card: CardType | null;
  cardRecipientType: CardRecipientType | null;
  saveType: SaveType | null;
  saveStances: SaveStance[];
  tackleType: TackleType | null;
  turnoverLostPlayerId?: string | null;
  turnoverLostPlayerName?: string | null;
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
  assistType?: AssistType | null;
  notes: string;
  recordedAt: string;
}

export interface MatchAction {
  id: string;
  type: MatchActionType;
  playerId: string | null;
  playerName: string | null;
  goalkeeperPlayerId?: string | null;
  fromPlayerId: string | null;
  fromPlayerName: string | null;
  toPlayerId: string | null;
  toPlayerName: string | null;
  onTarget: boolean | null;
  infractionType: FoulInfractionType | null;
  card: CardType | null;
  cardRecipientType: CardRecipientType | null;
  saveType: SaveType | null;
  saveStances: SaveStance[];
  tackleType: TackleType | null;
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
  | { type: 'foul'; playerId: string; infractionType: FoulInfractionType; card: CardType | null; cardRecipientType?: CardRecipientType | null; fouledPlayerName?: string | null; restartType?: RestartType | null; restartTakerName?: string | null; restartTakerNumber?: string; notes?: string }
  | { type: 'good-tackle'; playerId: string; tackleType?: TackleType | null; notes?: string }
  | { type: 'interception'; playerId: string; notes?: string }
  | { type: 'good-save'; playerId: string; saveType?: SaveType | null; saveStances?: SaveStance[]; notes?: string }
  | { type: 'card'; playerId: string | null; card: CardType; cardRecipientType: CardRecipientType; notes?: string };

export interface GameDayMatch {
  id: string;
  gameNumber: number;
  opponentId: string | null;
  opponentName: string;
  opponentAbbreviation: string;
  date: string;
  time: string;
  location: string;
  locationMapsUrl: string;
  opponentFormationId: string | null;
  teamSide: 'home' | 'away';
  kitChoice: KitChoice;
  periodFormat: MatchPeriodFormat;
  opponentRoster: string[];
  goals: MatchGoal[];
  actions: MatchAction[];
  absentPlayerIds: string[];
  captainPlayerIds: string[];
  lineupFormationId: string | null;
  starterAssignments: Record<string, string> | null;
  status: MatchStatus;
  elapsedSeconds: number;
  clockStartedAt: string | null;
  clockPauseReason: ClockPauseReason | null;
  startingLineup: MatchStarter[];
  startingFormationId?: string | null;
  lineupPlans?: MatchLineupPlan[];
  lineupChanges?: MatchLineupChange[];
  substitutions: MatchSubstitution[];
  substitutionPlans?: PlannedMatchSubstitution[];
  lineupEditPlans?: PlannedMatchLineupEditBatch[];
  opponentEvents: OpponentMatchEvent[];
}

export type GoalkeeperAttributionSource = 'action' | 'opponent';

export function setMatchGoalkeeperAttribution(
  match: GameDayMatch,
  source: GoalkeeperAttributionSource,
  eventId: string,
  goalkeeperPlayerId: string | null,
): GameDayMatch {
  if (source === 'action') {
    const action = match.actions.find((item) => item.id === eventId && item.type === 'good-save');
    if (!action) return match;
    return {
      ...match,
      actions: match.actions.map((item) => item.id === eventId && item.type === 'good-save'
        ? { ...item, goalkeeperPlayerId }
        : item),
    };
  }

  const event = match.opponentEvents.find((item) =>
    item.id === eventId && (item.type === 'goal' || (item.type === 'shot' && item.onTarget === true)));
  if (!event) return match;
  return {
    ...match,
    opponentEvents: match.opponentEvents.map((item) =>
      item.id === eventId && (item.type === 'goal' || (item.type === 'shot' && item.onTarget === true))
        ? { ...item, goalkeeperPlayerId }
        : item),
  };
}

const PLAYING_PERIOD_STATUSES: MatchStatus[] = [
  'first-half', 'second-half',
  'first-quarter', 'second-quarter', 'third-quarter', 'fourth-quarter',
];

export function isMatchClockPeriod(status: MatchStatus): boolean {
  return PLAYING_PERIOD_STATUSES.includes(status);
}

export function isMatchInProgress(status: MatchStatus): boolean {
  return status !== 'scheduled' && status !== 'ended';
}

export function getMatchPeriodLabel(match: Pick<GameDayMatch, 'status' | 'periodFormat'>): string {
  if (match.status === 'scheduled') return match.periodFormat === 'quarters' ? '4 QUARTERS' : '2 HALVES';
  if (match.status === 'ended') return match.periodFormat === 'quarters' ? 'FULL TIME' : 'FULL TIME';
  if (match.periodFormat === 'quarters') {
    const labels: Partial<Record<MatchStatus, string>> = {
      'first-quarter': '1ST QTR',
      'quarter-break': 'Q1 BREAK',
      'second-quarter': '2ND QTR',
      halftime: 'HALF TIME',
      'third-quarter': '3RD QTR',
      'three-quarter-break': 'Q3 BREAK',
      'fourth-quarter': '4TH QTR',
    };
    return labels[match.status] ?? '4 QUARTERS';
  }
  const labels: Partial<Record<MatchStatus, string>> = {
    'first-half': '1ST HALF',
    halftime: 'HALF TIME',
    'second-half': '2ND HALF',
  };
  return labels[match.status] ?? '2 HALVES';
}

export function getMatchPeriodNumber(match: Pick<GameDayMatch, 'status' | 'periodFormat'>): number {
  if (match.status === 'scheduled') return 1;
  if (match.status === 'ended') return match.periodFormat === 'quarters' ? 4 : 2;
  if (match.periodFormat === 'halves') return match.status === 'second-half' ? 2 : 1;
  switch (match.status) {
    case 'second-quarter':
    case 'halftime':
      return 2;
    case 'third-quarter':
    case 'three-quarter-break':
      return 3;
    case 'fourth-quarter':
      return 4;
    default:
      return 1;
  }
}

export type ClockPauseReason = 'goal' | 'injury' | 'substitution' | 'other';
export const CLOCK_PAUSE_REASONS: { id: ClockPauseReason; label: string }[] = [
  { id: 'goal', label: 'Goal' },
  { id: 'injury', label: 'Injury' },
  { id: 'substitution', label: 'Substitution' },
  { id: 'other', label: 'Other' },
];

const validGoalTypes = new Set<string>(GOAL_TYPE_OPTIONS.map(({ id }) => id));
const validAssistTypes = new Set<string>(ASSIST_TYPE_OPTIONS.map(({ id }) => id));
const validActionTypes = new Set<string>([...MATCH_ACTION_OPTIONS.map(({ id }) => id), 'yellow-card', 'red-card']);
const validInfractionTypes = new Set<string>(FOUL_INFRACTION_OPTIONS.map(({ id }) => id));
// Accept historical event IDs during local-data loading and file imports.
const LEGACY_INFRACTION_IDS: Record<string, FoulInfractionType> = {
  'bad-throw-in': 'illegal-throw-in',
  'keeper-back-pass': 'goalkeeper-back-pass',
  'keeper-six-seconds': 'goalkeeper-eight-seconds',
  'dangerous-play': 'dangerous-play-no-contact',
};
export function normalizeFoulInfractionId(value: unknown): FoulInfractionType | null {
  if (typeof value !== 'string') return null;
  const normalized = LEGACY_INFRACTION_IDS[value] ?? value;
  return validInfractionTypes.has(normalized) ? normalized as FoulInfractionType : null;
}
const validSaveTypes = new Set<string>(SAVE_TYPE_OPTIONS.map(({ id }) => id));
const validSaveStances = new Set<string>(SAVE_STANCE_OPTIONS.map(({ id }) => id));
const validTackleTypes = new Set<string>(TACKLE_TYPE_OPTIONS.map(({ id }) => id));
const validCardRecipientTypes = new Set<string>(CARD_RECIPIENT_OPTIONS.map(({ id }) => id));
function hasFormationId(value: unknown): value is string {
  return typeof value === 'string' && FORMATIONS.some((formation) => formation.id === value);
}
let matchEventIdSequence = 0;

export function createMatchEventId(prefix: 'sub' | 'opp', timestamp = Date.now()): string {
  matchEventIdSequence += 1;
  return `${prefix}_${timestamp.toString(36)}_${matchEventIdSequence.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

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

function nextWholeHour(now: Date): Date {
  const next = new Date(now);
  next.setHours(next.getHours() + 1, 0, 0, 0);
  return next;
}

function localTimeValue(date: Date): string {
  const hour24 = date.getHours();
  const hour12 = hour24 % 12 || 12;
  const meridiem = hour24 >= 12 ? 'PM' : 'AM';
  return `${hour12}:${String(date.getMinutes()).padStart(2, '0')} ${meridiem}`;
}

export function createGameDayMatch(
  now = new Date(),
  lineupFormationId: string | null = '4-3-3',
  starterAssignments: Record<string, string> = {},
): GameDayMatch {
  const kickoff = nextWholeHour(now);
  return {
    id: makeId('match'),
    gameNumber: 1,
    opponentId: null,
    opponentName: '',
    opponentAbbreviation: '',
    date: localDateValue(kickoff),
    time: localTimeValue(kickoff),
    location: '',
    locationMapsUrl: '',
    opponentFormationId: '4-3-3',
    teamSide: 'home',
    kitChoice: 'home',
    periodFormat: 'halves',
    opponentRoster: [],
    goals: [],
    actions: [],
    absentPlayerIds: [],
    captainPlayerIds: [],
    lineupFormationId,
    starterAssignments: { ...starterAssignments },
    status: 'scheduled',
    elapsedSeconds: 0,
    clockStartedAt: null,
    clockPauseReason: null,
    startingLineup: [],
    startingFormationId: null,
    lineupPlans: [],
    lineupChanges: [],
    substitutions: [],
    substitutionPlans: [],
    lineupEditPlans: [],
    opponentEvents: [],
  };
}

export function normalizeMatchCaptainIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value
    .filter((id): id is string => typeof id === 'string')
    .map((id) => id.trim())
    .filter(Boolean))]
    .slice(0, 3);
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
  const usedPlayers = new Set<string>();
  return slots.flatMap((slot) => {
    const playerId = assignments[slot.id];
    const player = playerId ? playersById.get(playerId) : undefined;
    if (!player || !available.has(player.id) || usedPlayers.has(player.id)) return [];
    usedPlayers.add(player.id);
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

export function getMatchClockTickDelayMs(clockStartedAt: string, now = Date.now()): number {
  const startedAt = new Date(clockStartedAt).getTime();
  if (!Number.isFinite(startedAt)) return 1000;
  const elapsedMs = Math.max(0, now - startedAt);
  const remainderMs = elapsedMs % 1000;
  return remainderMs === 0 ? 1000 : 1000 - remainderMs;
}

export function pauseMatchClock(
  match: GameDayMatch,
  reason: ClockPauseReason,
  now = new Date(),
): GameDayMatch {
  if (!isMatchClockPeriod(match.status)) return match;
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
    !isMatchClockPeriod(match.status) ||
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
    status: match.periodFormat === 'quarters' ? 'first-quarter' : 'first-half',
    elapsedSeconds: Math.max(0, Math.floor(match.elapsedSeconds || 0)),
    clockStartedAt: now.toISOString(),
    clockPauseReason: null,
  };
}

export function transitionMatchStatus(
  match: GameDayMatch,
  status: MatchStatus,
  now = new Date(),
  halfLengthMinutes?: number,
): GameDayMatch {
  if (match.status === status) return match;
  const allowedTransitions: Partial<Record<MatchStatus, MatchStatus>> = match.periodFormat === 'quarters'
    ? {
        scheduled: 'first-quarter',
        'first-quarter': 'quarter-break',
        'quarter-break': 'second-quarter',
        'second-quarter': 'halftime',
        halftime: 'third-quarter',
        'third-quarter': 'three-quarter-break',
        'three-quarter-break': 'fourth-quarter',
        'fourth-quarter': 'ended',
      }
    : {
        scheduled: 'first-half',
        'first-half': 'halftime',
        halftime: 'second-half',
        'second-half': 'ended',
      };
  if (allowedTransitions[match.status] !== status) return match;

  let elapsedSeconds = match.status === 'scheduled' ? 0 : getMatchElapsedSeconds(match, now.getTime());
  if (
    Number.isFinite(halfLengthMinutes) &&
    Number(halfLengthMinutes) > 0 &&
    (status === 'halftime' || status === 'quarter-break' || status === 'three-quarter-break' || status === 'ended')
  ) {
    const completedPeriods = match.periodFormat === 'quarters'
      ? match.status === 'first-quarter' ? 1
        : match.status === 'second-quarter' ? 2
          : match.status === 'third-quarter' ? 3
            : 4
      : match.status === 'first-half' ? 1 : 2;
    const periodsPerHalf = match.periodFormat === 'quarters' ? 2 : 1;
    const boundarySeconds = Math.round(
      Number(halfLengthMinutes) * 60 * completedPeriods / periodsPerHalf,
    );
    elapsedSeconds = Math.max(elapsedSeconds, boundarySeconds);
  }
  return {
    ...match,
    status,
    elapsedSeconds,
    clockStartedAt: isMatchClockPeriod(status) ? now.toISOString() : null,
    clockPauseReason: null,
  };
}

export function getMatchOnField(match: GameDayMatch): MatchStarter[] {
  return getMatchLineupHistory(match).at(-1)?.players ?? [];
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
    assistType: assisterName && typeof goal.assistType === 'string' && validAssistTypes.has(goal.assistType)
      ? goal.assistType as AssistType
      : null,
    notes: cleanText(goal.notes, 240),
    recordedAt: cleanText(goal.recordedAt, 40),
  };
}

function normalizeGoalkeeperOverride(value: { goalkeeperPlayerId?: unknown }): string | null | undefined {
  if (!Object.prototype.hasOwnProperty.call(value, 'goalkeeperPlayerId')) return undefined;
  return typeof value.goalkeeperPlayerId === 'string' && value.goalkeeperPlayerId
    ? value.goalkeeperPlayerId
    : null;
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
  const card = legacyCard
    ? rawType === 'yellow-card' ? 'yellow' : 'red'
    : action.card === 'yellow' || action.card === 'red' ? action.card : null;
  const goalkeeperPlayerId = normalizeGoalkeeperOverride(action);
  const cardRecipientType = validCardRecipientTypes.has(String(action.cardRecipientType))
    ? action.cardRecipientType as CardRecipientType
    : card && playerName ? 'player' : null;
  if (
    type === 'good-pass'
      ? !fromPlayerName ||
        !toPlayerName ||
        (typeof action.fromPlayerId === 'string' &&
          action.fromPlayerId === action.toPlayerId)
      : type === 'card'
        ? !card || !cardRecipientType ||
          (cardRecipientType === 'player' && !playerName)
        : !playerName
  ) {
    return null;
  }

  return {
    id: action.id,
    type,
    playerId: typeof action.playerId === 'string' ? action.playerId : null,
    playerName: playerName || null,
    ...(goalkeeperPlayerId !== undefined ? { goalkeeperPlayerId } : {}),
    fromPlayerId: typeof action.fromPlayerId === 'string' ? action.fromPlayerId : null,
    fromPlayerName: fromPlayerName || null,
    toPlayerId: typeof action.toPlayerId === 'string' ? action.toPlayerId : null,
    toPlayerName: toPlayerName || null,
    onTarget: type === 'shot' && typeof action.onTarget === 'boolean' ? action.onTarget : null,
    infractionType: normalizeFoulInfractionId(action.infractionType),
    card,
    cardRecipientType: card ? cardRecipientType : null,
    saveType: typeof action.saveType === 'string' && validSaveTypes.has(action.saveType)
      ? action.saveType as SaveType
      : null,
    saveStances: Array.isArray(action.saveStances)
      ? action.saveStances.filter((stance): stance is SaveStance =>
          typeof stance === 'string' && validSaveStances.has(stance))
      : action.diving === true ? ['diving'] : [],
    tackleType: type === 'good-tackle' && typeof action.tackleType === 'string' && validTackleTypes.has(action.tackleType)
      ? action.tackleType as TackleType
      : null,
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

  const opponentName = cleanText(match.opponentName, 72);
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
  const captainPlayerIds = normalizeMatchCaptainIds(match.captainPlayerIds);
  const lineupFormationId = hasFormationId(match.lineupFormationId)
    ? match.lineupFormationId
    : null;
  const lineupPlans = normalizeLineupPlans(match.lineupPlans);
  const startingFormationId = hasFormationId(match.startingFormationId)
    ? match.startingFormationId
    : lineupPlans.find((plan) => plan.timing === 'start')?.formationId ?? lineupFormationId;
  const lineupChanges = normalizeLineupChanges(
    Array.isArray(match.lineupChanges) && startingFormationId
      ? match.lineupChanges.map((change) =>
          change && typeof change === 'object' && !hasFormationId(change.formationId)
            ? { ...change, formationId: startingFormationId }
            : change)
      : match.lineupChanges,
  );
  const starterAssignments = match.starterAssignments && typeof match.starterAssignments === 'object' &&
    !Array.isArray(match.starterAssignments)
    ? Object.fromEntries(
        Object.entries(match.starterAssignments).filter(([slotId, playerId]) =>
          !!slotId && typeof playerId === 'string' && !!playerId),
      )
    : null;
  const validStatuses = new Set<MatchStatus>([
    'scheduled', 'first-half', 'halftime', 'second-half',
    'first-quarter', 'quarter-break', 'second-quarter', 'third-quarter', 'three-quarter-break', 'fourth-quarter', 'ended',
  ]);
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
        ...(Number.isFinite(entry.elapsedSeconds) && entry.elapsedSeconds! >= 0
          ? { elapsedSeconds: Math.floor(entry.elapsedSeconds!) } : {}),
      }))
      .filter((entry, index, entries) =>
        entries.findIndex((candidate) => candidate.id === entry.id) === index)
    : [];
  const substitutionPlans = Array.isArray(match.substitutionPlans)
    ? match.substitutionPlans.filter((entry): entry is PlannedMatchSubstitution =>
        !!entry && typeof entry.id === 'string' && !!entry.id &&
        typeof entry.playerOffId === 'string' && !!entry.playerOffId &&
        typeof entry.playerOnId === 'string' && !!entry.playerOnId &&
        entry.playerOffId !== entry.playerOnId &&
        (entry.minute === null || (Number.isFinite(entry.minute) && entry.minute >= 0 && entry.minute <= 300)))
      .map((entry) => ({
        id: entry.id,
        playerOffId: entry.playerOffId,
        playerOffName: cleanText(entry.playerOffName, 72),
        playerOnId: entry.playerOnId,
        playerOnName: cleanText(entry.playerOnName, 72),
        minute: entry.minute === null ? null : Math.floor(entry.minute),
        appliedAt: typeof entry.appliedAt === 'string' &&
          Number.isFinite(Date.parse(entry.appliedAt)) ? entry.appliedAt : null,
      }))
      .filter((entry, index, entries) =>
        entries.findIndex((candidate) => candidate.id === entry.id) === index)
    : [];
  const lineupEditPlans = Array.isArray(match.lineupEditPlans)
    ? match.lineupEditPlans.flatMap((value: unknown) => {
        if (!value || typeof value !== 'object') return [];
        const entry = value as Partial<PlannedMatchLineupEditBatch>;
        if (typeof entry.id !== 'string' || !entry.id || !Array.isArray(entry.edits) || !entry.edits.length) return [];
        const batchAppliedAt = typeof entry.appliedAt === 'string' &&
          Number.isFinite(Date.parse(entry.appliedAt)) ? entry.appliedAt : null;
        const edits: PlannedMatchLineupEdit[] = [];
        for (const rawEdit of entry.edits) {
          if (!rawEdit || typeof rawEdit !== 'object') return [];
          const edit = rawEdit as Partial<PlannedMatchLineupEdit>;
          const editId = typeof edit.id === 'string' && edit.id
            ? edit.id
            : `${entry.id}_edit_${edits.length + 1}`;
          const editAppliedAt = typeof edit.appliedAt === 'string' &&
            Number.isFinite(Date.parse(edit.appliedAt))
            ? edit.appliedAt
            : batchAppliedAt;
          if (edit.kind === 'substitution' &&
            typeof edit.playerOffId === 'string' && !!edit.playerOffId &&
            typeof edit.playerOnId === 'string' && !!edit.playerOnId &&
            edit.playerOffId !== edit.playerOnId) {
            edits.push({
              id: editId,
              appliedAt: editAppliedAt,
              kind: 'substitution',
              playerOffId: edit.playerOffId,
              playerOffName: cleanText(edit.playerOffName, 72),
              playerOnId: edit.playerOnId,
              playerOnName: cleanText(edit.playerOnName, 72),
            });
          } else if (edit.kind === 'position-swap' &&
            typeof edit.playerAId === 'string' && !!edit.playerAId &&
            typeof edit.playerBId === 'string' && !!edit.playerBId &&
            edit.playerAId !== edit.playerBId) {
            edits.push({
              id: editId,
              appliedAt: editAppliedAt,
              kind: 'position-swap',
              playerAId: edit.playerAId,
              playerAName: cleanText(edit.playerAName, 72),
              playerBId: edit.playerBId,
              playerBName: cleanText(edit.playerBName, 72),
            });
          } else {
            return [];
          }
        }
        return [{
          id: entry.id,
          edits,
          appliedAt: batchAppliedAt,
        }];
      })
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
        ...(normalizeGoalkeeperOverride(event) !== undefined
          ? { goalkeeperPlayerId: normalizeGoalkeeperOverride(event) }
          : {}),
        onTarget: event.type === 'shot' && typeof event.onTarget === 'boolean' ? event.onTarget : null,
        playerName: cleanText(event.playerName, 72) || null,
        infractionType: event.type === 'foul' &&
          FOUL_INFRACTION_OPTIONS.some(({ id }) => id === event.infractionType)
          ? event.infractionType
          : null,
        card: event.card === 'yellow' || event.card === 'red' ? event.card : null,
        cardRecipientType: validCardRecipientTypes.has(String(event.cardRecipientType))
          ? event.cardRecipientType as CardRecipientType
          : event.card && event.playerName ? 'player' : null,
        saveType: typeof event.saveType === 'string' && validSaveTypes.has(event.saveType)
          ? event.saveType as SaveType
          : null,
        saveStances: Array.isArray(event.saveStances)
          ? event.saveStances.filter((stance): stance is SaveStance =>
              typeof stance === 'string' && validSaveStances.has(stance))
          : [],
        tackleType: event.type === 'good-tackle' && typeof event.tackleType === 'string' && validTackleTypes.has(event.tackleType)
          ? event.tackleType as TackleType
          : null,
        turnoverLostPlayerId: typeof event.turnoverLostPlayerId === 'string' && event.turnoverLostPlayerId
          ? event.turnoverLostPlayerId
          : null,
        turnoverLostPlayerName: cleanText(event.turnoverLostPlayerName, 72) || null,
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
    opponentId: typeof match.opponentId === 'string' && match.opponentId.trim()
      ? cleanText(match.opponentId, 80)
      : null,
    gameNumber:
      Number.isSafeInteger(match.gameNumber) && (match.gameNumber ?? 0) > 0
        ? match.gameNumber!
        : 0,
    opponentName,
    opponentAbbreviation: normalizeTeamAbbreviation(match.opponentAbbreviation, opponentName)
      || generateTeamAbbreviation(opponentName),
    date: cleanText(match.date, 20),
    time: cleanText(match.time, 12),
    location: cleanText(match.location, 160),
    locationMapsUrl: typeof match.locationMapsUrl === 'string'
      ? match.locationMapsUrl.trim().slice(0, 500)
      : '',
    opponentFormationId:
      hasFormationId(match.opponentFormationId)
        ? match.opponentFormationId
        : null,
    teamSide: match.teamSide === 'away' ? 'away' : 'home',
    kitChoice: normalizeKitChoice(match.kitChoice),
    periodFormat: match.periodFormat === 'quarters' ? 'quarters' : 'halves',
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
    captainPlayerIds,
    lineupFormationId,
    starterAssignments,
    status,
    elapsedSeconds: Number.isFinite(match.elapsedSeconds) ? Math.max(0, Math.floor(match.elapsedSeconds!)) : 0,
    clockStartedAt: isMatchClockPeriod(status) ? clockStartedAt : null,
    clockPauseReason: !clockStartedAt && isMatchClockPeriod(status)
      ? pauseReason
      : null,
    startingLineup,
    startingFormationId,
    lineupPlans,
    lineupChanges,
    substitutions,
    substitutionPlans,
    lineupEditPlans,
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
  return matchLineupMinutes(match, getMatchElapsedSeconds(match, now));
}
