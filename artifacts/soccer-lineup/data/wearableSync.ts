export type WearableSide = 'us' | 'them';
export type WearableEventKind =
  | 'goal'
  | 'shot'
  | 'save'
  | 'tackle'
  | 'card'
  | 'clock'
  | 'match-selection';
export type WearableShotOutcome = 'off-target' | 'saved' | 'goal';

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
  assistType: 'corner' | 'free-kick' | 'open-play' | 'other' | 'penalty' | 'throw-in' | null;
  opponentPlayerName: string | null;
  outcome: WearableShotOutcome | null;
  card: 'yellow' | 'red' | null;
  cardRecipientType: 'player' | 'coach' | 'assistant-coach' | null;
  goalType: 'corner' | 'free-kick' | 'header' | 'open-play' | 'other' | 'penalty' | null;
  saveType: 'block' | 'catch' | 'kick-save' | 'parry' | 'punch' | 'smother' | null;
  saveStances: string[];
  tackleType: 'standing' | 'sliding' | 'block' | 'poke' | 'other' | null;
  clockAction: 'pause' | 'resume' | null;
  clockReason: 'goal' | 'injury' | 'substitution' | 'other' | null;
}

export async function persistBeforeAcknowledgingWearEvent(
  persistLocalChanges: () => Promise<void>,
  acknowledgeRemoteEvent: () => Promise<void>,
): Promise<void> {
  await persistLocalChanges();
  await acknowledgeRemoteEvent();
}

const validKinds = new Set<WearableEventKind>([
  'goal', 'shot', 'save', 'tackle', 'card', 'clock', 'match-selection',
]);
const validSides = new Set<WearableSide>(['us', 'them']);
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
    !candidate.id.trim() ||
    candidate.id.length > 100 ||
    typeof candidate.matchId !== 'string' ||
    !candidate.matchId.trim() ||
    typeof candidate.kind !== 'string' ||
    !validKinds.has(candidate.kind as WearableEventKind) ||
    typeof candidate.recordedAt !== 'string' ||
    !Number.isFinite(Date.parse(candidate.recordedAt))
  ) {
    return null;
  }

  const kind = candidate.kind as WearableEventKind;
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
  const saveStances = Array.isArray(candidate.saveStances)
    ? candidate.saveStances.filter((stance): stance is string =>
      typeof stance === 'string' && stance.length <= 40,
    ).slice(0, 7)
    : [];

  if (
    (kind !== 'clock' && kind !== 'match-selection' && !side) ||
    (kind === 'clock' && !clockAction)
  ) return null;
  if (kind === 'shot' && !outcome) return null;
  if (kind === 'card' && !card) return null;

  return {
    id: candidate.id.trim(),
    matchId: candidate.matchId.trim(),
    kind,
    side,
    recordedAt: new Date(candidate.recordedAt).toISOString(),
    minute: Number.isInteger(candidate.minute) && Number(candidate.minute) >= 0
      ? Number(candidate.minute)
      : null,
    actorPlayerId: optionalString(candidate.actorPlayerId, 100),
    keeperPlayerId: optionalString(candidate.keeperPlayerId, 100),
    assisterPlayerId: optionalString(candidate.assisterPlayerId, 100),
    assistType,
    opponentPlayerName: optionalString(candidate.opponentPlayerName, 72),
    outcome,
    card,
    cardRecipientType,
    goalType,
    saveType,
    saveStances,
    tackleType,
    clockAction,
    clockReason,
  };
}
