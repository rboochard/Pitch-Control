export type PositionCode =
  | 'GK' | 'LB' | 'CB' | 'RB' | 'LWB' | 'RWB' | 'CDM' | 'CM'
  | 'CAM' | 'LM' | 'RM' | 'LW' | 'RW' | 'ST' | 'CF';

export type RatingCategory =
  | 'physical' | 'offense' | 'defense' | 'technical' | 'mental' | 'goalkeeper';

export const POSITION_OPTIONS: { code: PositionCode; label: string }[] = [
  { code: 'GK', label: 'Goalkeeper' },
  { code: 'LB', label: 'Left back' },
  { code: 'CB', label: 'Center back' },
  { code: 'RB', label: 'Right back' },
  { code: 'LWB', label: 'Left wing back' },
  { code: 'RWB', label: 'Right wing back' },
  { code: 'CDM', label: 'Defensive mid' },
  { code: 'CM', label: 'Center mid' },
  { code: 'CAM', label: 'Attacking mid' },
  { code: 'LM', label: 'Left mid' },
  { code: 'RM', label: 'Right mid' },
  { code: 'LW', label: 'Left wing' },
  { code: 'RW', label: 'Right wing' },
  { code: 'ST', label: 'Striker' },
  { code: 'CF', label: 'Center forward' },
];

export const CATEGORY_LABELS: Record<RatingCategory, string> = {
  physical: 'Physical',
  offense: 'Offense',
  defense: 'Defense',
  technical: 'Technical',
  mental: 'Mental',
  goalkeeper: 'Goalkeeper',
};

export const RATING_ATTRIBUTES = {
  physical: [
    { key: 'pace', label: 'Speed' },
    { key: 'acceleration', label: 'Acceleration' },
    { key: 'agility', label: 'Agility' },
    { key: 'balance', label: 'Balance' },
    { key: 'stamina', label: 'Stamina' },
    { key: 'strength', label: 'Strength' },
  ],
  offense: [
    { key: 'finishing', label: 'Finishing' },
    { key: 'shotPower', label: 'Shot power' },
    { key: 'longShots', label: 'Long shots' },
    { key: 'attackingPositioning', label: 'Attacking positioning' },
    { key: 'volleys', label: 'Volleys' },
    { key: 'heading', label: 'Heading' },
  ],
  defense: [
    { key: 'defensiveAwareness', label: 'Defensive positioning' },
    { key: 'interceptions', label: 'Interceptions' },
    { key: 'standingTackle', label: 'Standing tackle' },
    { key: 'slidingTackle', label: 'Sliding tackle' },
    { key: 'marking', label: 'Marking' },
    { key: 'defensiveHeading', label: 'Defensive heading' },
  ],
  technical: [
    { key: 'ballControl', label: 'Ball control' },
    { key: 'dribbling', label: 'Dribbling' },
    { key: 'shortPassing', label: 'Short passing' },
    { key: 'longPassing', label: 'Long passing' },
    { key: 'crossing', label: 'Crossing' },
    { key: 'firstTouch', label: 'First touch' },
    { key: 'cornerKicks', label: 'Corner kicks' },
    { key: 'freeKicks', label: 'Free kicks' },
    { key: 'throwIns', label: 'Throw-ins' },
  ],
  mental: [
    { key: 'vision', label: 'Vision' },
    { key: 'decisions', label: 'Decision making' },
    { key: 'teamwork', label: 'Teamwork' },
    { key: 'communication', label: 'Communication' },
    { key: 'composure', label: 'Composure' },
    { key: 'workRate', label: 'Work rate' },
  ],
  goalkeeper: [
    { key: 'diving', label: 'Diving' },
    { key: 'handling', label: 'Handling' },
    { key: 'kicking', label: 'Kicking' },
    { key: 'reflexes', label: 'Reflexes' },
    { key: 'positioning', label: 'Positioning' },
    { key: 'oneOnOne', label: 'One on one' },
  ],
} as const;

export type AttributeKey =
  (typeof RATING_ATTRIBUTES)[keyof typeof RATING_ATTRIBUTES][number]['key'];
export type PlayerRatings = Record<AttributeKey, number | null>;

export interface Player {
  id: string;
  firstName: string;
  lastName: string;
  nickname: string;
  jerseyNumber: string;
  goalkeeper: boolean;
  preferredPositions: PositionCode[];
  coachPositions: PositionCode[];
  ratings: PlayerRatings;
}

