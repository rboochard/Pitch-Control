export type KitChoice = 'home' | 'away' | 'alternate';
export interface KitColors {
  /** Legacy alias retained for older saved data and components. */
  outfield: string;
  keeper: string;
  home: string;
  away: string;
  alternate: string;
}
export const KIT_PALETTE = [
  { name: 'Lime', color: '#aec64e' }, { name: 'Green', color: '#1ca34d' },
  { name: 'Blue', color: '#2055ca' }, { name: 'Red', color: '#cf3939' },
  { name: 'Yellow', color: '#d9b013' }, { name: 'Orange', color: '#d96213' },
  { name: 'Purple', color: '#8030cc' }, { name: 'Pink', color: '#ce3d88' },
  { name: 'White', color: '#e6e6e6' }, { name: 'Black', color: '#171717' },
] as const;
const LEGACY_COLORS = ['#d5ef75', '#22c55e', '#2563eb', '#ef4444', '#facc15', '#f97316', '#9333ea', '#ec4899', '#ffffff', '#171717'];
export const DEFAULT_KIT: KitColors = {
  outfield: KIT_PALETTE[0].color,
  keeper: KIT_PALETTE[4].color,
  home: KIT_PALETTE[0].color,
  away: KIT_PALETTE[2].color,
  alternate: KIT_PALETTE[3].color,
};
export function normalizeKit(value: unknown, upgradePalette = false): KitColors {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<KitColors>;
  const valid = (color: unknown, fallback: string) => {
    if (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color)) return fallback;
    const normalized = color.toLowerCase();
    const index = upgradePalette ? LEGACY_COLORS.indexOf(normalized) : -1;
    return index >= 0 ? KIT_PALETTE[index].color : normalized;
  };
  const legacyOutfield = valid(record.outfield, DEFAULT_KIT.outfield);
  const home = valid(record.home, legacyOutfield);
  return {
    outfield: home,
    keeper: valid(record.keeper, DEFAULT_KIT.keeper),
    home,
    away: valid(record.away, legacyOutfield),
    alternate: valid(record.alternate, legacyOutfield),
  };
}

export function getKitForChoice(kit: KitColors, choice: KitChoice | null | undefined): Pick<KitColors, 'outfield' | 'keeper'> {
  const jersey = choice === 'away'
    ? kit.away
    : choice === 'alternate'
      ? kit.alternate
      : kit.home;
  return { outfield: jersey, keeper: kit.keeper };
}
