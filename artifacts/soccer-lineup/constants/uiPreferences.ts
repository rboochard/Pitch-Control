export const UI_TEXT_SIZE_OPTIONS = [
  { id: 'small', label: 'Small', scale: 0.9 },
  { id: 'standard', label: 'Standard', scale: 1 },
  { id: 'large', label: 'Large', scale: 1.15 },
] as const;

export type AppTextSize = (typeof UI_TEXT_SIZE_OPTIONS)[number]['id'];
export const DEFAULT_APP_TEXT_SIZE: AppTextSize = 'standard';

export const BUTTON_SPACING_OPTIONS = [
  { id: 'compact', label: 'Compact', extraVertical: 0, extraHorizontal: 0 },
  { id: 'standard', label: 'Standard', extraVertical: 3, extraHorizontal: 2 },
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
