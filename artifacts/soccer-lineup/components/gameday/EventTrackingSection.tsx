import { Feather } from '@expo/vector-icons';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { contentCardPalette } from '@/components/surfacePalette';
import { MATCH_ACTION_OPTIONS, type GameDayMatch, type MatchActionType } from '@/data/gameday';
import { getScoreboardSides } from '@/data/scoreboardDisplay';
import type { OtherEventsHeaderMode } from '@/data/otherEventsHeader';
import type { useColors } from '@/hooks/useColors';
import { MATCH_EVENT_ICONS } from './gamedayHelpers';
import { styles } from './gamedayStyles';

type Colors = ReturnType<typeof useColors>;
type ScoreboardSide = ReturnType<typeof getScoreboardSides>[number];

export function TeamEventGroup({
  team,
  landscape = false,
  colors,
  centerEventTeamLabels,
  onRecordQuickEvent,
}: {
  team: ScoreboardSide;
  landscape?: boolean;
  colors: Colors;
  centerEventTeamLabels: boolean;
  onRecordQuickEvent: (
    side: ScoreboardSide['side'],
    type: 'shot' | 'good-save' | 'goal' | 'good-tackle',
  ) => void;
}) {
  return (
    <View
      style={[
        styles.eventTeamGroup,
        landscape ? styles.eventTeamGroupLandscape : null,
        landscape ? contentCardPalette(colors) : null,
      ]}
      testID={`gameday-event-team-panel-${team.side}`}
    >
      <Text
        style={[
          styles.fieldLabel,
          {
            color: colors.foreground,
            textAlign: landscape || centerEventTeamLabels ? 'center' : 'left',
          },
        ]}
        testID={`gameday-event-team-label-${team.side}`}
      >
        {team.label}
      </Text>
      <View style={[styles.eventQuickGrid, landscape ? styles.eventQuickGridLandscape : null]}>
        {([
          ['shot', 'Shot'],
          ['good-save', 'Save'],
          ['goal', 'Goal'],
          ['good-tackle', 'Tackle'],
        ] as const).map(([type, title]) => (
          <Pressable
            key={`${team.side}-${type}`}
            accessibilityRole="button"
            accessibilityLabel={`${team.label} ${title}`}
            onPress={() => onRecordQuickEvent(team.side, type)}
            style={[
              styles.quickEventButton,
              landscape ? styles.quickEventButtonLandscape : null,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID={`gameday-${team.side}-${type}`}
          >
            <Feather name={MATCH_EVENT_ICONS[type]} size={landscape ? 19 : 17} color={colors.primary} />
            <Text
              style={[
                styles.trackingButtonText,
                landscape ? styles.trackingButtonTextLandscape : null,
                { color: colors.foreground },
              ]}
            >
              {title}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function OtherEventActions({
  landscape = false,
  colors,
  onBeginSharedAction,
  captureEventMoment,
  setActionRecordedAt,
  setActionType,
}: {
  landscape?: boolean;
  colors: Colors;
  onBeginSharedAction: (type: 'shot' | 'foul' | 'interception') => void;
  captureEventMoment: () => { recordedAt: string; minute: number };
  setActionRecordedAt: (at: string | null) => void;
  setActionType: (type: MatchActionType | null) => void;
}) {
  return (
    <View style={[styles.eventActionRow, landscape ? styles.eventActionRowLandscape : null]}>
      {([
        ['good-pass', 'foul', 'interception'],
      ] as const).flatMap((row) => row).map((actionId) => {
        const option = MATCH_ACTION_OPTIONS.find((item) => item.id === actionId)!;
        const buttonLabel = option.id === 'foul' ? 'Foul' : option.label;
        const asksTeam = ['foul', 'interception'].includes(option.id);
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={buttonLabel}
            onPress={() => {
              if (asksTeam) onBeginSharedAction(option.id as 'shot' | 'foul' | 'interception');
              else {
                setActionRecordedAt(captureEventMoment().recordedAt);
                setActionType(option.id);
              }
            }}
            style={[
              styles.trackingButton,
              styles.eventActionButton,
              landscape ? styles.eventActionButtonLandscape : null,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID={`gameday-add-${option.id}`}
          >
            <Feather name={MATCH_EVENT_ICONS[option.id]} size={18} color={colors.primary} />
            <Text style={[styles.trackingButtonText, { color: colors.foreground }]}>{buttonLabel}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function OtherEventsLandscape({
  colors,
  showEventTrackingHeader,
  otherEventsHeaderMode,
  onBeginSharedAction,
  captureEventMoment,
  setActionRecordedAt,
  setActionType,
}: {
  colors: Colors;
  showEventTrackingHeader: boolean;
  otherEventsHeaderMode: OtherEventsHeaderMode;
  onBeginSharedAction: (type: 'shot' | 'foul' | 'interception') => void;
  captureEventMoment: () => { recordedAt: string; minute: number };
  setActionRecordedAt: (at: string | null) => void;
  setActionType: (type: MatchActionType | null) => void;
}) {
  return (
    <View style={[styles.eventTrackingContent, contentCardPalette(colors)]} testID="gameday-event-tracking">
      {showEventTrackingHeader && otherEventsHeaderMode !== 'hidden' ? (
        <Text
          style={[
            styles.fieldLabel,
            {
              color: colors.mutedForeground,
              textAlign: otherEventsHeaderMode === 'center' ? 'center' : 'left',
            },
          ]}
          testID="gameday-other-events-heading"
        >
          Other Events
        </Text>
      ) : null}
      <OtherEventActions
        landscape
        colors={colors}
        onBeginSharedAction={onBeginSharedAction}
        captureEventMoment={captureEventMoment}
        setActionRecordedAt={setActionRecordedAt}
        setActionType={setActionType}
      />
    </View>
  );
}

export function EventTrackingContent({
  activeMatch,
  colors,
  sides,
  showEventTrackingHeader,
  centerEventTeamLabels,
  otherEventsHeaderMode,
  onRecordQuickEvent,
  onBeginSharedAction,
  captureEventMoment,
  setActionRecordedAt,
  setActionType,
}: {
  activeMatch: GameDayMatch | null;
  colors: Colors;
  sides: ScoreboardSide[];
  showEventTrackingHeader: boolean;
  centerEventTeamLabels: boolean;
  otherEventsHeaderMode: OtherEventsHeaderMode;
  onRecordQuickEvent: (
    side: ScoreboardSide['side'],
    type: 'shot' | 'good-save' | 'goal' | 'good-tackle',
  ) => void;
  onBeginSharedAction: (type: 'shot' | 'foul' | 'interception') => void;
  captureEventMoment: () => { recordedAt: string; minute: number };
  setActionRecordedAt: (at: string | null) => void;
  setActionType: (type: MatchActionType | null) => void;
}) {
  if (!activeMatch) return null;
  return (
    <View style={[styles.eventTrackingContent, contentCardPalette(colors)]} testID="gameday-event-tracking">
      {showEventTrackingHeader ? (
        <Text testID="gameday-track-events-heading" style={[styles.cardTitle, { color: colors.foreground }]}>Track Events</Text>
      ) : null}
      <View style={styles.eventTeamsRow}>
        {sides.map((team) => (
          <TeamEventGroup
            key={team.side}
            team={team}
            colors={colors}
            centerEventTeamLabels={centerEventTeamLabels}
            onRecordQuickEvent={onRecordQuickEvent}
          />
        ))}
      </View>
      {showEventTrackingHeader && otherEventsHeaderMode !== 'hidden' ? (
        <Text
          style={[
            styles.fieldLabel,
            {
              color: colors.mutedForeground,
              textAlign: otherEventsHeaderMode === 'center' ? 'center' : 'left',
            },
          ]}
          testID="gameday-other-events-heading"
        >
          Other Events
        </Text>
      ) : null}
      <OtherEventActions
        colors={colors}
        onBeginSharedAction={onBeginSharedAction}
        captureEventMoment={captureEventMoment}
        setActionRecordedAt={setActionRecordedAt}
        setActionType={setActionType}
      />
    </View>
  );
}
