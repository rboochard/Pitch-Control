import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { GoalEntryModal } from '@/components/GoalEntryModal';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { MatchActionModal } from '@/components/MatchActionModal';
import { MatchSubstitutionPlanner } from '@/components/MatchSubstitutionPlanner';
import { MatchSubstitutionModal } from '@/components/MatchSubstitutionModal';
import { MatchCaptainPicker } from '@/components/MatchCaptainPicker';
import { EventTrackingContent, OtherEventsLandscape, TeamEventGroup } from '@/components/gameday/EventTrackingSection';
import { ClockEditModal } from '@/components/gameday/ClockEditModal';
import { MatchManagerModal } from '@/components/gameday/MatchManagerModal';
import { OpponentEventModal } from '@/components/gameday/OpponentEventModal';
import { PreMatchReadiness } from '@/components/gameday/PreMatchReadiness';
import { ClockPauseModal, ShotOutcomeModal, ShotPromptModal } from '@/components/gameday/ShotModals';
import { StartingLineupPickerModal } from '@/components/gameday/StartingLineupPickerModal';
import { TeamChoiceModal } from '@/components/gameday/TeamChoiceModal';
import { WatchSyncIssuesPanel, WatchSyncReviewPanel } from '@/components/gameday/WatchSyncPanels';
import {
  displayMatchName,
  nextPlayingPeriodStatus,
  periodEndAction,
  suggestMatchPeriodForTime,
} from '@/components/gameday/gamedayHelpers';
import { styles } from '@/components/gameday/gamedayStyles';
import { GamedayLineupContent } from '@/components/gameday/GamedayLineupContent';
import { GamedayScoreboard } from '@/components/gameday/GamedayScoreboard';
import { useGamedayEventActions } from '@/components/gameday/useGamedayEventActions';
import { createGamedayMatchManagement } from '@/components/gameday/gamedayMatchManagement';
import {
  buildActionCounts,
  buildEventTimeline,
  buildGoalBreakdown,
} from '@/components/gameday/gamedayTimeline';
import { OpponentManagerModal } from '@/components/OpponentManagerModal';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import {
  selectableCardPalette,
  submenuChoicePalette,
} from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { getMatchLineupHistory } from '@/data/matchLineups';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { ScreenContextRow, ScreenHeader, ScreenHeaderActionButton, ScreenHeaderContextGroup, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { PortraitMenuRow } from '@/components/PortraitMenuRow';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { InsetDivider } from '@/components/InsetDivider';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import {
  formatSeasonRosterPath,
  generateTeamAbbreviation,
} from '@/data/organizations';
import {
  getScoreboardSides,
  SCOREBOARD_LAYOUT_OPTIONS,
  SCOREBOARD_LABEL_OPTIONS,
  SCOREBOARD_QUICK_STAT_OPTIONS,
  SCOREBOARD_SIDE_OPTIONS,
} from '@/data/scoreboardDisplay';
import { getKitForChoice } from '@/data/kit';
import { FORMATIONS } from '@/data/squad';
import { getMatchTeamStats } from '@/data/playerStats';
import { usePerformanceScreenCommit } from '@/data/performanceDiagnostics';
import {
  getAvailableMatchPlayers,
  getMatchElapsedSeconds,
  getMatchOnField,
  getMatchStartingLineup,
  getDefaultHalfLengthMinutes,
  isMatchClockPeriod,
  CLOCK_PAUSE_REASONS,
  GOAL_TYPE_OPTIONS,
  MATCH_ACTION_OPTIONS,
  type MatchStatus,
} from '@/data/gameday';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquadSelection } from '@/store/SquadContext';
import { formatDateTime, formatIsoDate } from '@/data/dateFormat';
import { getScreenContentBottomPadding, isWideWorkspace, MAX_SCREEN_CONTENT_WIDTH } from '@/constants/responsive';
import { VIRTUALIZED_LIST_PROPS } from '@/constants/listVirtualization';