export interface FormationSlot {
  id: string;
  code: PositionCode;
}

export interface FormationRow {
  label: string;
  slots: FormationSlot[];
}

export interface Formation {
  id: string;
  name: string;
  shape: string;
  rows: FormationRow[];
}

const s = (id: string, code: PositionCode): FormationSlot => ({ id, code });
const r = (label: string, slots: FormationSlot[]): FormationRow => ({ label, slots });
const keeper = [s('gk', 'GK')];
const backFour = () => [s('lb', 'LB'), s('lcb', 'CB'), s('rcb', 'CB'), s('rb', 'RB')];
const backThree = () => [s('lcb', 'CB'), s('cb', 'CB'), s('rcb', 'CB')];

export const FORMATIONS: Formation[] = [
  {
    id: '4-3-3', name: '4-3-3', shape: '4–3–3',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', backFour()),
      r('MIDFIELD', [s('lcm', 'CM'), s('cm', 'CM'), s('rcm', 'CM')]),
      r('ATTACK', [s('lw', 'LW'), s('st', 'ST'), s('rw', 'RW')]),
    ],
  },
  {
    id: '4-4-2', name: '4-4-2', shape: '4–4–2',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', backFour()),
      r('MIDFIELD', [s('lm', 'LM'), s('lcm', 'CM'), s('rcm', 'CM'), s('rm', 'RM')]),
      r('ATTACK', [s('lst', 'ST'), s('rst', 'ST')]),
    ],
  },
  {
    id: '4-2-3-1', name: '4-2-3-1', shape: '4–2–3–1',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', backFour()),
      r('HOLDING MIDFIELD', [s('ldm', 'CDM'), s('rdm', 'CDM')]),
      r('ATTACKING MIDFIELD', [s('lw', 'LW'), s('cam', 'CAM'), s('rw', 'RW')]),
      r('STRIKER', [s('st', 'ST')]),
    ],
  },
  {
    id: '3-5-2', name: '3-5-2', shape: '3–5–2',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', backThree()),
      r('MIDFIELD', [s('lwb', 'LWB'), s('lcm', 'CM'), s('cdm', 'CDM'), s('rcm', 'CM'), s('rwb', 'RWB')]),
      r('ATTACK', [s('lst', 'ST'), s('rst', 'ST')]),
    ],
  },
  {
    id: '3-4-3', name: '3-4-3', shape: '3–4–3',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', backThree()),
      r('MIDFIELD', [s('lm', 'LM'), s('lcm', 'CM'), s('rcm', 'CM'), s('rm', 'RM')]),
      r('ATTACK', [s('lw', 'LW'), s('st', 'ST'), s('rw', 'RW')]),
    ],
  },
  {
    id: '4-1-4-1', name: '4-1-4-1', shape: '4–1–4–1',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', backFour()),
      r('HOLDING MIDFIELD', [s('cdm', 'CDM')]),
      r('MIDFIELD', [s('lm', 'LM'), s('lcm', 'CM'), s('rcm', 'CM'), s('rm', 'RM')]),
      r('STRIKER', [s('st', 'ST')]),
    ],
  },
  {
    id: '5-3-2', name: '5-3-2', shape: '5–3–2',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', [s('lwb', 'LWB'), s('lcb', 'CB'), s('cb', 'CB'), s('rcb', 'CB'), s('rwb', 'RWB')]),
      r('MIDFIELD', [s('lcm', 'CM'), s('cm', 'CM'), s('rcm', 'CM')]),
      r('ATTACK', [s('lst', 'ST'), s('rst', 'ST')]),
    ],
  },
];

export const EMPTY_RATINGS: PlayerRatings = Object.fromEntries(
  Object.values(RATING_ATTRIBUTES).flat().map(({ key }) => [key, null]),
) as PlayerRatings;

export function createPlayer(id?: string): Player {
  return {
    id: id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    firstName: '',
    lastName: '',
    nickname: '',
    jerseyNumber: '',
    goalkeeper: false,
    preferredPositions: [],
    coachPositions: [],
    ratings: { ...EMPTY_RATINGS },
  };
}

export function getCategoryRatings(
  ratings: PlayerRatings,
): Record<RatingCategory, number | null> {
  const result = {} as Record<RatingCategory, number | null>;
  for (const category of Object.keys(RATING_ATTRIBUTES) as RatingCategory[]) {
    const values = RATING_ATTRIBUTES[category]
      .map(({ key }) => ratings[key])
      .filter((value): value is number => typeof value === 'number');
    result[category] = values.length
      ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
      : null;
  }
  return result;
}

