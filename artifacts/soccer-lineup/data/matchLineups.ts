import { FORMATIONS, type Player } from './squad';
import type { SavedLineup } from './lineups';
import type { GameDayMatch, MatchStarter } from './gameday';

export interface MatchLineupSnapshot {
  name: string;
  formationId: string;
  players: MatchStarter[];
}
export type MatchLineupEdit =
  | { kind: 'substitution'; playerOffId: string; playerOnId: string }
  | { kind: 'position-swap'; playerAId: string; playerBId: string };
export interface MatchLineupPlan extends MatchLineupSnapshot {
  id: string;
  timing: 'start' | 'minute' | 'halftime';
  minute: number;
  appliedAt: string | null;
}
export interface MatchLineupChange extends MatchLineupSnapshot {
  id: string;
  planId: string;
  elapsedSeconds: number;
  recordedAt: string;
}
export interface MatchLineupHistoryEntry extends MatchLineupSnapshot {
  id: string;
  elapsedSeconds: number;
  recordedAt?: string;
}

export function snapshotSavedLineup(lineup: SavedLineup, players: Player[]): MatchLineupSnapshot {
  const formation = FORMATIONS.find((item) => item.id === lineup.formationId)!;
  const used = new Set<string>();
  return {
    name: lineup.name,
    formationId: formation.id,
    players: formation.rows.flatMap((row) => row.slots.flatMap((slot) => {
      const player = players.find((item) => item.id === lineup.assignments[slot.id]);
      if (!player || used.has(player.id)) return [];
      used.add(player.id);
      return [{ playerId: player.id, playerName: player.nickname || player.firstName || player.lastName,
        slotId: slot.id, positionCode: slot.code }];
    })),
  };
}

function normalizeSnapshot(value: unknown): MatchLineupSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const raw = value as Partial<MatchLineupSnapshot>;
  const formation = FORMATIONS.find((item) => item.id === raw.formationId);
  if (!formation || !Array.isArray(raw.players)) return null;
  const slots = formation.rows.flatMap((row) => row.slots);
  const used = new Set<string>();
  const players: MatchStarter[] = [];
  for (const entry of raw.players) {
    const slot = slots.find((item) => item.id === entry?.slotId);
    if (!slot || typeof entry.playerId !== 'string' || !entry.playerId ||
      used.has(entry.playerId) || players.some((item) => item.slotId === slot.id)) continue;
    used.add(entry.playerId);
    players.push({ playerId: entry.playerId, playerName: typeof entry.playerName === 'string'
      ? entry.playerName.slice(0, 72) : 'Player', slotId: slot.id, positionCode: slot.code });
  }
  if (!players.length) return null;
  return { name: typeof raw.name === 'string' ? raw.name.slice(0, 72) : 'Lineup', formationId: formation.id, players };
}

export function normalizeLineupPlans(value: unknown): MatchLineupPlan[] {
  if (!Array.isArray(value)) return [];
  const plans: MatchLineupPlan[] = [];
  for (const entry of value) {
    const snapshot = normalizeSnapshot(entry);
    if (!snapshot || typeof entry.id !== 'string' || !entry.id ||
      !['start', 'minute', 'halftime'].includes(entry.timing) ||
      !Number.isFinite(entry.minute) || entry.minute < 0 || entry.minute > 300 ||
      plans.some((item) => item.id === entry.id || (entry.timing === 'start' && item.timing === 'start'))) continue;
    plans.push({ ...snapshot, id: entry.id, timing: entry.timing,
      minute: Math.floor(entry.minute), appliedAt: typeof entry.appliedAt === 'string' &&
        Number.isFinite(Date.parse(entry.appliedAt)) ? entry.appliedAt : null });
  }
  return plans;
}

export function normalizeLineupChanges(value: unknown): MatchLineupChange[] {
  if (!Array.isArray(value)) return [];
  const changes: MatchLineupChange[] = [];
  for (const entry of value) {
    const snapshot = normalizeSnapshot(entry);
    if (!snapshot || typeof entry.id !== 'string' || !entry.id ||
      !Number.isFinite(entry.elapsedSeconds) || entry.elapsedSeconds < 0 ||
      typeof entry.recordedAt !== 'string' || !Number.isFinite(Date.parse(entry.recordedAt)) ||
      changes.some((item) => item.id === entry.id)) continue;
    changes.push({ ...snapshot, id: entry.id, planId: typeof entry.planId === 'string' ? entry.planId : '',
      elapsedSeconds: Math.floor(entry.elapsedSeconds), recordedAt: entry.recordedAt });
  }
  return changes;
}

export function validateMatchLineup(snapshot: MatchLineupSnapshot, match: GameDayMatch, players: Player[]): string | null {
  if (!snapshot.players.length) return 'This lineup has no players. Fill and save it first.';
  const unavailable = snapshot.players.filter((entry) =>
    match.absentPlayerIds.includes(entry.playerId) || !players.some((player) => player.id === entry.playerId));
  if (unavailable.length) return `Unavailable in this lineup: ${unavailable.map((entry) => entry.playerName).join(', ')}. Update the saved lineup and replace this plan.`;
  return null;
}

