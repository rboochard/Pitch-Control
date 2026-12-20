import {
  evaluateSuitability,
  getFootFitPreference,
  type TacticalContext,
  type TacticalSettings,
} from './tactics';
import type { TacticalWeightProfile } from './weightProfiles';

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
  identityId: string;
  firstName: string;
  lastName: string;
  nickname: string;
  jerseyNumber: string;
  leftFoot: boolean;
  rightFoot: boolean;
  yearsExperience: number | null;
  goalkeeper: boolean;
  primaryPosition: PositionCode | null;
  preferredPositions: PositionCode[];
  coachPositions: PositionCode[];
  ratings: PlayerRatings;
}

export type DefenseBlockKey = 'mid-block' | 'low-block' | 'high-press';
export interface CustomDefensePoint {
  /** Legacy custom-formation screen coordinates in the team's attacking orientation (0-100%). */
  x: number;
  y: number;
}

export interface FormationSlot {
  id: string;
  code: PositionCode;
  /** Optional display-only label; the position code remains the analytical role. */
  displayName?: string;
  /** Custom formation coordinates in the team's attacking orientation (0-100%). */
  x?: number;
  y?: number;
  /** Optional custom defensive block positions, keyed by block. */
  defense?: Partial<Record<DefenseBlockKey, CustomDefensePoint>>;
}

export interface FormationRow {
  label: string;
  slots: FormationSlot[];
}

export interface Formation {
  id: string;
  name: string;
  shape: string;
  legacy?: boolean;
  custom?: boolean;
  sourceFormationId?: string;
  rows: FormationRow[];
}
export const POSITION_GROUPS: { id: string; label: string; codes: PositionCode[] }[] = [
  { id: 'goalkeeper', label: 'Goalkeeper', codes: ['GK'] },
  { id: 'defense', label: 'Defense', codes: ['CB', 'LB', 'RB', 'LWB', 'RWB'] },
  { id: 'midfield', label: 'Midfield', codes: ['CDM', 'CM', 'CAM', 'LM', 'RM'] },
  { id: 'attack', label: 'Forward', codes: ['LW', 'RW', 'CF', 'ST'] },
];
export function normalizePrimaryPosition(value: unknown): PositionCode | null {
  return POSITION_OPTIONS.some(({ code }) => code === value) ? value as PositionCode : null;
}

export function getPrimaryPositionGroup(value: unknown): string | null {
  const position = normalizePrimaryPosition(value);
  const group = position && POSITION_GROUPS.find(({ codes }) => codes.includes(position));
  return group ? ({ goalkeeper: 'GK', defense: 'DEF', midfield: 'MID', attack: 'FOR' } as Record<string, string>)[group.id] : null;
}
/** Keep legacy keeper designations; new edits use primary and alternative positions. */
export function withPositionEligibility(player: Player): Player {
  const primaryPosition = normalizePrimaryPosition(player.primaryPosition);
  const selected = primaryPosition === 'GK' || player.preferredPositions.includes('GK') || player.coachPositions.includes('GK');
  const legacyKeeper = player.goalkeeper && !selected;
  return {
    ...player,
    primaryPosition,
    goalkeeper: selected || legacyKeeper,
    coachPositions: legacyKeeper ? [...player.coachPositions, 'GK'] : [...player.coachPositions],
  };
}

const s = (id: string, code: PositionCode): FormationSlot => ({ id, code });
const r = (label: string, slots: FormationSlot[]): FormationRow => ({ label, slots });
const keeper = [s('gk', 'GK')];
const backFour = () => [s('lb', 'LB'), s('lcb', 'CB'), s('rcb', 'CB'), s('rb', 'RB')];
const backThree = () => [s('lcb', 'CB'), s('cb', 'CB'), s('rcb', 'CB')];

