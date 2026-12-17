import { FORMATIONS, type FormationSlot, type Player } from './squad';
import { normalizeTactics, type TacticalSettings } from './tactics';
import { normalizePhases, type PhaseSettings } from './phases';

export interface LineupState {
  formationId: string;
  assignments: Record<string, string | null>;
  keeperAtTop: boolean;
  tactics?: TacticalSettings;
  phases?: PhaseSettings;
}

export interface SavedLineup extends LineupState {
  id: string;
  name: string;
  updatedAt: string;
}

export function replaceLineupPlayer(
  assignments: Record<string, string | null>,
  targetSlot: FormationSlot,
  playerId: string,
  slots: FormationSlot[],
  players: Player[],
): Record<string, string | null> {
  const selectedPlayer = players.find((player) => player.id === playerId);
  if (!selectedPlayer || (targetSlot.code === 'GK' && !selectedPlayer.goalkeeper)) {
    return { ...assignments };
  }
  const nextAssignments = { ...assignments };
  const sourceSlot = slots.find((slot) => assignments[slot.id] === playerId);
  const displacedPlayerId = assignments[targetSlot.id] ?? null;
  nextAssignments[targetSlot.id] = playerId;

  if (sourceSlot && sourceSlot.id !== targetSlot.id) {
    const displacedPlayer = players.find((player) => player.id === displacedPlayerId);
    const keeperMovingToField = sourceSlot.code === 'GK' &&
      targetSlot.code !== 'GK' &&
      !!displacedPlayer &&
      !displacedPlayer.goalkeeper;
    nextAssignments[sourceSlot.id] = keeperMovingToField ? null : displacedPlayerId;
  }

  return nextAssignments;
}

export function normalizeLineup(value: unknown, players: Player[]): LineupState {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<LineupState>;
  const formation = FORMATIONS.find((item) => item.id === record.formationId) ?? FORMATIONS[0];
  const allowedSlots = new Set(formation.rows.flatMap((row) => row.slots.map((slot) => slot.id)));
  const playerIds = new Set(players.map((player) => player.id));
  const used = new Set<string>();
  const assignments: Record<string, string | null> = {};
  const raw = record.assignments && typeof record.assignments === 'object' ? record.assignments : {};
  for (const [slot, playerId] of Object.entries(raw)) {
    if (!allowedSlots.has(slot)) continue;
    if (playerId === null) assignments[slot] = null;
    else if (typeof playerId === 'string' && playerIds.has(playerId) && !used.has(playerId)) {
      assignments[slot] = playerId;
      used.add(playerId);
    }
  }
  const tactics = normalizeTactics(record.tactics);
  return { formationId: formation.id, assignments, keeperAtTop: record.keeperAtTop === true, tactics, phases: normalizePhases(record.phases, tactics) };
}

export function normalizeSavedLineups(
  value: unknown, players: Player[], current: LineupState,
): SavedLineup[] {
  // Old team data had one lineup. Keep it as a named snapshot without discarding the draft.
  if (!Array.isArray(value)) {
    return [{ ...current, id: 'lineup_initial', name: 'Current lineup', updatedAt: '' }];
  }
  const seen = new Set<string>();
  return value.flatMap((candidate): SavedLineup[] => {
    if (!candidate || typeof candidate !== 'object') return [];
    const record = candidate as Partial<SavedLineup>;
    if (typeof record.id !== 'string' || !record.id || seen.has(record.id) ||
      typeof record.name !== 'string' || !record.name.trim()) return [];
    seen.add(record.id);
    return [{
      ...normalizeLineup(record, players),
      id: record.id,
      name: record.name.trim(),
      updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
    }];
  });
}

export function lineupMatches(a: LineupState, b: LineupState): boolean {
  const aTactics = normalizeTactics(a.tactics), bTactics = normalizeTactics(b.tactics);
  if (aTactics.highPressing !== bTactics.highPressing) return false;
  const aPhases = normalizePhases(a.phases, aTactics), bPhases = normalizePhases(b.phases, bTactics);
  if (aPhases.attackShape !== bPhases.attackShape ||
    aPhases.transition !== bPhases.transition ||
    aPhases.defense !== bPhases.defense) return false;
  if (a.formationId !== b.formationId || a.keeperAtTop !== b.keeperAtTop) return false;
  const slots = new Set([...Object.keys(a.assignments), ...Object.keys(b.assignments)]);
  return [...slots].every((slot) => (a.assignments[slot] ?? null) === (b.assignments[slot] ?? null));
}

function sameAssignments(left: Record<string, string | null>, right: Record<string, string | null>) {
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);
  return leftKeys.length === rightKeys.length &&
    leftKeys.every((key) => Object.prototype.hasOwnProperty.call(right, key) && left[key] === right[key]);
}

function sameLineupContent(left: SavedLineup, right: SavedLineup) {
  return left.formationId === right.formationId &&
    left.keeperAtTop === right.keeperAtTop &&
    sameAssignments(left.assignments, right.assignments) &&
    JSON.stringify(left.tactics) === JSON.stringify(right.tactics) &&
    JSON.stringify(left.phases) === JSON.stringify(right.phases);
}

export function pruneSavedLineups(lineups: SavedLineup[], players: Player[]): SavedLineup[] {
  let changed = false;
  const pruned = lineups.map((lineup) => {
    const normalized = { ...lineup, ...normalizeLineup(lineup, players) };
    if (sameLineupContent(lineup, normalized)) return lineup;
    changed = true;
    return normalized;
  });
  return changed ? pruned : lineups;
}
