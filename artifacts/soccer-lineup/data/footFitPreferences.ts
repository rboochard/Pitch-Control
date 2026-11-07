export type FootFitPreference = 'same-side' | 'opposite-side' | 'neutral';
export type FootFitRole = 'backs' | 'wideMidfielders' | 'wingers';
export type FieldSide = 'left' | 'right';

export type FootFitPreferences = Record<FootFitRole, Record<FieldSide, FootFitPreference>>;

export const DEFAULT_FOOT_FIT_PREFERENCES: FootFitPreferences = {
  backs: { left: 'same-side', right: 'same-side' },
  wideMidfielders: { left: 'same-side', right: 'same-side' },
  wingers: { left: 'same-side', right: 'same-side' },
};

const isFootFitPreference = (value: unknown): value is FootFitPreference =>
  value === 'same-side' || value === 'opposite-side' || value === 'neutral';

export function footFitPreferencesForLegacyBackSetting(
  preferOppositeFootForBacks: boolean,
): FootFitPreferences {
  return {
    ...DEFAULT_FOOT_FIT_PREFERENCES,
    backs: {
      left: preferOppositeFootForBacks ? 'opposite-side' : 'same-side',
      right: preferOppositeFootForBacks ? 'opposite-side' : 'same-side',
    },
  };
}

export function normalizeFootFitPreferences(
  value: unknown,
  preferOppositeFootForBacks = false,
): FootFitPreferences {
  const fallback = footFitPreferencesForLegacyBackSetting(preferOppositeFootForBacks);
  if (!value || typeof value !== 'object') return fallback;

  const record = value as Partial<Record<FootFitRole, Partial<Record<FieldSide, unknown>>>>;
  const normalizeRole = (role: FootFitRole) => ({
    left: isFootFitPreference(record[role]?.left) ? record[role].left : fallback[role].left,
    right: isFootFitPreference(record[role]?.right) ? record[role].right : fallback[role].right,
  });

  return {
    backs: normalizeRole('backs'),
    wideMidfielders: normalizeRole('wideMidfielders'),
    wingers: normalizeRole('wingers'),
  };
}

export function legacyBackFootSetting(preferences: FootFitPreferences): boolean {
  return preferences.backs.left === 'opposite-side' &&
    preferences.backs.right === 'opposite-side';
}