/** Reconstruct immutable match-only snapshots, including position/formation changes. */
export function getMatchLineupHistory(match: GameDayMatch): MatchLineupHistoryEntry[] {
  let current = (match.startingLineup ?? []).filter((entry, index, entries) => entries.findIndex((candidate) =>
    candidate.playerId === entry.playerId || candidate.slotId === entry.slotId) === index).map((entry) => ({ ...entry }));
  let formationId = match.startingFormationId || match.lineupFormationId ||
    match.lineupPlans?.find((plan) => plan.timing === 'start')?.formationId || '';
  const history: MatchLineupHistoryEntry[] = current.length ? [{
    id: 'start', name: 'Starting lineup', formationId, players: current, elapsedSeconds: 0,
  }] : [];
  const events = [
    ...(match.lineupChanges ?? []).map((change, index) => ({
      seconds: change.elapsedSeconds, at: change.recordedAt, index, change, sub: null,
    })),
    ...(match.substitutions ?? []).map((sub, index) => ({
      seconds: sub.elapsedSeconds ?? sub.minute * 60, at: sub.recordedAt, index, change: null, sub,
    })),
  ].filter((event) => Number.isFinite(event.seconds) && event.seconds >= 0)
    .sort((a, b) => a.seconds - b.seconds || a.at.localeCompare(b.at) || a.index - b.index);
  for (const event of events) {
    if (event.change) {
      const previousByPlayer = new Map(current.map((entry) => [entry.playerId, entry]));
      const nextPlayers = event.change.players.map((entry) => ({ ...entry }));
      const movedPlayers = nextPlayers.filter((entry) => {
        const previous = previousByPlayer.get(entry.playerId);
        return previous && previous.slotId !== entry.slotId;
      });
      const name = event.change.name === 'Position swap' && movedPlayers.length === 2
        ? `${movedPlayers[0].playerName} ↔ ${movedPlayers[1].playerName}`
        : event.change.name;
      current = nextPlayers;
      formationId = event.change.formationId || formationId;
      history.push({ ...event.change, name, formationId, players: current });
    } else if (event.sub) {
      const sub = event.sub;
      if (!current.some((entry) => entry.slotId === sub.slotId && entry.playerId === sub.playerOffId) ||
        current.some((entry) => entry.playerId === sub.playerOnId)) continue;
      current = current.map((entry) => entry.slotId === sub.slotId
        ? { ...entry, playerId: sub.playerOnId, playerName: sub.playerOnName } : entry);
      history.push({ id: sub.id, name: `${sub.playerOffName} off · ${sub.playerOnName} on`,
        formationId, players: current, elapsedSeconds: event.seconds, recordedAt: event.at });
    }
  }
  return history;
}

export function getMatchLineupAtMoment(
  match: GameDayMatch,
  moment: { recordedAt?: string | null; minute?: number | null; elapsedSeconds?: number | null },
): MatchLineupHistoryEntry | undefined {
  const history = getMatchLineupHistory(match);
  if (!history.length) return undefined;

  const eventTime = moment.recordedAt ? Date.parse(moment.recordedAt) : Number.NaN;
  if (Number.isFinite(eventTime)) {
    let latest: MatchLineupHistoryEntry | undefined;
    let latestTime = Number.NEGATIVE_INFINITY;
    for (const snapshot of history) {
      const snapshotTime = snapshot.recordedAt ? Date.parse(snapshot.recordedAt) : Number.NaN;
      if (Number.isFinite(snapshotTime) && snapshotTime <= eventTime && snapshotTime >= latestTime) {
        latest = snapshot;
        latestTime = snapshotTime;
      }
    }
    return latest ?? history.find((snapshot) => snapshot.elapsedSeconds === 0) ?? history[0];
  }

  const elapsedSeconds = Number.isFinite(moment.elapsedSeconds)
    ? moment.elapsedSeconds!
    : Number.isFinite(moment.minute) ? moment.minute! * 60 : null;
  if (elapsedSeconds !== null) {
    return [...history].reverse().find((snapshot) => snapshot.elapsedSeconds <= elapsedSeconds) ?? history[0];
  }
  return history[0];
}

export function getMatchGoalkeeperAtMoment(
  match: GameDayMatch,
  moment: { recordedAt?: string | null; minute?: number | null; elapsedSeconds?: number | null },
): string | null {
  return getMatchLineupAtMoment(match, moment)?.players.find((entry) => entry.positionCode === 'GK')?.playerId ?? null;
}

export function matchLineupMinutes(match: GameDayMatch, elapsedSeconds: number): Map<string, number> {
  const history = getMatchLineupHistory(match);
  const seconds = new Map<string, number>();
  history.forEach((snapshot, index) => {
    const start = Math.min(elapsedSeconds, snapshot.elapsedSeconds);
    const end = Math.min(elapsedSeconds, history[index + 1]?.elapsedSeconds ?? elapsedSeconds);
    for (const entry of snapshot.players) {
      seconds.set(entry.playerId, (seconds.get(entry.playerId) ?? 0) + Math.max(0, end - start));
    }
  });
  return new Map([...seconds].map(([id, value]) => [id, Math.floor(value / 60)]));
}
