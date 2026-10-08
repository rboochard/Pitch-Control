import type { AttributeKey, PositionCode } from './squad';

export const WEIGHT_PROFILE_FORMAT = 'pitch-control-weight-profile';
export const WEIGHT_PROFILE_SCHEMA_VERSION = 1;
export const TACTICAL_AGE_GROUPS = ['8U', '10U', '12U', '14U', '16U', '18U', '20U'] as const;
export type TacticalAgeGroup = (typeof TACTICAL_AGE_GROUPS)[number];

export type AttributeWeights = Partial<Record<AttributeKey, number>>;

export interface WeightAdjustment {
  set?: AttributeWeights;
  add?: AttributeWeights;
  multiply?: AttributeWeights;
}

export interface TacticalWeightProfile {
  format: typeof WEIGHT_PROFILE_FORMAT;
  schemaVersion: typeof WEIGHT_PROFILE_SCHEMA_VERSION;
  name: string;
  modelVersion: string;
  ageGroup?: TacticalAgeGroup;
  positions: Record<PositionCode, AttributeWeights>;
  formationModifiers: Record<string, Partial<Record<PositionCode, WeightAdjustment>>>;
  tacticalModifiers: {
    highPressing: Partial<Record<PositionCode, WeightAdjustment>>;
    invertedFullbacks: Partial<Record<PositionCode, WeightAdjustment>>;
  };
}

export const POSITION_CODES: PositionCode[] = [
  'GK', 'CB', 'LB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM',
  'LM', 'RM', 'LW', 'RW', 'ST', 'CF',
];

const fullBack: AttributeWeights = {
  pace: 2, stamina: 2, standingTackle: 2, defensiveAwareness: 2,
  interceptions: 1, crossing: 1, shortPassing: 1,
};
const wingBack: AttributeWeights = {
  pace: 2, stamina: 3, crossing: 2, dribbling: 1, standingTackle: 2, workRate: 2,
};
const wideMid: AttributeWeights = {
  pace: 2, stamina: 2, crossing: 2, dribbling: 2, shortPassing: 1, workRate: 1,
};
const winger: AttributeWeights = {
  pace: 3, acceleration: 2, dribbling: 3, crossing: 2, finishing: 1, attackingPositioning: 1,
};

const positions: Record<PositionCode, AttributeWeights> = {
  GK: { diving: 2, handling: 2, reflexes: 3, positioning: 2, oneOnOne: 2, kicking: 1 },
  CB: { defensiveAwareness: 3, marking: 2, standingTackle: 3, interceptions: 2, defensiveHeading: 2, strength: 2, communication: 1 },
  LB: { ...fullBack }, RB: { ...fullBack }, LWB: { ...wingBack }, RWB: { ...wingBack },
  CDM: { interceptions: 3, defensiveAwareness: 2, standingTackle: 2, shortPassing: 2, longPassing: 1, decisions: 2, stamina: 1 },
  CM: { shortPassing: 3, longPassing: 2, ballControl: 2, vision: 2, decisions: 2, stamina: 2, teamwork: 1 },
  CAM: { vision: 3, shortPassing: 2, ballControl: 2, dribbling: 2, attackingPositioning: 2, decisions: 2, longShots: 1 },
  LM: { ...wideMid }, RM: { ...wideMid }, LW: { ...winger }, RW: { ...winger },
  ST: { finishing: 4, attackingPositioning: 3, shotPower: 2, composure: 2, heading: 1, acceleration: 1 },
  CF: { finishing: 3, ballControl: 2, shortPassing: 2, vision: 2, attackingPositioning: 2, composure: 2 },
};

