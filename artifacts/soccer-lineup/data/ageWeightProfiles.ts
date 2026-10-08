import {
  DEFAULT_WEIGHT_PROFILE,
  normalizeTacticalWeightProfile,
  TACTICAL_AGE_GROUPS,
  type AttributeWeights,
  type TacticalAgeGroup,
  type TacticalWeightProfile,
  type WeightAdjustment,
} from './weightProfiles';

export const AGE_WEIGHT_PROFILE_OPTIONS = [
  { id: '8U', label: '8U', description: 'Build broad fundamentals; keep role and tactical emphasis light.' },
  { id: '10U', label: '10U', description: 'Emphasize technique, coordination, and simple role habits.' },
  { id: '12U', label: '12U', description: 'Balance broad skills with growing positional responsibilities.' },
  { id: '14U', label: '14U', description: 'Increase role detail and introduce stronger tactical demands.' },
  { id: '16U', label: '16U', description: 'Use more specialized positional and tactical weights.' },
  { id: '18U', label: '18U', description: 'Use the full senior-style position and formation model.' },
  { id: '20U', label: '20U', description: 'Use the full competitive model for older players.' },
] as const satisfies readonly { id: TacticalAgeGroup; label: string; description: string }[];

const AGE_PROFILE_RULES: Record<TacticalAgeGroup, {
  positionSpecificity: number;
  tacticalSpecificity: number;
  rawPhysicalEmphasis: number;
  technicalBoost: number;
  teamworkBoost: number;
  movementBoost: number;
}> = {
  '8U':  { positionSpecificity: 0.62, tacticalSpecificity: 0.25, rawPhysicalEmphasis: 0.58, technicalBoost: 3, teamworkBoost: 2, movementBoost: 2 },
  '10U': { positionSpecificity: 0.69, tacticalSpecificity: 0.38, rawPhysicalEmphasis: 0.66, technicalBoost: 2.5, teamworkBoost: 1.8, movementBoost: 1.5 },
  '12U': { positionSpecificity: 0.77, tacticalSpecificity: 0.52, rawPhysicalEmphasis: 0.74, technicalBoost: 2, teamworkBoost: 1.5, movementBoost: 1.2 },
  '14U': { positionSpecificity: 0.85, tacticalSpecificity: 0.68, rawPhysicalEmphasis: 0.83, technicalBoost: 1.5, teamworkBoost: 1.2, movementBoost: 0.8 },
  '16U': { positionSpecificity: 0.93, tacticalSpecificity: 0.84, rawPhysicalEmphasis: 0.92, technicalBoost: 0.75, teamworkBoost: 0.8, movementBoost: 0.4 },
  '18U': { positionSpecificity: 1, tacticalSpecificity: 1, rawPhysicalEmphasis: 1, technicalBoost: 0, teamworkBoost: 0, movementBoost: 0 },
  '20U': { positionSpecificity: 1, tacticalSpecificity: 1, rawPhysicalEmphasis: 1, technicalBoost: 0, teamworkBoost: 0, movementBoost: 0 },
};

const BROAD_TECHNICAL_SKILLS: (keyof AttributeWeights)[] = ['firstTouch', 'ballControl', 'shortPassing'];
const BROAD_TEAM_SKILLS: (keyof AttributeWeights)[] = ['decisions', 'teamwork', 'workRate'];
const BROAD_MOVEMENT_SKILLS: (keyof AttributeWeights)[] = ['agility', 'balance'];
const RAW_PHYSICAL_SKILLS = new Set<keyof AttributeWeights>(['pace', 'acceleration', 'strength']);

function roundedWeight(value: number) {
  return Math.max(0, Math.round(value));
}

function adaptPositionWeights(
  weights: AttributeWeights,
  positionSpecificity: number,
  rawPhysicalEmphasis: number,
  technicalBoost: number,
  teamworkBoost: number,
  movementBoost: number,
  goalkeeper: boolean,
): AttributeWeights {
  const adapted: AttributeWeights = {};
  for (const [key, value] of Object.entries(weights) as [keyof AttributeWeights, number][]) {
    const ageFactor = RAW_PHYSICAL_SKILLS.has(key) ? rawPhysicalEmphasis : positionSpecificity;
    adapted[key] = Math.max(1, roundedWeight(value * ageFactor));
  }

  if (!goalkeeper) {
    for (const key of BROAD_TECHNICAL_SKILLS) {
      adapted[key] = (adapted[key] ?? 0) + roundedWeight(technicalBoost);
    }
    for (const key of BROAD_TEAM_SKILLS) {
      adapted[key] = (adapted[key] ?? 0) + roundedWeight(teamworkBoost);
    }
    for (const key of BROAD_MOVEMENT_SKILLS) {
      adapted[key] = (adapted[key] ?? 0) + roundedWeight(movementBoost);
    }
  }
  return adapted;
}

