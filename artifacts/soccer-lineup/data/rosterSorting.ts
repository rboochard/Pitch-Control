import {
  getCategoryRatings,
  type AttributeKey,
  type Player,
  type RatingCategory,
} from './squad';

export interface RosterSortOptions {
  mode: 'name' | 'rating';
  nameField: 'firstName' | 'lastName';
  nameDirection: 'asc' | 'desc';
  category: RatingCategory;
  metric: 'average' | AttributeKey;
  ratingDirection: 'asc' | 'desc';
}

function displayName(player: Player): string {
  return player.nickname || [player.firstName, player.lastName].filter(Boolean).join(' ') || 'New player';
}

function nameValue(player: Player, field: RosterSortOptions['nameField']): string {
  const primary = player[field].trim();
  if (primary) return primary;
  const fallback = field === 'firstName' ? player.lastName : player.firstName;
  return fallback.trim() || player.nickname.trim();
}

export function sortRosterPlayers(players: Player[], options: RosterSortOptions): Player[] {
  return [...players].sort((a, b) => {
    if (options.mode === 'name') {
      const aName = nameValue(a, options.nameField);
      const bName = nameValue(b, options.nameField);
      if (!aName && bName) return 1;
      if (aName && !bName) return -1;
      const direction = options.nameDirection === 'asc' ? 1 : -1;
      return aName.localeCompare(bName, undefined, { sensitivity: 'base' }) * direction
        || displayName(a).localeCompare(displayName(b), undefined, { sensitivity: 'base' });
    }

    const aRating = options.metric === 'average'
      ? getCategoryRatings(a.ratings)[options.category]
      : a.ratings[options.metric];
    const bRating = options.metric === 'average'
      ? getCategoryRatings(b.ratings)[options.category]
      : b.ratings[options.metric];
    if (aRating === null && bRating !== null) return 1;
    if (aRating !== null && bRating === null) return -1;
    if (aRating !== null && bRating !== null && aRating !== bRating) {
      return (aRating - bRating) * (options.ratingDirection === 'asc' ? 1 : -1);
    }
    return displayName(a).localeCompare(displayName(b), undefined, { sensitivity: 'base' });
  });
}
