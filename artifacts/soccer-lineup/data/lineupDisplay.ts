import type { Player } from './squad';

export interface LineupDisplay {
  firstName: boolean;
  lastName: boolean;
  number: boolean;
  position: boolean;
}
export const DEFAULT_LINEUP_DISPLAY: LineupDisplay = {
  firstName: true, lastName: false, number: false, position: false,
};
export function normalizeLineupDisplay(value: unknown): LineupDisplay {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<LineupDisplay>;
  return Object.fromEntries(Object.entries(DEFAULT_LINEUP_DISPLAY).map(([key, fallback]) => [
    key, typeof record[key as keyof LineupDisplay] === 'boolean' ? record[key as keyof LineupDisplay] : fallback,
  ])) as unknown as LineupDisplay;
}
export function lineupPlayerName(player: Pick<Player, 'firstName' | 'lastName' | 'nickname'>, display: LineupDisplay): string {
  return [
    display.firstName ? player.nickname.trim() || player.firstName.trim() : '',
    display.lastName ? player.lastName.trim() : '',
  ].filter(Boolean).join(' ');
}