const formationModifiers = Object.create(null) as TacticalWeightProfile['formationModifiers'];
function addFormationModifier(
  formationId: string,
  codes: PositionCode[],
  adjustment: WeightAdjustment,
) {
  const formation = formationModifiers[formationId] ?? {};
  for (const code of codes) {
    const current = formation[code] ?? {};
    const setWeights = { ...current.set, ...adjustment.set };
    const addWeights = { ...current.add, ...adjustment.add };
    const multiplyWeights = { ...current.multiply, ...adjustment.multiply };
    formation[code] = {
      ...(Object.keys(setWeights).length ? { set: setWeights } : {}),
      ...(Object.keys(addWeights).length ? { add: addWeights } : {}),
      ...(Object.keys(multiplyWeights).length ? { multiply: multiplyWeights } : {}),
    };
  }
  formationModifiers[formationId] = formation;
}

const add = (weights: AttributeWeights): WeightAdjustment => ({ add: weights });
const set = (weights: AttributeWeights): WeightAdjustment => ({ set: weights });

addFormationModifier('4-3-3-holding', ['CDM'], set({
  interceptions: 5, defensiveAwareness: 4, standingTackle: 4,
  decisions: 4, teamwork: 3, workRate: 2,
}));
for (const formation of ['4-2-3-1', '4-2-3-1-narrow', '4-3-3-attack', '4-4-2-diamond']) {
  addFormationModifier(formation, ['CAM'], set({
    vision: 5, shortPassing: 4, ballControl: 4, attackingPositioning: 4, decisions: 3,
  }));
}
for (const formation of ['4-2-3-1', '4-2-3-1-narrow', '4-4-2-diamond']) {
  addFormationModifier(formation, ['CDM'], add({
    decisions: 2, teamwork: 2, shortPassing: 1, defensiveAwareness: 1,
  }));
}
for (const formation of ['4-4-2-diamond', '4-2-3-1-narrow']) {
  addFormationModifier(formation, ['CM', 'CAM', 'CF'], add({
    shortPassing: 2, ballControl: 2, firstTouch: 2, teamwork: 1,
  }));
}
addFormationModifier('4-3-3', ['CM'], add({ teamwork: 1, stamina: 1, shortPassing: 1 }));
for (const formation of ['4-3-3', '4-3-3-attack', '4-3-3-holding']) {
  addFormationModifier(formation, ['LW', 'RW'], add({ attackingPositioning: 2, firstTouch: 1 }));
}
for (const formation of ['4-4-2', '4-4-2-diamond', '3-5-2', '5-3-2']) {
  addFormationModifier(formation, ['ST', 'CF'], add({ teamwork: 2, shortPassing: 1 }));
}
for (const formation of ['3-5-2', '3-4-3', '5-3-2', '5-4-1']) {
  addFormationModifier(formation, ['CB'], add({
    defensiveAwareness: 1,
    communication: 2,
    decisions: 1,
    ...(formation.startsWith('3-') ? { pace: 1 } : {}),
  }));
}
for (const formation of ['3-5-2', '5-3-2', '5-4-1']) {
  addFormationModifier(formation, ['LWB', 'RWB'], add({
    stamina: 2,
    workRate: 2,
    crossing: 2,
    teamwork: 1,
    ...(formation.startsWith('5-') ? { defensiveAwareness: 2 } : {}),
  }));
}
addFormationModifier('3-4-3', ['LM', 'RM'], add({
  stamina: 2, workRate: 2, standingTackle: 2, teamwork: 1,
}));
addFormationModifier('5-4-1', ['LM', 'RM', 'CM'], add({
  defensiveAwareness: 2, workRate: 2, teamwork: 2,
}));
addFormationModifier('5-4-1', ['ST'], add({
  strength: 2, ballControl: 2, firstTouch: 2,
}));

const highPressing: TacticalWeightProfile['tacticalModifiers']['highPressing'] = {};
for (const code of POSITION_CODES.filter((position) => position !== 'GK')) {
  highPressing[code] = {
    add: { workRate: 3, teamwork: 3, decisions: 2, shortPassing: 2, ballControl: 1, stamina: 1 },
    multiply: { pace: 0.65, acceleration: 0.75 },
  };
}

