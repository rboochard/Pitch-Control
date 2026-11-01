export type ScoreboardLabelMode = 'home-away' | 'us-them' | 'abbreviation';
export type OurScoreSide = 'left' | 'right';
export type ScoreboardLayout = 'standard' | 'compact' | 'scores-up';
export type ScoreboardQuickStat = 'shots' | 'saves' | 'turnoversLost';

export const SCOREBOARD_LAYOUT_OPTIONS: { id: ScoreboardLayout; label: string }[] = [
  { id: 'scores-up', label: 'Standard' },
  { id: 'standard', label: 'Large' },
  { id: 'compact', label: 'Compact' },
];

export const SCOREBOARD_QUICK_STAT_OPTIONS: { id: ScoreboardQuickStat; label: string }[] = [
  { id: 'shots', label: 'Shots' },
  { id: 'saves', label: 'Saves' },
  { id: 'turnoversLost', label: 'Turnovers lost' },
];

export const SCOREBOARD_LABEL_OPTIONS: { id: ScoreboardLabelMode; label: string }[] = [
  { id: 'home-away', label: 'Home / Away' },
  { id: 'us-them', label: 'Us / Them' },
  { id: 'abbreviation', label: 'Team codes' },
];

export const SCOREBOARD_SIDE_OPTIONS: { id: OurScoreSide; label: string }[] = [
  { id: 'left', label: 'Us left' },
  { id: 'right', label: 'Us right' },
];

export function normalizeScoreboardLabelMode(value: unknown): ScoreboardLabelMode {
  return value === 'us-them' || value === 'abbreviation' ? value : 'home-away';
}

export function normalizeOurScoreSide(value: unknown): OurScoreSide {
  return value === 'left' ? 'left' : 'right';
}

export function normalizeScoreboardLayout(value: unknown): ScoreboardLayout {
  return value === 'compact' || value === 'scores-up' || value === 'standard'
    ? value
    : 'scores-up';
}

export function normalizeScoreboardShowPeriod(value: unknown): boolean {
  return value === true;
}

export function normalizeScoreboardQuickStats(value: unknown): ScoreboardQuickStat[] {
  if (!Array.isArray(value)) return [];
  const allowed = new Set(SCOREBOARD_QUICK_STAT_OPTIONS.map(({ id }) => id));
  return [...new Set(value.filter((item): item is ScoreboardQuickStat =>
    typeof item === 'string' && allowed.has(item as ScoreboardQuickStat),
  ))];
}

export interface ScoreboardSide {
  side: 'us' | 'them';
  label: string;
  score: number;
}

export function getScoreboardSides({
  labelMode,
  ourSide,
  ourAbbreviation,
  opponentAbbreviation,
  ourTeamSide,
  ourScore,
  opponentScore,
}: {
  labelMode: ScoreboardLabelMode;
  ourSide: OurScoreSide;
  ourAbbreviation: string;
  opponentAbbreviation: string;
  ourTeamSide?: 'home' | 'away';
  ourScore: number;
  opponentScore: number;
}): [ScoreboardSide, ScoreboardSide] {
  const ourTeamIsHome = ourTeamSide !== 'away';
  const us: ScoreboardSide = {
    side: 'us',
    label: labelMode === 'abbreviation' && /^[A-Z0-9]{3,4}$/.test(ourAbbreviation)
      ? ourAbbreviation
      : labelMode === 'home-away' ? (ourTeamIsHome ? 'HOME' : 'AWAY') : 'US',
    score: ourScore,
  };
  const them: ScoreboardSide = {
    side: 'them',
    label: labelMode === 'abbreviation' && /^[A-Z0-9]{3,4}$/.test(opponentAbbreviation)
      ? opponentAbbreviation
      : labelMode === 'home-away' ? (ourTeamIsHome ? 'AWAY' : 'HOME') : 'THEM',
    score: opponentScore,
  };

  return ourSide === 'right' ? [them, us] : [us, them];
}