export function getOverallRating(player: Player): number | null {
  const ratings = getCategoryRatings(player.ratings);
  const values = (Object.keys(ratings) as RatingCategory[])
    .filter((category) => category !== 'goalkeeper' || player.goalkeeper)
    .map((category) => ratings[category])
    .filter((value): value is number => typeof value === 'number');
  return values.length
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : null;
}

function positionAttributeScore(player: Player, code: PositionCode): number {
  const ratings = getCategoryRatings(player.ratings);
  let weights: Partial<Record<RatingCategory, number>>;
  if (code === 'GK') weights = { goalkeeper: 1 };
  else if (code === 'CB') weights = { defense: 0.72, physical: 0.28 };
  else if (['LB', 'RB', 'LWB', 'RWB'].includes(code)) {
    weights = { defense: 0.48, physical: 0.32, technical: 0.2 };
  } else if (code === 'CDM') {
    weights = { defense: 0.4, technical: 0.35, physical: 0.15, mental: 0.1 };
  } else if (code === 'CM') {
    weights = { technical: 0.38, mental: 0.25, physical: 0.2, offense: 0.17 };
  } else if (code === 'CAM') {
    weights = { technical: 0.38, offense: 0.35, mental: 0.27 };
  } else if (['LM', 'RM'].includes(code)) {
    weights = { physical: 0.3, technical: 0.32, offense: 0.25, mental: 0.13 };
  } else if (['LW', 'RW'].includes(code)) {
    weights = { offense: 0.45, physical: 0.3, technical: 0.25 };
  } else {
    weights = { offense: 0.56, physical: 0.24, mental: 0.2 };
  }
  let total = 0;
  let weightTotal = 0;
  for (const [category, weight] of Object.entries(weights) as [RatingCategory, number][]) {
    const value = ratings[category];
    if (value !== null) {
      total += value * weight;
      weightTotal += weight;
    }
  }
  return weightTotal ? total / weightTotal : 50;
}

export function getAutoFitScore(player: Player, code: PositionCode): number {
  if (code === 'GK' && !player.goalkeeper) return Number.NEGATIVE_INFINITY;
  return (
    positionAttributeScore(player, code) +
    (player.coachPositions.includes(code) ? 32 : 0) +
    (player.preferredPositions.includes(code) ? 18 : 0) +
    (player.goalkeeper && code !== 'GK' ? -8 : 0)
  );
}

export function autoFillLineup(
  players: Player[],
  formation: Formation,
): Record<string, string | null> {
  const slots = formation.rows.flatMap(({ slots: rowSlots }) => rowSlots);
  const assignments: Record<string, string | null> = Object.fromEntries(
    slots.map(({ id }) => [id, null]),
  );
  const remaining = [...players];
  const keeperSlot = slots.find(({ code }) => code === 'GK');
  if (keeperSlot) {
    const goalkeeper = remaining
      .filter((player) => player.goalkeeper)
      .sort((a, b) => getAutoFitScore(b, 'GK') - getAutoFitScore(a, 'GK'))[0];
    if (goalkeeper) {
      assignments[keeperSlot.id] = goalkeeper.id;
      remaining.splice(remaining.indexOf(goalkeeper), 1);
    }
  }
  const fieldSlots = slots.filter(({ code }) => code !== 'GK');
  const scarcity = (code: PositionCode) => {
    const coachCount = players.filter((player) => player.coachPositions.includes(code)).length;
    if (coachCount) return coachCount;
    const preferenceCount = players.filter((player) => player.preferredPositions.includes(code)).length;
    return preferenceCount || players.length;
  };
  const bestScore = (code: PositionCode) =>
    Math.max(0, ...players.map((player) => getAutoFitScore(player, code)));
  fieldSlots.sort(
    (a, b) =>
      scarcity(a.code) - scarcity(b.code) ||
      bestScore(b.code) - bestScore(a.code),
  );
  for (const formationSlot of fieldSlots) {
    if (!remaining.length) break;
    const best = [...remaining].sort(
      (a, b) =>
        getAutoFitScore(b, formationSlot.code) -
          getAutoFitScore(a, formationSlot.code) ||
        a.lastName.localeCompare(b.lastName),
    )[0];
    assignments[formationSlot.id] = best.id;
    remaining.splice(remaining.indexOf(best), 1);
  }
  return assignments;
}