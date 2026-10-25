import type { Formation, FormationSlot, PositionCode } from './squad';

export interface FormationCoordinate {
  slot: FormationSlot;
  x: number;
  y: number;
}

const ATTACKING_Y: Record<PositionCode, number> = {
  GK: 88,
  CB: 70,
  LB: 53,
  RB: 53,
  LWB: 44,
  RWB: 44,
  CDM: 59,
  CM: 45,
  CAM: 30,
  LM: 40,
  RM: 40,
  LW: 15,
  RW: 15,
  ST: 12,
  CF: 25,
};

const COMMON_X: Record<string, number> = {
  gk: 50,
  lb: 12,
  lcb: 36,
  cb: 50,
  rcb: 64,
  rb: 88,
  lwb: 12,
  rwb: 88,
  ldm: 40,
  rdm: 60,
  lcm: 40,
  cm: 50,
  rcm: 60,
  cdm: 50,
  lm: 12,
  rm: 88,
  lw: 18,
  rw: 82,
  lcam: 30,
  cam: 50,
  rcam: 70,
  lst: 42,
  st: 50,
  rst: 58,
};

const X_OVERRIDES: Record<string, Record<string, number>> = {
  '4-3-3': { lcm: 32, rcm: 68 },
  '4-3-3-attack': { lcm: 36, rcm: 64 },
  '4-3-3-holding': { lcm: 36, rcm: 64 },
  '4-4-2-diamond': { lcm: 40, rcm: 60 },
  '3-5-2': { lcb: 30, rcb: 70, lcm: 35, rcm: 65 },
  '3-4-3': { lcb: 30, rcb: 70, lcm: 42, rcm: 58 },
  '5-3-2': { lwb: 12, lcb: 28, cb: 50, rcb: 72, rwb: 88, lcm: 32, rcm: 68 },
  '5-4-1': { lwb: 12, lcb: 28, cb: 50, rcb: 72, rwb: 88, lm: 26, lcm: 40, rcm: 60, rm: 74 },
  '4-1-4-1': { lcm: 40, rcm: 60 },
};

const Y_OVERRIDES: Record<string, Record<string, number>> = {
  '4-2-3-1': { lw: 28, rw: 28 },
  '3-5-2': { lwb: 36, rwb: 36 },
  '3-4-3': { lm: 38, rm: 38 },
  '5-3-2': { lwb: 36, rwb: 36 },
  '5-4-1': { lm: 35, rm: 35 },
};

function fallbackX(row: Formation['rows'][number], index: number) {
  return ((index + 1) / (row.slots.length + 1)) * 100;
}

/** Coordinates use the team's attacking orientation and keep left/right stable. */
export function getFormationSlotCoordinates(formation: Formation): FormationCoordinate[] {
  return formation.rows.flatMap((row, rowIndex) => row.slots.map((slot, index) => {
    if (formation.custom) {
      return {
        slot,
        x: typeof slot.x === 'number' ? slot.x : fallbackX(row, index),
        y: typeof slot.y === 'number'
          ? slot.y
          : 90 - ((rowIndex + 0.5) / formation.rows.length) * 80,
      };
    }

    const rowIsBackFour = row.slots.length === 4 &&
      row.slots.every(({ code }) => ['LB', 'RB', 'CB'].includes(code));
    const rowIsBackThree = row.slots.length === 3 &&
      row.slots.every(({ code }) => code === 'CB');
    const rowIsBackFive = row.slots.length === 5 &&
      row.slots.every(({ code }) => ['LWB', 'RWB', 'CB'].includes(code));
    const xMap = X_OVERRIDES[formation.id] ?? {};
    let x = xMap[slot.id] ?? COMMON_X[slot.id] ?? fallbackX(row, index);
    if (rowIsBackFour) x = [12, 36, 64, 88][index];
    if (rowIsBackThree) x = [30, 50, 70][index];
    if (rowIsBackFive) x = [12, 28, 50, 72, 88][index];
    if (formation.id === '4-3-3' && row.label === 'MIDFIELD') {
      x = [32, 50, 68][index];
    }
    if (formation.id === '4-3-3-attack' && row.label === 'MIDFIELD') {
      x = [36, 50, 64][index];
    }
    if (formation.id === '4-3-3-holding' && row.label === 'MIDFIELD') {
      x = [36, 50, 64][index];
    }
    if (formation.id === '4-2-3-1-narrow' && row.label === 'ATTACKING MIDFIELD') {
      x = [30, 50, 70][index];
    }

    const yMap = Y_OVERRIDES[formation.id] ?? {};
    const y = yMap[slot.id] ?? ATTACKING_Y[slot.code];
    return { slot, x, y };
  }));
}

