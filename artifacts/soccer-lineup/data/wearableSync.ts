import type { FoulInfractionType } from './gameday';

export const WEARABLE_SYNC_REVIEW_KEY = '@pitch-control/wearable-sync-review-state-v3';
export const WEARABLE_PROCESSED_EVENTS_KEY = '@pitch-control/wearable-processed-events-v1';
export const WEARABLE_AUTO_IMPORT_PAUSED_KEY = '@pitch-control/wearable-auto-import-paused-v1';

export type WearableSide = 'us' | 'them';
export type WearableEventKind =
  | 'goal'
  | 'shot'
  | 'save'
  | 'tackle'
  | 'card'
  | 'good-pass'
  | 'foul'
  | 'interception'
  | 'substitution'
  | 'clock'
  | 'match-selection'
  | 'practice-attendance';
export type WearableShotOutcome = 'off-target' | 'saved' | 'goal';
export type WearableAttendanceStatus = 'present' | 'absent' | 'excused';

export interface WearableEvent {
  id: string;
  matchId: string;
  kind: WearableEventKind;
  side: WearableSide | null;
  recordedAt: string;
  minute: number | null;
  actorPlayerId: string | null;
  keeperPlayerId: string | null;
  assisterPlayerId: string | null;
  fromPlayerId: string | null;
  toPlayerId: string | null;
  assistType: 'corner' | 'free-kick' | 'open-play' | 'other' | 'penalty' | 'throw-in' | null;
  opponentPlayerName: string | null;
  infractionType: FoulInfractionType | null;
  turnoverLostPlayerId: string | null;
  playerOffId: string | null;
  playerOnId: string | null;
  outcome: WearableShotOutcome | null;
  card: 'yellow' | 'red' | null;
  cardRecipientType: 'player' | 'coach' | 'assistant-coach' | null;
  goalType: 'corner' | 'free-kick' | 'header' | 'open-play' | 'other' | 'penalty' | null;
  saveType: 'block' | 'catch' | 'kick-save' | 'parry' | 'punch' | 'smother' | null;
  saveStances: string[];
  tackleType: 'standing' | 'sliding' | 'block' | 'poke' | 'other' | null;
  clockAction: 'pause' | 'resume' | null;
  clockReason: 'goal' | 'injury' | 'substitution' | 'other' | null;
  practiceId: string | null;
  playerId: string | null;
  attendanceStatus: WearableAttendanceStatus | null;
}

export interface WearableSyncIssue {
  key: string;
  eventId: string | null;
  kind: string;
  matchId: string | null;
  recordedAt: string | null;
  reason: string;
  summary?: string | null;
  canImport?: boolean;
}

export interface ParsedWearableInbox {
  events: WearableEvent[];
  issues: WearableSyncIssue[];
}

export async function persistBeforeAcknowledgingWearEvent(
  persistLocalChanges: () => Promise<void>,
  acknowledgeRemoteEvent: () => Promise<unknown>,
): Promise<void> {
  await persistLocalChanges();
  await acknowledgeRemoteEvent();
}

export async function applyWearableEventOnce(
  eventId: string,
  appliedEventIds: Set<string>,
  persistLocalChanges: () => Promise<void>,
  persistReceipt: () => Promise<void>,
  acknowledgeRemoteEvent: () => Promise<unknown>,
): Promise<void> {
  if (!appliedEventIds.has(eventId)) {
    await persistLocalChanges();
    appliedEventIds.add(eventId);
    await persistReceipt();
  }
  await acknowledgeRemoteEvent();
}