const BUILTIN_FORMATIONS: Formation[] = [
  {
    id: '4-3-3', name: '4-3-3 Flat', shape: '4–3–3 Flat',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', backFour()),
      r('MIDFIELD', [s('lcm', 'CM'), s('cm', 'CM'), s('rcm', 'CM')]),
      r('ATTACK', [s('lw', 'LW'), s('st', 'ST'), s('rw', 'RW')]),
    ],
  },
  {
    id: '4-4-2', name: '4-4-2 Flat', shape: '4–4–2 Flat',
    rows: [
      r('GOALKEEPER', keeper),
      r('DEFENSE', backFour()),
      r('MIDFIELD', [s('lm', 'LM'), s('lcm', 'CM'), s('rcm', 'CM'), s('rm', 'RM')]),
      r('ATTACK', [s('lst', 'ST'), s('rst', 'ST')]),
    ],
  },
  {
    id: '4-2-3-1', name: '4-2-3-1 Wide', shape: '4–2–3–1 Wide',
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
    id: '4-1-4-1', name: '4-1-4-1 (Legacy)', shape: '4–1–4–1', legacy: true,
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
  {
    id: '4-3-3-attack', name: '4-3-3 Attack', shape: '4–3–3 Attack',
    rows: [r('GOALKEEPER', keeper), r('DEFENSE', backFour()),
      r('MIDFIELD', [s('lcm', 'CM'), s('cam', 'CAM'), s('rcm', 'CM')]),
      r('ATTACK', [s('lw', 'LW'), s('st', 'ST'), s('rw', 'RW')])],
  },
  {
    id: '4-3-3-holding', name: '4-3-3 Holding', shape: '4–3–3 Holding',
    rows: [r('GOALKEEPER', keeper), r('DEFENSE', backFour()),
      r('MIDFIELD', [s('lcm', 'CM'), s('cdm', 'CDM'), s('rcm', 'CM')]),
      r('ATTACK', [s('lw', 'LW'), s('st', 'ST'), s('rw', 'RW')])],
  },
  {
    id: '4-4-2-diamond', name: '4-4-2 Diamond / Narrow', shape: '4–4–2 Diamond',
    rows: [r('GOALKEEPER', keeper), r('DEFENSE', backFour()),
      r('HOLDING MIDFIELD', [s('cdm', 'CDM')]),
      r('CENTRAL MIDFIELD', [s('lcm', 'CM'), s('rcm', 'CM')]),
      r('ATTACKING MIDFIELD', [s('cam', 'CAM')]),
      r('ATTACK', [s('lst', 'ST'), s('rst', 'ST')])],
  },
  {
    id: '4-2-3-1-narrow', name: '4-2-3-1 Narrow', shape: '4–2–3–1 Narrow',
    rows: [r('GOALKEEPER', keeper), r('DEFENSE', backFour()),
      r('HOLDING MIDFIELD', [s('ldm', 'CDM'), s('rdm', 'CDM')]),
      r('ATTACKING MIDFIELD', [s('lcam', 'CAM'), s('cam', 'CAM'), s('rcam', 'CAM')]),
      r('STRIKER', [s('st', 'ST')])],
  },
  {
    id: '5-4-1', name: '5-4-1', shape: '5–4–1',
    rows: [r('GOALKEEPER', keeper),
      r('DEFENSE', [s('lwb', 'LWB'), s('lcb', 'CB'), s('cb', 'CB'), s('rcb', 'CB'), s('rwb', 'RWB')]),
      r('MIDFIELD', [s('lm', 'LM'), s('lcm', 'CM'), s('rcm', 'CM'), s('rm', 'RM')]),
      r('STRIKER', [s('st', 'ST')])],
  },
];

/** Shared registry so custom formations work anywhere the app resolves formations. */
export const FORMATIONS: Formation[] = [...BUILTIN_FORMATIONS];

function clampFormationCoordinate(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(4, Math.min(96, value))
    : fallback;
}

function normalizeCustomSlotDefense(value: unknown): Partial<Record<DefenseBlockKey, CustomDefensePoint>> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const result: Partial<Record<DefenseBlockKey, CustomDefensePoint>> = {};
  for (const block of ['mid-block', 'low-block', 'high-press'] as DefenseBlockKey[]) {
    const point = record[block];
    if (!point || typeof point !== 'object' || Array.isArray(point)) continue;
    const { x, y } = point as { x?: unknown; y?: unknown };
    if (typeof x !== 'number' || !Number.isFinite(x) || typeof y !== 'number' || !Number.isFinite(y)) continue;
    result[block] = {
      x: clampFormationCoordinate(x, 50),
      y: clampFormationCoordinate(y, 50),
    };
  }
  return Object.keys(result).length ? result : undefined;
}