export default function GameDayScreen() {
  usePerformanceScreenCommit('Game Day');
  const colors = useColors();
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const wideWorkspace = isWideWorkspace(viewportWidth, viewportHeight);
  const landscapeMatchWorkspace = wideWorkspace && viewportWidth > viewportHeight;
  // On a landscape screen wide enough for both side panels, keep a roomier
  // score column, so the clock stays readable when the menu takes its width.
  const landscapeClockRoom = landscapeMatchWorkspace && viewportWidth >= 890;
  const compactCardStyle = useCompactCardStyle();
  const insets = useSafeAreaInsets();
  const {
    players,
    assignments,
    formation,
    savedLineups,
    customFormations,
    ready,
    savedTeams,
    activeTeamId,
    clubs,
    teams,
    seasons,
    opponents,
    matches,
    activeMatchId,
    kit,
    lineupDisplay,
    keeperAtTop,
    eventPlayerView,
    dateFormat,
    scoreboardLabelMode,
    ourScoreSide,
    scoreboardLayout,
    scoreboardShowPeriod,
    scoreboardQuickStats,
    showMinuteSubstitutionPlanning,
    wearableSyncIssues,
    wearableSyncReviewRequired,
    wearableSyncReviewItems,
    approveWearableSyncReview,
    discardWearableSyncReview,
    showEventTrackingHeader,
    centerEventTeamLabels,
    otherEventsHeaderMode,
    clubRestartRules,
    setScoreboardLabelMode,
    setOurScoreSide,
    setScoreboardLayout,
    setScoreboardShowPeriod,
    setScoreboardQuickStats,
    setShowMinuteSubstitutionPlanning,
    setShowEventTrackingHeader,
    setCenterEventTeamLabels,
    setOtherEventsHeaderMode,
    createMatch,
    selectMatch,
    updateMatch,
    setMatchStatus,
    startMatch,
    stopMatchClock,
    resumeMatchClock,
    setMatchClockTimeAndPeriod,
    recordSubstitutions,
    addMatchLineupPlan,
    addMatchSubstitutionPlan,
    queueMatchLineupEditBatch,
    removeMatchSubstitutionPlan,
    applyMatchSubstitutionPlan,
    removeMatchLineupEditBatch,
    applyMatchLineupEditBatch,
    recordOpponentEvent,
    updateOpponentShotTarget,
    deleteOpponentEvent,
    deleteMatch,
    addGoal,
    deleteGoal,
    addMatchAction,
    deleteMatchAction,
  } = useSquadSelection([
    'players',
    'assignments',
    'formation',
    'savedLineups',
    'customFormations',
    'ready',
    'savedTeams',
    'activeTeamId',
    'clubs',
    'teams',
    'seasons',
    'opponents',
    'matches',
    'activeMatchId',
    'kit',
    'lineupDisplay',
    'keeperAtTop',
    'eventPlayerView',
    'dateFormat',
    'scoreboardLabelMode',
    'ourScoreSide',
    'scoreboardLayout',
    'scoreboardShowPeriod',
    'scoreboardQuickStats',
    'showMinuteSubstitutionPlanning',
    'wearableSyncIssues',
    'wearableSyncReviewRequired',
    'wearableSyncReviewItems',
    'approveWearableSyncReview',
    'discardWearableSyncReview',
    'showEventTrackingHeader',
    'centerEventTeamLabels',
    'otherEventsHeaderMode',
    'clubRestartRules',
    'setScoreboardLabelMode',
    'setOurScoreSide',
    'setScoreboardLayout',
    'setScoreboardShowPeriod',
    'setScoreboardQuickStats',
    'setShowMinuteSubstitutionPlanning',
    'setShowEventTrackingHeader',
    'setCenterEventTeamLabels',
    'setOtherEventsHeaderMode',
    'createMatch',
    'selectMatch',
    'updateMatch',
    'setMatchStatus',
    'startMatch',
    'stopMatchClock',
    'resumeMatchClock',
    'setMatchClockTimeAndPeriod',
    'recordSubstitutions',
    'addMatchLineupPlan',
    'addMatchSubstitutionPlan',
    'queueMatchLineupEditBatch',
    'removeMatchSubstitutionPlan',
    'applyMatchSubstitutionPlan',
    'removeMatchLineupEditBatch',
    'applyMatchLineupEditBatch',
    'recordOpponentEvent',
    'updateOpponentShotTarget',
    'deleteOpponentEvent',
    'deleteMatch',
    'addGoal',
    'deleteGoal',
    'addMatchAction',
    'deleteMatchAction',
  ] as const);
  const scrollRef = useRef<ScrollView>(null);
  const [clockPauseModalVisible, setClockPauseModalVisible] = useState(false);
  const [clockEditModalVisible, setClockEditModalVisible] = useState(false);
  const [clockMinutesDraft, setClockMinutesDraft] = useState('0');
  const [clockSecondsDraft, setClockSecondsDraft] = useState('00');
  const [clockPeriodDraft, setClockPeriodDraft] = useState<MatchStatus>('scheduled');
  const [opponentPlayerDraft, setOpponentPlayerDraft] = useState('');
  const [opponentDetailsExpanded, setOpponentDetailsExpanded] = useState(false);
  const [opponentManagerVisible, setOpponentManagerVisible] = useState(false);
  const [manageMatchVisible, setManageMatchVisible] = useState(false);
  const [isAddingMatch, setIsAddingMatch] = useState(false);
  const [matchDetailsExpanded, setMatchDetailsExpanded] = useState(true);
  const [activeMatchMenu, setActiveMatchMenu] = useState<'lineup' | 'events' | 'display' | null>(null);
  const [lastSelectedMatchMenu, setLastSelectedMatchMenu] = useState<'lineup' | 'events' | 'display' | null>(null);
  const [openDisplayCategories, setOpenDisplayCategories] = useState<Set<'scoreboard' | 'trackEvents' | 'substitutions'>>(
    () => new Set(),
  );
  const [lineupInfoMode, setLineupInfoMode] = useState<'history' | 'minutes'>('history');
  const [watchSyncExpanded, setWatchSyncExpanded] = useState(true);
  const [allWatchSyncIssuesVisible, setAllWatchSyncIssuesVisible] = useState(false);
  const [allWatchSyncReviewVisible, setAllWatchSyncReviewVisible] = useState(false);
  const [selectedWatchSyncReviewIds, setSelectedWatchSyncReviewIds] = useState<string[]>([]);
  const [matchStatsExpanded, setMatchStatsExpanded] = useState(false);
  const [dateDraft, setDateDraft] = useState('');
  const [dateInputIssue, setDateInputIssue] = useState(false);
  const [lineupIssue, setLineupIssue] = useState<string | null>(null);
  const [planOpenRequest, setPlanOpenRequest] = useState(0);
  const [startingLineupPickerVisible, setStartingLineupPickerVisible] = useState(false);
  const [substitutionModalVisible, setSubstitutionModalVisible] = useState(false);
  const [substitutionModalInitialMode, setSubstitutionModalInitialMode] = useState<'current' | 'saved'>('current');
  const [captainPickerVisible, setCaptainPickerVisible] = useState(false);
  const [captainDraftIds, setCaptainDraftIds] = useState<string[]>([]);
  useEffect(() => {
    if (activeMatchMenu !== 'display') setOpenDisplayCategories(new Set());
  }, [activeMatchMenu]);
  useEffect(() => {
    if (activeMatchMenu) setLastSelectedMatchMenu(activeMatchMenu);
  }, [activeMatchMenu]);
  const toggleDisplayCategory = (category: 'scoreboard' | 'trackEvents' | 'substitutions') => {
    setOpenDisplayCategories((current) => {
      const next = new Set(current);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeSquad = teams.find((team) => team.id === activeRoster?.teamId);
  const activeTeamName = activeRoster
    ? formatSeasonRosterPath(activeRoster, clubs, teams, seasons)
    : 'Current roster';
  const activeMatch = matches.find((match) => match.id === activeMatchId) ?? null;
  const displayKit = getKitForChoice(kit, activeMatch?.kitChoice ?? 'home');
  const matchLineupFormation = activeMatch
    ? [...FORMATIONS, ...customFormations].find((item) => item.id === activeMatch.lineupFormationId)
      ?? [...FORMATIONS, ...customFormations].find((item) => item.id === activeMatch.startingFormationId)
      ?? formation
    : formation;
  const matchLineupSlots = matchLineupFormation.rows.flatMap((row) => row.slots);
  useEffect(() => {
    setDateDraft(activeMatch ? formatIsoDate(activeMatch.date, dateFormat) : '');
    setDateInputIssue(false);
    setMatchDetailsExpanded(!activeMatch?.opponentName.trim());
    setLineupIssue(null);
    setPlanOpenRequest(0);
    setStartingLineupPickerVisible(false);
  }, [activeMatch?.id, dateFormat]);
  const eligiblePlayers = activeMatch
    ? getAvailableMatchPlayers(players, activeMatch.absentPlayerIds)
    : players;
  const savedStartingPlan = activeMatch?.lineupPlans?.find((plan) => plan.timing === 'start');
  const savedMatchAssignments = activeMatch?.starterAssignments;
  const hasSavedMatchAssignments = Object.values(savedMatchAssignments ?? {}).some(Boolean);
  const hasStartingLineupSelection = !!savedStartingPlan || hasSavedMatchAssignments;
  const selectedStarterIds = savedStartingPlan
    ? savedStartingPlan.players.map((player) => player.playerId)
    : Object.values(savedMatchAssignments ?? {}).filter(Boolean);
  const startingLineupHasUnavailablePlayer = !!activeMatch && selectedStarterIds.some((id) =>
    activeMatch.absentPlayerIds.includes(id) || !players.some((player) => player.id === id));
  const matchStarterAssignments = hasSavedMatchAssignments
    ? savedMatchAssignments!
    : Object.fromEntries(
        matchLineupSlots.flatMap((slot) => {
          const plannedPlayer = savedStartingPlan?.players.find((entry) => entry.slotId === slot.id)?.playerId;
          const playerId = plannedPlayer ?? assignments[slot.id];
          return playerId ? [[slot.id, playerId]] : [];
        }),
      );
  const startingLineupPreview = activeMatch
    ? getMatchStartingLineup(matchLineupSlots, matchStarterAssignments, players, activeMatch.absentPlayerIds)
    : [];
  const lineupIsReady = hasStartingLineupSelection &&
    startingLineupPreview.length > 0 &&
    !startingLineupHasUnavailablePlayer;
  const lineupNeedsSetup = activeMatch?.status === 'scheduled' && !lineupIsReady;
  const goalMatchOnField = activeMatch
    ? getMatchOnField(activeMatch).filter((starter) => eligiblePlayers.some((player) => player.id === starter.playerId))
    : [];
  const goalMatchFormationId = activeMatch
    ? getMatchLineupHistory(activeMatch).at(-1)?.formationId ?? null
    : null;
  const foulPickerFormation = eventPlayerView === 'formation' && goalMatchFormationId
    ? FORMATIONS.find((candidate) => candidate.id === goalMatchFormationId) ?? null
    : null;
  const foulPickerOnField = goalMatchOnField.filter((starter) =>
    eligiblePlayers.some((player) => player.id === starter.playerId));
  const homeScore = activeMatch?.goals.length ?? 0;
  const awayScore = activeMatch?.opponentEvents.filter((event) => event.type === 'goal').length ?? 0;
  const scoreboardSides = getScoreboardSides({
    labelMode: scoreboardLabelMode,
    ourSide: ourScoreSide,
    ourAbbreviation: activeSquad?.abbreviation || generateTeamAbbreviation(activeSquad?.name ?? ''),
    opponentAbbreviation: activeMatch?.opponentAbbreviation ?? '',
    ourTeamSide: activeMatch?.teamSide ?? 'home',
    ourScore: homeScore,
    opponentScore: awayScore,
  });
  const matchTeamStats = activeMatch ? getMatchTeamStats(activeMatch) : null;
  const periodAction = activeMatch ? periodEndAction(activeMatch) : null;
  const teamHalfLengthMinutes = activeSquad?.halfLengthMinutes ?? getDefaultHalfLengthMinutes(activeRoster?.ageGroup);
  const clockDraftSeconds = Math.max(0, Number(clockMinutesDraft) || 0) * 60 +
    Math.max(0, Math.min(59, Number(clockSecondsDraft) || 0));
  const suggestedClockPeriod = activeMatch && activeMatch.status !== 'scheduled'
    ? suggestMatchPeriodForTime(clockDraftSeconds, activeMatch.periodFormat, teamHalfLengthMinutes)
    : null;
  const nextPeriodStatus = activeMatch
    ? nextPlayingPeriodStatus(activeMatch.status, activeMatch.periodFormat)
    : null;
  const clockStateLabel = activeMatch?.clockPauseReason
    ? `CLOCK STOPPED · ${CLOCK_PAUSE_REASONS.find(({ id }) => id === activeMatch.clockPauseReason)?.label.toUpperCase() ?? 'OTHER'}`
    : activeMatch?.status === 'scheduled' ? 'NOT STARTED'
      : activeMatch?.status === 'ended' ? 'FINAL'
        : activeMatch?.status === 'halftime' ? 'HALF TIME'
          : activeMatch?.status === 'quarter-break' || activeMatch?.status === 'three-quarter-break' ? 'PERIOD BREAK'
        : activeMatch && isMatchClockPeriod(activeMatch.status) && activeMatch.clockStartedAt ? 'LIVE' : 'CLOCK STOPPED';
  const clockIsRunning = !!activeMatch?.clockStartedAt;
  const clockStateEmphasized = !!activeMatch?.clockPauseReason ||
    !!(activeMatch && isMatchClockPeriod(activeMatch.status) && !activeMatch.clockStartedAt);
  const clockStateIcon = clockIsRunning ? 'radio'
    : activeMatch?.status === 'ended' ? 'check'
      : activeMatch?.status === 'scheduled' ? 'clock' : 'pause';
  const onField = useMemo(() => activeMatch ? getMatchOnField(activeMatch) : [], [
    activeMatch?.startingLineup,
    activeMatch?.substitutions,
    activeMatch?.lineupChanges,
  ]);
  const currentGoalkeeperId = onField.find((entry) => entry.positionCode === 'GK')?.playerId ?? null;
  const {
    pendingOpponentSaveRef,
    goalModalVisible,
    setGoalModalVisible,
    goalRecordedAt,
    setGoalRecordedAt,
    goalScorerDefaultId,
    setGoalScorerDefaultId,
    setLastShotPlayerId,
    teamChoiceVisible,
    setTeamChoiceVisible,
    pendingSharedAction,
    setPendingSharedAction,
    opponentActionVisible,
    opponentShotPairedToSave,
    ourShotPairedToSave,
    setOurShotPairedToSave,
    ourSavePairedToShot,
    setOurSavePairedToShot,
    opponentActionPlayer,
    setOpponentActionPlayer,
    turnoverLostPlayerId,
    setTurnoverLostPlayerId,
    opponentInfraction,
    setOpponentInfraction,
    expandedOpponentChoiceId,
    setExpandedOpponentChoiceId,
    foulPlayerBenchExpanded,
    setFoulPlayerBenchExpanded,
    opponentInfractionNotes,
    setOpponentInfractionNotes,
    opponentCard,
    setOpponentCard,
    opponentCardRecipientType,
    setOpponentCardRecipientType,
    expandedOpponentCardRecipient,
    setExpandedOpponentCardRecipient,
    opponentSaveType,
    setOpponentSaveType,
    opponentSaveStances,
    setOpponentSaveStances,
    opponentTackleType,
    setOpponentTackleType,
    opponentActionNotes,
    setOpponentActionNotes,
    opponentNotesExpanded,
    setOpponentNotesExpanded,
    opponentShotTarget,
    setOpponentShotTarget,
    foulVictimPlayerId,
    setFoulVictimPlayerId,
    foulRestartType,
    setFoulRestartType,
    foulRestartTakerId,
    setFoulRestartTakerId,
    foulRestartTakerNumber,
    setFoulRestartTakerNumber,
    opponentActionScrollRef,
    actionRecordedAt,
    setActionRecordedAt,
    actionInitialPlayerId,
    actionRecordedMinute,
    setActionRecordedMinute,
    pendingShot,
    setPendingShot,
    pendingTeamShot,
    setPendingTeamShot,
    shotGoalSavedRef,
    shotResolutionSide,
    setShotResolutionSide,
    shotPromptVisible,
    setShotPromptVisible,
    actionType,
    setActionType,
    captureEventMoment,
    beginSharedAction,
    beginOpponentQuickAction,
    beginOurQuickAction,
    beginOurGoal,
    savePendingShotOnly,
    chooseSharedActionTeam,
    saveOpponentAction,
    closeOpponentAction,
    opponentProgressSteps,
    opponentProgressIndex,
    opponentActionY,
    summaryCardRecipientLabel,
    showOpponentCoachChoices,
    chooseOpponentCardRecipientOption,
    chooseOpponentStaffRecipient,
    opponentEventSummary,
    opponentFormComplete,
    opponentAddDisabled,
  } = useGamedayEventActions({
    activeMatch,
    eligiblePlayers,
    goalMatchOnField,
    currentGoalkeeperId,
    recordOpponentEvent,
    stopMatchClock,
    addMatchAction,
  });
  const matchParticipants = useMemo(() => {
    if (!activeMatch) return [] as { id: string; name: string }[];
    const names = new Map<string, string>();
    for (const starter of activeMatch.startingLineup) names.set(starter.playerId, starter.playerName);
    for (const sub of activeMatch.substitutions) names.set(sub.playerOnId, sub.playerOnName);
    for (const change of activeMatch.lineupChanges ?? []) {
      for (const entry of change.players) names.set(entry.playerId, entry.playerName);
    }
    return [...names].map(([id, name]) => ({ id, name }));
  }, [activeMatch?.startingLineup, activeMatch?.substitutions, activeMatch?.lineupChanges]);
  const selectedCaptainIds = activeMatch?.captainPlayerIds ?? [];
  const captainCandidateIds = new Set(eligiblePlayers.map(({ id }) => id));
  const staleCaptainIds = selectedCaptainIds.filter((id) => !captainCandidateIds.has(id));
  const captainFieldPlayers = activeMatch?.status === 'scheduled'
    ? hasStartingLineupSelection ? startingLineupPreview : []
    : onField;
  const captainAvailablePlayers = activeMatch?.status === 'scheduled' && !hasStartingLineupSelection
    ? []
    : eligiblePlayers;
  const captainNameForId = (id: string) =>
    matchParticipants.find((player) => player.id === id)?.name ||
    (() => {
      const player = players.find((candidate) => candidate.id === id);
      return player?.nickname || [player?.firstName, player?.lastName].filter(Boolean).join(' ') || 'Unavailable player';
    })();
  const captainSummary = selectedCaptainIds.map(captainNameForId).join(' · ');
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = getScreenContentBottomPadding(Platform.OS === 'web', insets.bottom);
  const matchSheetMaxHeight = Math.max(
    0,
    Math.min(
      viewportHeight * 0.9,
      viewportHeight - insets.top - insets.bottom - 24,
    ),
  );
  // Reserve the sheet border/padding, title row, and gap above its scroll area.
  const matchDetailsScrollMaxHeight = Math.max(0, matchSheetMaxHeight - 70);
  const formationOptions = FORMATIONS.filter((formation) => !formation.legacy);
  const goalBreakdown = useMemo(() => buildGoalBreakdown(activeMatch), [activeMatch?.goals]);
  const actionCounts = useMemo(() => buildActionCounts(activeMatch), [activeMatch?.actions]);
  const eventTimeline = useMemo(() => buildEventTimeline(activeMatch), [
    activeMatch?.actions, activeMatch?.goals, activeMatch?.opponentEvents,
  ]);
  const ourEventCount = (activeMatch?.goals.length ?? 0) + (activeMatch?.actions.length ?? 0);
  const opponentEventCount = activeMatch?.opponentEvents.length ?? 0;
  const undoRecentEvent = (event: (typeof eventTimeline)[number]) => {
    if (!activeMatch) return;
    if (event.type === 'opponent') deleteOpponentEvent(activeMatch.id, event.eventId);
    else if (event.type === 'goal') deleteGoal(activeMatch.id, event.eventId);
    else deleteMatchAction(activeMatch.id, event.eventId);
  };
  const eventLogSection = activeMatch ? (
    <View style={styles.eventLogInline} testID="gameday-event-log">
      <View style={styles.eventLogHeading}>
        <View style={styles.flex}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Event Log · {eventTimeline.length}</Text>
          <View style={styles.eventCountRow}>
            <Text style={[styles.eventCountLabel, { color: colors.primary }]}>{activeTeamName}: {ourEventCount}</Text>
            <Text style={[styles.eventCountLabel, { color: colors.mutedForeground }]}>
              {activeMatch.opponentName.trim() || 'Opponent'}: {opponentEventCount}
            </Text>
          </View>
        </View>
      </View>
      <FlatList
        {...VIRTUALIZED_LIST_PROPS}
        style={styles.eventList}
        contentContainerStyle={styles.eventListContent}
        data={eventTimeline}
        keyExtractor={(event) => event.id}
        renderItem={({ item: event }) => (
            <View style={[styles.goalRow, { borderColor: colors.border }]} testID={`gameday-event-${event.id}`}>
              <View style={[styles.goalNumber, { backgroundColor: colors.secondary }]}>
                <Feather
                  name={event.icon}
                  size={15}
                  color={colors.primary}
                />
              </View>
              <View style={styles.flex}>
                <Text style={[styles.goalScorer, { color: colors.foreground }]}>{event.title}</Text>
                <Text style={[styles.body, { color: colors.mutedForeground }]}>{event.detail}</Text>
                <Text style={[styles.eventMeta, { color: colors.mutedForeground }]}>{formatDateTime(event.recordedAt, dateFormat)}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Delete ${event.title}`}
                onPress={() => {
                  if (event.type === 'opponent') removeOpponentEvent(event.eventId, event.opponentType);
                  else if (event.type === 'goal') removeGoal(event.eventId, event.title.replace(/ scored$/, ''));
                  else removeMatchAction(event.eventId, event.title);
                }}
                hitSlop={8}
                style={styles.goalDelete}
                testID={`gameday-delete-event-${event.id}`}
              >
                <Feather name="trash-2" size={16} color={colors.mutedForeground} />
              </Pressable>
            </View>
        )}
        ListEmptyComponent={
          <Text style={[styles.body, { color: colors.mutedForeground }]}>No events yet.</Text>
        }
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        testID="gameday-event-log-list"
      />
    </View>
  ) : null;
  const recentEventSection = activeMatch && eventTimeline.length ? (
    <View style={[styles.recentEventCard, contentCardPalette(colors)]} testID="gameday-recent-events">
      <View style={styles.recentEventHeading}>
        <Feather name="activity" size={16} color={colors.primary} />
        <Text style={[styles.recentEventTitle, { color: colors.foreground }]}>Recent events</Text>
        <Text style={[styles.recentEventCount, { color: colors.mutedForeground }]}>
          {Math.min(eventTimeline.length, 3)}
        </Text>
      </View>
      <View style={styles.recentEventList}>
        {eventTimeline.slice(0, 3).map((event) => (
          <View
            key={event.id}
            style={[styles.recentEventRow, { borderColor: colors.border }]}
            testID={`gameday-recent-item-${event.id}`}
          >
            <View style={[styles.recentEventIcon, { backgroundColor: colors.secondary }]}>
              <Feather name={event.icon} size={14} color={colors.primary} />
            </View>
            <View style={styles.recentEventCopy}>
              <Text
                numberOfLines={1}
                style={[styles.recentEventName, { color: colors.foreground }]}
              >
                {event.title}
              </Text>
              {event.detail ? (
                <Text
                  numberOfLines={1}
                  style={[styles.recentEventDetail, { color: colors.mutedForeground }]}
                >
                  {event.detail}
                </Text>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Undo ${event.title}`}
              onPress={() => undoRecentEvent(event)}
              hitSlop={6}
              style={styles.recentEventUndo}
              testID={`gameday-recent-undo-${event.type}:${event.eventId}`}
            >
              <Feather name="rotate-ccw" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  ) : null;

  const {
    addNewMatch,
    updateCurrentMatch,
    openCaptainPicker,
    saveCaptainAssignments,
    chooseMatchSide,
    selectOpponent,
    updateSavedOpponent,
    openMatchMap,
    openLineupForMatch,
    chooseStartingLineup,
    focusRequiredMatchLineup,
    addOpponentPlayer,
    removeOpponentPlayer,
    removeGoal,
    removeMatchAction,
    removeOpponentEvent,
    removeCurrentMatch,
    startOrResumeMatchClock,
    pauseMatchClock,
    openClockEditor,
  } = createGamedayMatchManagement({
    activeMatch,
    activeSquad,
    kit,
    opponents,
    players,
    lineupNeedsSetup,
    nextPeriodStatus,
    teamHalfLengthMinutes,
    clockIsRunning,
    selectedCaptainIds,
    captainDraftIds,
    opponentPlayerDraft,
    scrollRef,
    setMatchDetailsExpanded,
    setIsAddingMatch,
    setManageMatchVisible,
    setCaptainDraftIds,
    setCaptainPickerVisible,
    setOpponentPlayerDraft,
    setLineupIssue,
    setStartingLineupPickerVisible,
    setActiveMatchMenu,
    setClockPauseModalVisible,
    setClockMinutesDraft,
    setClockSecondsDraft,
    setClockPeriodDraft,
    setClockEditModalVisible,
    createMatch,
    selectMatch,
    updateMatch,
    addMatchLineupPlan,
    deleteGoal,
    deleteMatchAction,
    deleteOpponentEvent,
    deleteMatch,
    startMatch,
    setMatchStatus,
    resumeMatchClock,
    stopMatchClock,
  });
  const clockCanStart = !!activeMatch && !clockIsRunning && (
    activeMatch.status === 'scheduled' ||
    isMatchClockPeriod(activeMatch.status) ||
    nextPeriodStatus !== null
  );
  const clockCanRespond = clockIsRunning || clockCanStart;
  const renderScoreboard = (landscape = false) => (
    <GamedayScoreboard
      activeMatch={activeMatch}
      colors={colors}
      compactCardStyle={compactCardStyle}
      scoreboardLayout={scoreboardLayout}
      scoreboardShowPeriod={scoreboardShowPeriod}
      scoreboardQuickStats={scoreboardQuickStats}
      scoreboardSides={scoreboardSides}
      matchTeamStats={matchTeamStats}
      captainSummary={captainSummary}
      landscape={landscape}
      clockIsRunning={clockIsRunning}
      clockCanRespond={clockCanRespond}
      clockStateLabel={clockStateLabel}
      clockStateEmphasized={clockStateEmphasized}
      clockStateIcon={clockStateIcon}
      openClockEditor={openClockEditor}
      startOrResumeMatchClock={startOrResumeMatchClock}
      pauseMatchClock={pauseMatchClock}
    />
  );
  const recordQuickEvent = (
    side: typeof scoreboardSides[number]['side'],
    type: 'shot' | 'good-save' | 'goal' | 'good-tackle',
  ) => {
    if (!activeMatch) return;
    if (side === 'us') {
      if (type === 'goal') beginOurGoal();
      else beginOurQuickAction(type);
    } else if (type === 'goal') {
      const moment = captureEventMoment();
      stopMatchClock(activeMatch.id, 'goal');
      recordOpponentEvent(activeMatch.id, 'shot', moment.recordedAt, moment.minute, { onTarget: true });
      recordOpponentEvent(activeMatch.id, 'goal', moment.recordedAt, moment.minute);
    } else {
      beginOpponentQuickAction(type);
    }
  };
  const renderWearableSyncIssues = () => (
    <WatchSyncIssuesPanel
      colors={colors}
      dateFormat={dateFormat}
      matches={matches}
      wearableSyncIssues={wearableSyncIssues}
      watchSyncExpanded={watchSyncExpanded}
      onToggleExpanded={() => setWatchSyncExpanded((expanded) => !expanded)}
      allWatchSyncIssuesVisible={allWatchSyncIssuesVisible}
      onToggleAllVisible={() => setAllWatchSyncIssuesVisible((visible) => !visible)}
    />
  );
  const renderWearableSyncReview = () => (
    <WatchSyncReviewPanel
      colors={colors}
      dateFormat={dateFormat}
      matches={matches}
      wearableSyncReviewRequired={wearableSyncReviewRequired}
      wearableSyncReviewItems={wearableSyncReviewItems}
      selectedWatchSyncReviewIds={selectedWatchSyncReviewIds}
      onSelectedIdsChange={setSelectedWatchSyncReviewIds}
      allWatchSyncReviewVisible={allWatchSyncReviewVisible}
      onToggleAllVisible={() => setAllWatchSyncReviewVisible((visible) => !visible)}
      onApprove={approveWearableSyncReview}
      onDiscard={discardWearableSyncReview}
    />
  );
  const renderMatchControlRow = () => activeMatch ? (
    <View style={styles.matchControlRow} testID="gameday-match-controls">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={periodAction?.label ?? 'Match period'}
        accessibilityState={{ disabled: !periodAction }}
        disabled={!periodAction}
        onPress={() => periodAction && setMatchStatus(activeMatch.id, periodAction.status, teamHalfLengthMinutes)}
        style={[styles.matchControlButton, { backgroundColor: periodAction ? colors.secondary : colors.background, borderColor: colors.border, opacity: periodAction ? 1 : 0.55 }]}
        testID="gameday-next-period"
      >
        <Feather name="flag" size={15} color={periodAction ? colors.primary : colors.mutedForeground} />
        <Text numberOfLines={1} style={[styles.matchControlText, { color: periodAction ? colors.foreground : colors.mutedForeground }]}>
          {periodAction?.label ?? (activeMatch.status === 'ended' ? 'Full time' : activeMatch.status === 'halftime' ? 'Half time' : 'Period break')}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={clockIsRunning ? 'Stop clock' : 'Start clock'}
        accessibilityState={{ disabled: !clockCanRespond }}
        disabled={!clockCanRespond}
        onPress={clockIsRunning ? pauseMatchClock : startOrResumeMatchClock}
        style={[styles.matchControlButton, { backgroundColor: colors.secondary, borderColor: colors.border, opacity: clockCanRespond ? 1 : 0.5 }]}
        testID="gameday-clock-toggle"
      >
        <Feather name={clockIsRunning ? 'square' : 'play'} size={14} color={colors.primary} />
        <Text style={[styles.matchControlText, { color: colors.foreground }]}>{clockIsRunning ? 'Stop' : 'Start'}</Text>
      </Pressable>
    </View>
  ) : null;
  const openSubstitutionEntry = () => {
    setSubstitutionModalInitialMode('current');
    setSubstitutionModalVisible(true);
  };
  const openMatchSetupDetails = () => {
    setIsAddingMatch(false);
    setMatchDetailsExpanded(true);
    setManageMatchVisible(true);
  };
  const renderPreMatchReadiness = () => {
    if (!activeMatch || activeMatch.status !== 'scheduled') return null;
    return (
      <PreMatchReadiness
        activeMatch={activeMatch}
        startingLineupPreview={startingLineupPreview}
        teamHalfLengthMinutes={teamHalfLengthMinutes}
        dateFormat={dateFormat}
        activeSquad={activeSquad}
        players={players}
        eligiblePlayers={eligiblePlayers}
        hasStartingLineupSelection={hasStartingLineupSelection}
        startingLineupHasUnavailablePlayer={startingLineupHasUnavailablePlayer}
        lineupIsReady={lineupIsReady}
        lineupNeedsSetup={lineupNeedsSetup}
        matchLineupFormation={matchLineupFormation}
        colors={colors}
        compactCardStyle={compactCardStyle}
        focusRequiredMatchLineup={focusRequiredMatchLineup}
        openLineupForMatch={openLineupForMatch}
        openMatchSetupDetails={openMatchSetupDetails}
      />
    );
  };
  const renderLineupContent = () => (
    <GamedayLineupContent
      activeMatch={activeMatch}
      colors={colors}
      lineupIssue={lineupIssue}
      players={players}
      updateCurrentMatch={updateCurrentMatch}
      openLineupForMatch={openLineupForMatch}
      setStartingLineupPickerVisible={setStartingLineupPickerVisible}
      savedStartingPlan={savedStartingPlan}
      hasSavedMatchAssignments={hasSavedMatchAssignments}
      startingLineupPreview={startingLineupPreview}
      matchLineupFormation={matchLineupFormation}
      startingLineupHasUnavailablePlayer={startingLineupHasUnavailablePlayer}
      hasStartingLineupSelection={hasStartingLineupSelection}
      onField={onField}
      setSubstitutionModalInitialMode={setSubstitutionModalInitialMode}
      setSubstitutionModalVisible={setSubstitutionModalVisible}
      captainSummary={captainSummary}
      staleCaptainIds={staleCaptainIds}
      selectedCaptainIds={selectedCaptainIds}
      openCaptainPicker={openCaptainPicker}
      lineupInfoMode={lineupInfoMode}
      setLineupInfoMode={setLineupInfoMode}
      planOpenRequest={planOpenRequest}
      matchParticipants={matchParticipants}
    />
  );
  if (!ready) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <Text style={[styles.body, { color: colors.mutedForeground }]}>Loading matches…</Text>
      </View>
    );
  }

  return (
    <View style={[
      styles.screen,
      {
        backgroundColor: colors.background,
        paddingTop: Platform.OS === 'web' ? 0 : topInset,
      },
    ]}>
      <KeyboardAwareScrollViewCompat
        ref={scrollRef}
        style={styles.flex}
        contentContainerStyle={[
          styles.content,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH },
          { paddingTop: Platform.OS === 'web' ? topInset : 0, paddingBottom: bottomInset },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeaderContextGroup>
          <ScreenHeader
            title="Matches"
            rightAction={
              <View style={styles.headerActions}>
                <ScreenHeaderActionButton
                  label="Add match"
                  onPress={addNewMatch}
                  testID="gameday-new-match"
                />
                <CalendarShortcut />
              </View>
            }
            context={<View style={styles.matchContextRowWide} testID="gameday-context-selectors-row">
              <ScreenContextRow>
              <TeamContextSwitcher
                contextSegments={matches.length ? [{
                  id: 'match',
                  label: activeMatch
                    ? `Match ${activeMatch.gameNumber} · ${activeMatch.opponentName.trim() || 'Opponent TBD'}`
                    : 'Choose a match',
                  accessibilityLabel: activeMatch
                    ? `Choose match. Current: Match ${activeMatch.gameNumber}, ${displayMatchName(activeMatch, dateFormat)}, ${activeMatch.status.replace('-', ' ')}`
                    : `Choose a match. ${matches.length} saved`,
                  onPress: () => {},
                  testID: 'gameday-match-picker',
                  picker: {
                    stepLabel: 'Match',
                    title: 'Choose a match',
                    summary: activeMatch
                      ? `Match ${activeMatch.gameNumber} · ${displayMatchName(activeMatch, dateFormat)}`
                      : `${matches.length} saved matches`,
                    valueLabel: activeMatch
                      ? `Match ${activeMatch.gameNumber} · ${activeMatch.opponentAbbreviation.trim() || activeMatch.opponentName.trim() || 'Opponent TBD'}`
                      : 'Choose match',
                    hint: 'Choose a match to view and record its events.',
                    renderContent: (onComplete) => (
                      <>
                        <FlatList
                          {...VIRTUALIZED_LIST_PROPS}
                          style={styles.matchOptions}
                          data={matches}
                          keyExtractor={(match) => match.id}
                          renderItem={({ item: match }) => {
                            const selected = match.id === activeMatchId;
                            const palette = selectableCardPalette(colors, selected);
                            return (
                              <Pressable
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                onPress={() => {
                                  selectMatch(match.id);
                                  const needsDetails = !match.opponentName.trim();
                                  setMatchDetailsExpanded(true);
                                  setIsAddingMatch(false);
                                  setManageMatchVisible(needsDetails);
                                  scrollRef.current?.scrollTo({ y: 0, animated: false });
                                  onComplete();
                                }}
                                style={[styles.matchOption, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                                testID={`gameday-match-${match.id}`}
                              >
                                <View style={styles.flex}>
                                  <Text numberOfLines={1} style={[styles.matchChipTitle, { color: colors.foreground }]}>
                                    {displayMatchName(match, dateFormat)}
                                  </Text>
                                  <Text style={[styles.matchChipDate, { color: colors.mutedForeground }]}>
                                    Match {match.gameNumber} · {match.status.replace('-', ' ')}
                                  </Text>
                                </View>
                                {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                              </Pressable>
                            );
                          }}
                        />
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel="Edit selected match"
                          disabled={!activeMatch}
                          onPress={() => {
                            setMatchDetailsExpanded(true);
                            setIsAddingMatch(false);
                            setManageMatchVisible(true);
                            onComplete();
                          }}
                          style={[
                            styles.manageMatchButton,
                            {
                              backgroundColor: colors.card,
                              borderColor: colors.border,
                              opacity: activeMatch ? 1 : 0.55,
                            },
                          ]}
                          testID="manage-match"
                        >
                          <Feather name="edit-2" size={15} color={colors.primary} />
                          <Text style={[styles.manageMatchText, { color: colors.foreground }]}>Edit match</Text>
                        </Pressable>
                      </>
                    ),
                  },
                }] : []}
              />
            </ScreenContextRow>
            </View>}
          />
        </ScreenHeaderContextGroup>

        {!matches.length ? (
          <EmptyStateCard
            icon={APP_ICON_REGISTRY.matchPage.emptyState}
            title="No matches saved"
            message={`Create a match to save the opponent, formation, and match stats for ${activeTeamName}.`}
            testID="empty-matches"
          />
        ) : null}

        {activeMatch ? (
          <>
            <View
              style={[styles.matchMenuWorkspace, wideWorkspace && styles.matchMenuWorkspaceWide]}
              testID="gameday-menu-workspace"
            >
            <ProgressiveControlPane
              enabled={wideWorkspace}
              expanded={activeMatchMenu !== null}
              style={[
                styles.matchControlRail,
                wideWorkspace && styles.matchControlRailWide,
              ]}
              testID="gameday-control-rail"
            >
            {wideWorkspace ? (
            <ProgressiveMenuRail
              items={[
                { id: 'lineup', label: 'Lineup', icon: 'layout', testID: 'gameday-menu-lineup', accessibilityLabel: lineupNeedsSetup ? 'Lineup, starting player required' : 'Lineup', warning: lineupNeedsSetup },
                { id: 'events', label: 'Events', icon: 'activity', testID: 'gameday-menu-events' },
                { id: 'display', label: 'Display', icon: 'eye', testID: 'gameday-menu-display' },
              ]}
              activeId={activeMatchMenu}
              selectedId={lastSelectedMatchMenu}
              onSelect={(id) => setActiveMatchMenu(id as typeof activeMatchMenu)}
              testID="gameday-menu-row"
              panelTestID="gameday-menu-panel"
              panel={activeMatchMenu ? (
              <ExpandedMenuContent insetContent testID="gameday-menu-options">
                <View style={styles.matchMenuContentInset}>
                  {activeMatchMenu === 'lineup' ? renderLineupContent() : null}
                  {activeMatchMenu === 'events' ? eventLogSection : null}
                  {activeMatchMenu === 'display' ? (
                    <View style={styles.matchDisplayOptions}>
                    <View style={styles.displaySection} testID="gameday-display-scoreboard">
                      <RosterDisclosureHeader
                        title="Scoreboard"
                        summary={SCOREBOARD_LAYOUT_OPTIONS.find((option) => option.id === scoreboardLayout)?.label ?? 'Layout'}
                        expanded={openDisplayCategories.has('scoreboard')}
                        onPress={() => toggleDisplayCategory('scoreboard')}
                        testID="gameday-display-scoreboard-category"
                        titleTestID="gameday-display-scoreboard-heading"
                      />
                      {openDisplayCategories.has('scoreboard') ? (
                      <View style={styles.displaySectionContent}>
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Layout</Text>
                          <View style={styles.matchDisplayChoices}>
                            {SCOREBOARD_LAYOUT_OPTIONS.map((option) => {
                              const selected = scoreboardLayout === option.id;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable
                                  key={option.id}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected }}
                                  onPress={() => setScoreboardLayout(option.id)}
                                  style={[
                                    styles.displayChoice,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID={`gameday-scoreboard-layout-${option.id}`}
                                >
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Scoreboard labels</Text>
                          <View style={styles.matchDisplayChoices}>
                            {SCOREBOARD_LABEL_OPTIONS.map((option) => {
                              const selected = scoreboardLabelMode === option.id;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable
                                  key={option.id}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected }}
                                  onPress={() => setScoreboardLabelMode(option.id)}
                                  style={[
                                    styles.displayChoice,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID={`gameday-scoreboard-label-${option.id}`}
                                >
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        {scoreboardLabelMode !== 'home-away' ? (
                          <View style={styles.matchDisplayGroup}>
                            <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Your team’s side</Text>
                            <View style={styles.matchDisplayChoices}>
                              {SCOREBOARD_SIDE_OPTIONS.map((option) => {
                                const selected = ourScoreSide === option.id;
                                const palette = submenuChoicePalette(colors, selected);
                                return (
                                  <Pressable
                                    key={option.id}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected }}
                                    onPress={() => setOurScoreSide(option.id)}
                                    style={[
                                      styles.displayChoice,
                                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                    ]}
                                    testID={`gameday-scoreboard-side-${option.id}`}
                                  >
                                    <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        ) : null}
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Period indicator</Text>
                          <View style={styles.matchDisplayChoices}>
                            {[
                              { value: true, label: 'Half / Quarter', testID: 'gameday-scoreboard-period-toggle' },
                              { value: false, label: 'None', testID: 'gameday-scoreboard-period-none' },
                            ].map((option) => {
                              const selected = scoreboardShowPeriod === option.value;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable
                                  key={option.label}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected }}
                                  onPress={() => setScoreboardShowPeriod(option.value)}
                                  style={[
                                    styles.displayChoice,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID={option.testID}
                                >
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Optional counters</Text>
                          <View style={styles.matchDisplayChoices}>
                            {SCOREBOARD_QUICK_STAT_OPTIONS.map((option) => {
                              const selected = scoreboardQuickStats.includes(option.id);
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable
                                  key={option.id}
                                  accessibilityRole="checkbox"
                                  accessibilityState={{ checked: selected }}
                                  onPress={() => setScoreboardQuickStats(
                                    selected
                                      ? scoreboardQuickStats.filter((item) => item !== option.id)
                                      : [...scoreboardQuickStats, option.id],
                                  )}
                                  style={[
                                    styles.displayChoice,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID={`gameday-scoreboard-stat-${option.id}`}
                                >
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                      ) : null}
                    </View>
                    <InsetDivider testID="gameday-display-divider-track-events" />
                    <View style={styles.displaySection} testID="gameday-display-track-events">
                      <RosterDisclosureHeader
                        title="Track Events"
                        summary={`${showEventTrackingHeader ? 'Header on' : 'Header off'} · ${centerEventTeamLabels ? 'Center' : 'Left'}`}
                        expanded={openDisplayCategories.has('trackEvents')}
                        onPress={() => toggleDisplayCategory('trackEvents')}
                        testID="gameday-display-track-events-category"
                        titleTestID="gameday-display-track-events-heading"
                      />
                      {openDisplayCategories.has('trackEvents') ? (
                      <View style={styles.displaySectionContent}>
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Section heading</Text>
                          <View style={styles.matchDisplayChoices}>
                            {[
                              { value: true, label: 'Show' },
                              { value: false, label: 'Hide' },
                            ].map((option) => {
                              const selected = showEventTrackingHeader === option.value;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable key={option.label} accessibilityRole="button" accessibilityState={{ selected }}
                                  accessibilityLabel={`${option.label} Track Events heading`}
                                  onPress={() => setShowEventTrackingHeader(option.value)}
                                  style={[styles.displayChoice, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                                  testID={`gameday-event-header-${option.label.toLowerCase()}`}>
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Other Events heading</Text>
                          <View style={styles.matchDisplayChoices}>
                            {([
                              { value: 'left', label: 'Left' },
                              { value: 'center', label: 'Center' },
                              { value: 'hidden', label: 'Hide' },
                            ] as const).map((option) => {
                              const selected = otherEventsHeaderMode === option.value;
                              const testValue = option.value === 'hidden' ? 'hide' : option.value;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected }}
                                  accessibilityLabel={`${option.label} Other Events heading`}
                                  onPress={() => setOtherEventsHeaderMode(option.value)}
                                  style={[styles.displayChoice, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                                  testID={`gameday-other-events-heading-${testValue}`}>
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Team label alignment</Text>
                          <View style={styles.matchDisplayChoices}>
                            {[
                              { value: true, label: 'Center' },
                              { value: false, label: 'Left' },
                            ].map((option) => {
                              const selected = centerEventTeamLabels === option.value;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable key={option.label} accessibilityRole="button" accessibilityState={{ selected }}
                                  accessibilityLabel={`${option.label} Track Events team labels`}
                                  onPress={() => setCenterEventTeamLabels(option.value)}
                                  style={[styles.displayChoice, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                                  testID={`gameday-event-labels-${option.label.toLowerCase()}`}>
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                      ) : null}
                    </View>
                    <InsetDivider testID="gameday-display-divider-substitutions" />
                    <View style={styles.displaySection} testID="gameday-display-substitutions">
                      <RosterDisclosureHeader
                        title="Substitutions"
                        summary={showMinuteSubstitutionPlanning ? 'Plan shown' : 'Plan hidden'}
                        expanded={openDisplayCategories.has('substitutions')}
                        onPress={() => toggleDisplayCategory('substitutions')}
                        testID="gameday-display-substitutions-category"
                        titleTestID="gameday-display-substitutions-heading"
                      />
                      {openDisplayCategories.has('substitutions') ? (
                      <View style={styles.displaySectionContent}>
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Plan by minute</Text>
                          <View style={styles.matchDisplayChoices}>
                            {[
                              { value: true, label: 'Show', testID: 'gameday-display-plan-by-minute-show' },
                              { value: false, label: 'Hide', testID: 'gameday-display-plan-by-minute-hide' },
                            ].map((option) => {
                              const selected = showMinuteSubstitutionPlanning === option.value;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable
                                  key={option.label}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected }}
                                  accessibilityLabel={`${option.label} Plan by minute controls`}
                                  onPress={() => setShowMinuteSubstitutionPlanning(option.value)}
                                  style={[
                                    styles.displayChoice,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID={option.testID}
                                >
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                      </View>
                      ) : null}
                    </View>
                    </View>
                  ) : null}
                </View>
              </ExpandedMenuContent>
              ) : null}
            />
            ) : (
            <>
            <PortraitMenuRow
              items={[
                {
                  id: 'lineup',
                  label: 'Lineup',
                  icon: 'layout',
                  testID: 'gameday-menu-lineup',
                  accessibilityLabel: lineupNeedsSetup ? 'Lineup, starting player required' : 'Lineup',
                  leadingAccessory: lineupNeedsSetup ? (
                    <Feather name="alert-circle" size={14} color={colors.primary} testID="gameday-menu-lineup-required" />
                  ) : undefined,
                  titleGroupTestID: 'gameday-menu-lineup-title-group',
                  selected: activeMatchMenu === 'lineup',
                },
                {
                  id: 'events',
                  label: 'Events',
                  icon: 'activity',
                  testID: 'gameday-menu-events',
                  titleGroupTestID: 'gameday-menu-events-title-group',
                  selected: activeMatchMenu === 'events',
                },
                {
                  id: 'display',
                  label: 'Display',
                  icon: 'eye',
                  testID: 'gameday-menu-display',
                  titleGroupTestID: 'gameday-menu-display-title-group',
                  selected: activeMatchMenu === 'display',
                },
              ]}
              activeId={activeMatchMenu}
              onSelect={(id) => setActiveMatchMenu(id as typeof activeMatchMenu)}
              testID="gameday-menu-row"
              panel={activeMatchMenu ? (
              <ExpandedMenuContent insetContent testID="gameday-menu-panel">
              <View style={styles.matchMenuContentInset}>
                {activeMatchMenu === 'lineup' ? renderLineupContent() : null}
                {activeMatchMenu === 'events' ? eventLogSection : null}
                {activeMatchMenu === 'display' ? (
                  <View style={styles.matchDisplayOptions}>
                  <View style={styles.displaySection} testID="gameday-display-scoreboard">
                    <RosterDisclosureHeader
                      title="Scoreboard"
                      summary={SCOREBOARD_LAYOUT_OPTIONS.find((option) => option.id === scoreboardLayout)?.label ?? 'Layout'}
                      expanded={openDisplayCategories.has('scoreboard')}
                      onPress={() => toggleDisplayCategory('scoreboard')}
                      testID="gameday-display-scoreboard-category"
                      titleTestID="gameday-display-scoreboard-heading"
                    />
                    {openDisplayCategories.has('scoreboard') ? (
                    <View style={styles.displaySectionContent}>
                      <View style={styles.matchDisplayGroup}>
                        <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Layout</Text>
                        <View style={styles.matchDisplayChoices}>
                          {SCOREBOARD_LAYOUT_OPTIONS.map((option) => {
                            const selected = scoreboardLayout === option.id;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable
                                key={option.id}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                onPress={() => setScoreboardLayout(option.id)}
                                style={[
                                  styles.displayChoice,
                                  { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                ]}
                                testID={`gameday-scoreboard-layout-${option.id}`}
                              >
                                <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                      <View style={styles.matchDisplayGroup}>
                        <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Scoreboard labels</Text>
                        <View style={styles.matchDisplayChoices}>
                          {SCOREBOARD_LABEL_OPTIONS.map((option) => {
                            const selected = scoreboardLabelMode === option.id;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable
                                key={option.id}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                onPress={() => setScoreboardLabelMode(option.id)}
                                style={[
                                  styles.displayChoice,
                                  { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                ]}
                                testID={`gameday-scoreboard-label-${option.id}`}
                              >
                                <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                      {scoreboardLabelMode !== 'home-away' ? (
                        <>
                        <View style={styles.matchDisplayGroup}>
                          <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Your team’s side</Text>
                          <View style={styles.matchDisplayChoices}>
                            {SCOREBOARD_SIDE_OPTIONS.map((option) => {
                              const selected = ourScoreSide === option.id;
                              const palette = submenuChoicePalette(colors, selected);
                              return (
                                <Pressable
                                  key={option.id}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected }}
                                  onPress={() => setOurScoreSide(option.id)}
                                  style={[
                                    styles.displayChoice,
                                    { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                  ]}
                                  testID={`gameday-scoreboard-side-${option.id}`}
                                >
                                  <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                                </Pressable>
                              );
                            })}
                          </View>
                        </View>
                        </>
                      ) : null}
                      <View style={styles.matchDisplayGroup}>
                        <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Period indicator</Text>
                        <View style={styles.matchDisplayChoices}>
                          {[
                            { value: true, label: 'Half / Quarter', testID: 'gameday-scoreboard-period-toggle' },
                            { value: false, label: 'None', testID: 'gameday-scoreboard-period-none' },
                          ].map((option) => {
                            const selected = scoreboardShowPeriod === option.value;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable
                                key={option.label}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                onPress={() => setScoreboardShowPeriod(option.value)}
                                style={[
                                  styles.displayChoice,
                                  { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                ]}
                                testID={option.testID}
                              >
                                <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                      <View style={styles.matchDisplayGroup}>
                        <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Optional counters</Text>
                        <View style={styles.matchDisplayChoices}>
                          {SCOREBOARD_QUICK_STAT_OPTIONS.map((option) => {
                            const selected = scoreboardQuickStats.includes(option.id);
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable
                                key={option.id}
                                accessibilityRole="checkbox"
                                accessibilityState={{ checked: selected }}
                                onPress={() => setScoreboardQuickStats(
                                  selected
                                    ? scoreboardQuickStats.filter((item) => item !== option.id)
                                    : [...scoreboardQuickStats, option.id],
                                )}
                                style={[
                                  styles.displayChoice,
                                  { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                ]}
                                testID={`gameday-scoreboard-stat-${option.id}`}
                              >
                                <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </View>
                    ) : null}
                  </View>
                  <InsetDivider testID="gameday-display-divider-track-events" />
                  <View
                    style={styles.displaySection}
                    testID="gameday-display-track-events"
                  >
                    <RosterDisclosureHeader
                      title="Track Events"
                      summary={`${showEventTrackingHeader ? 'Header on' : 'Header off'} · ${centerEventTeamLabels ? 'Center' : 'Left'}`}
                      expanded={openDisplayCategories.has('trackEvents')}
                      onPress={() => toggleDisplayCategory('trackEvents')}
                      testID="gameday-display-track-events-category"
                      titleTestID="gameday-display-track-events-heading"
                    />
                    {openDisplayCategories.has('trackEvents') ? (
                    <View style={styles.displaySectionContent}>
                      <View style={styles.matchDisplayGroup}>
                        <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Section heading</Text>
                        <View style={styles.matchDisplayChoices}>
                          {[
                            { value: true, label: 'Show' },
                            { value: false, label: 'Hide' },
                          ].map((option) => {
                            const selected = showEventTrackingHeader === option.value;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable key={option.label} accessibilityRole="button" accessibilityState={{ selected }}
                                accessibilityLabel={`${option.label} Track Events heading`}
                                onPress={() => setShowEventTrackingHeader(option.value)}
                                style={[styles.displayChoice, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                                testID={`gameday-event-header-${option.label.toLowerCase()}`}>
                                <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                      <View style={styles.matchDisplayGroup}>
                        <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Other Events heading</Text>
                        <View style={styles.matchDisplayChoices}>
                          {([
                            { value: 'left', label: 'Left' },
                            { value: 'center', label: 'Center' },
                            { value: 'hidden', label: 'Hide' },
                          ] as const).map((option) => {
                            const selected = otherEventsHeaderMode === option.value;
                            const palette = submenuChoicePalette(colors, selected);
                            const testValue = option.value === 'hidden' ? 'hide' : option.value;
                            return (
                              <Pressable
                                key={option.value}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                accessibilityLabel={`${option.label} Other Events heading`}
                                onPress={() => setOtherEventsHeaderMode(option.value)}
                                style={[styles.displayChoice, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                                testID={`gameday-other-events-heading-${testValue}`}
                              >
                                <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                      <View style={styles.matchDisplayGroup}>
                        <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Team label alignment</Text>
                        <View style={styles.matchDisplayChoices}>
                          {[
                            { value: true, label: 'Center' },
                            { value: false, label: 'Left' },
                          ].map((option) => {
                            const selected = centerEventTeamLabels === option.value;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable key={option.label} accessibilityRole="button" accessibilityState={{ selected }}
                                accessibilityLabel={`${option.label} Track Events team labels`}
                                onPress={() => setCenterEventTeamLabels(option.value)}
                                style={[styles.displayChoice, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                                testID={`gameday-event-labels-${option.label.toLowerCase()}`}>
                                <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </View>
                    ) : null}
                  </View>
                  <InsetDivider testID="gameday-display-divider-substitutions" />
                  <View
                    style={styles.displaySection}
                    testID="gameday-display-substitutions"
                  >
                    <RosterDisclosureHeader
                      title="Substitutions"
                      summary={showMinuteSubstitutionPlanning ? 'Plan shown' : 'Plan hidden'}
                      expanded={openDisplayCategories.has('substitutions')}
                      onPress={() => toggleDisplayCategory('substitutions')}
                      testID="gameday-display-substitutions-category"
                      titleTestID="gameday-display-substitutions-heading"
                    />
                    {openDisplayCategories.has('substitutions') ? (
                    <View style={styles.displaySectionContent}>
                      <View style={styles.matchDisplayGroup}>
                        <Text style={[styles.displayOptionLabel, { color: colors.mutedForeground }]}>Plan by minute</Text>
                        <View style={styles.matchDisplayChoices}>
                          {[
                            { value: true, label: 'Show', testID: 'gameday-display-plan-by-minute-show' },
                            { value: false, label: 'Hide', testID: 'gameday-display-plan-by-minute-hide' },
                          ].map((option) => {
                            const selected = showMinuteSubstitutionPlanning === option.value;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable
                                key={option.label}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                accessibilityLabel={`${option.label} Plan by minute controls`}
                                onPress={() => setShowMinuteSubstitutionPlanning(option.value)}
                                style={[
                                  styles.displayChoice,
                                  { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                ]}
                                testID={option.testID}
                              >
                                <Text style={[styles.matchDisplayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    </View>
                    ) : null}
                  </View>
                  </View>
                ) : null}
              </View>
            </ExpandedMenuContent>
            ) : null}
            />
            </>
            )}
            </ProgressiveControlPane>
            <View
              style={[styles.matchMainPane, wideWorkspace && styles.matchMainPaneWide]}
              testID="gameday-main-pane"
            >
            <View style={[styles.matchWorkspace, landscapeMatchWorkspace && styles.matchWorkspaceWide]} testID="gameday-adaptive-workspace">
              {landscapeMatchWorkspace ? (
                <>
                  <View style={styles.matchLandscapePrimary} testID="gameday-landscape-primary">
                    {showEventTrackingHeader ? (
                      <Text testID="gameday-track-events-heading" style={[styles.cardTitle, { color: colors.foreground }]}>
                        Track Events
                      </Text>
                    ) : null}
                    <View style={styles.matchLandscapeColumns} testID="gameday-landscape-columns">
                      <TeamEventGroup team={scoreboardSides[0]} landscape colors={colors} centerEventTeamLabels={centerEventTeamLabels} onRecordQuickEvent={recordQuickEvent} />
                      <View
                        style={[styles.matchLandscapeCenter, landscapeClockRoom && styles.matchLandscapeCenterRoomy]}
                        testID="gameday-score-center"
                      >
                        {renderScoreboard(true)}
                        {renderMatchControlRow()}
                        <OtherEventsLandscape colors={colors} showEventTrackingHeader={showEventTrackingHeader} otherEventsHeaderMode={otherEventsHeaderMode} onBeginSharedAction={beginSharedAction} captureEventMoment={captureEventMoment} setActionRecordedAt={setActionRecordedAt} setActionType={setActionType} />
                        <MatchSubstitutionPlanner
                          key={`sub-plans-${activeMatch.id}`}
                          match={activeMatch}
                          showMinutePlanning={showMinuteSubstitutionPlanning}
                          landscape
                          players={players}
                          startingLineup={startingLineupPreview}
                          onField={onField}
                          onOpenQueue={openSubstitutionEntry}
                          onAdd={(playerOffId, playerOnId, minute) =>
                            addMatchSubstitutionPlan(activeMatch.id, playerOffId, playerOnId, minute)}
                          onRemove={(planId) => removeMatchSubstitutionPlan(activeMatch.id, planId)}
                          onApply={(planId) => applyMatchSubstitutionPlan(activeMatch.id, planId)}
                          onRemoveEditBatch={(batchId, editId) => removeMatchLineupEditBatch(activeMatch.id, batchId, editId)}
                          onApplyEditBatch={(batchId, editId) => applyMatchLineupEditBatch(activeMatch.id, batchId, editId)}
                        />
                        {recentEventSection}
                      </View>
                      <TeamEventGroup team={scoreboardSides[1]} landscape colors={colors} centerEventTeamLabels={centerEventTeamLabels} onRecordQuickEvent={recordQuickEvent} />
                    </View>
                    {renderPreMatchReadiness()}
                  </View>
                  <View style={styles.matchLandscapeSecondary}>
                    {renderWearableSyncReview()}
                    {renderWearableSyncIssues()}
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.matchWorkspaceColumn}>
                    {renderScoreboard()}
                    {renderMatchControlRow()}
                  </View>
                  <View style={styles.matchWorkspaceColumn}>
                    <EventTrackingContent activeMatch={activeMatch} colors={colors} sides={scoreboardSides} showEventTrackingHeader={showEventTrackingHeader} centerEventTeamLabels={centerEventTeamLabels} otherEventsHeaderMode={otherEventsHeaderMode} onRecordQuickEvent={recordQuickEvent} onBeginSharedAction={beginSharedAction} captureEventMoment={captureEventMoment} setActionRecordedAt={setActionRecordedAt} setActionType={setActionType} />
                    {renderWearableSyncReview()}
                    {renderWearableSyncIssues()}
                  </View>
                </>
              )}
            </View>
            {!landscapeMatchWorkspace ? renderPreMatchReadiness() : null}
            {!landscapeMatchWorkspace ? (
              <MatchSubstitutionPlanner
                key={`sub-plans-${activeMatch.id}`}
                match={activeMatch}
                showMinutePlanning={showMinuteSubstitutionPlanning}
                players={players}
                startingLineup={startingLineupPreview}
                onField={onField}
                onOpenQueue={openSubstitutionEntry}
                onAdd={(playerOffId, playerOnId, minute) =>
                  addMatchSubstitutionPlan(activeMatch.id, playerOffId, playerOnId, minute)}
                onRemove={(planId) => removeMatchSubstitutionPlan(activeMatch.id, planId)}
                onApply={(planId) => applyMatchSubstitutionPlan(activeMatch.id, planId)}
                onRemoveEditBatch={(batchId, editId) => removeMatchLineupEditBatch(activeMatch.id, batchId, editId)}
                onApplyEditBatch={(batchId, editId) => applyMatchLineupEditBatch(activeMatch.id, batchId, editId)}
              />
            ) : null}
            </View>
            </View>

            <MatchManagerModal
              activeMatch={activeMatch}
              activeRoster={activeRoster}
              addOpponentPlayer={addOpponentPlayer}
              chooseMatchSide={chooseMatchSide}
              clubRestartRules={clubRestartRules}
              colors={colors}
              compactCardStyle={compactCardStyle}
              dateDraft={dateDraft}
              dateFormat={dateFormat}
              dateInputIssue={dateInputIssue}
              formationOptions={formationOptions}
              isAddingMatch={isAddingMatch}
              kit={kit}
              manageMatchVisible={manageMatchVisible}
              matchDetailsExpanded={matchDetailsExpanded}
              matchDetailsScrollMaxHeight={matchDetailsScrollMaxHeight}
              matchSheetMaxHeight={matchSheetMaxHeight}
              openMatchMap={openMatchMap}
              opponentDetailsExpanded={opponentDetailsExpanded}
              opponentPlayerDraft={opponentPlayerDraft}
              removeCurrentMatch={removeCurrentMatch}
              removeOpponentPlayer={removeOpponentPlayer}
              scoreboardLabelMode={scoreboardLabelMode}
              setDateDraft={setDateDraft}
              setDateInputIssue={setDateInputIssue}
              setIsAddingMatch={setIsAddingMatch}
              setManageMatchVisible={setManageMatchVisible}
              setMatchDetailsExpanded={setMatchDetailsExpanded}
              setOpponentDetailsExpanded={setOpponentDetailsExpanded}
              setOpponentManagerVisible={setOpponentManagerVisible}
              setOpponentPlayerDraft={setOpponentPlayerDraft}
                    updateCurrentMatch={updateCurrentMatch}
            />
              {activeMatch ? (false ? (
              <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: matchStatsExpanded }}
                  onPress={() => setMatchStatsExpanded((expanded) => !expanded)}
                  style={styles.sectionToggle}
                  testID="gameday-match-stats-toggle"
                >
                  <View style={styles.flex}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>Match stats</Text>
                    <Text numberOfLines={1} style={[styles.body, { color: colors.mutedForeground }]}>
                      {activeTeamName} {homeScore}–{awayScore} {activeMatch!.opponentName.trim() || 'Opponent'} · {activeMatch!.goals.length} goals
                    </Text>
                  </View>
                  <Feather name={matchStatsExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
                </Pressable>
                {matchStatsExpanded ? (
                  <>
              <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.statsHeader}>
                  <View style={styles.flex}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>Goals scored</Text>
                    <Text style={[styles.body, { color: colors.mutedForeground }]}>
                      {activeTeamName} · {activeMatch!.opponentName.trim() || 'Opponent'}
                    </Text>
                  </View>
                  <Text style={[styles.goalCount, { color: colors.primary }]}>{activeMatch!.goals.length}</Text>
                </View>
                <Text style={[styles.statsNote, { color: colors.mutedForeground }]}>
                  Goals and tracked events for your team.
                </Text>
                <View style={styles.actionSummary}>
                  {MATCH_ACTION_OPTIONS.map((option) => (
                    <View
                      key={option.id}
                      style={[styles.actionStat, { backgroundColor: colors.background, borderColor: colors.border }]}
                    >
                      <Text style={[styles.actionStatCount, { color: colors.primary }]}>{actionCounts[option.id]}</Text>
                      <Text style={[styles.actionStatLabel, { color: colors.mutedForeground }]}>{option.label}</Text>
                    </View>
                  ))}
                </View>

                <View style={styles.breakdown}>
                  <Text style={[styles.subheading, { color: colors.foreground }]}>By scorer</Text>
                  {goalBreakdown.scorers.length ? goalBreakdown.scorers.map(([name, count]) => (
                    <View key={name} style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                      <Text style={[styles.body, { color: colors.foreground }]}>{name}</Text>
                      <Text style={[styles.breakdownCount, { color: colors.primary }]}>{count}</Text>
                    </View>
                  )) : <Text style={[styles.body, { color: colors.mutedForeground }]}>No scorers yet</Text>}

                  <Text style={[styles.subheading, { color: colors.foreground, marginTop: 16 }]}>By assist</Text>
                  {goalBreakdown.assisters.length ? goalBreakdown.assisters.map(([name, count]) => (
                    <View key={name} style={[styles.breakdownRow, { borderBottomColor: colors.border }]}>
                      <Text style={[styles.body, { color: colors.foreground }]}>{name}</Text>
                      <Text style={[styles.breakdownCount, { color: colors.primary }]}>{count}</Text>
                    </View>
                  )) : <Text style={[styles.body, { color: colors.mutedForeground }]}>No assists yet</Text>}

                  <Text style={[styles.subheading, { color: colors.foreground, marginTop: 16 }]}>By goal type</Text>
                  <View style={styles.typeGrid}>
                    {GOAL_TYPE_OPTIONS.map((option) => (
                      <View key={option.id} style={[styles.typeCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <Text style={[styles.body, { color: colors.mutedForeground }]}>{option.label}</Text>
                        <Text style={[styles.breakdownCount, { color: colors.foreground }]}>
                          {goalBreakdown.types.get(option.id) ?? 0}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>
                  </>) : null}
              </View>
              ) : null) : null}
          </>
        ) : null}
      </KeyboardAwareScrollViewCompat>

      <StartingLineupPickerModal
        visible={startingLineupPickerVisible}
        onClose={() => setStartingLineupPickerVisible(false)}
        colors={colors}
        lineupIssue={lineupIssue}
        savedLineups={savedLineups}
        assignments={assignments}
        savedStartingPlan={savedStartingPlan}
        hasSavedMatchAssignments={hasSavedMatchAssignments}
        activeMatch={activeMatch}
        matchStarterAssignments={matchStarterAssignments}
        formation={formation}
        onChooseLineup={chooseStartingLineup}
      />

      <ShotPromptModal
        visible={shotPromptVisible}
        colors={colors}
        pendingShot={pendingShot}
        onClose={() => setShotPromptVisible(false)}
        onUpdateOpponentShotTarget={updateOpponentShotTarget}
        onSetShotResolutionSide={setShotResolutionSide}
        onSetPendingShot={setPendingShot}
      />

      <ShotOutcomeModal
        shotResolutionSide={shotResolutionSide}
        colors={colors}
        onClose={savePendingShotOnly}
        pendingShot={pendingShot}
        pendingTeamShot={pendingTeamShot}
        matches={matches}
        activeMatch={activeMatch}
        recordOpponentEvent={recordOpponentEvent}
        stopMatchClock={stopMatchClock}
        addMatchAction={addMatchAction}
        beginOpponentQuickAction={beginOpponentQuickAction}
        beginOurQuickAction={beginOurQuickAction}
        setLastShotPlayerId={setLastShotPlayerId}
        setActionRecordedAt={setActionRecordedAt}
        setActionRecordedMinute={setActionRecordedMinute}
        setPendingShot={setPendingShot}
        setPendingTeamShot={setPendingTeamShot}
        setGoalRecordedAt={setGoalRecordedAt}
        setGoalScorerDefaultId={setGoalScorerDefaultId}
        setGoalModalVisible={setGoalModalVisible}
        setShotResolutionSide={setShotResolutionSide}
      />

      <ClockPauseModal
        visible={clockPauseModalVisible}
        colors={colors}
        activeMatch={activeMatch}
        onClose={() => setClockPauseModalVisible(false)}
        onStopMatchClock={stopMatchClock}
      />

      {activeMatch ? (
        <GoalEntryModal
          key={activeMatch.id}
          visible={goalModalVisible}
          players={eligiblePlayers}
          onFieldPlayers={goalMatchOnField}
          matchFormationId={goalMatchFormationId}
          initialScorerId={goalScorerDefaultId}
          onClose={() => {
            if (pendingTeamShot && !shotGoalSavedRef.current) {
              addMatchAction(pendingTeamShot.matchId, {
                type: 'shot',
                playerId: pendingTeamShot.playerId,
                onTarget: true,
                notes: pendingTeamShot.notes,
              }, pendingTeamShot.recordedAt);
            }
            shotGoalSavedRef.current = false;
            setPendingTeamShot(null);
            setGoalModalVisible(false);
            setGoalRecordedAt(null);
          }}
          onSave={(scorerId, assisterId, type, assistType, notes) => {
            const error = addGoal(activeMatch.id, scorerId, assisterId, type, notes, goalRecordedAt ?? undefined, assistType);
            if (!error) {
              setLastShotPlayerId(null);
              if (pendingTeamShot) shotGoalSavedRef.current = true;
              setPendingTeamShot(null);
            }
            return error;
          }}
        />
      ) : null}
      {activeMatch ? (
        <MatchSubstitutionModal
          key={`substitution-${activeMatch.id}`}
          visible={substitutionModalVisible}
          match={activeMatch}
          players={players}
          savedLineups={savedLineups}
          initialMode={substitutionModalInitialMode}
          onClose={() => setSubstitutionModalVisible(false)}
          onQueueEdits={(edits) => {
            const error = queueMatchLineupEditBatch(activeMatch.id, edits);
            return error;
          }}
          onQueueSavedLineup={(lineupId) => {
            const error = addMatchLineupPlan(
              activeMatch.id,
              lineupId,
              'minute',
              Math.floor(getMatchElapsedSeconds(activeMatch, Date.now()) / 60),
            );
            return error;
          }}
        />
      ) : null}
      {activeMatch ? (
        <MatchCaptainPicker
          visible={captainPickerVisible}
          formation={matchLineupFormation}
          fieldPlayers={captainFieldPlayers}
          availablePlayers={captainAvailablePlayers}
          captainPlayerIds={captainDraftIds}
          savedCaptainPlayerIds={selectedCaptainIds}
          onChange={setCaptainDraftIds}
          onSave={saveCaptainAssignments}
          onCancel={() => setCaptainPickerVisible(false)}
        />
      ) : null}
      <TeamChoiceModal
        visible={teamChoiceVisible}
        colors={colors}
        pendingActionType={pendingSharedAction?.type}
        sides={scoreboardSides}
        onClose={() => { setTeamChoiceVisible(false); setPendingSharedAction(null); }}
        onChooseSide={chooseSharedActionTeam}
      />
      <OpponentEventModal
        activeMatch={activeMatch}
        activeRoster={activeRoster}
        chooseOpponentCardRecipientOption={chooseOpponentCardRecipientOption}
        chooseOpponentStaffRecipient={chooseOpponentStaffRecipient}
        closeOpponentAction={closeOpponentAction}
        clubRestartRules={clubRestartRules}
        colors={colors}
        displayKit={displayKit}
        eligiblePlayers={eligiblePlayers}
        expandedOpponentCardRecipient={expandedOpponentCardRecipient}
        expandedOpponentChoiceId={expandedOpponentChoiceId}
        foulPlayerBenchExpanded={foulPlayerBenchExpanded}
        foulRestartTakerId={foulRestartTakerId}
        foulRestartTakerNumber={foulRestartTakerNumber}
        foulRestartType={foulRestartType}
        foulPickerFormation={foulPickerFormation}
        foulPickerOnField={foulPickerOnField}
        setExpandedOpponentCardRecipient={setExpandedOpponentCardRecipient}
        foulVictimPlayerId={foulVictimPlayerId}
        keeperAtTop={keeperAtTop}
        lineupDisplay={lineupDisplay}
        opponentActionNotes={opponentActionNotes}
        opponentActionPlayer={opponentActionPlayer}
        opponentActionScrollRef={opponentActionScrollRef}
        opponentActionVisible={opponentActionVisible}
        opponentActionY={opponentActionY}
        opponentAddDisabled={opponentAddDisabled}
        opponentCard={opponentCard}
        opponentCardRecipientType={opponentCardRecipientType}
        opponentEventSummary={opponentEventSummary}
        opponentFormComplete={opponentFormComplete}
        opponentInfraction={opponentInfraction}
        opponentInfractionNotes={opponentInfractionNotes}
        opponentNotesExpanded={opponentNotesExpanded}
        opponentProgressIndex={opponentProgressIndex}
        opponentProgressSteps={opponentProgressSteps}
        opponentSaveStances={opponentSaveStances}
        opponentSaveType={opponentSaveType}
        opponentShotPairedToSave={opponentShotPairedToSave}
        opponentShotTarget={opponentShotTarget}
        opponentTackleType={opponentTackleType}
        pendingSharedAction={pendingSharedAction}
        saveOpponentAction={saveOpponentAction}
        setExpandedOpponentChoiceId={setExpandedOpponentChoiceId}
        setFoulPlayerBenchExpanded={setFoulPlayerBenchExpanded}
        setFoulRestartTakerId={setFoulRestartTakerId}
        setFoulRestartTakerNumber={setFoulRestartTakerNumber}
        setFoulRestartType={setFoulRestartType}
        setFoulVictimPlayerId={setFoulVictimPlayerId}
        setOpponentActionNotes={setOpponentActionNotes}
        setOpponentActionPlayer={setOpponentActionPlayer}
        setOpponentCard={setOpponentCard}
        setOpponentCardRecipientType={setOpponentCardRecipientType}
        setOpponentInfraction={setOpponentInfraction}
        setOpponentInfractionNotes={setOpponentInfractionNotes}
        setOpponentNotesExpanded={setOpponentNotesExpanded}
        setOpponentSaveStances={setOpponentSaveStances}
        setOpponentSaveType={setOpponentSaveType}
        setOpponentShotTarget={setOpponentShotTarget}
        setOpponentTackleType={setOpponentTackleType}
        setTurnoverLostPlayerId={setTurnoverLostPlayerId}
        showOpponentCoachChoices={showOpponentCoachChoices}
        summaryCardRecipientLabel={summaryCardRecipientLabel}
        turnoverLostPlayerId={turnoverLostPlayerId}
      />
      {activeMatch ? (
        <MatchActionModal
          key={`action-${activeMatch.id}-${actionType ?? 'closed'}-${ourShotPairedToSave ? 'paired-shot' : 'normal'}`}
          visible={actionType !== null}
          actionType={actionType ?? 'good-pass'}
          players={eligiblePlayers}
          onFieldPlayers={getMatchOnField(activeMatch)}
          matchFormationId={getMatchLineupHistory(activeMatch).at(-1)?.formationId}
          opponentPlayers={activeMatch.opponentRoster}
          clubId={activeRoster?.clubId}
          ageGroup={activeRoster?.ageGroup}
          clubRestartRules={clubRestartRules}
          initialPlayerId={actionInitialPlayerId}
          forceShotOnTarget={ourShotPairedToSave}
          onClose={() => {
            pendingOpponentSaveRef.current = null;
            setActionType(null);
            setActionRecordedAt(null);
            setActionRecordedMinute(null);
            setOurShotPairedToSave(false);
            setOurSavePairedToShot(false);
          }}
          onSave={(input) => {
            const recordedAt = actionRecordedAt ?? new Date().toISOString();
            const fallbackMinute = Math.floor(getMatchElapsedSeconds(activeMatch, Date.now()) / 60);
            if (input.type === 'shot' && (input.onTarget === true || ourShotPairedToSave)) {
              if (ourShotPairedToSave) {
                const error = addMatchAction(activeMatch.id, { ...input, onTarget: true }, recordedAt);
                if (!error) {
                  const pendingSave = pendingOpponentSaveRef.current;
                  if (pendingSave) {
                    recordOpponentEvent(
                      pendingSave.matchId,
                      'good-save',
                      pendingSave.recordedAt,
                      pendingSave.minute,
                      pendingSave.details,
                    );
                    pendingOpponentSaveRef.current = null;
                  }
                  setOurShotPairedToSave(false);
                }
                return error;
              }
              shotGoalSavedRef.current = false;
              setPendingTeamShot({
                matchId: activeMatch.id,
                playerId: input.playerId,
                notes: input.notes ?? '',
                recordedAt,
                minute: actionRecordedMinute ?? fallbackMinute,
              });
              setShotResolutionSide('us');
              return null;
            }
            const error = addMatchAction(activeMatch.id, input, recordedAt);
            if (!error && input.type === 'good-save') {
              const minute = actionRecordedMinute ?? fallbackMinute;
              if (ourSavePairedToShot) {
                setOurSavePairedToShot(false);
              } else if (activeMatch.opponentRoster.length > 0) {
                beginOpponentQuickAction('shot', { recordedAt, minute }, { shotAlreadySaved: true });
              } else {
                recordOpponentEvent(activeMatch.id, 'shot', recordedAt, minute, { onTarget: true });
              }
            }
            return error;
          }}
        />
      ) : null}
      <ClockEditModal
        visible={clockEditModalVisible}
        activeMatch={activeMatch}
        colors={colors}
        onClose={() => setClockEditModalVisible(false)}
        minutesDraft={clockMinutesDraft}
        onMinutesChange={setClockMinutesDraft}
        secondsDraft={clockSecondsDraft}
        onSecondsChange={setClockSecondsDraft}
        periodDraft={clockPeriodDraft}
        onPeriodChange={setClockPeriodDraft}
        suggestedPeriod={suggestedClockPeriod}
        onReset={() => {
          if (activeMatch) {
            const firstPeriod = activeMatch.status === 'scheduled'
              ? 'scheduled'
              : activeMatch.periodFormat === 'quarters' ? 'first-quarter' : 'first-half';
            setMatchClockTimeAndPeriod(activeMatch.id, 0, firstPeriod);
            setClockPeriodDraft(firstPeriod);
          }
          setClockMinutesDraft('0');
          setClockSecondsDraft('00');
          setClockEditModalVisible(false);
        }}
        onSave={(elapsedSeconds, period) => {
          if (activeMatch) setMatchClockTimeAndPeriod(activeMatch.id, elapsedSeconds, period);
          setClockEditModalVisible(false);
        }}
      />
      <OpponentManagerModal
        visible={opponentManagerVisible}
        selectedOpponentId={activeMatch?.opponentId ?? null}
        onClose={() => setOpponentManagerVisible(false)}
        onSelect={selectOpponent}
        onSaved={updateSavedOpponent}
      />
    </View>
  );
}