const validKinds = new Set<WearableEventKind>([
  'goal', 'shot', 'save', 'tackle', 'card', 'good-pass', 'foul',
  'interception', 'substitution', 'clock', 'match-selection', 'practice-attendance',
]);
const validAttendanceStatuses = new Set<WearableAttendanceStatus>(['present', 'absent', 'excused']);
const validSides = new Set<WearableSide>(['us', 'them']);
const validInfractionTypes = new Set<FoulInfractionType>(
  [
    'kick',
    'trip',
    'push-charge',
    'hold',
    'dangerous-play-no-contact',
    'studs-up-challenge',
    'handball',
    'offside',
    'illegal-throw-in',
    'double-touch',
    'goalkeeper-back-pass',
    'goalkeeper-eight-seconds',
    'other',
  ],
);
const validGoalTypes = new Set<WearableEvent['goalType']>([
  'corner', 'free-kick', 'header', 'open-play', 'other', 'penalty',
]);
const validAssistTypes = new Set<WearableEvent['assistType']>([
  'corner', 'free-kick', 'open-play', 'other', 'penalty', 'throw-in',
]);
const validSaveTypes = new Set<WearableEvent['saveType']>([
  'block', 'catch', 'kick-save', 'parry', 'punch', 'smother',
]);
const validTackleTypes = new Set<WearableEvent['tackleType']>([
  'standing', 'sliding', 'block', 'poke', 'other',
]);
const MAX_INBOX_BYTES = 4 * 1024 * 1024;
const MAX_INBOX_EVENTS = 1000;
const MAX_EVENT_BYTES = 16 * 1024;
const SAFE_EVENT_ID = /^[A-Za-z0-9_-]{1,100}$/;

function optionalString(value: unknown, maxLength = 100): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLength) : null;
}

export function parseWearableEvent(value: unknown): WearableEvent | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Record<string, unknown>;
  if (
    typeof candidate.id !== 'string' ||
    !SAFE_EVENT_ID.test(candidate.id) ||
    typeof candidate.kind !== 'string' ||
    !validKinds.has(candidate.kind as WearableEventKind) ||
    typeof candidate.recordedAt !== 'string' ||
    !Number.isFinite(Date.parse(candidate.recordedAt))
  ) {
    return null;
  }

  const kind = candidate.kind as WearableEventKind;
  const matchId = optionalString(candidate.matchId, 100) ?? '';
  if (kind !== 'practice-attendance' && !matchId) return null;
  const practiceId = kind === 'practice-attendance'
    ? optionalString(candidate.practiceId, 100)
    : null;
  const playerId = optionalString(candidate.playerId, 100);
  const attendanceStatus = validAttendanceStatuses.has(candidate.attendanceStatus as WearableAttendanceStatus)
    ? candidate.attendanceStatus as WearableAttendanceStatus
    : null;
  const side = validSides.has(candidate.side as WearableSide)
    ? candidate.side as WearableSide
    : null;
  const outcome = candidate.outcome === 'off-target' ||
    candidate.outcome === 'saved' ||
    candidate.outcome === 'goal'
    ? candidate.outcome
    : null;
  const card = candidate.card === 'yellow' || candidate.card === 'red'
    ? candidate.card
    : null;
  const cardRecipientType = candidate.cardRecipientType === 'player' ||
    candidate.cardRecipientType === 'coach' ||
    candidate.cardRecipientType === 'assistant-coach'
    ? candidate.cardRecipientType
    : null;
  const clockAction = candidate.clockAction === 'pause' || candidate.clockAction === 'resume'
    ? candidate.clockAction
    : null;
  const clockReason = candidate.clockReason === 'goal' ||
    candidate.clockReason === 'injury' ||
    candidate.clockReason === 'substitution' ||
    candidate.clockReason === 'other'
    ? candidate.clockReason
    : null;
  const goalType = validGoalTypes.has(candidate.goalType as WearableEvent['goalType'])
    ? candidate.goalType as WearableEvent['goalType']
    : null;
  const assistType = validAssistTypes.has(candidate.assistType as WearableEvent['assistType'])
    ? candidate.assistType as WearableEvent['assistType']
    : null;
  const saveType = validSaveTypes.has(candidate.saveType as WearableEvent['saveType'])
    ? candidate.saveType as WearableEvent['saveType']
    : null;
  const tackleType = validTackleTypes.has(candidate.tackleType as WearableEvent['tackleType'])
    ? candidate.tackleType as WearableEvent['tackleType']
    : null;
  const infractionType = validInfractionTypes.has(candidate.infractionType as FoulInfractionType)
    ? candidate.infractionType as FoulInfractionType
    : null;
  const saveStances = Array.isArray(candidate.saveStances)
    ? candidate.saveStances.filter((stance): stance is string =>
      typeof stance === 'string' && stance.length <= 40,
    ).slice(0, 7)
    : [];

  if (
    (!['clock', 'match-selection', 'substitution', 'practice-attendance'].includes(kind) && !side) ||
    (kind === 'clock' && !clockAction)
  ) return null;
  if (kind === 'practice-attendance' && (!practiceId || !playerId || !attendanceStatus)) return null;
  if (kind === 'shot' && !outcome) return null;
  if (kind === 'card' && !card) return null;
  if (kind === 'good-pass' && (
    !optionalString(candidate.fromPlayerId, 100) ||
    !optionalString(candidate.toPlayerId, 100) ||
    candidate.fromPlayerId === candidate.toPlayerId
  )) return null;
  if (kind === 'foul' && !infractionType) return null;
  if (kind === 'foul' && card && !cardRecipientType) return null;
  if (kind === 'interception' && side === 'them' && !optionalString(candidate.turnoverLostPlayerId, 100)) {
    return null;
  }
  if (kind === 'substitution' && (
    !optionalString(candidate.playerOffId, 100) ||
    !optionalString(candidate.playerOnId, 100) ||
    candidate.playerOffId === candidate.playerOnId
  )) return null;

  return {
    id: candidate.id.trim(),
    matchId,
    kind,
    side,
    recordedAt: new Date(candidate.recordedAt).toISOString(),
    minute: Number.isInteger(candidate.minute) && Number(candidate.minute) >= 0
      ? Number(candidate.minute)
      : null,
    actorPlayerId: optionalString(candidate.actorPlayerId, 100),
    keeperPlayerId: optionalString(candidate.keeperPlayerId, 100),
    assisterPlayerId: optionalString(candidate.assisterPlayerId, 100),
    fromPlayerId: optionalString(candidate.fromPlayerId, 100),
    toPlayerId: optionalString(candidate.toPlayerId, 100),
    assistType,
    opponentPlayerName: optionalString(candidate.opponentPlayerName, 72),
    infractionType,
    turnoverLostPlayerId: optionalString(candidate.turnoverLostPlayerId, 100),
    playerOffId: optionalString(candidate.playerOffId, 100),
    playerOnId: optionalString(candidate.playerOnId, 100),
    outcome,
    card,
    cardRecipientType,
    goalType,
    saveType,
    saveStances,
    tackleType,
    clockAction,
    clockReason,
    practiceId,
    playerId,
    attendanceStatus,
  };
}

