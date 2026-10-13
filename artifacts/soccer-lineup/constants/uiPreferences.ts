export const UI_TEXT_SIZE_OPTIONS = [
  { id: 'small', label: 'Small', scale: 0.9 },
  { id: 'standard', label: 'Standard', scale: 1 },
  { id: 'large', label: 'Large', scale: 1.15 },
] as const;

export type AppTextSize = (typeof UI_TEXT_SIZE_OPTIONS)[number]['id'];
export const DEFAULT_APP_TEXT_SIZE: AppTextSize = 'standard';

export const BUTTON_SPACING_OPTIONS = [
  { id: 'compact', label: 'Compact', extraVertical: -8, extraHorizontal: -8 },
  { id: 'standard', label: 'Standard', extraVertical: 0, extraHorizontal: 0 },
  { id: 'spacious', label: 'Spacious', extraVertical: 7, extraHorizontal: 5 },
] as const;

export type AppButtonSpacing = (typeof BUTTON_SPACING_OPTIONS)[number]['id'];
export const DEFAULT_APP_BUTTON_SPACING: AppButtonSpacing = 'standard';

export function normalizeAppTextSize(value: unknown): AppTextSize {
  return UI_TEXT_SIZE_OPTIONS.find((option) => option.id === value)?.id ?? DEFAULT_APP_TEXT_SIZE;
}

export function normalizeAppButtonSpacing(value: unknown): AppButtonSpacing {
  return BUTTON_SPACING_OPTIONS.find((option) => option.id === value)?.id ?? DEFAULT_APP_BUTTON_SPACING;
}

export interface ButtonPadding {
  paddingTop?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  paddingRight?: number;
  minHeight?: number;
  minWidth?: number;
  height?: number;
  width?: number;
}

export interface PressableHitSlop {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
}

export function expandCompactHitSlop(
  hitSlop: number | PressableHitSlop | null | undefined,
  compact: boolean,
): number | PressableHitSlop | null | undefined {
  if (!compact) return hitSlop;
  if (typeof hitSlop === 'number') {
    return {
      top: Math.max(4, hitSlop),
      right: hitSlop,
      bottom: Math.max(4, hitSlop),
      left: hitSlop,
    };
  }
  return {
    top: Math.max(4, hitSlop?.top ?? 0),
    right: hitSlop?.right ?? 0,
    bottom: Math.max(4, hitSlop?.bottom ?? 0),
    left: hitSlop?.left ?? 0,
  };
}

/** Adjust whitespace without scaling text; AppPressable preserves a 40px touch area. */
export function adjustButtonPadding(
  base: ButtonPadding,
  vertical: number,
  horizontal: number,
): ButtonPadding {
  const clampPadding = (value: number | undefined, delta: number) =>
    Math.max(0, (value ?? 0) + delta);
  return {
    ...(base.minHeight !== undefined
      ? { minHeight: Math.max(Math.min(base.minHeight, 32), base.minHeight + vertical * 2) }
      : {}),
    ...(base.height !== undefined
      ? { height: Math.max(Math.min(base.height, 32), base.height + vertical * 2) }
      : {}),
    ...(base.minWidth !== undefined
      ? { minWidth: horizontal < 0 && base.minWidth >= 54 ? Math.max(48, base.minWidth + horizontal * 2) : base.minWidth }
      : {}),
    paddingTop: clampPadding(base.paddingTop, vertical),
    paddingBottom: clampPadding(base.paddingBottom, vertical),
    ...(base.width !== undefined
      ? { width: horizontal < 0 && base.width >= 54 ? Math.max(48, base.width + horizontal * 2) : base.width }
      : {
          paddingLeft: clampPadding(base.paddingLeft, horizontal),
          paddingRight: clampPadding(base.paddingRight, horizontal),
        }),
  };
}
