/** Shared type scale for Pitch Control screens and menu controls. */
export const TEXT_SIZE = {
  caption: 11,
  small: 12,
  button: 13,
  body: 14,
  subsection: 16,
  section: 18,
  dialog: 20,
  page: 28,
} as const;

/**
 * Shared sizes for recurring UI roles: compact controls and metadata at 12px,
 * choices and compact card headings at 14px, and major section headings at 18px.
 */
export const TEXT_ROLE_SIZE = {
  controlLabel: TEXT_SIZE.small,
  metadata: TEXT_SIZE.small,
  choiceLabel: TEXT_SIZE.body,
  cardHeading: TEXT_SIZE.body,
  subsectionHeading: TEXT_SIZE.subsection,
  sectionHeading: TEXT_SIZE.section,
} as const;

export const TEXT_ROLE_FONT_FAMILY = {
  heading: 'Inter_700Bold',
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
