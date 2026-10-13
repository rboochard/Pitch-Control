export type EventPlayerView = 'list' | 'formation';

export const EVENT_PLAYER_VIEW_OPTIONS: { id: EventPlayerView; label: string }[] = [
  { id: 'list', label: 'List' },
  { id: 'formation', label: 'Formation' },
];

export function normalizeEventPlayerView(value: unknown): EventPlayerView {
  return value === 'formation' ? 'formation' : 'list';
}
