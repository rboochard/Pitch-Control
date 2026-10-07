import { FORMATIONS, POSITION_OPTIONS, RATING_ATTRIBUTES, type AttributeKey, type Formation, type Player, type PositionCode } from './squad';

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
const labels = Object.fromEntries(Object.values(RATING_ATTRIBUTES).flat().map(({ key, label }) => [key, label]));
export interface PositionFit {
  code: PositionCode;
  score: number;
  coverage: number;
  known: number;
  total: number;
  strengths: string[];
}

/** Fit is a weighted rating, not a probability; missing values are never invented. */
export function getPositionFit(player: Player, code: PositionCode): PositionFit | null {
  if (code === 'GK' && !player.goalkeeper) return null;
  const entries = Object.entries(POSITION_WEIGHTS[code]) as [AttributeKey, number][];
  const known = entries.filter(([key]) => typeof player.ratings[key] === 'number' && Number.isFinite(player.ratings[key]));
  const totalWeight = entries.reduce((sum, [, weight]) => sum + weight, 0);
  const knownWeight = known.reduce((sum, [, weight]) => sum + weight, 0);
  const coverage = knownWeight / totalWeight;
  if (known.length < 3 || coverage < 0.35) return null;
  const score = known.reduce((sum, [key, weight]) => sum + player.ratings[key]! * weight, 0) / knownWeight;
  const strengths = [...known].sort((a, b) => player.ratings[b[0]]! * b[1] - player.ratings[a[0]]! * a[1])
    .slice(0, 3).map(([key]) => `${labels[key]} ${player.ratings[key]}`);
  return { code, score, coverage, known: known.length, total: entries.length, strengths };
}

export interface PositionSuggestion extends PositionFit { label: string; codes: PositionCode[] }
const roleGroups: { codes: PositionCode[]; label: string }[] = [
  { codes: ['GK'], label: 'Goalkeeper' }, { codes: ['CB'], label: 'Center back' },
  { codes: ['LB', 'RB'], label: 'Full back' }, { codes: ['LWB', 'RWB'], label: 'Wing back' },
  { codes: ['CDM'], label: 'Defensive midfielder' }, { codes: ['CM'], label: 'Center midfielder' },
  { codes: ['CAM'], label: 'Attacking midfielder' }, { codes: ['LM', 'RM'], label: 'Wide midfielder' },
  { codes: ['LW', 'RW'], label: 'Winger' }, { codes: ['ST'], label: 'Striker' }, { codes: ['CF'], label: 'Center forward' },
];
export function suggestPositions(player: Player): PositionSuggestion[] {
  return roleGroups.flatMap(({ codes, label }) => {
    const fit = getPositionFit(player, codes[0]);
    return fit ? [{ ...fit, label, codes }] : [];
  }).sort((a, b) => b.score - a.score || b.coverage - a.coverage).slice(0, 3);
}

export interface FormationSuggestion {
  formation: Formation;
  score: number;
  filled: number;
  coverage: number;
  placements: { slotId: string; code: PositionCode; player: Player | null; fit: PositionFit | null }[];
}

// Rectangular Hungarian matching: each player is used once; dummy columns leave
// unrated/unavailable slots empty. Maximizes total fit rather than greedy choices.
function bestAssignment(cost: number[][]): number[] {
  const n = cost.length;
  const m = cost[0].length;
  const u = Array(n + 1).fill(0), v = Array(m + 1).fill(0);
  const p = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const min = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) if (!used[j]) {
        const current = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (current < min[j]) { min[j] = current; way[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; }
        else min[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0 !== 0);
  }
  const result = Array(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j]) result[p[j] - 1] = j - 1;
  return result;
}

export function suggestFormations(players: Player[]): FormationSuggestion[] {
  const results = FORMATIONS.map((formation) => {
    const slots = formation.rows.flatMap((row) => row.slots);
    const fits = slots.map((slot) => players.map((player) => getPositionFit(player, slot.code)));
    const costs = fits.map((row) => [
      ...row.map((fit) => fit ? -fit.score * (0.5 + 0.5 * fit.coverage) : 10000),
      ...slots.map(() => 0),
    ]);
    const chosen = bestAssignment(costs);
    const placements = slots.map((slot, i) => {
      const index = chosen[i], fit = fits[i][index] ?? null;
      return { slotId: slot.id, code: slot.code, player: fit ? players[index] : null, fit };
    });
    const evaluated = placements.flatMap(({ fit }) => fit ? [fit] : []);
    return {
      formation, placements, filled: evaluated.length,
      score: evaluated.reduce((sum, fit) => sum + fit.score * (0.5 + 0.5 * fit.coverage), 0) / slots.length,
      coverage: evaluated.length ? evaluated.reduce((sum, fit) => sum + fit.coverage, 0) / evaluated.length : 0,
    };
  }).filter((result) => result.filled > 0);
  return results.sort((a, b) => b.score - a.score || b.filled - a.filled);
}

export function positionLabel(code: PositionCode): string {
  return POSITION_OPTIONS.find((option) => option.code === code)?.label ?? code;
}
