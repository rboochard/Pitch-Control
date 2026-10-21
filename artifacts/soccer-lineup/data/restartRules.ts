import { FOUL_INFRACTION_OPTIONS, normalizeFoulInfractionId, RESTART_OPTIONS, type FoulInfractionType, type RestartType } from './gameday';
import { TACTICAL_AGE_GROUPS, type TacticalAgeGroup } from './weightProfiles';

export type RestartRuleMap = Partial<Record<FoulInfractionType, RestartType | null>>;
export type ClubRestartRules = Record<string, Partial<Record<TacticalAgeGroup, RestartRuleMap>>>;

// General soccer baseline; rules can be overridden independently for each club and age level.
export const DEFAULT_RESTART_RULES: Record<FoulInfractionType, RestartType | null> = {
  kick: 'direct-free-kick',
  trip: 'direct-free-kick',
  'push-charge': 'direct-free-kick',
  hold: 'direct-free-kick',
  'dangerous-play-no-contact': 'indirect-free-kick',
  'studs-up-challenge': 'direct-free-kick',
  handball: 'direct-free-kick',
  offside: 'indirect-free-kick',
  'illegal-throw-in': 'throw-in',
  'double-touch': 'indirect-free-kick',
  'goalkeeper-back-pass': 'indirect-free-kick',
  'goalkeeper-eight-seconds': 'corner',
  other: null,
};

export function getRestartRule(
  rules: ClubRestartRules,
  clubId: string | null | undefined,
  ageGroup: TacticalAgeGroup | null | undefined,
  infraction: FoulInfractionType | null | undefined,
): RestartType | null {
  if (!infraction) return null;
  const override = clubId && ageGroup ? rules[clubId]?.[ageGroup]?.[infraction] : undefined;
  return override === undefined ? DEFAULT_RESTART_RULES[infraction] : override;
}

export function normalizeClubRestartRules(value: unknown): ClubRestartRules {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const output: ClubRestartRules = {};
  const infractionIds = new Set<string>(FOUL_INFRACTION_OPTIONS.map(({ id }) => id));
  const restartIds = new Set<string>(RESTART_OPTIONS.map(({ id }) => id));
  for (const [clubId, rawAges] of Object.entries(value)) {
    if (!clubId || !rawAges || typeof rawAges !== 'object' || Array.isArray(rawAges)) continue;
    const ages: Partial<Record<TacticalAgeGroup, RestartRuleMap>> = {};
    for (const age of TACTICAL_AGE_GROUPS) {
      const rawRules = (rawAges as Record<string, unknown>)[age];
      if (!rawRules || typeof rawRules !== 'object' || Array.isArray(rawRules)) continue;
      const mapping: RestartRuleMap = {};
       for (const [infraction, restart] of Object.entries(rawRules)) {
         const normalizedInfraction = normalizeFoulInfractionId(infraction);
         if (!normalizedInfraction || !infractionIds.has(normalizedInfraction)) continue;
         const isCanonicalKey = infraction === normalizedInfraction;
         if (Object.prototype.hasOwnProperty.call(mapping, normalizedInfraction) && !isCanonicalKey) continue;
         if (restart === null) mapping[normalizedInfraction] = null;
         else if (typeof restart === 'string' && restartIds.has(restart)) mapping[normalizedInfraction] = restart as RestartType;
      }
      ages[age] = mapping;
    }
    output[clubId] = ages;
  }
  return output;
}
