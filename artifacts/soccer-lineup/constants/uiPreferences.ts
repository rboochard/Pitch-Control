export const UI_TEXT_SIZE_OPTIONS = [
  { id: 'small', label: 'Small', scale: 0.9 },
  { id: 'standard', label: 'Standard', scale: 1 },
  { id: 'large', label: 'Large', scale: 1.15 },
] as const;

export type AppTextSize = (typeof UI_TEXT_SIZE_OPTIONS)[number]['id'];
export const DEFAULT_APP_TEXT_SIZE: AppTextSize = 'standard';

export const INTERFACE_SCALE_OPTIONS = [
  { id: 'small', label: '90%', scale: 0.9 },
  { id: 'standard', label: '100%', scale: 1 },
  { id: 'large', label: '110%', scale: 1.1 },
] as const;
export type InterfaceScale = (typeof INTERFACE_SCALE_OPTIONS)[number]['id'];
export const DEFAULT_INTERFACE_SCALE: InterfaceScale = 'standard';

export const BUTTON_SPACING_OPTIONS = [
  { id: 'compact', label: 'Compact', extraVertical: -3, extraHorizontal: -4 },
  { id: 'standard', label: 'Standard', extraVertical: 0, extraHorizontal: 0 },
  { id: 'spacious', label: 'Spacious', extraVertical: 7, extraHorizontal: 5 },
] as const;

export type AppButtonSpacing = (typeof BUTTON_SPACING_OPTIONS)[number]['id'];
export const DEFAULT_APP_BUTTON_SPACING: AppButtonSpacing = 'standard';

export const TAB_BAR_SPACING_OPTIONS = [
  { id: 'compact', label: 'Compact', extraBottom: 0 },
  { id: 'standard', label: 'Standard', extraBottom: 6 },
  { id: 'roomy', label: 'Roomy', extraBottom: 14 },
] as const;
export type TabBarSpacing = (typeof TAB_BAR_SPACING_OPTIONS)[number]['id'];
export const DEFAULT_TAB_BAR_SPACING: TabBarSpacing = 'standard';

export function normalizeAppTextSize(value: unknown): AppTextSize {
  return UI_TEXT_SIZE_OPTIONS.find((option) => option.id === value)?.id ?? DEFAULT_APP_TEXT_SIZE;
}

export function normalizeInterfaceScale(value: unknown): InterfaceScale {
  return INTERFACE_SCALE_OPTIONS.find((option) => option.id === value)?.id ?? DEFAULT_INTERFACE_SCALE;
}

export function getInterfaceScaleFactor(value: InterfaceScale): number {
  return INTERFACE_SCALE_OPTIONS.find((option) => option.id === value)?.scale ?? 1;
}

export function normalizeAppButtonSpacing(value: unknown): AppButtonSpacing {
  return BUTTON_SPACING_OPTIONS.find((option) => option.id === value)?.id ?? DEFAULT_APP_BUTTON_SPACING;
}

export function normalizeTabBarSpacing(value: unknown): TabBarSpacing {
  return TAB_BAR_SPACING_OPTIONS.find((option) => option.id === value)?.id ?? DEFAULT_TAB_BAR_SPACING;
}

export function getTabBarExtraSpacing(value: TabBarSpacing): number {
  return TAB_BAR_SPACING_OPTIONS.find((option) => option.id === value)?.extraBottom ?? 6;
}

const SCALED_LAYOUT_METRICS = [
  'width', 'height', 'minWidth', 'minHeight', 'maxWidth', 'maxHeight',
  'padding', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'paddingHorizontal', 'paddingVertical',
  'margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft',
  'marginHorizontal', 'marginVertical',
  'gap', 'rowGap', 'columnGap',
  'borderRadius', 'borderTopLeftRadius', 'borderTopRightRadius',
  'borderBottomLeftRadius', 'borderBottomRightRadius',
  'borderWidth', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth',
] as const;

export function scaleUiLayoutMetrics<T extends object>(style: T, scale: number): T {
  if (scale === 1) return style;
  const scaled = { ...style } as Record<string, unknown>;
  for (const key of SCALED_LAYOUT_METRICS) {
    const value = scaled[key];
    if (typeof value === 'number') {
      scaled[key] = Math.round(value * scale * 100) / 100;
    }
  }
  return scaled as T;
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
      top: Math.max(7, hitSlop),
      right: Math.max(7, hitSlop),
      bottom: Math.max(7, hitSlop),
      left: Math.max(7, hitSlop),
    };
  }
  return {
    top: Math.max(7, hitSlop?.top ?? 0),
    right: Math.max(7, hitSlop?.right ?? 0),
    bottom: Math.max(7, hitSlop?.bottom ?? 0),
    left: Math.max(7, hitSlop?.left ?? 0),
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
