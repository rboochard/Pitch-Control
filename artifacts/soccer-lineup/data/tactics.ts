import type { AttributeKey, Player, PositionCode } from './squad';
import {
  DEFAULT_WEIGHT_PROFILE,
  type TacticalWeightProfile,
  type WeightAdjustment,
} from './weightProfiles';

export interface TacticalSettings { highPressing: boolean; invertedFullbacks: boolean }
export interface TacticalContext {
  formationId?: string;
  tactics?: TacticalSettings;
  modelProfile?: TacticalWeightProfile;
}
export const DEFAULT_TACTICS: TacticalSettings = { highPressing: false, invertedFullbacks: false };
export function normalizeTactics(value: unknown): TacticalSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<TacticalSettings>;
  return { highPressing: record.highPressing === true, invertedFullbacks: record.invertedFullbacks === true };
}
type Weights = Partial<Record<AttributeKey, number>>;
export const POSITION_WEIGHTS: Record<PositionCode, Weights> = DEFAULT_WEIGHT_PROFILE.positions;

function applyAdjustment(weights: Weights, adjustment?: WeightAdjustment) {
  if (!adjustment) return;
  for (const [key, value] of Object.entries(adjustment.set ?? {}) as [AttributeKey, number][]) {
    weights[key] = value;
  }
  for (const [key, value] of Object.entries(adjustment.add ?? {}) as [AttributeKey, number][]) {
    weights[key] = (weights[key] ?? 0) + value;
  }
  for (const [key, value] of Object.entries(adjustment.multiply ?? {}) as [AttributeKey, number][]) {
    if (weights[key] !== undefined) weights[key] = weights[key]! * value;
  }
}

export function getDynamicWeights(
  code: PositionCode,
  context: TacticalContext = {},
): { weights: Weights; requirements: string[] } {
  const modelProfile = context.modelProfile ?? DEFAULT_WEIGHT_PROFILE;
  const weights = { ...modelProfile.positions[code] };
  const requirements: string[] = [];
  const id = context.formationId ?? '';
  applyAdjustment(weights, modelProfile.formationModifiers[id]?.[code]);
  if (context.tactics?.highPressing && code !== 'GK') {
    applyAdjustment(weights, modelProfile.tacticalModifiers.highPressing[code]);
  }
  if (context.tactics?.invertedFullbacks && ['LB', 'RB', 'LWB', 'RWB'].includes(code)) {
    applyAdjustment(weights, modelProfile.tacticalModifiers.invertedFullbacks[code]);
  }

  if (id === '4-3-3-holding' && code === 'CDM') {
    requirements.push('Holding pivot: screen the defense, read danger, and make disciplined decisions.');
  }
  if ((id.startsWith('4-2-3-1') || id === '4-3-3-attack' || id === '4-4-2-diamond') && code === 'CAM') {
    requirements.push('Central creator: receive between lines, connect passes, and find attacking space.');
  }
  if ((id.startsWith('4-2-3-1') || id === '4-4-2-diamond') && code === 'CDM') {
    requirements.push('Screening midfield: protect central spaces and circulate possession reliably.');
  }
  if ((id === '4-4-2-diamond' || id === '4-2-3-1-narrow') && ['CM', 'CAM', 'CF'].includes(code)) {
    requirements.push('Narrow combinations: close control and quick short passing matter more than width.');
  }
  if (id === '4-3-3' && code === 'CM') {
    requirements.push('Flat midfield: balanced support, passing, and repeated movement.');
  }
  if (id.startsWith('4-3-3') && ['LW', 'RW'].includes(code)) {
    requirements.push('Wide front three: beat opponents, receive cleanly, and attack gaps.');
  }
  if ((id === '4-4-2' || id === '4-4-2-diamond' || id.endsWith('3-2') || id === '3-5-2') && ['ST', 'CF'].includes(code)) {
    requirements.push('Two-forward partnership: combine with a partner rather than work only as a finisher.');
  }
  if (['3-5-2', '3-4-3', '5-3-2', '5-4-1'].includes(id) && code === 'CB') {
    requirements.push('Three-center-back unit: coordinate cover and track movement across shared zones.');
  }
  if (['3-5-2', '5-3-2', '5-4-1'].includes(id) && ['LWB', 'RWB'].includes(code)) {
    requirements.push('Wing-back channel: cover the whole flank and recover into the defensive line.');
  }
  if (id === '3-4-3' && ['LM', 'RM'].includes(code)) {
    requirements.push('Wide midfield in a back three: provide width without leaving the flank exposed.');
  }
  if (id === '5-4-1' && ['LM', 'RM', 'CM'].includes(code)) {
    requirements.push('Compact midfield block: protect lanes and support the lone forward.');
  }
  if (id === '5-4-1' && code === 'ST') {
    requirements.push('Lone outlet: hold up the ball and bring midfield runners into play.');
  }
  if (context.tactics?.highPressing && code !== 'GK') {
    requirements.push('High pressing: coordinated work rate, teamwork, decisions, and clean possession outweigh raw speed.');
  }
  if (context.tactics?.invertedFullbacks && ['LB', 'RB', 'LWB', 'RWB'].includes(code)) {
    requirements.push('Inverted full/wing back: step into midfield; passing, control, awareness, and cooperation matter more than sprinting down the touchline.');
  }
  if (!requirements.length) requirements.push(code === 'GK'
    ? 'Goalkeeper: shot stopping, positioning, handling, and distribution.'
    : 'Balanced role: the position’s core skills carry the most weight.');
  return { weights, requirements };
}

export interface AttributeContribution { key: AttributeKey; weight: number; value: number | null }
export interface TacticalFit {
  code: PositionCode; score: number; coverage: number; known: number; total: number;
  requirements: string[]; contributions: AttributeContribution[];
}
export function evaluateSuitability(player: Player, code: PositionCode, context: TacticalContext = {}): TacticalFit | null {
  if (code === 'GK' && !player.goalkeeper) return null;
  const { weights, requirements } = getDynamicWeights(code, context);
  const entries = Object.entries(weights) as [AttributeKey, number][];
  const totalWeight = entries.reduce((sum, [, weight]) => sum + weight, 0);
  const contributions = entries.map(([key, weight]) => ({
    key, weight: weight / totalWeight,
    value: typeof player.ratings[key] === 'number' && Number.isFinite(player.ratings[key]) ? player.ratings[key] : null,
  })).sort((a, b) => b.weight - a.weight);
  const known = contributions.filter((item) => item.value !== null);
  const coverage = known.reduce((sum, item) => sum + item.weight, 0);
  if (known.length < 3 || coverage < 0.35) return null;
  const score = Math.round(known.reduce((sum, item) => sum + item.value! * item.weight, 0) / coverage);
  return { code, score: Math.max(1, Math.min(100, score)), coverage, known: known.length, total: entries.length, requirements, contributions };
}