function adaptAdjustment(
  adjustment: WeightAdjustment,
  baseWeights: AttributeWeights,
  tacticalSpecificity: number,
): WeightAdjustment {
  const adapted: WeightAdjustment = {};
  if (adjustment.set) {
    const set: AttributeWeights = {};
    for (const [key, value] of Object.entries(adjustment.set) as [keyof AttributeWeights, number][]) {
      const base = baseWeights[key] ?? 0;
      const blended = base + (value - base) * tacticalSpecificity;
      set[key] = Math.max(1, roundedWeight(blended));
    }
    if (Object.keys(set).length) adapted.set = set;
  }
  if (adjustment.add) {
    const add: AttributeWeights = {};
    for (const [key, value] of Object.entries(adjustment.add) as [keyof AttributeWeights, number][]) {
      const scaled = roundedWeight(value * tacticalSpecificity);
      if (scaled > 0) add[key] = scaled;
    }
    if (Object.keys(add).length) adapted.add = add;
  }
  if (adjustment.multiply) {
    const multiply: AttributeWeights = {};
    for (const [key, value] of Object.entries(adjustment.multiply) as [keyof AttributeWeights, number][]) {
      const blended = 1 + (value - 1) * tacticalSpecificity;
      multiply[key] = Math.round(blended * 100) / 100;
    }
    if (Object.keys(multiply).length) adapted.multiply = multiply;
  }
  return adapted;
}

function adaptModifierMap(
  modifiers: Partial<Record<keyof TacticalWeightProfile['positions'], WeightAdjustment>>,
  positions: TacticalWeightProfile['positions'],
  tacticalSpecificity: number,
) {
  const result: typeof modifiers = {};
  for (const [position, adjustment] of Object.entries(modifiers) as [keyof typeof modifiers, WeightAdjustment][]) {
    if (!adjustment) continue;
    const adapted = adaptAdjustment(adjustment, positions[position], tacticalSpecificity);
    if (Object.keys(adapted).length) result[position] = adapted;
  }
  return result;
}

function createAgeProfile(ageGroup: TacticalAgeGroup): TacticalWeightProfile {
  const rules = AGE_PROFILE_RULES[ageGroup];
  const profile = JSON.parse(JSON.stringify(DEFAULT_WEIGHT_PROFILE)) as TacticalWeightProfile;
  profile.name = `${ageGroup} Developmental`;
  profile.modelVersion = `${DEFAULT_WEIGHT_PROFILE.modelVersion}-${ageGroup.toLowerCase()}`;
  profile.ageGroup = ageGroup;

  for (const [position, weights] of Object.entries(DEFAULT_WEIGHT_PROFILE.positions) as [
    keyof TacticalWeightProfile['positions'],
    AttributeWeights,
  ][]) {
    profile.positions[position] = adaptPositionWeights(
      weights,
      rules.positionSpecificity,
      rules.rawPhysicalEmphasis,
      rules.technicalBoost,
      rules.teamworkBoost,
      rules.movementBoost,
      position === 'GK',
    );
  }

  for (const [formationId, modifiers] of Object.entries(DEFAULT_WEIGHT_PROFILE.formationModifiers)) {
    profile.formationModifiers[formationId] = adaptModifierMap(
      modifiers,
      profile.positions,
      rules.tacticalSpecificity,
    );
  }
  profile.tacticalModifiers.highPressing = adaptModifierMap(
    DEFAULT_WEIGHT_PROFILE.tacticalModifiers.highPressing,
    profile.positions,
    rules.tacticalSpecificity,
  );
  profile.tacticalModifiers.invertedFullbacks = adaptModifierMap(
    DEFAULT_WEIGHT_PROFILE.tacticalModifiers.invertedFullbacks,
    profile.positions,
    rules.tacticalSpecificity,
  );
  return normalizeTacticalWeightProfile(profile);
}

export const AGE_WEIGHT_PROFILES: Record<TacticalAgeGroup, TacticalWeightProfile> =
  Object.fromEntries(TACTICAL_AGE_GROUPS.map((ageGroup) => [ageGroup, createAgeProfile(ageGroup)])) as
    Record<TacticalAgeGroup, TacticalWeightProfile>;

export function getAgeWeightProfile(ageGroup: TacticalAgeGroup): TacticalWeightProfile {
  return AGE_WEIGHT_PROFILES[ageGroup];
}