export function parseWearableInboxPayload(raw: string): ParsedWearableInbox {
  if (raw.length > MAX_INBOX_BYTES) {
    return {
      events: [],
      issues: [{
        key: 'inbox-size-limit',
        eventId: null,
        kind: 'Watch inbox',
        matchId: null,
        recordedAt: null,
        reason: 'The watch event inbox exceeds the safe size limit and was left untouched.',
        summary: null,
      }],
    };
  }
  let decoded: unknown;
  try {
    decoded = JSON.parse(raw);
  } catch {
    return {
      events: [],
      issues: [{
        key: 'inbox-payload',
        eventId: null,
        kind: 'Unknown event',
        matchId: null,
        recordedAt: null,
        reason: 'The phone could not read the watch event inbox.',
        summary: null,
      }],
    };
  }

  if (!Array.isArray(decoded)) {
    return {
      events: [],
      issues: [{
        key: 'inbox-shape',
        eventId: null,
        kind: 'Unknown event',
        matchId: null,
        recordedAt: null,
        reason: 'The phone received an unexpected watch inbox format.',
        summary: null,
      }],
    };
  }

  if (decoded.length > MAX_INBOX_EVENTS) {
    return {
      events: [],
      issues: [{
        key: 'inbox-count-limit',
        eventId: null,
        kind: 'Watch inbox',
        matchId: null,
        recordedAt: null,
        reason: 'The watch event inbox contains too many items and was left untouched.',
        summary: null,
      }],
    };
  }

  const events: WearableEvent[] = [];
  const issues: WearableSyncIssue[] = [];

  decoded.forEach((entry, index) => {
    let payload = entry;
    if (typeof entry === 'string') {
      if (entry.length > MAX_EVENT_BYTES) {
        issues.push({
          key: `oversized-${index}`,
          eventId: null,
          kind: 'Unknown event',
          matchId: null,
          recordedAt: null,
          reason: 'This watch event is too large and was left untouched.',
          summary: null,
        });
        return;
      }
      try {
        payload = JSON.parse(entry) as unknown;
      } catch {
        issues.push({
          key: `invalid-${index}`,
          eventId: null,
          kind: 'Unknown event',
          matchId: null,
          recordedAt: null,
          reason: 'This queued event has unreadable data and was left untouched.',
          summary: null,
        });
        return;
      }
    }

    const event = parseWearableEvent(payload);
    if (event) {
      events.push(event);
      return;
    }

    const candidate = payload && typeof payload === 'object'
      ? payload as Record<string, unknown>
      : {};
    const eventId = typeof candidate.id === 'string' ? candidate.id : null;
    const kind = typeof candidate.kind === 'string' ? candidate.kind : 'Unknown event';
    const matchId = typeof candidate.matchId === 'string' ? candidate.matchId : null;
    const recordedAt = typeof candidate.recordedAt === 'string' ? candidate.recordedAt : null;
    issues.push({
      key: eventId ?? `invalid-${index}`,
      eventId,
      kind,
      matchId,
      recordedAt,
      reason: 'This queued event is incomplete or unsupported by this app version.',
      summary: null,
    });
  });

  return { events, issues };
}

