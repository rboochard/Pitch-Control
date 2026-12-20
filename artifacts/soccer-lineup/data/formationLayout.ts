import type { Formation, FormationSlot, PositionCode } from './squad';

/**
 * Canonical football-pitch grid:
 * - longitudinal: 0 at our goal line, 100 at the opponent's goal line
 * - lateral: 0 at the left touchline, 60 at the right touchline
 *
 * These are field-relative coordinates, never screen pixels or percentages.
 */
export interface FormationCoordinate {
  slot: FormationSlot;
  longitudinal: number;
  lateral: number;
}

export interface PitchScreenPoint {
  left: number;
  top: number;
}

type CoordinatePair = readonly [longitudinal: number, lateral: number];

const FOUR_BACK = {
  lb: [26, 4],
  lcb: [26, 20],
  rcb: [26, 40],
  rb: [26, 56],
} satisfies Record<string, CoordinatePair>;

const FIVE_BACK = {
  lwb: [24, 4],
  lcb: [24, 17],
  cb: [24, 30],
  rcb: [24, 43],
  rwb: [24, 56],
} satisfies Record<string, CoordinatePair>;

const FRONT_THREE = {
  lw: [78, 7],
  st: [83, 30],
  rw: [78, 53],
} satisfies Record<string, CoordinatePair>;

const FORMATION_COORDINATES: Record<string, Record<string, CoordinatePair>> = {
  '4-3-3': {
    gk: [6, 30],
    ...FOUR_BACK,
    lcm: [47, 20],
    cm: [47, 30],
    rcm: [47, 40],
    ...FRONT_THREE,
  },
  '4-3-3-attack': {
    gk: [6, 30],
    ...FOUR_BACK,
    lcm: [43, 20],
    cam: [59, 30],
    rcm: [43, 40],
    ...FRONT_THREE,
  },
  '4-3-3-holding': {
    gk: [6, 30],
    ...FOUR_BACK,
    lcm: [51, 20],
    cdm: [39, 30],
    rcm: [51, 40],
    ...FRONT_THREE,
  },
  '4-4-2': {
    gk: [6, 30],
    ...FOUR_BACK,
    lm: [45, 4],
    lcm: [45, 20],
    rcm: [45, 40],
    rm: [45, 56],
    lst: [78, 24],
    rst: [78, 36],
  },
  '4-4-2-diamond': {
    gk: [6, 30],
    ...FOUR_BACK,
    cdm: [39, 30],
    lcm: [46, 20],
    rcm: [46, 40],
    cam: [59, 30],
    lst: [77, 24],
    rst: [77, 36],
  },
  '4-2-3-1': {
    gk: [6, 30],
    ...FOUR_BACK,
    ldm: [39, 22],
    rdm: [39, 38],
    lw: [62, 5],
    cam: [62, 30],
    rw: [62, 55],
    st: [82, 30],
  },
  '4-2-3-1-narrow': {
    gk: [6, 30],
    ...FOUR_BACK,
    ldm: [39, 22],
    rdm: [39, 38],
    lcam: [61, 18],
    cam: [61, 30],
    rcam: [61, 42],
    st: [82, 30],
  },
  '3-5-2': {
    gk: [6, 30],
    lcb: [25, 18],
    cb: [25, 30],
    rcb: [25, 42],
    lwb: [44, 4],
    lcm: [47, 20],
    cdm: [39, 30],
    rcm: [47, 40],
    rwb: [44, 56],
    lst: [78, 24],
    rst: [78, 36],
  },
  '3-4-3': {
    gk: [6, 30],
    lcb: [25, 18],
    cb: [25, 30],
    rcb: [25, 42],
    lm: [46, 4],
    lcm: [47, 22],
    rcm: [47, 38],
    rm: [46, 56],
    ...FRONT_THREE,
  },
  '5-3-2': {
    gk: [6, 30],
    ...FIVE_BACK,
    lcm: [48, 20],
    cm: [48, 30],
    rcm: [48, 40],
    lst: [78, 24],
    rst: [78, 36],
  },
  '5-4-1': {
    gk: [6, 30],
    ...FIVE_BACK,
    lm: [47, 5],
    lcm: [47, 21],
    rcm: [47, 39],
    rm: [47, 55],
    st: [79, 30],
  },
  '4-1-4-1': {
    gk: [6, 30],
    ...FOUR_BACK,
    cdm: [39, 30],
    lm: [49, 5],
    lcm: [49, 21],
    rcm: [49, 39],
    rm: [49, 55],
    st: [79, 30],
  },
};

function fallbackCoordinate(row: Formation['rows'][number], rowIndex: number, rowCount: number, slotIndex: number): CoordinatePair {
  const longitudinal = rowCount <= 1
    ? 50
    : 6 + (rowIndex / (rowCount - 1)) * 78;
  const lateral = ((slotIndex + 1) / (row.slots.length + 1)) * 60;
  return [longitudinal, lateral];
}

/**
 * Converts the canonical field grid to screen percentages. The goalkeeper is
 * at the bottom by default. Flipping changes only the goal-to-goal axis, so a
 * player's left/right role remains stable.
 */
export function toPitchScreenPoint(
  coordinate: Pick<FormationCoordinate, 'longitudinal' | 'lateral'>,
  keeperAtTop = false,
): PitchScreenPoint {
  return {
    left: (coordinate.lateral / 60) * 100,
    top: keeperAtTop ? coordinate.longitudinal : 100 - coordinate.longitudinal,
  };
}

/** Convert the legacy custom-formation screen coordinates into the field grid. */
export function fromLegacyCustomScreenPoint(x: number, y: number): Pick<FormationCoordinate, 'longitudinal' | 'lateral'> {
  return {
    longitudinal: 100 - y,
    lateral: (x / 100) * 60,
  };
}

/** Convert a canonical field coordinate to the legacy custom-editor format. */
export function toLegacyCustomScreenPoint(coordinate: Pick<FormationCoordinate, 'longitudinal' | 'lateral'>): PitchScreenPoint {
  return {
    left: (coordinate.lateral / 60) * 100,
    top: 100 - coordinate.longitudinal,
  };
}

export function getFormationSlotCoordinates(formation: Formation): FormationCoordinate[] {
  const formationCoordinates = FORMATION_COORDINATES[formation.id] ?? {};
  return formation.rows.flatMap((row, rowIndex) => row.slots.map((slot, slotIndex) => {
    let pair: CoordinatePair;
    if (formation.custom) {
      if (typeof slot.x === 'number' && typeof slot.y === 'number') {
        const point = fromLegacyCustomScreenPoint(slot.x, slot.y);
        pair = [point.longitudinal, point.lateral];
      } else {
        pair = fallbackCoordinate(row, rowIndex, formation.rows.length, slotIndex);
      }
    } else {
      pair = formationCoordinates[slot.id]
        ?? fallbackCoordinate(row, rowIndex, formation.rows.length, slotIndex);
    }
    return { slot, longitudinal: pair[0], lateral: pair[1] };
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
  const longitudinalDistance = Math.abs(source.longitudinal - target.longitudinal);
  const lateralDistance = Math.abs(source.lateral - target.lateral) * (100 / 60);
  let cost = longitudinalDistance * 0.55 + lateralDistance * 0.35;
  if (source.slot.code !== target.slot.code) cost += 9;
  if (positionGroup(source.slot.code) !== positionGroup(target.slot.code)) cost += 34;

  const sourceSide = source.lateral < 20 ? -1 : source.lateral > 40 ? 1 : 0;
  const targetSide = target.lateral < 20 ? -1 : target.lateral > 40 ? 1 : 0;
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
