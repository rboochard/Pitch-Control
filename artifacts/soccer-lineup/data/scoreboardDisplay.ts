export type ScoreboardLabelMode = 'home-away' | 'us-them' | 'abbreviation';
export type OurScoreSide = 'left' | 'right';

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
  ourScore,
  opponentScore,
}: {
  labelMode: ScoreboardLabelMode;
  ourSide: OurScoreSide;
  ourAbbreviation: string;
  opponentAbbreviation: string;
  ourScore: number;
  opponentScore: number;
}): [ScoreboardSide, ScoreboardSide] {
  const us: ScoreboardSide = {
    side: 'us',
    label: labelMode === 'abbreviation' && /^[A-Z0-9]{3,4}$/.test(ourAbbreviation)
      ? ourAbbreviation
      : 'US',
    score: ourScore,
  };
  const them: ScoreboardSide = {
    side: 'them',
    label: labelMode === 'abbreviation' && /^[A-Z0-9]{3,4}$/.test(opponentAbbreviation)
      ? opponentAbbreviation
      : 'THEM',
    score: opponentScore,
  };

  if (labelMode === 'home-away') {
    return [
      { ...us, label: 'HOME' },
      { ...them, label: 'AWAY' },
    ];
  }

  return ourSide === 'right' ? [them, us] : [us, them];
}
