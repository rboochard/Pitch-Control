export const WIDE_LAYOUT_MIN_WIDTH = 620;
export const ROSTER_TWO_COLUMN_MIN_WIDTH = 720;
export const WIDE_WORKSPACE_MIN_WIDTH = 800;
export const LANDSCAPE_WORKSPACE_MIN_WIDTH = 680;
export const SETTINGS_SPLIT_LAYOUT_MIN_WIDTH = 800;
export const EXTRA_WIDE_LAYOUT_MIN_WIDTH = 1180;
export const MAX_SCREEN_CONTENT_WIDTH = 1440;
export const WEB_BOTTOM_SAFE_AREA = 34;
export const SCREEN_CONTENT_BOTTOM_GAP = 16;

export function getScreenContentBottomPadding(isWeb: boolean, safeAreaBottom: number): number {
  return isWeb
    ? WEB_BOTTOM_SAFE_AREA + SCREEN_CONTENT_BOTTOM_GAP
    : safeAreaBottom + SCREEN_CONTENT_BOTTOM_GAP;
}

export function getRosterColumnCount(width: number): 1 | 2 | 3 {
  if (width >= EXTRA_WIDE_LAYOUT_MIN_WIDTH) return 3;
  if (width >= ROSTER_TWO_COLUMN_MIN_WIDTH) return 2;
  return 1;
}

/**
 * A wide workspace is useful on Fold inner screens, tablets, and landscape
 * phones. Measure the current app window so split-screen resizing is included.
 */
export function isWideWorkspace(width: number, height: number): boolean {
  return width >= WIDE_WORKSPACE_MIN_WIDTH ||
    (width >= LANDSCAPE_WORKSPACE_MIN_WIDTH && width > height);
}