export function summarizeWearableEvent(
  event: WearableEvent,
  playerName: (playerId: string) => string = (playerId) => playerId,
): string {
  const side = event.side === 'us' ? 'Us' : event.side === 'them' ? 'Them' : '';
  const name = (playerId: string | null) => playerId ? playerName(playerId) : '';
  const subject = (text: string) => side ? `${side} ${text}` : text;

  switch (event.kind) {
    case 'goal':
      return `${subject('goal')}${name(event.actorPlayerId) ? ` · ${name(event.actorPlayerId)}` : ''}${name(event.assisterPlayerId) ? ` · assist ${name(event.assisterPlayerId)}` : ''}`;
    case 'shot':
      return `${subject('shot')} · ${event.outcome ?? 'outcome not set'}${name(event.actorPlayerId) ? ` · ${name(event.actorPlayerId)}` : ''}`;
    case 'save':
      return `${subject('save')}${name(event.keeperPlayerId) ? ` · ${name(event.keeperPlayerId)}` : ''}${event.saveType ? ` · ${event.saveType}` : ''}`;
    case 'tackle':
      return `${subject('tackle')}${name(event.actorPlayerId) ? ` · ${name(event.actorPlayerId)}` : ''}${event.tackleType ? ` · ${event.tackleType}` : ''}`;
    case 'card':
      return `${subject(`${event.card ?? 'unknown'} card`)}${name(event.actorPlayerId) ? ` · ${name(event.actorPlayerId)}` : ''}`;
    case 'good-pass':
      return `Key pass · ${name(event.fromPlayerId)} → ${name(event.toPlayerId)}`;
    case 'foul':
      return `${subject('foul')} · ${event.infractionType ?? 'type not set'}`;
    case 'interception':
      return `${subject('interception')}${name(event.turnoverLostPlayerId) ? ` · lost by ${name(event.turnoverLostPlayerId)}` : ''}`;
    case 'substitution':
      return `Substitution · ${name(event.playerOffId)} off · ${name(event.playerOnId)} on`;
    case 'clock':
      return `Clock · ${event.clockAction === 'pause' ? 'stopped' : 'started'}`;
    case 'match-selection':
      return 'Match selection';
    case 'practice-attendance':
      return `Practice · ${name(event.playerId)} · ${event.attendanceStatus ?? 'unmarked'}`;
  }
}
