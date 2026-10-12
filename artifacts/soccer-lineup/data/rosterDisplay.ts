import { POSITION_GROUPS, type Player, type RatingCategory } from './squad';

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
  ratingMode: 'all' | 'groups' | 'none';
  positions: boolean;
  primaryPosition: boolean;
  positionGroup: boolean;
  identityBox: 'number' | 'primaryPosition';
  attributeColorMode: 'gradient' | 'theme';
  attributeGroups: Record<RatingCategory, boolean>;
}

export const DEFAULT_ROSTER_DISPLAY: RosterDisplay = {
  number: true,
  overall: true,
  ratingMode: 'all',
  positions: false,
  primaryPosition: true,
  positionGroup: true,
  identityBox: 'number',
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
  const attributeGroups = Object.fromEntries(
    ROSTER_RATING_GROUPS.map((group) => [
      group,
      typeof storedGroups[group] === 'boolean'
        ? storedGroups[group]
        : DEFAULT_ROSTER_DISPLAY.attributeGroups[group],
    ]),
  ) as Record<RatingCategory, boolean>;
  const ratingMode = record.ratingMode === 'all' || record.ratingMode === 'groups' || record.ratingMode === 'none'
    ? record.ratingMode
    : record.overall === false
      ? Object.values(attributeGroups).some(Boolean) ? 'groups' : 'none'
      : DEFAULT_ROSTER_DISPLAY.ratingMode;

  return {
    number: typeof record.number === 'boolean' ? record.number : DEFAULT_ROSTER_DISPLAY.number,
    overall: ratingMode === 'all',
    ratingMode,
    positions: typeof record.positions === 'boolean' ? record.positions : DEFAULT_ROSTER_DISPLAY.positions,
    primaryPosition: typeof record.primaryPosition === 'boolean' ? record.primaryPosition : DEFAULT_ROSTER_DISPLAY.primaryPosition,
    positionGroup: typeof record.positionGroup === 'boolean' ? record.positionGroup : DEFAULT_ROSTER_DISPLAY.positionGroup,
    identityBox: record.identityBox === 'primaryPosition' ? 'primaryPosition' : 'number',
    attributeColorMode: record.attributeColorMode === 'theme' || record.attributeColorMode === 'gradient'
      ? record.attributeColorMode
      : DEFAULT_ROSTER_DISPLAY.attributeColorMode,
    attributeGroups,
  };
}

export function rosterPlayerName(player: Pick<Player, 'firstName' | 'nickname'>): string {
  return player.nickname.trim() || player.firstName.trim() || 'New player';
}

export function rosterIdentityLayout(
  player: Pick<Player, 'jerseyNumber' | 'primaryPosition'>,
  display: Pick<RosterDisplay, 'number' | 'primaryPosition' | 'identityBox'>,
) {
  const primary = display.primaryPosition ? player.primaryPosition : null;
  const primaryInBox = display.identityBox === 'primaryPosition';
  return {
    box: primaryInBox ? display.primaryPosition ? primary || '—' : null : display.number ? `#${player.jerseyNumber || '—'}` : null,
    inlineNumber: primaryInBox && display.number && player.jerseyNumber ? `#${player.jerseyNumber}` : null,
    inlinePosition: primaryInBox ? null : primary,
    primaryInBox,
  };
}

export function rosterPositionGroup(player: Pick<Player, 'preferredPositions' | 'coachPositions'>): string | null {
  const chosen = new Set([...player.preferredPositions, ...player.coachPositions]);
  const counts = POSITION_GROUPS.map((group) => ({
    label: ({ goalkeeper: 'GK', defense: 'DEF', midfield: 'MID', attack: 'FOR' } as Record<string, string>)[group.id],
    count: group.codes.filter((code) => chosen.has(code)).length,
  }));
  const highest = Math.max(...counts.map(({ count }) => count));
  return highest ? counts.filter(({ count }) => count === highest).map(({ label }) => label).join('/') : null;
}
