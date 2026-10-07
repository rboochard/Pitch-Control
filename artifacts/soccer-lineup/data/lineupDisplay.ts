import type { Player } from './squad';

export interface LineupDisplay {
  firstName: boolean;
  lastName: boolean;
  number: boolean;
  position: boolean;
  markerShape: 'jersey' | 'circle';
}
export const DEFAULT_LINEUP_DISPLAY: LineupDisplay = {
  firstName: true, lastName: false, number: false, position: false, markerShape: 'jersey',
};
export function normalizeLineupDisplay(value: unknown): LineupDisplay {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<LineupDisplay>;
  return {
    firstName: typeof record.firstName === 'boolean' ? record.firstName : DEFAULT_LINEUP_DISPLAY.firstName,
    lastName: typeof record.lastName === 'boolean' ? record.lastName : DEFAULT_LINEUP_DISPLAY.lastName,
    number: typeof record.number === 'boolean' ? record.number : DEFAULT_LINEUP_DISPLAY.number,
    position: typeof record.position === 'boolean' ? record.position : DEFAULT_LINEUP_DISPLAY.position,
    markerShape: record.markerShape === 'circle' ? 'circle' : 'jersey',
  };
}
export function lineupPlayerName(player: Pick<Player, 'firstName' | 'lastName' | 'nickname'>, display: LineupDisplay): string {
  return [
    display.firstName ? player.nickname.trim() || player.firstName.trim() : '',
    display.lastName ? player.lastName.trim() : '',
  ].filter(Boolean).join(' ');
}
