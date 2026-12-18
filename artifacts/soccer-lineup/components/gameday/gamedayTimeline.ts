import {
  ASSIST_TYPE_OPTIONS,
  FOUL_INFRACTION_OPTIONS,
  GOAL_TYPE_OPTIONS,
  MATCH_ACTION_OPTIONS,
  RESTART_OPTIONS,
  SAVE_STANCE_OPTIONS,
  SAVE_TYPE_OPTIONS,
  TACKLE_TYPE_OPTIONS,
  type GameDayMatch,
  type GoalType,
  type MatchActionType,
} from '@/data/gameday';
import {
  MATCH_EVENT_ICONS,
  actionParticipants,
  cardRecipientText,
} from '@/components/gameday/gamedayHelpers';

export function buildGoalBreakdown(activeMatch: GameDayMatch | null) {
  const scorers = new Map<string, number>();
  const assisters = new Map<string, number>();
  const types = new Map<GoalType, number>();
  for (const goal of activeMatch?.goals ?? []) {
    scorers.set(goal.scorerName, (scorers.get(goal.scorerName) ?? 0) + 1);
    if (goal.assisterName) {
      assisters.set(goal.assisterName, (assisters.get(goal.assisterName) ?? 0) + 1);
    }
    types.set(goal.type, (types.get(goal.type) ?? 0) + 1);
  }
  return {
    scorers: [...scorers.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    assisters: [...assisters.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
    types,
  };
}

export function buildActionCounts(activeMatch: GameDayMatch | null): Record<MatchActionType, number> {
  const counts: Record<MatchActionType, number> = {
    'good-pass': 0,
    shot: 0,
    'good-tackle': 0,
    foul: 0,
    interception: 0,
    'good-save': 0,
    card: 0,
  };
  for (const action of activeMatch?.actions ?? []) counts[action.type] += 1;
  return counts;
}

export function buildEventTimeline(activeMatch: GameDayMatch | null) {
  if (!activeMatch) return [];
  return [
    ...activeMatch.opponentEvents.map((event) => ({
      id: `opponent:${event.id}`,
      type: 'opponent' as const,
      icon: MATCH_EVENT_ICONS[event.type],
      eventId: event.id,
      opponentType: event.type,
      title: `Opponent ${event.type === 'good-save' ? 'save' : event.type === 'good-tackle' ? 'tackle' : event.type}`,
      detail: [
        `${event.minute}′`,
        event.playerName ?? '',
        event.type === 'shot'
          ? event.onTarget === true ? 'On target' : event.onTarget === false ? 'Off target' : 'Target not recorded'
          : '',
        event.type === 'foul'
          ? FOUL_INFRACTION_OPTIONS.find(({ id }) => id === event.infractionType)?.label ?? ''
          : '',
        event.type === 'foul' && event.fouledPlayerName ? `Fouled: ${event.fouledPlayerName}` : '',
        event.type === 'foul'
          ? RESTART_OPTIONS.find(({ id }) => id === event.restartType)?.label ?? ''
          : '',
        event.type === 'foul'
          ? event.restartTakerName ?? (event.restartTakerNumber ? `#${event.restartTakerNumber}` : '')
          : '',
        event.card ? `${event.card === 'yellow' ? 'Yellow' : 'Red'} card` : '',
        event.card && event.cardRecipientType && event.cardRecipientType !== 'player'
          ? `To ${cardRecipientText(event.cardRecipientType)}`
          : event.type === 'card' && event.cardRecipientType === 'player' && !event.playerName
            ? 'Player (unassigned)'
            : '',
        event.type === 'good-tackle' ? TACKLE_TYPE_OPTIONS.find(({ id }) => id === event.tackleType)?.label ?? '' : '',
        event.turnoverLostPlayerName ? `Turnover lost by: ${event.turnoverLostPlayerName}` : '',
        event.type === 'good-save' ? SAVE_TYPE_OPTIONS.find(({ id }) => id === event.saveType)?.label ?? '' : '',
        event.type === 'good-save'
          ? event.saveStances.map((stance) => SAVE_STANCE_OPTIONS.find(({ id }) => id === stance)?.label ?? '').filter(Boolean).join(' · ')
          : '',
        event.notes,
      ].filter(Boolean).join(' · '),
      recordedAt: event.recordedAt,
    })),
    ...activeMatch.goals.map((goal) => ({
      id: `goal:${goal.id}`,
      type: 'goal' as const,
      icon: MATCH_EVENT_ICONS.goal,
      eventId: goal.id,
      title: `${goal.scorerName} scored`,
      detail: [
        GOAL_TYPE_OPTIONS.find((option) => option.id === goal.type)?.label ?? 'Goal',
        goal.assisterName ? `Assist: ${goal.assisterName}` : '',
        goal.assistType
          ? `Assist type: ${ASSIST_TYPE_OPTIONS.find((option) => option.id === goal.assistType)?.label ?? goal.assistType}`
          : '',
        goal.notes,
      ].filter(Boolean).join(' · '),
      recordedAt: goal.recordedAt,
    })),
    ...activeMatch.actions.map((action) => ({
      id: `action:${action.id}`,
      type: 'action' as const,
      icon: MATCH_EVENT_ICONS[action.type],
      eventId: action.id,
      title: MATCH_ACTION_OPTIONS.find((option) => option.id === action.type)?.label ?? 'Event',
      detail: [
        actionParticipants(action),
        action.type === 'shot' ? (action.onTarget === null ? 'Target not recorded' : action.onTarget ? 'On goal' : 'Off target') : '',
        action.type === 'foul'
          ? FOUL_INFRACTION_OPTIONS.find(({ id }) => id === action.infractionType)?.label ?? ''
          : '',
        action.type === 'foul' && action.fouledPlayerName ? `Fouled: ${action.fouledPlayerName}` : '',
        action.type === 'foul'
          ? RESTART_OPTIONS.find(({ id }) => id === action.restartType)?.label ?? ''
          : '',
        action.type === 'foul'
          ? action.restartTakerName ?? (action.restartTakerNumber ? `#${action.restartTakerNumber}` : '')
          : '',
        action.type === 'good-tackle' ? TACKLE_TYPE_OPTIONS.find(({ id }) => id === action.tackleType)?.label ?? '' : '',
        action.card
          ? `${action.card === 'yellow' ? 'Yellow' : 'Red'} card${action.type === 'foul' && action.cardRecipientType && action.cardRecipientType !== 'player'
            ? ` · ${cardRecipientText(action.cardRecipientType)}`
            : ''}`
          : '',
        action.type === 'good-save' ? SAVE_TYPE_OPTIONS.find(({ id }) => id === action.saveType)?.label ?? '' : '',
        action.type === 'good-save'
          ? action.saveStances.map((stance) => SAVE_STANCE_OPTIONS.find(({ id }) => id === stance)?.label ?? '').filter(Boolean).join(' · ')
          : '',
        action.type === 'good-save' && action.spectacular ? 'Spectacular' : '',
        action.notes,
      ].filter(Boolean).join(' · '),
      recordedAt: action.recordedAt,
    })),
  ].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt));
}

export type EventTimelineItem = ReturnType<typeof buildEventTimeline>[number];
