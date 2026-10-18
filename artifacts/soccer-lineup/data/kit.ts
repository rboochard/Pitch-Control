export const MIN_FIELD_KIT_COUNT = 1;
export const MAX_FIELD_KIT_COUNT = 8;
export const DEFAULT_FIELD_KIT_COUNT = 3;

export type KitChoice = 'home' | 'away' | 'alternate' | `numbered-${number}`;
export interface KitColors {
  /** Legacy alias retained for older saved data and components. */
  outfield: string;
  keeper: string;
  home: string;
  away: string;
  /** Legacy id for Alternate 1. */
  alternate: string;
  fieldKitCount?: number;
  /** Colors for numbered field kits 4 and up, indexed from kit 4. */
  numberedFieldKits?: string[];
  /** Reusable custom colors owned by this team and included in its backups. */
  customColors?: string[];
}
export interface FieldKitOption {
  id: KitChoice;
  label: string;
  abbreviation: string;
  color: string;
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
  fieldKitCount: DEFAULT_FIELD_KIT_COUNT,
  numberedFieldKits: Array.from(
    { length: MAX_FIELD_KIT_COUNT - 3 },
    (_, index) => KIT_PALETTE[(index + 5) % KIT_PALETTE.length].color,
  ),
  customColors: [],
};

function defaultNumberedColor(number: number): string {
  return KIT_PALETTE[(number + 1) % KIT_PALETTE.length].color;
}

export function normalizeKitChoice(value: unknown): KitChoice {
  if (value === 'home' || value === 'away' || value === 'alternate') return value;
  if (typeof value === 'string' && /^numbered-\d+$/.test(value)) {
    const number = Number(value.slice('numbered-'.length));
    if (Number.isInteger(number) && number >= 4 && number <= MAX_FIELD_KIT_COUNT) {
      return `numbered-${number}`;
    }
  }
  return 'home';
}

export function getFieldKitColor(kit: KitColors, choice: KitChoice): string {
  if (choice === 'home') return kit.home;
  if (choice === 'away') return kit.away;
  if (choice === 'alternate') return kit.alternate;
  const number = Number(choice.slice('numbered-'.length));
  return kit.numberedFieldKits?.[number - 4] ?? kit.home;
}

export function getFieldKitOptions(kit: KitColors): FieldKitOption[] {
  const count = Number.isInteger(kit.fieldKitCount)
    ? Math.min(MAX_FIELD_KIT_COUNT, Math.max(MIN_FIELD_KIT_COUNT, kit.fieldKitCount!))
    : DEFAULT_FIELD_KIT_COUNT;
  const options: FieldKitOption[] = [
    { id: 'home', label: 'Home (H)', abbreviation: 'H', color: kit.home },
  ];
  if (count >= 2) options.push({ id: 'away', label: 'Away (A)', abbreviation: 'A', color: kit.away });
  for (let number = 3; number <= count; number += 1) {
    const id: KitChoice = number === 3 ? 'alternate' : `numbered-${number}`;
    const alternateNumber = number - 2;
    options.push({
      id,
      label: `Alternate ${alternateNumber}`,
      abbreviation: `A${alternateNumber}`,
      color: getFieldKitColor(kit, id),
    });
  }
  return options;
}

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
  const fieldKitCount = Number.isInteger(record.fieldKitCount)
    ? Math.min(MAX_FIELD_KIT_COUNT, Math.max(MIN_FIELD_KIT_COUNT, record.fieldKitCount!))
    : DEFAULT_FIELD_KIT_COUNT;
  const numberedFieldKits = Array.from(
    { length: MAX_FIELD_KIT_COUNT - 3 },
    (_, index) => valid(record.numberedFieldKits?.[index], defaultNumberedColor(index + 4)),
  );
  const assignedColors = [home, valid(record.away, legacyOutfield), valid(record.alternate, legacyOutfield), valid(record.keeper, DEFAULT_KIT.keeper), ...numberedFieldKits];
  const standardColors = new Set<string>(KIT_PALETTE.map((option) => option.color));
  const customColors = [...new Set([
    ...(Array.isArray(record.customColors) ? record.customColors : [])
      .map((color) => valid(color, ''))
      .filter(Boolean),
    ...assignedColors,
  ].filter((color) => !standardColors.has(color)))].slice(-20);
  return {
    outfield: home,
    keeper: valid(record.keeper, DEFAULT_KIT.keeper),
    home,
    away: valid(record.away, legacyOutfield),
    alternate: valid(record.alternate, legacyOutfield),
    fieldKitCount,
    numberedFieldKits,
    customColors,
  };
}

export function getKitForChoice(kit: KitColors, choice: KitChoice | null | undefined): Pick<KitColors, 'outfield' | 'keeper'> {
  const normalized = normalizeKitChoice(choice);
  return { outfield: getFieldKitColor(kit, normalized), keeper: kit.keeper };
}