const invertedFullbacks: TacticalWeightProfile['tacticalModifiers']['invertedFullbacks'] = {};
for (const code of ['LB', 'RB', 'LWB', 'RWB'] as PositionCode[]) {
  invertedFullbacks[code] = {
    add: {
      shortPassing: 4, ballControl: 3, vision: 2, decisions: 3,
      workRate: 2, teamwork: 3, longPassing: 2,
    },
    multiply: { pace: 0.55, crossing: 0.45 },
  };
}

export const DEFAULT_WEIGHT_PROFILE: TacticalWeightProfile = {
  format: WEIGHT_PROFILE_FORMAT,
  schemaVersion: WEIGHT_PROFILE_SCHEMA_VERSION,
  name: 'Pitch Control default',
  modelVersion: '1.0.0',
  positions,
  formationModifiers,
  tacticalModifiers: { highPressing, invertedFullbacks },
};

const attributeKeys = new Set<AttributeKey>([
  'pace', 'acceleration', 'agility', 'balance', 'stamina', 'strength',
  'finishing', 'shotPower', 'longShots', 'attackingPositioning', 'volleys', 'heading',
  'defensiveAwareness', 'interceptions', 'standingTackle', 'slidingTackle', 'marking', 'defensiveHeading',
  'ballControl', 'dribbling', 'shortPassing', 'longPassing', 'crossing', 'firstTouch',
  'cornerKicks', 'freeKicks', 'throwIns',
  'vision', 'decisions', 'teamwork', 'communication', 'composure', 'workRate',
  'diving', 'handling', 'kicking', 'reflexes', 'positioning', 'oneOnOne',
]);
const positionCodes = new Set<string>(POSITION_CODES);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function normalizeWeights(value: unknown, label: string): AttributeWeights {
  if (!isRecord(value)) throw new Error(`${label} must be an object of attribute weights.`);
  const result: AttributeWeights = {};
  for (const [key, rawWeight] of Object.entries(value)) {
    if (!attributeKeys.has(key as AttributeKey)) throw new Error(`${label} contains an unknown attribute: ${key}.`);
    if (typeof rawWeight !== 'number' || !Number.isFinite(rawWeight) || rawWeight < 0 || rawWeight > 100) {
      throw new Error(`${label} weights must be numbers from 0 to 100.`);
    }
    result[key as AttributeKey] = rawWeight;
  }
  return result;
}

function normalizeAdjustment(value: unknown, label: string): WeightAdjustment {
  if (!isRecord(value)) throw new Error(`${label} must be an adjustment object.`);
  const unknownFields = Object.keys(value).filter((key) => !['set', 'add', 'multiply'].includes(key));
  if (unknownFields.length) throw new Error(`${label} has unsupported fields: ${unknownFields.join(', ')}.`);
  const adjustment: WeightAdjustment = {};
  for (const operation of ['set', 'add', 'multiply'] as const) {
    if (value[operation] === undefined) continue;
    const weights = normalizeWeights(value[operation], `${label} ${operation}`);
    if (!Object.keys(weights).length) throw new Error(`${label} ${operation} needs at least one attribute.`);
    for (const weight of Object.values(weights)) {
      if (operation === 'multiply' && weight > 5) {
        throw new Error(`${label} multipliers must be from 0 to 5.`);
      }
    }
    adjustment[operation] = weights;
  }
  if (!adjustment.set && !adjustment.add && !adjustment.multiply) {
    throw new Error(`${label} needs at least one set, add, or multiply value.`);
  }
  return adjustment;
}

function normalizeModifierMap(
  value: unknown,
  label: string,
): Partial<Record<PositionCode, WeightAdjustment>> {
  if (!isRecord(value)) throw new Error(`${label} must be an object keyed by position.`);
  const result = Object.create(null) as Partial<Record<PositionCode, WeightAdjustment>>;
  for (const [code, rawAdjustment] of Object.entries(value)) {
    if (!positionCodes.has(code)) throw new Error(`${label} contains an unknown position: ${code}.`);
    result[code as PositionCode] = normalizeAdjustment(rawAdjustment, `${label} ${code}`);
  }
  return result;
}