function positionGroup(code: PositionCode): 'goalkeeper' | 'defense' | 'midfield' | 'attack' {
  if (code === 'GK') return 'goalkeeper';
  if (['CB', 'LB', 'RB', 'LWB', 'RWB'].includes(code)) return 'defense';
  if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(code)) return 'midfield';
  return 'attack';
}

function matchingCost(source: FormationCoordinate, target: FormationCoordinate) {
  if (source.slot.code === 'GK' || target.slot.code === 'GK') {
    return source.slot.code === target.slot.code ? 0 : 1_000;
  }
  let cost = Math.abs(source.x - target.x) * 0.55 + Math.abs(source.y - target.y) * 0.35;
  if (source.slot.code !== target.slot.code) cost += 9;
  if (positionGroup(source.slot.code) !== positionGroup(target.slot.code)) cost += 34;

  const sourceSide = source.x < 40 ? -1 : source.x > 60 ? 1 : 0;
  const targetSide = target.x < 40 ? -1 : target.x > 60 ? 1 : 0;
  if (sourceSide && targetSide && sourceSide !== targetSide) cost += 16;
  else if (sourceSide !== targetSide) cost += 4;
  return cost;
}

/** Keep same-ID assignments and remap the rest to the closest unused role. */
export function remapFormationAssignments(
  previousFormation: Formation,
  nextFormation: Formation,
  assignments: Record<string, string | null | undefined>,
): Record<string, string> {
  const previousCoordinates = getFormationSlotCoordinates(previousFormation);
  const nextCoordinates = getFormationSlotCoordinates(nextFormation);
  const previousById = new Map(previousCoordinates.map((position) => [position.slot.id, position]));
  const result: Record<string, string> = {};
  const assignedPlayers = new Set<string>();

  for (const { slot } of nextCoordinates) {
    const playerId = assignments[slot.id];
    if (typeof playerId === 'string' && playerId && !assignedPlayers.has(playerId)) {
      result[slot.id] = playerId;
      assignedPlayers.add(playerId);
    }
  }

  const movingPlayers = previousCoordinates.flatMap((position) => {
    const playerId = assignments[position.slot.id];
    return typeof playerId === 'string' && playerId && !assignedPlayers.has(playerId)
      ? [{ position, playerId }]
      : [];
  });
  const openPositions = nextCoordinates.filter(({ slot }) => !result[slot.id]);
  if (!movingPlayers.length || !openPositions.length) return result;

  const memo = new Map<string, { cost: number; choices: number[] }>();
  const findBest = (sourceIndex: number, usedMask: number): { cost: number; choices: number[] } => {
    if (sourceIndex === movingPlayers.length) return { cost: 0, choices: [] };
    const key = `${sourceIndex}:${usedMask}`;
    const cached = memo.get(key);
    if (cached) return cached;
    let best = { cost: Number.POSITIVE_INFINITY, choices: [] as number[] };
    for (let targetIndex = 0; targetIndex < openPositions.length; targetIndex += 1) {
      const bit = 1 << targetIndex;
      if (usedMask & bit) continue;
      const next = findBest(sourceIndex + 1, usedMask | bit);
      const cost = matchingCost(movingPlayers[sourceIndex].position, openPositions[targetIndex]) + next.cost;
      if (cost < best.cost) best = { cost, choices: [targetIndex, ...next.choices] };
    }
    memo.set(key, best);
    return best;
  };

  const best = findBest(0, 0);
  movingPlayers.forEach(({ playerId }, index) => {
    const target = openPositions[best.choices[index]];
    if (target) result[target.slot.id] = playerId;
  });
  return result;
}
