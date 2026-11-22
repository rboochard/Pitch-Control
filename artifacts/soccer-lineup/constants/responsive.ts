export const WIDE_LAYOUT_MIN_WIDTH = 620;
export const ROSTER_TWO_COLUMN_MIN_WIDTH = 800;
export const EXTRA_WIDE_LAYOUT_MIN_WIDTH = 1180;

export function getRosterColumnCount(width: number): 1 | 2 | 3 {
  if (width >= EXTRA_WIDE_LAYOUT_MIN_WIDTH) return 3;
  if (width >= ROSTER_TWO_COLUMN_MIN_WIDTH) return 2;
  return 1;
}
