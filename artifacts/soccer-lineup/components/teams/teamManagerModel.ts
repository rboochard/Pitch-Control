import { normalizeTeamWarmupPlan, TEAM_WARMUP_CATEGORIES, type TeamRecord } from '@/data/organizations';
import type { FootFitPreference, FootFitRole, FieldSide } from '@/data/footFitPreferences';

export const TEAM_HELP = {
  rosters: {
    title: 'Teams and season rosters',
    text: 'Each season roster keeps its own players, lineups, tactics, and match history. Changes save automatically.',
  },
  age: {
    title: 'Age Group',
    text: 'Choose the age profile used for position fit and formation suggestions. It applies only to this season roster.',
  },
  ratings: {
    title: 'Player ratings',
    text: 'Turning ratings off disables rating entry, roster scores, player-fit suggestions, formation rankings, and rating-based auto-fill for this team.',
  },
  autoFill: {
    title: 'Position fit preferences',
    text: 'Choose whether each wide role favors a player’s same-side foot, opposite foot, or neither. This changes fit rankings and auto-fill only; it does not change a player’s listed positions or field location.',
  },
  kit: {
    title: 'Team jersey colors',
    text: 'Set this team’s field-kit colors and its separate goalkeeper color. Custom colors are saved with the team and included in backups.',
  },
} as const;

export const FOOT_FIT_GROUPS: { id: FootFitRole; label: string }[] = [
  { id: 'backs', label: 'Fullbacks & Wing-backs' },
  { id: 'wideMidfielders', label: 'Wide Midfielders' },
  { id: 'wingers', label: 'Wingers' },
];
export const FOOT_FIT_SIDES: { id: FieldSide; label: string }[] = [
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];
export const FOOT_FIT_OPTIONS: { id: FootFitPreference; label: string; accessibilityLabel: string }[] = [
  { id: 'same-side', label: 'Same-side', accessibilityLabel: 'Same-side foot' },
  { id: 'opposite-side', label: 'Opposite', accessibilityLabel: 'Opposite-side foot' },
  { id: 'neutral', label: 'No pref.', accessibilityLabel: 'No foot preference' },
];
export type TeamSettingsSection = 'kits' | 'venue' | 'match' | 'players' | 'warmups';
export type TeamDetailSection = 'kits';
export type TeamEntityMenu = 'club' | 'team' | 'season';

export function warmupPlanSummary(team: TeamRecord | undefined): string {
  const plan = normalizeTeamWarmupPlan(team?.warmupPlan);
  const count = TEAM_WARMUP_CATEGORIES.reduce((total, category) => total + plan[category.id].length, 0);
  return count ? `${count} warm-up ${count === 1 ? 'activity' : 'activities'}` : 'No defaults saved';
}
