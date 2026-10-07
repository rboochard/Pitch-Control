import type { AttributeKey, Player, PositionCode } from './squad';

export interface TacticalSettings { highPressing: boolean; invertedFullbacks: boolean }
export interface TacticalContext { formationId?: string; tactics?: TacticalSettings }
export const DEFAULT_TACTICS: TacticalSettings = { highPressing: false, invertedFullbacks: false };
export function normalizeTactics(value: unknown): TacticalSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<TacticalSettings>;
  return { highPressing: record.highPressing === true, invertedFullbacks: record.invertedFullbacks === true };
}
type Weights = Partial<Record<AttributeKey, number>>;
const fullBack: Weights = { pace: 2, stamina: 2, standingTackle: 2, defensiveAwareness: 2, interceptions: 1, crossing: 1, shortPassing: 1 };
const wingBack: Weights = { pace: 2, stamina: 3, crossing: 2, dribbling: 1, standingTackle: 2, workRate: 2 };
const wideMid: Weights = { pace: 2, stamina: 2, crossing: 2, dribbling: 2, shortPassing: 1, workRate: 1 };
const winger: Weights = { pace: 3, acceleration: 2, dribbling: 3, crossing: 2, finishing: 1, attackingPositioning: 1 };
export const POSITION_WEIGHTS: Record<PositionCode, Weights> = {
  GK: { diving: 2, handling: 2, reflexes: 3, positioning: 2, oneOnOne: 2, kicking: 1 },
  CB: { defensiveAwareness: 3, marking: 2, standingTackle: 3, interceptions: 2, defensiveHeading: 2, strength: 2, communication: 1 },
  LB: fullBack, RB: fullBack, LWB: wingBack, RWB: wingBack,
  CDM: { interceptions: 3, defensiveAwareness: 2, standingTackle: 2, shortPassing: 2, longPassing: 1, decisions: 2, stamina: 1 },
  CM: { shortPassing: 3, longPassing: 2, ballControl: 2, vision: 2, decisions: 2, stamina: 2, teamwork: 1 },
  CAM: { vision: 3, shortPassing: 2, ballControl: 2, dribbling: 2, attackingPositioning: 2, decisions: 2, longShots: 1 },
  LM: wideMid, RM: wideMid, LW: winger, RW: winger,
  ST: { finishing: 4, attackingPositioning: 3, shotPower: 2, composure: 2, heading: 1, acceleration: 1 },
  CF: { finishing: 3, ballControl: 2, shortPassing: 2, vision: 2, attackingPositioning: 2, composure: 2 },
};

export function getDynamicWeights(code: PositionCode, context: TacticalContext = {}): { weights: Weights; requirements: string[] } {
  const weights = { ...POSITION_WEIGHTS[code] };
  const requirements: string[] = [];
  const add = (key: AttributeKey, amount: number) => { weights[key] = (weights[key] ?? 0) + amount; };
  const id = context.formationId ?? '';
  if (id === '4-3-3-holding' && code === 'CDM') {
    Object.assign(weights, { interceptions: 5, defensiveAwareness: 4, standingTackle: 4, decisions: 4, teamwork: 3, workRate: 2 });
    requirements.push('Holding pivot: screen the defense, read danger, and make disciplined decisions.');
  }
  if ((id.startsWith('4-2-3-1') || id === '4-3-3-attack' || id === '4-4-2-diamond') && code === 'CAM') {
    Object.assign(weights, { vision: 5, shortPassing: 4, ballControl: 4, attackingPositioning: 4, decisions: 3 });
    requirements.push('Central creator: receive between lines, connect passes, and find attacking space.');
  }
  if ((id.startsWith('4-2-3-1') || id === '4-4-2-diamond') && code === 'CDM') {
    add('decisions', 2); add('teamwork', 2); add('shortPassing', 1); add('defensiveAwareness', 1);
    requirements.push('Screening midfield: protect central spaces and circulate possession reliably.');
  }
  if ((id === '4-4-2-diamond' || id === '4-2-3-1-narrow') && ['CM', 'CAM', 'CF'].includes(code)) {
    add('shortPassing', 2); add('ballControl', 2); add('firstTouch', 2); add('teamwork', 1);
    requirements.push('Narrow combinations: close control and quick short passing matter more than width.');
  }
  if (id === '4-3-3' && code === 'CM') {
    add('teamwork', 1); add('stamina', 1); add('shortPassing', 1);
    requirements.push('Flat midfield: balanced support, passing, and repeated movement.');
  }
  if (id.startsWith('4-3-3') && ['LW', 'RW'].includes(code)) {
    add('attackingPositioning', 2); add('firstTouch', 1);
    requirements.push('Wide front three: beat opponents, receive cleanly, and attack gaps.');
  }
  if ((id === '4-4-2' || id === '4-4-2-diamond' || id.endsWith('3-2') || id === '3-5-2') && ['ST', 'CF'].includes(code)) {
    add('teamwork', 2); add('shortPassing', 1);
    requirements.push('Two-forward partnership: combine with a partner rather than work only as a finisher.');
  }
  if (['3-5-2', '3-4-3', '5-3-2', '5-4-1'].includes(id) && code === 'CB') {
    add('defensiveAwareness', 1); add('communication', 2); add('decisions', 1);
    if (id.startsWith('3-')) add('pace', 1);
    requirements.push('Three-center-back unit: coordinate cover and track movement across shared zones.');
  }
  if (['3-5-2', '5-3-2', '5-4-1'].includes(id) && ['LWB', 'RWB'].includes(code)) {
    add('stamina', 2); add('workRate', 2); add('crossing', 2); add('teamwork', 1);
    if (id.startsWith('5-')) add('defensiveAwareness', 2);
    requirements.push('Wing-back channel: cover the whole flank and recover into the defensive line.');
  }
  if (id === '3-4-3' && ['LM', 'RM'].includes(code)) {
    add('stamina', 2); add('workRate', 2); add('standingTackle', 2); add('teamwork', 1);
    requirements.push('Wide midfield in a back three: provide width without leaving the flank exposed.');
  }
  if (id === '5-4-1' && ['LM', 'RM', 'CM'].includes(code)) {
    add('defensiveAwareness', 2); add('workRate', 2); add('teamwork', 2);
    requirements.push('Compact midfield block: protect lanes and support the lone forward.');
  }
  if (id === '5-4-1' && code === 'ST') {
    add('strength', 2); add('ballControl', 2); add('firstTouch', 2);
    requirements.push('Lone outlet: hold up the ball and bring midfield runners into play.');
  }
  if (context.tactics?.highPressing && code !== 'GK') {
    add('workRate', 3); add('teamwork', 3); add('decisions', 2);
    add('shortPassing', 2); add('ballControl', 1); add('stamina', 1);
    if (weights.pace) weights.pace *= 0.65;
    if (weights.acceleration) weights.acceleration *= 0.75;
    requirements.push('High pressing: coordinated work rate, teamwork, decisions, and clean possession outweigh raw speed.');
  }
  if (context.tactics?.invertedFullbacks && ['LB', 'RB', 'LWB', 'RWB'].includes(code)) {
    add('shortPassing', 4); add('ballControl', 3); add('vision', 2); add('decisions', 3);
    add('workRate', 2); add('teamwork', 3); add('longPassing', 2);
    if (weights.pace) weights.pace *= 0.55;
    if (weights.crossing) weights.crossing *= 0.45;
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
