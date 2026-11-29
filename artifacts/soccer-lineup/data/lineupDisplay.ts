import type { Player } from './squad';

export const FIELD_APPEARANCES = [
  { id: 'theme', label: 'Theme · translucent' },
  { id: 'grass', label: 'Grass' },
  { id: 'slate', label: 'Slate' },
  { id: 'blue', label: 'Blue' },
  { id: 'clay', label: 'Clay' },
] as const;
export type FieldAppearance = typeof FIELD_APPEARANCES[number]['id'];

export function fieldAppearanceColors(
  appearance: FieldAppearance,
  palette: { primary: string; foreground: string; pitch: string; pitchLine: string; pitchText: string },
) {
  if (appearance === 'theme') return {
    pitch: `${palette.primary}18`,
    pitchLine: `${palette.foreground}66`,
    pitchText: palette.foreground,
  };
  const surfaces = { slate: '#263442', blue: '#203f5a', clay: '#593c32' };
  if (appearance !== 'grass') return {
    pitch: surfaces[appearance], pitchLine: '#a9babd', pitchText: '#f6faed',
  };
  return { pitch: palette.pitch, pitchLine: palette.pitchLine, pitchText: palette.pitchText };
}

export interface LineupDisplay {
  firstName: boolean;
  lastName: boolean;
  number: boolean;
  position: boolean;
  markerShape: 'jersey' | 'circle';
  fieldAppearance: FieldAppearance;
  fieldFit: 'width' | 'height';
}
export const DEFAULT_LINEUP_DISPLAY: LineupDisplay = {
  firstName: true, lastName: false, number: false, position: false, markerShape: 'jersey',
  fieldAppearance: 'grass', fieldFit: 'height',
};
export function normalizeLineupDisplay(value: unknown): LineupDisplay {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<LineupDisplay>;
  return {
    firstName: typeof record.firstName === 'boolean' ? record.firstName : DEFAULT_LINEUP_DISPLAY.firstName,
    lastName: typeof record.lastName === 'boolean' ? record.lastName : DEFAULT_LINEUP_DISPLAY.lastName,
    number: typeof record.number === 'boolean' ? record.number : DEFAULT_LINEUP_DISPLAY.number,
    position: typeof record.position === 'boolean' ? record.position : DEFAULT_LINEUP_DISPLAY.position,
    markerShape: record.markerShape === 'circle' ? 'circle' : 'jersey',
    fieldAppearance: FIELD_APPEARANCES.some((option) => option.id === record.fieldAppearance)
      ? record.fieldAppearance! : 'grass',
    fieldFit: record.fieldFit === 'width' ? 'width' : 'height',
  };
}
export function lineupPlayerName(player: Pick<Player, 'firstName' | 'lastName' | 'nickname'>, display: LineupDisplay): string {
  return [
    display.firstName ? player.nickname.trim() || player.firstName.trim() : '',
    display.lastName ? player.lastName.trim() : '',
  ].filter(Boolean).join(' ');
}