export function normalizeCustomFormations(value: unknown): Formation[] {
  if (!Array.isArray(value)) return [];
  const builtInIds = new Set(BUILTIN_FORMATIONS.map(({ id }) => id));
  const validCodes = new Set(POSITION_OPTIONS.map(({ code }) => code));
  const seenIds = new Set<string>();
  const normalized: Formation[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
    const candidate = item as Partial<Formation>;
    if (
      typeof candidate.id !== 'string' ||
      !candidate.id.startsWith('custom-') ||
      candidate.id.length > 80 ||
      builtInIds.has(candidate.id) ||
      seenIds.has(candidate.id) ||
      typeof candidate.name !== 'string' ||
      !candidate.name.trim() ||
      !Array.isArray(candidate.rows) ||
      candidate.rows.length < 2 ||
      candidate.rows.length > 8
    ) continue;

    const slotIds = new Set<string>();
    const rows: FormationRow[] = [];
    let slotCount = 0;
    let goalkeeperCount = 0;
    let valid = true;
    candidate.rows.forEach((row, rowIndex) => {
      if (!row || typeof row !== 'object' || !Array.isArray(row.slots)) {
        valid = false;
        return;
      }
      const slots: FormationSlot[] = [];
      row.slots.forEach((slot, slotIndex) => {
        if (!slot || typeof slot !== 'object') {
          valid = false;
          return;
        }
        const rawSlot = slot as Partial<FormationSlot>;
        if (
          typeof rawSlot.id !== 'string' ||
          !rawSlot.id.trim() ||
          rawSlot.id.length > 64 ||
          slotIds.has(rawSlot.id) ||
          typeof rawSlot.code !== 'string' ||
          !validCodes.has(rawSlot.code as PositionCode)
        ) {
          valid = false;
          return;
        }
        slotIds.add(rawSlot.id);
        slotCount += 1;
        if (rawSlot.code === 'GK') goalkeeperCount += 1;
        const fallbackX = ((slotIndex + 1) / (row.slots!.length + 1)) * 100;
        const fallbackY = 90 - ((rowIndex + 0.5) / candidate.rows!.length) * 80;
        const defense = normalizeCustomSlotDefense(rawSlot.defense);
        slots.push({
          id: rawSlot.id,
          code: rawSlot.code as PositionCode,
          ...(typeof rawSlot.displayName === 'string' && rawSlot.displayName.trim()
            ? { displayName: rawSlot.displayName.trim().slice(0, 28) }
            : {}),
          x: clampFormationCoordinate(rawSlot.x, fallbackX),
          y: clampFormationCoordinate(rawSlot.y, fallbackY),
          ...(defense ? { defense } : {}),
        });
      });
      rows.push({
        label: typeof row.label === 'string' && row.label.trim()
          ? row.label.trim().slice(0, 32)
          : `Line ${rowIndex + 1}`,
        slots,
      });
    });
    if (!valid || slotCount !== 11 || goalkeeperCount !== 1) continue;
    seenIds.add(candidate.id);
    normalized.push({
      id: candidate.id,
      name: candidate.name.trim().slice(0, 48),
      shape: typeof candidate.shape === 'string' && candidate.shape.trim()
        ? candidate.shape.trim().slice(0, 48)
        : candidate.name.trim().slice(0, 48),
      custom: true,
      ...(typeof candidate.sourceFormationId === 'string'
        ? { sourceFormationId: candidate.sourceFormationId.slice(0, 80) }
        : {}),
      rows,
    });
  }
  return normalized;
}

export function getCustomFormations(): Formation[] {
  return FORMATIONS.filter((formation) => formation.custom);
}

export function registerCustomFormations(value: unknown): Formation[] {
  const customFormations = normalizeCustomFormations(value);
  FORMATIONS.splice(0, FORMATIONS.length, ...BUILTIN_FORMATIONS, ...customFormations);
  return customFormations;
}

export interface FormationFamily {
  id: string;
  label: string;
  defaultId: string;
  legacy?: boolean;
  variations: { id: string; label: string }[];
}

/** Formation families separate the base shape from its tactical variation in selectors. */
export const FORMATION_FAMILIES: FormationFamily[] = [
  {
    id: '4-3-3', label: '4-3-3', defaultId: '4-3-3',
    variations: [
      { id: '4-3-3', label: 'Flat' },
      { id: '4-3-3-attack', label: 'Attack' },
      { id: '4-3-3-holding', label: 'Holding' },
    ],
  },
  {
    id: '4-4-2', label: '4-4-2', defaultId: '4-4-2',
    variations: [
      { id: '4-4-2', label: 'Flat' },
      { id: '4-4-2-diamond', label: 'Diamond / narrow' },
    ],
  },
  {
    id: '4-2-3-1', label: '4-2-3-1', defaultId: '4-2-3-1',
    variations: [
      { id: '4-2-3-1', label: 'Wide' },
      { id: '4-2-3-1-narrow', label: 'Narrow' },
    ],
  },
  { id: '3-5-2', label: '3-5-2', defaultId: '3-5-2', variations: [{ id: '3-5-2', label: 'Standard' }] },
  { id: '3-4-3', label: '3-4-3', defaultId: '3-4-3', variations: [{ id: '3-4-3', label: 'Standard' }] },
  { id: '5-3-2', label: '5-3-2', defaultId: '5-3-2', variations: [{ id: '5-3-2', label: 'Standard' }] },
  { id: '5-4-1', label: '5-4-1', defaultId: '5-4-1', variations: [{ id: '5-4-1', label: 'Standard' }] },
  {
    id: '4-1-4-1', label: '4-1-4-1', defaultId: '4-1-4-1', legacy: true,
    variations: [{ id: '4-1-4-1', label: 'Legacy' }],
  },
];