export function normalizeTacticalWeightProfile(value: unknown): TacticalWeightProfile {
  if (!isRecord(value)) throw new Error('The weight profile must be a JSON object.');
  if (value.format !== WEIGHT_PROFILE_FORMAT) {
    throw new Error('This file is not a Pitch Control weight profile.');
  }
  if (value.schemaVersion !== WEIGHT_PROFILE_SCHEMA_VERSION) {
    throw new Error(`Unsupported weight profile version: ${String(value.schemaVersion)}.`);
  }
  if (typeof value.name !== 'string' || !value.name.trim() || value.name.length > 80) {
    throw new Error('The profile needs a name of 1–80 characters.');
  }
  if (typeof value.modelVersion !== 'string' || !value.modelVersion.trim() || value.modelVersion.length > 40) {
    throw new Error('The profile needs a model version of 1–40 characters.');
  }
  if (value.ageGroup !== undefined && !TACTICAL_AGE_GROUPS.includes(value.ageGroup as TacticalAgeGroup)) {
    throw new Error(`Unsupported profile age group: ${String(value.ageGroup)}.`);
  }
  if (!isRecord(value.positions)) throw new Error('The profile is missing its position weights.');
  const unknownPositions = Object.keys(value.positions).filter((code) => !positionCodes.has(code));
  if (unknownPositions.length) throw new Error(`The profile contains an unknown position: ${unknownPositions.join(', ')}.`);
  const positions = {} as Record<PositionCode, AttributeWeights>;
  for (const code of POSITION_CODES) {
    const weights = normalizeWeights(value.positions[code], `${code} position`);
    if (!Object.values(weights).some((weight) => weight > 0)) {
      throw new Error(`${code} needs at least one positive position weight.`);
    }
    positions[code] = weights;
  }

  if (!isRecord(value.formationModifiers)) {
    throw new Error('The profile is missing its formation modifiers.');
  }
  const formationModifiers = Object.create(null) as TacticalWeightProfile['formationModifiers'];
  for (const [formationId, rawModifiers] of Object.entries(value.formationModifiers)) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(formationId) || formationId.length > 100) {
      throw new Error('A formation modifier has an invalid formation ID.');
    }
    formationModifiers[formationId] = normalizeModifierMap(rawModifiers, `${formationId} formation modifier`);
  }

  if (!isRecord(value.tacticalModifiers)) throw new Error('The profile is missing its tactical modifiers.');
  const unknownTacticalModifiers = Object.keys(value.tacticalModifiers)
    .filter((key) => !['highPressing', 'invertedFullbacks'].includes(key));
  if (unknownTacticalModifiers.length) {
    throw new Error(`Unsupported tactical modifiers: ${unknownTacticalModifiers.join(', ')}.`);
  }
  const tacticalModifiers = {
    highPressing: normalizeModifierMap(value.tacticalModifiers.highPressing, 'High-pressing modifier'),
    invertedFullbacks: normalizeModifierMap(value.tacticalModifiers.invertedFullbacks, 'Inverted-fullback modifier'),
  };
  return {
    format: WEIGHT_PROFILE_FORMAT,
    schemaVersion: WEIGHT_PROFILE_SCHEMA_VERSION,
    name: value.name.trim(),
    modelVersion: value.modelVersion.trim(),
    ...(value.ageGroup ? { ageGroup: value.ageGroup as TacticalAgeGroup } : {}),
    positions,
    formationModifiers,
    tacticalModifiers,
  };
}

export function parseTacticalWeightProfile(json: string): TacticalWeightProfile {
  if (json.length > 1_000_000) throw new Error('The weight profile is too large (maximum 1 MB).');
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('The selected file is not valid JSON.');
  }
  return normalizeTacticalWeightProfile(value);
}
