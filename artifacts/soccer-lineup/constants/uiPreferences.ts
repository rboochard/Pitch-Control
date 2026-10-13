export const UI_TEXT_SIZE_OPTIONS = [
  { id: 'small', label: 'Small', scale: 0.9 },
  { id: 'standard', label: 'Standard', scale: 1 },
  { id: 'large', label: 'Large', scale: 1.15 },
] as const;

export type AppTextSize = (typeof UI_TEXT_SIZE_OPTIONS)[number]['id'];
export const DEFAULT_APP_TEXT_SIZE: AppTextSize = 'standard';

export const BUTTON_SPACING_OPTIONS = [
  { id: 'compact', label: 'Compact', extraVertical: -2, extraHorizontal: -3 },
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
  height?: number;
  width?: number;
}

/** Adjust whitespace without scaling the text or reducing touch targets below 40px. */
export function adjustButtonPadding(
  base: ButtonPadding,
  vertical: number,
  horizontal: number,
): ButtonPadding {
  const clampPadding = (value: number | undefined, delta: number) =>
    Math.max(0, (value ?? 0) + delta);
  return {
    ...(base.minHeight !== undefined
      ? { minHeight: Math.max(Math.min(base.minHeight, 40), base.minHeight + vertical * 2) }
      : {}),
    ...(base.height !== undefined
      ? { height: Math.max(Math.min(base.height, 40), base.height + vertical * 2) }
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
