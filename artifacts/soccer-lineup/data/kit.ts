export interface KitColors { outfield: string; keeper: string }
export const KIT_PALETTE = [
  { name: 'Lime', color: '#d5ef75' }, { name: 'Green', color: '#22c55e' },
  { name: 'Blue', color: '#2563eb' }, { name: 'Red', color: '#ef4444' },
  { name: 'Yellow', color: '#facc15' }, { name: 'Orange', color: '#f97316' },
  { name: 'Purple', color: '#9333ea' }, { name: 'Pink', color: '#ec4899' },
  { name: 'White', color: '#ffffff' }, { name: 'Black', color: '#171717' },
] as const;
export const DEFAULT_KIT: KitColors = { outfield: KIT_PALETTE[0].color, keeper: KIT_PALETTE[4].color };
export function normalizeKit(value: unknown): KitColors {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<KitColors>;
  const valid = (color: unknown, fallback: string) => typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : fallback;
  return { outfield: valid(record.outfield, DEFAULT_KIT.outfield), keeper: valid(record.keeper, DEFAULT_KIT.keeper) };
}