export function formationFamilyFor(formationId: string): FormationFamily | undefined {
  return FORMATION_FAMILIES.find((family) => family.variations.some((variation) => variation.id === formationId));
}

export function formationDisplayName(formationId: string): string {
  const family = formationFamilyFor(formationId);
  const variation = family?.variations.find((item) => item.id === formationId);
  if (!family) return FORMATIONS.find((item) => item.id === formationId)?.name ?? formationId;
  return family.variations.length === 1 ? family.label : `${family.label} · ${variation?.label ?? ''}`;
}

export const EMPTY_RATINGS: PlayerRatings = Object.fromEntries(
  Object.values(RATING_ATTRIBUTES).flat().map(({ key }) => [key, null]),
) as PlayerRatings;

export function createPlayer(id?: string): Player {
  const playerId = id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return {
    id: playerId,
    identityId: playerId,
    firstName: '',
    lastName: '',
    nickname: '',
    jerseyNumber: '',
    leftFoot: false,
    rightFoot: false,
    yearsExperience: null,
    goalkeeper: false,
    primaryPosition: null,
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

export function getAutoFitScore(
  player: Player,
  code: PositionCode,
  context: TacticalContext = {},
  includeRatings = true,
): number {
  if (code === 'GK' && !player.goalkeeper) return Number.NEGATIVE_INFINITY;
  return (
    (includeRatings ? evaluateSuitability(player, code, context)?.score ?? 0 : 0) +
    getFootFitPreference(
      player,
      code,
      context.footFitPreferences ?? context.preferOppositeFootForBacks ?? false,
    ).adjustment +
    (player.coachPositions.includes(code) ? 32 : 0) +
    (player.preferredPositions.includes(code) ? 18 : 0) +
    (player.goalkeeper && code !== 'GK' ? -8 : 0)
  );
}

export function autoFillLineup(
  players: Player[],
  formation: Formation,
  tactics?: TacticalSettings,
  modelProfile?: TacticalWeightProfile,
  includeRatings = true,
  footPreferenceInput: boolean | import('./footFitPreferences').FootFitPreferences = false,
): Record<string, string | null> {
  const context = {
    formationId: formation.id,
    tactics,
    modelProfile,
    ...(typeof footPreferenceInput === 'boolean'
      ? { preferOppositeFootForBacks: footPreferenceInput }
      : { footFitPreferences: footPreferenceInput }),
  };
  const slots = formation.rows.flatMap(({ slots: rowSlots }) => rowSlots);
  const assignments: Record<string, string | null> = Object.fromEntries(
    slots.map(({ id }) => [id, null]),
  );
  const remaining = [...players];
  const keeperSlot = slots.find(({ code }) => code === 'GK');
  if (keeperSlot) {
    const goalkeeper = remaining
      .filter((player) => player.goalkeeper)
      .sort((a, b) => getAutoFitScore(b, 'GK', context, includeRatings) - getAutoFitScore(a, 'GK', context, includeRatings))[0];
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
    Math.max(0, ...players.map((player) => getAutoFitScore(player, code, context, includeRatings)));
  fieldSlots.sort(
    (a, b) =>
      scarcity(a.code) - scarcity(b.code) ||
      bestScore(b.code) - bestScore(a.code),
  );
  for (const formationSlot of fieldSlots) {
    if (!remaining.length) break;
    const best = [...remaining].sort(
      (a, b) =>
        getAutoFitScore(b, formationSlot.code, context, includeRatings) -
          getAutoFitScore(a, formationSlot.code, context, includeRatings) ||
        a.lastName.localeCompare(b.lastName),
    )[0];
    assignments[formationSlot.id] = best.id;
    remaining.splice(remaining.indexOf(best), 1);
  }
  return assignments;
}