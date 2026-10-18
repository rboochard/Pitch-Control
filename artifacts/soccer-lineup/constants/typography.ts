/** Shared type scale for Pitch Control screens and menu controls. */
export const TEXT_SIZE = {
  caption: 11,
  small: 12,
  button: 13,
  body: 14,
  section: 16,
  subsection: 18,
  page: 26,
} as const;

export const TEXT_WEIGHT = {
  normal: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  heavy: '800',
} as const;

export function titleCaseHeader(value: string): string {
  return value.replace(/(^|[\s/&·–—([{.-])([a-z])/g, (_, separator: string, letter: string) =>
    `${separator}${letter.toUpperCase()}`);
}
