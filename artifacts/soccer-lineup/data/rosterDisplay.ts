import type { Player, RatingCategory } from './squad';

export const ROSTER_RATING_GROUPS: readonly RatingCategory[] = [
  'physical',
  'offense',
  'defense',
  'technical',
  'mental',
  'goalkeeper',
];

export interface RosterDisplay {
  number: boolean;
  overall: boolean;
  positions: boolean;
  attributeColorMode: 'gradient' | 'theme';
  attributeGroups: Record<RatingCategory, boolean>;
}

export const DEFAULT_ROSTER_DISPLAY: RosterDisplay = {
  number: true,
  overall: true,
  positions: false,
  attributeColorMode: 'gradient',
  attributeGroups: {
    physical: true,
    offense: true,
    defense: true,
    technical: true,
    mental: true,
    goalkeeper: true,
  },
};

export function normalizeRosterDisplay(value: unknown): RosterDisplay {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<RosterDisplay>;
  const storedGroups = (
    record.attributeGroups && typeof record.attributeGroups === 'object'
      ? record.attributeGroups
      : {}
  ) as Partial<Record<RatingCategory, unknown>>;

  return {
    number: typeof record.number === 'boolean' ? record.number : DEFAULT_ROSTER_DISPLAY.number,
    overall: typeof record.overall === 'boolean' ? record.overall : DEFAULT_ROSTER_DISPLAY.overall,
    positions: typeof record.positions === 'boolean' ? record.positions : DEFAULT_ROSTER_DISPLAY.positions,
    attributeColorMode: record.attributeColorMode === 'theme' || record.attributeColorMode === 'gradient'
      ? record.attributeColorMode
      : DEFAULT_ROSTER_DISPLAY.attributeColorMode,
    attributeGroups: Object.fromEntries(
      ROSTER_RATING_GROUPS.map((group) => [
        group,
        typeof storedGroups[group] === 'boolean'
          ? storedGroups[group]
          : DEFAULT_ROSTER_DISPLAY.attributeGroups[group],
      ]),
    ) as Record<RatingCategory, boolean>,
  };
}

export function rosterPlayerName(player: Pick<Player, 'firstName' | 'nickname'>): string {
  return player.nickname.trim() || player.firstName.trim() || 'New player';
}
