import { getOverallRating, POSITION_GROUPS, type Player, type RatingCategory } from './squad';

export const ROSTER_RATING_GROUPS: readonly RatingCategory[] = [
  'physical',
  'offense',
  'defense',
  'technical',
  'mental',
  'goalkeeper',
];

export interface RosterDisplay {
  wideViewMode: 'details' | 'grid';
  number: boolean;
  overall: boolean;
  groupRatings: boolean;
  positions: boolean;
  primaryPosition: boolean;
  positionGroup: boolean;
  mainLabel: 'number' | 'primaryPosition' | 'overall';
  attributeColorMode: 'gradient' | 'theme';
  attributeGroups: Record<RatingCategory, boolean>;
}

export const DEFAULT_ROSTER_DISPLAY: RosterDisplay = {
  wideViewMode: 'details',
  number: true,
  overall: true,
  groupRatings: true,
  positions: false,
  primaryPosition: true,
  positionGroup: true,
  mainLabel: 'number',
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
  const record = (value && typeof value === 'object' ? value : {}) as Partial<RosterDisplay> & {
    ratingMode?: unknown;
    identityBox?: unknown;
  };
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
  const legacyRatingMode = record.ratingMode === 'all' || record.ratingMode === 'groups' || record.ratingMode === 'none'
    ? record.ratingMode
    : null;
  const overall = typeof record.overall === 'boolean'
    ? record.overall
    : legacyRatingMode
      ? legacyRatingMode === 'all'
      : DEFAULT_ROSTER_DISPLAY.overall;
  const groupRatings = typeof record.groupRatings === 'boolean'
    ? record.groupRatings
    : legacyRatingMode
      ? legacyRatingMode !== 'none'
      : Object.values(attributeGroups).some(Boolean);
  const storedMainLabel = record.mainLabel;
  const legacyIdentityBox = record.identityBox;
  const mainLabel = storedMainLabel === 'number' || storedMainLabel === 'primaryPosition' || storedMainLabel === 'overall'
    ? storedMainLabel
    : legacyIdentityBox === 'primaryPosition'
      ? 'primaryPosition'
      : 'number';

  return {
    wideViewMode: record.wideViewMode === 'grid' || record.wideViewMode === 'details'
      ? record.wideViewMode
      : DEFAULT_ROSTER_DISPLAY.wideViewMode,
    number: typeof record.number === 'boolean' ? record.number : DEFAULT_ROSTER_DISPLAY.number,
    overall: mainLabel === 'overall' ? true : overall,
    groupRatings,
    positions: typeof record.positions === 'boolean' ? record.positions : DEFAULT_ROSTER_DISPLAY.positions,
    primaryPosition: typeof record.primaryPosition === 'boolean' ? record.primaryPosition : DEFAULT_ROSTER_DISPLAY.primaryPosition,
    positionGroup: typeof record.positionGroup === 'boolean' ? record.positionGroup : DEFAULT_ROSTER_DISPLAY.positionGroup,
    mainLabel,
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
  player: Player,
  display: Pick<RosterDisplay, 'number' | 'primaryPosition' | 'mainLabel'>,
) {
  const primary = player.primaryPosition;
  const primaryInBox = display.mainLabel === 'primaryPosition';
  const overallInBox = display.mainLabel === 'overall';
  return {
    box: primaryInBox
      ? primary || '—'
      : overallInBox
        ? getOverallRating(player) ?? '—'
        : `#${player.jerseyNumber || '—'}`,
    inlineNumber: display.mainLabel === 'primaryPosition' && display.number && player.jerseyNumber
      ? `#${player.jerseyNumber}`
      : null,
    inlinePosition: display.mainLabel !== 'primaryPosition' && display.primaryPosition ? primary : null,
    primaryInBox,
    mainLabel: display.mainLabel,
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
