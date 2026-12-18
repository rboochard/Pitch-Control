import { Alert, Platform } from 'react-native';
import type { EventChoiceOption } from '@/components/EventChoiceMenu';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { formatIsoDate } from '@/data/dateFormat';
import {
  CARD_RECIPIENT_OPTIONS,
  type CardRecipientType,
  type GameDayMatch,
  type MatchActionType,
  type MatchStatus,
} from '@/data/gameday';

export const CARD_RECIPIENT_MENU_OPTIONS: EventChoiceOption[] = [
  { id: 'player', label: 'Player' },
  { id: 'coach', label: 'Coach' },
];

export const MATCH_EVENT_ICONS: Record<MatchActionType | 'goal', (typeof APP_ICON_REGISTRY.matchEvents)[keyof typeof APP_ICON_REGISTRY.matchEvents]> =
  APP_ICON_REGISTRY.matchEvents;

export function displayMatchName(match: GameDayMatch, dateFormat: 'MDY' | 'DMY'): string {
  const opponent = match.opponentName.trim() || 'Opponent TBD';
  return `vs. ${opponent} · ${matchDateLabel(match.date, dateFormat)}`;
}

export function matchDateLabel(date: string, dateFormat: 'MDY' | 'DMY'): string {
  if (!date) return 'Date not set';
  return formatIsoDate(date, dateFormat) || 'Date not set';
}

export function localDateToIso(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

export function parseMatchTime(value: string): Date {
  const parsed = value.trim().match(/^(\d{1,2}):(\d{2})\s*([ap])?\.?m?\.?$/i);
  const date = new Date();
  if (!parsed) return date;
  let hours = Math.max(0, Math.min(23, Number(parsed[1])));
  const minutes = Math.max(0, Math.min(59, Number(parsed[2])));
  if (parsed[3]) {
    const isPm = parsed[3].toLowerCase() === 'p';
    hours = (hours % 12) + (isPm ? 12 : 0);
  }
  date.setHours(hours, minutes, 0, 0);
  return date;
}

export function formatPickerTime(value: Date): string {
  return value.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export function periodEndAction(match: Pick<GameDayMatch, 'status' | 'periodFormat'>): { status: MatchStatus; label: string } | null {
  if (match.periodFormat === 'quarters') {
    const actions: Partial<Record<MatchStatus, { status: MatchStatus; label: string }>> = {
      'first-quarter': { status: 'quarter-break', label: 'End 1st quarter' },
      'second-quarter': { status: 'halftime', label: 'End 2nd quarter' },
      'third-quarter': { status: 'three-quarter-break', label: 'End 3rd quarter' },
      'fourth-quarter': { status: 'ended', label: 'End match' },
    };
    return actions[match.status] ?? null;
  }
  const actions: Partial<Record<MatchStatus, { status: MatchStatus; label: string }>> = {
    'first-half': { status: 'halftime', label: 'End half' },
    'second-half': { status: 'ended', label: 'End match' },
  };
  return actions[match.status] ?? null;
}

export function nextPlayingPeriodStatus(status: MatchStatus, periodFormat: GameDayMatch['periodFormat']): MatchStatus | null {
  if (periodFormat === 'quarters') {
    if (status === 'quarter-break') return 'second-quarter';
    if (status === 'halftime') return 'third-quarter';
    if (status === 'three-quarter-break') return 'fourth-quarter';
  } else if (status === 'halftime') {
    return 'second-half';
  }
  return null;
}

export function matchPeriodChoices(
  periodFormat: GameDayMatch['periodFormat'],
  includePregame = false,
): { status: MatchStatus; label: string }[] {
  const choices: { status: MatchStatus; label: string }[] = periodFormat === 'quarters'
    ? [
        { status: 'first-quarter', label: 'Q1' },
        { status: 'quarter-break', label: 'Q1 Break' },
        { status: 'second-quarter', label: 'Q2' },
        { status: 'halftime', label: 'Half time' },
        { status: 'third-quarter', label: 'Q3' },
        { status: 'three-quarter-break', label: 'Q3 Break' },
        { status: 'fourth-quarter', label: 'Q4' },
        { status: 'ended', label: 'Full time' },
      ]
    : [
        { status: 'first-half', label: '1st Half' },
        { status: 'halftime', label: 'Half time' },
        { status: 'second-half', label: '2nd Half' },
        { status: 'ended', label: 'Full time' },
      ];
  return includePregame ? [{ status: 'scheduled', label: 'Pregame' }, ...choices] : choices;
}

export function matchPeriodOptionLabel(status: MatchStatus, periodFormat: GameDayMatch['periodFormat']): string {
  return matchPeriodChoices(periodFormat).find((option) => option.status === status)?.label ?? 'Not started';
}

export function suggestMatchPeriodForTime(
  elapsedSeconds: number,
  periodFormat: GameDayMatch['periodFormat'],
  halfLengthMinutes: number,
): MatchStatus {
  const halfSeconds = Math.max(1, halfLengthMinutes) * 60;
  if (periodFormat === 'halves') {
    if (elapsedSeconds < halfSeconds) return 'first-half';
    if (elapsedSeconds === halfSeconds) return 'halftime';
    if (elapsedSeconds < halfSeconds * 2) return 'second-half';
    return 'ended';
  }
  const quarterSeconds = Math.max(1, Math.round(halfSeconds / 2));
  if (elapsedSeconds < quarterSeconds) return 'first-quarter';
  if (elapsedSeconds === quarterSeconds) return 'quarter-break';
  if (elapsedSeconds < quarterSeconds * 2) return 'second-quarter';
  if (elapsedSeconds === quarterSeconds * 2) return 'halftime';
  if (elapsedSeconds < quarterSeconds * 3) return 'third-quarter';
  if (elapsedSeconds === quarterSeconds * 3) return 'three-quarter-break';
  if (elapsedSeconds < quarterSeconds * 4) return 'fourth-quarter';
  return 'ended';
}

export function actionParticipants(action: GameDayMatch['actions'][number]): string {
  if (action.type === 'good-pass') {
    return `${action.fromPlayerName ?? 'Unknown passer'} → ${action.toPlayerName ?? 'Unknown receiver'}`;
  }
  if (action.type === 'card' && action.cardRecipientType !== 'player') {
    return CARD_RECIPIENT_OPTIONS.find(({ id }) => id === action.cardRecipientType)?.label ?? 'Card recipient not recorded';
  }
  return action.playerName ?? 'Unknown player';
}

export function cardRecipientText(type: CardRecipientType | null): string {
  return CARD_RECIPIENT_OPTIONS.find(({ id }) => id === type)?.label ?? '';
}

export function confirmAction(title: string, message: string, action: () => void): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${message}`)) action();
  } else {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: action },
    ]);
  }
}
