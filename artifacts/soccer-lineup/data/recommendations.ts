import {
  FORMATIONS, FORMATION_FAMILIES, formationFamilyFor, POSITION_OPTIONS, RATING_ATTRIBUTES,
  type Formation, type Player, type PositionCode,
} from './squad';
import {
  evaluateSuitability,
  getFootFitPreference,
  type TacticalContext,
  type TacticalFit,
  type TacticalSettings,
} from './tactics';
import type { TacticalWeightProfile } from './weightProfiles';
export { POSITION_WEIGHTS } from './tactics';
const labels = Object.fromEntries(Object.values(RATING_ATTRIBUTES).flat().map(({ key, label }) => [key, label]));
export interface PositionFit extends TacticalFit {
  strengths: string[];
  weaknesses: string[];
  missing: string[];
  footAdjustment: number;
  footExplanation: string;
}

/** Fit is a weighted rating, not a probability; missing values are never invented. */
export function getPositionFit(player: Player, code: PositionCode, context: TacticalContext = {}): PositionFit | null {
  const fit = evaluateSuitability(player, code, context);
  if (!fit) return null;
  const foot = getFootFitPreference(
    player,
    code,
    context.footFitPreferences ?? context.preferOppositeFootForBacks ?? false,
  );
  const score = Math.max(1, Math.min(100, fit.score + foot.adjustment));
  const strengths = fit.contributions.filter((item) => item.value !== null && item.value >= 75)
    .sort((a, b) => b.weight * (b.value! - 50) - a.weight * (a.value! - 50))
    .slice(0, 3).map((item) => `${labels[item.key]} ${item.value}`);
  const weaknesses = fit.contributions.filter((item) => item.value !== null && item.value < 60)
    .sort((a, b) => b.weight * (100 - b.value!) - a.weight * (100 - a.value!))
    .slice(0, 3).map((item) => `${labels[item.key]} ${item.value}`);
  const missing = fit.contributions.filter((item) => item.value === null).map((item) => labels[item.key]);
  return { ...fit, score, strengths, weaknesses, missing, footAdjustment: score - fit.score, footExplanation: foot.explanation };
}

export function rankPositionFits(player: Player, context: TacticalContext = {}): PositionFit[] {
  const formation = FORMATIONS.find((item) => item.id === context.formationId);
  const available = formation
    ? new Set(formation.rows.flatMap((row) => row.slots.map((slot) => slot.code)))
    : null;
  return POSITION_OPTIONS
    .filter(({ code }) => !available || available.has(code))
    .flatMap(({ code }) => {
      const fit = getPositionFit(player, code, context);
      return fit ? [fit] : [];
    })
    .sort((a, b) => b.score - a.score || b.coverage - a.coverage || a.code.localeCompare(b.code));
}

export function getPositionGroupFit(
  player: Player,
  codes: PositionCode[],
  context: TacticalContext = {},
): { score: number | null; ratedPositions: number; totalPositions: number; limited: boolean } {
  const fits = codes.flatMap((code) => {
    const fit = getPositionFit(player, code, context);
    return fit ? [fit] : [];
  });
  return {
    score: fits.length ? Math.round(fits.reduce((sum, fit) => sum + fit.score, 0) / fits.length) : null,
    ratedPositions: fits.length,
    totalPositions: codes.length,
    limited: fits.some((fit) => fit.coverage < 0.65),
  };
}

export interface PositionSuggestion extends PositionFit { label: string; codes: PositionCode[] }
const roleGroups: { codes: PositionCode[]; label: string }[] = [
  { codes: ['GK'], label: 'Goalkeeper' }, { codes: ['CB'], label: 'Center back' },
  { codes: ['LB', 'RB'], label: 'Full back' }, { codes: ['LWB', 'RWB'], label: 'Wing back' },
  { codes: ['CDM'], label: 'Defensive midfielder' }, { codes: ['CM'], label: 'Center midfielder' },
  { codes: ['CAM'], label: 'Attacking midfielder' }, { codes: ['LM', 'RM'], label: 'Wide midfielder' },
  { codes: ['LW', 'RW'], label: 'Winger' }, { codes: ['ST'], label: 'Striker' }, { codes: ['CF'], label: 'Center forward' },
];
export function suggestPositions(player: Player, context: TacticalContext = {}): PositionSuggestion[] {
  const formation = FORMATIONS.find((item) => item.id === context.formationId);
  const available = formation ? new Set(formation.rows.flatMap((row) => row.slots.map((slot) => slot.code))) : null;
  return roleGroups.flatMap(({ codes, label }) => {
    const fits = codes.filter((code) => !available || available.has(code))
      .flatMap((code) => {
        const fit = getPositionFit(player, code, context);
        return fit ? [fit] : [];
      });
    if (!fits.length) return [];
    const bestScore = Math.max(...fits.map((fit) => fit.score));
    const bestFits = fits.filter((fit) => fit.score === bestScore);
    return [{ ...bestFits[0], label, codes: bestFits.map((fit) => fit.code) }];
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

export function suggestFormations(
  players: Player[],
  tactics?: TacticalSettings,
  modelProfile?: TacticalWeightProfile,
  footPreferenceInput: boolean | import('./footFitPreferences').FootFitPreferences = false,
): FormationSuggestion[] {
  const results = FORMATIONS.filter((formation) => !formation.legacy).map((formation) => {
    const slots = formation.rows.flatMap((row) => row.slots);
    const fits = slots.map((slot) => players.map((player) =>
      getPositionFit(player, slot.code, {
        formationId: formation.id,
        tactics,
        modelProfile,
        ...(typeof footPreferenceInput === 'boolean'
          ? { preferOppositeFootForBacks: footPreferenceInput }
          : { footFitPreferences: footPreferenceInput }),
      }),
    ));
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
      score: Math.max(0, Math.min(100, evaluated.reduce((sum, fit) => sum + fit.score * (0.5 + 0.5 * fit.coverage), 0) / slots.length)),
      coverage: evaluated.length ? evaluated.reduce((sum, fit) => sum + fit.coverage, 0) / evaluated.length : 0,
    };
  }).filter((result) => result.filled > 0);
  const familyResults = new Map<string, typeof results[number]>();
  for (const result of results) {
    if (result.formation.custom) {
      familyResults.set(result.formation.id, result);
      continue;
    }
    const family = formationFamilyFor(result.formation.id);
    if (!family || !FORMATION_FAMILIES.some((item) => item.id === family.id && !item.legacy)) continue;
    const current = familyResults.get(family.id);
    if (!current || result.score > current.score || (result.score === current.score && result.filled > current.filled)) {
      familyResults.set(family.id, result);
    }
  }
  return [...familyResults.values()].sort((a, b) => b.score - a.score || b.filled - a.filled);
}

export function positionLabel(code: PositionCode): string {
  return POSITION_OPTIONS.find((option) => option.code === code)?.label ?? code;
}
