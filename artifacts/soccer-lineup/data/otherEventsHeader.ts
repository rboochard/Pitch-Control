export type OtherEventsHeaderMode = 'left' | 'center' | 'hidden';

export function normalizeOtherEventsHeaderMode(value: unknown): OtherEventsHeaderMode {
  return value === 'center' || value === 'hidden' ? value : 'left';
}
