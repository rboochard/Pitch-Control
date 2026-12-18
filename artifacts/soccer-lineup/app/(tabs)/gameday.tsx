import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Linking, Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { GoalEntryModal } from '@/components/GoalEntryModal';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { MatchActionModal } from '@/components/MatchActionModal';
import { CoachRecipientChoices } from '@/components/CoachRecipientChoices';
import { MatchLineupPlanner } from '@/components/MatchLineupPlanner';
import { MatchSubstitutionPlanner } from '@/components/MatchSubstitutionPlanner';
import { MatchSubstitutionModal } from '@/components/MatchSubstitutionModal';
import { MatchCaptainPicker } from '@/components/MatchCaptainPicker';
import { MatchClockText } from '@/components/MatchClockText';
import { PitchMarkings } from '@/components/PitchMarkings';
import { MatchLineupMinutes } from '@/components/gameday/MatchLineupMinutes';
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
  MATCH_EVENT_ICONS,
  actionParticipants,
  cardRecipientText,
  confirmAction,
  displayMatchName,
  nextPlayingPeriodStatus,
  periodEndAction,
  suggestMatchPeriodForTime,
} from '@/components/gameday/gamedayHelpers';
import { styles } from '@/components/gameday/gamedayStyles';
import { OpponentManagerModal } from '@/components/OpponentManagerModal';
import { DateTimePickerButton } from '@/components/DateTimePickerButton';
import { EventChoiceMenu } from '@/components/EventChoiceMenu';
import { FoulInfractionMenu } from '@/components/FoulInfractionMenu';
import { EventProgress } from '@/components/EventProgress';
import { EventSelectionSummary, type EventSelectionSummaryRow } from '@/components/EventSelectionSummary';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import {
  nestedSubmenuChoicePalette,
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
  googleMapsUrlForVenue,
  type OpponentRecord,
} from '@/data/organizations';
import {
  getScoreboardSides,
  SCOREBOARD_LAYOUT_OPTIONS,
  SCOREBOARD_LABEL_OPTIONS,
  SCOREBOARD_QUICK_STAT_OPTIONS,
  SCOREBOARD_SIDE_OPTIONS,
} from '@/data/scoreboardDisplay';
import { getFieldKitOptions, getKitForChoice, type KitChoice } from '@/data/kit';
import { FORMATIONS } from '@/data/squad';
import { getMatchTeamStats } from '@/data/playerStats';
import { usePerformanceScreenCommit } from '@/data/performanceDiagnostics';
import {
  getAvailableMatchPlayers,
  getMatchElapsedSeconds,
  getMatchOnField,
  getMatchPeriodNumber,
  getMatchStartingLineup,
  getDefaultHalfLengthMinutes,
  normalizeMatchCaptainIds,
  isMatchClockPeriod,
  CLOCK_PAUSE_REASONS,
  FOUL_INFRACTION_OPTIONS,
  ASSIST_TYPE_OPTIONS,
  GOAL_TYPE_OPTIONS,
  MATCH_ACTION_OPTIONS,
  CARD_RECIPIENT_OPTIONS,
  RESTART_OPTIONS,
  SAVE_STANCE_OPTIONS,
  SAVE_TYPE_OPTIONS,
  TACKLE_TYPE_OPTIONS,
  type CardRecipientType,
  type CardType,
  type FoulInfractionType,
  type GameDayMatch,
  type GoalType,
  type MatchActionType,
  type MatchStatus,
  type RestartType,
  type SaveType,
  type SaveStance,
  type TackleType,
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
  const pendingOpponentSaveRef = useRef<{
    matchId: string;
    recordedAt: string;
    minute: number;
    details: NonNullable<Parameters<typeof recordOpponentEvent>[4]>;
  } | null>(null);
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [goalRecordedAt, setGoalRecordedAt] = useState<string | null>(null);
  const [goalScorerDefaultId, setGoalScorerDefaultId] = useState<string | null>(null);
  const [lastShotPlayerId, setLastShotPlayerId] = useState<string | null>(null);
  const [teamChoiceVisible, setTeamChoiceVisible] = useState(false);
  const [pendingSharedAction, setPendingSharedAction] = useState<{
    type: 'shot' | 'foul' | 'interception' | 'good-save' | 'good-tackle' | 'card';
    recordedAt: string;
    minute: number;
  } | null>(null);
  const [opponentActionVisible, setOpponentActionVisible] = useState(false);
  const [opponentShotPairedToSave, setOpponentShotPairedToSave] = useState(false);
  const [opponentSavePairedToShot, setOpponentSavePairedToShot] = useState(false);
  const [ourShotPairedToSave, setOurShotPairedToSave] = useState(false);
  const [ourSavePairedToShot, setOurSavePairedToShot] = useState(false);
  const [opponentActionPlayer, setOpponentActionPlayer] = useState<string | null>(null);
  const [turnoverLostPlayerId, setTurnoverLostPlayerId] = useState<string | null>(null);
  const [opponentInfraction, setOpponentInfraction] = useState<FoulInfractionType | null>(null);
  const [expandedOpponentChoiceId, setExpandedOpponentChoiceId] = useState<string | null>(null);
  const [foulPlayerBenchExpanded, setFoulPlayerBenchExpanded] = useState(false);
  const [opponentInfractionNotes, setOpponentInfractionNotes] = useState('');
  const [opponentCard, setOpponentCard] = useState<CardType | null>(null);
  const [opponentCardRecipientType, setOpponentCardRecipientType] = useState<CardRecipientType | null>(null);
  const [expandedOpponentCardRecipient, setExpandedOpponentCardRecipient] = useState<'coach' | null>(null);
  const [opponentSaveType, setOpponentSaveType] = useState<SaveType | null>(null);
  const [opponentSaveStances, setOpponentSaveStances] = useState<SaveStance[]>([]);
  const [opponentTackleType, setOpponentTackleType] = useState<TackleType | null>(null);
  const [opponentActionNotes, setOpponentActionNotes] = useState('');
  const [opponentNotesExpanded, setOpponentNotesExpanded] = useState(false);
  const [opponentShotTarget, setOpponentShotTarget] = useState<boolean | null>(null);
  const [foulVictimPlayerId, setFoulVictimPlayerId] = useState<string | null>(null);
  const [foulRestartType, setFoulRestartType] = useState<RestartType | null>(null);
  const [foulRestartTakerId, setFoulRestartTakerId] = useState<string | null>(null);
  const [foulRestartTakerNumber, setFoulRestartTakerNumber] = useState('');
  const opponentActionScrollRef = useRef<ScrollView>(null);
  const opponentSectionYs = useRef<Record<string, number>>({});
  const [actionRecordedAt, setActionRecordedAt] = useState<string | null>(null);
  const [actionInitialPlayerId, setActionInitialPlayerId] = useState<string | null>(null);
  const [actionRecordedMinute, setActionRecordedMinute] = useState<number | null>(null);
  const [pendingShot, setPendingShot] = useState<{
    matchId: string;
    eventId: string;
    recordedAt: string;
    minute: number;
    playerName: string | null;
    notes: string;
  } | null>(null);
  const [pendingTeamShot, setPendingTeamShot] = useState<{
    matchId: string;
    playerId: string;
    notes: string;
    recordedAt: string;
    minute: number;
  } | null>(null);
  const shotGoalSavedRef = useRef(false);
  const [shotResolutionSide, setShotResolutionSide] = useState<'them' | 'us' | null>(null);
  const [shotPromptVisible, setShotPromptVisible] = useState(false);
  const [clockPauseModalVisible, setClockPauseModalVisible] = useState(false);
  const [clockEditModalVisible, setClockEditModalVisible] = useState(false);
  const [clockMinutesDraft, setClockMinutesDraft] = useState('0');
  const [clockSecondsDraft, setClockSecondsDraft] = useState('00');
  const [clockPeriodDraft, setClockPeriodDraft] = useState<MatchStatus>('scheduled');
  const [actionType, setActionType] = useState<MatchActionType | null>(null);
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
  const captureEventMoment = () => {
    const recordedAt = new Date().toISOString();
    const minute = activeMatch
      ? Math.floor(getMatchElapsedSeconds(activeMatch, new Date(recordedAt).getTime()) / 60)
      : 0;
    return { recordedAt, minute };
  };
  const beginSharedAction = (type: 'shot' | 'foul' | 'interception') => {
    if (!activeMatch) return;
    const moment = captureEventMoment();
    setFoulPlayerBenchExpanded(false);
    setPendingSharedAction({ type, ...moment });
    setTeamChoiceVisible(true);
  };
  const beginOpponentQuickAction = (
    type: 'shot' | 'good-save' | 'good-tackle' | 'card',
    eventMoment?: { recordedAt: string; minute: number },
    pairing?: { shotAlreadySaved?: boolean; saveAlreadyPaired?: boolean },
  ) => {
    if (!activeMatch) return;
    setPendingSharedAction({ type, ...(eventMoment ?? captureEventMoment()) });
    setOpponentShotPairedToSave(!!pairing?.shotAlreadySaved);
    setOpponentSavePairedToShot(!!pairing?.saveAlreadyPaired);
    setOpponentActionPlayer(null);
    setOpponentCard(null);
    setOpponentCardRecipientType(type === 'card' ? 'player' : null);
    setExpandedOpponentCardRecipient(null);
    setOpponentSaveType(null);
    setOpponentSaveStances([]);
    setOpponentTackleType(null);
    setTurnoverLostPlayerId(null);
    setOpponentShotTarget(pairing?.shotAlreadySaved ? true : null);
    setOpponentActionNotes('');
    setOpponentNotesExpanded(false);
    setExpandedOpponentChoiceId(type === 'shot' ? pairing?.shotAlreadySaved ? 'opponent-player' : 'shot-target'
      : type === 'card' ? 'card-color'
        : type === 'good-save' ? 'save-type'
          : type === 'good-tackle' ? 'tackle-type' : 'opponent-player');
    setOpponentActionVisible(true);
  };
  const beginOurQuickAction = (
    type: 'shot' | 'good-save' | 'good-tackle' | 'card',
    eventMoment?: { recordedAt: string; minute: number },
    pairing?: { saveAlreadyPaired?: boolean; initialPlayerId?: string | null },
  ) => {
    const moment = eventMoment ?? captureEventMoment();
    setActionRecordedAt(moment.recordedAt);
    setActionRecordedMinute(moment.minute);
    setActionInitialPlayerId(pairing && 'initialPlayerId' in pairing
      ? pairing.initialPlayerId ?? null
      : type === 'good-save' ? currentGoalkeeperId : null);
    setOurShotPairedToSave(false);
    setOurSavePairedToShot(!!pairing?.saveAlreadyPaired);
    setActionType(type);
  };
  const beginOurGoal = () => {
    if (!activeMatch) return;
    const { recordedAt } = captureEventMoment();
    stopMatchClock(activeMatch.id, 'goal');
    setGoalRecordedAt(recordedAt);
    setGoalScorerDefaultId(null);
    setGoalModalVisible(true);
  };
  const savePendingShotOnly = () => {
    if (pendingShot) {
      recordOpponentEvent(
        pendingShot.matchId,
        'shot',
        pendingShot.recordedAt,
        pendingShot.minute,
        { onTarget: true, playerName: pendingShot.playerName, notes: pendingShot.notes },
      );
    }
    if (pendingTeamShot) {
      addMatchAction(
        pendingTeamShot.matchId,
        { type: 'shot', playerId: pendingTeamShot.playerId, onTarget: true, notes: pendingTeamShot.notes },
        pendingTeamShot.recordedAt,
      );
    }
    setPendingShot(null);
    setPendingTeamShot(null);
    setShotResolutionSide(null);
  };
  const chooseSharedActionTeam = (side: 'us' | 'them') => {
    if (!activeMatch || !pendingSharedAction) return;
    setTeamChoiceVisible(false);
    if (side === 'us') {
      setActionRecordedAt(pendingSharedAction.recordedAt);
      setActionType(pendingSharedAction.type);
      setPendingSharedAction(null);
      return;
    }
    setOpponentActionPlayer(null);
    setOpponentInfraction(null);
    setTurnoverLostPlayerId(null);
    setExpandedOpponentChoiceId(pendingSharedAction.type === 'shot' ? 'shot-target'
      : pendingSharedAction.type === 'card' ? 'card-color'
        : pendingSharedAction.type === 'foul' ? 'infraction'
          : pendingSharedAction.type === 'interception' ? 'turnover-lost' : 'opponent-player');
    setOpponentInfractionNotes('');
    setOpponentCard(null);
    setOpponentCardRecipientType(null);
    setExpandedOpponentCardRecipient(null);
    setOpponentSaveType(null);
    setOpponentSaveStances([]);
    setOpponentTackleType(null);
    setOpponentShotTarget(null);
    setOpponentActionNotes('');
    setOpponentNotesExpanded(false);
    setFoulVictimPlayerId(null);
    setFoulRestartType(null);
    setFoulRestartTakerId(null);
    setFoulRestartTakerNumber('');
    setOpponentActionVisible(true);
  };
  const saveOpponentAction = () => {
    if (!activeMatch || !pendingSharedAction) return;
    if (pendingSharedAction.type === 'card' && !opponentCard) return;
    if (pendingSharedAction.type === 'card' && !opponentCardRecipientType) return;
    if (pendingSharedAction.type === 'foul' && opponentCard && !opponentCardRecipientType) return;
    if (
      (pendingSharedAction.type === 'good-tackle' || pendingSharedAction.type === 'interception') &&
      eligiblePlayers.length > 0 &&
      !turnoverLostPlayerId
    ) return;
    const turnoverLostPlayer = eligiblePlayers.find((player) => player.id === turnoverLostPlayerId);
    const details = {
      playerName: opponentActionPlayer,
      turnoverLostPlayerId:
        pendingSharedAction.type === 'good-tackle' || pendingSharedAction.type === 'interception'
          ? turnoverLostPlayerId
          : null,
      turnoverLostPlayerName:
        pendingSharedAction.type === 'good-tackle' || pendingSharedAction.type === 'interception'
          ? turnoverLostPlayer?.nickname.trim() ||
            [turnoverLostPlayer?.firstName.trim(), turnoverLostPlayer?.lastName.trim()].filter(Boolean).join(' ') ||
            null
          : null,
      onTarget: pendingSharedAction.type === 'shot'
        ? opponentShotPairedToSave ? true : opponentShotTarget
        : null,
      saveType: pendingSharedAction.type === 'good-save' ? opponentSaveType : null,
      saveStances: pendingSharedAction.type === 'good-save' ? opponentSaveStances : [],
      tackleType: pendingSharedAction.type === 'good-tackle' ? opponentTackleType : null,
      infractionType: pendingSharedAction.type === 'foul' ? opponentInfraction : null,
      notes: [
        pendingSharedAction.type === 'foul' && opponentInfraction === 'other' ? opponentInfractionNotes.trim() : '',
        opponentActionNotes.trim(),
      ].filter(Boolean).join(' · '),
      card: pendingSharedAction.type === 'foul' || pendingSharedAction.type === 'card' ? opponentCard : null,
      cardRecipientType: (pendingSharedAction.type === 'foul' || pendingSharedAction.type === 'card') && opponentCard
        ? opponentCardRecipientType
        : null,
      fouledPlayerName: pendingSharedAction.type === 'foul'
        ? eligiblePlayers.find((player) => player.id === foulVictimPlayerId)?.nickname ||
          eligiblePlayers.find((player) => player.id === foulVictimPlayerId)?.firstName || null
        : null,
      restartType: pendingSharedAction.type === 'foul' ? foulRestartType : null,
      restartTakerName: pendingSharedAction.type === 'foul'
        ? eligiblePlayers.find((player) => player.id === foulRestartTakerId)?.nickname ||
          eligiblePlayers.find((player) => player.id === foulRestartTakerId)?.firstName || null
        : null,
      restartTakerNumber: pendingSharedAction.type === 'foul' ? foulRestartTakerNumber : null,
    };
    if (pendingSharedAction.type === 'foul' && (
      !opponentInfraction ||
      (opponentInfraction === 'other' && !opponentInfractionNotes.trim()) ||
      !foulRestartType ||
      (!!opponentCard && !opponentCardRecipientType) ||
      (eligiblePlayers.length > 0 && (!foulVictimPlayerId || !foulRestartTakerId))
    )) return;
    if (pendingSharedAction.type === 'shot' && details.onTarget === true && !opponentShotPairedToSave) {
      setPendingShot({
        matchId: activeMatch.id,
        eventId: '',
        recordedAt: pendingSharedAction.recordedAt,
        minute: pendingSharedAction.minute,
        playerName: opponentActionPlayer,
        notes: details.notes ?? '',
      });
      setShotResolutionSide('them');
    } else if (pendingSharedAction.type === 'good-save' && !opponentSavePairedToShot) {
      pendingOpponentSaveRef.current = {
        matchId: activeMatch.id,
        recordedAt: pendingSharedAction.recordedAt,
        minute: pendingSharedAction.minute,
        details,
      };
      setActionRecordedAt(pendingSharedAction.recordedAt);
      setActionRecordedMinute(pendingSharedAction.minute);
      setOurShotPairedToSave(true);
      setActionType('shot');
    } else {
      recordOpponentEvent(activeMatch.id, pendingSharedAction.type, pendingSharedAction.recordedAt, pendingSharedAction.minute, details);
      if (pendingSharedAction.type === 'shot') setOpponentShotPairedToSave(false);
      if (pendingSharedAction.type === 'good-save') setOpponentSavePairedToShot(false);
    }
    setOpponentActionVisible(false);
    setPendingSharedAction(null);
  };
  const closeOpponentAction = () => {
    if (activeMatch && opponentShotPairedToSave && pendingSharedAction?.type === 'shot') {
      recordOpponentEvent(
        activeMatch.id,
        'shot',
        pendingSharedAction.recordedAt,
        pendingSharedAction.minute,
        { onTarget: true },
      );
    }
    setOpponentShotPairedToSave(false);
    setOpponentSavePairedToShot(false);
    setOpponentActionVisible(false);
    setPendingSharedAction(null);
  };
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
  const opponentProgressItems: { id: string; label: string }[] = pendingSharedAction?.type === 'foul'
    ? [
        { id: 'infraction', label: 'Infraction' },
        { id: 'foul-card', label: 'Card' },
        ...(eligiblePlayers.length ? [{ id: 'fouled-player', label: 'Fouled player' }] : []),
        { id: 'restart-awarded', label: 'Restart' },
        ...(eligiblePlayers.length ? [{ id: 'restart-taker', label: 'Taker' }] : []),
        { id: 'opponent-player', label: 'Player' },
      ]
    : pendingSharedAction?.type === 'shot'
      ? opponentShotPairedToSave
        ? [{ id: 'opponent-player', label: 'Shooter' }]
        : [{ id: 'shot-target', label: 'Outcome' }, { id: 'opponent-player', label: 'Shooter' }]
      : pendingSharedAction?.type === 'card'
        ? [
            { id: 'card-color', label: 'Card' },
            { id: 'card-recipient', label: 'Recipient' },
            ...(opponentCardRecipientType === 'player' ? [{ id: 'opponent-player', label: 'Player' }] : []),
          ]
        : pendingSharedAction?.type === 'good-save'
          ? [{ id: 'save-type', label: 'Technique' }, { id: 'save-stance', label: 'Movement' }, { id: 'opponent-player', label: 'Keeper' }]
        : pendingSharedAction?.type === 'good-tackle'
            ? [{ id: 'tackle-type', label: 'Tackle type' }, ...(eligiblePlayers.length ? [{ id: 'turnover-lost', label: 'Turnover lost by' }] : []), { id: 'opponent-player', label: 'Player' }]
            : pendingSharedAction?.type === 'interception'
              ? [...(eligiblePlayers.length ? [{ id: 'turnover-lost', label: 'Turnover lost by' }] : []), { id: 'opponent-player', label: 'Player' }]
              : [{ id: 'opponent-player', label: 'Player' }];
  const opponentProgressSteps = opponentProgressItems.map(({ label }) => label);
  const opponentActiveProgressId = pendingSharedAction?.type === 'foul'
    ? expandedOpponentChoiceId === 'other-description'
      ? 'infraction'
      : expandedOpponentChoiceId === 'foul-card-recipient' ? 'foul-card'
        : expandedOpponentChoiceId === 'restart-number' ? 'restart-awarded' : expandedOpponentChoiceId
    : pendingSharedAction?.type === 'card' && expandedOpponentChoiceId === 'card-recipient'
      ? 'card-color'
      : expandedOpponentChoiceId;
  const activeOpponentProgressIndex = opponentProgressItems.findIndex(({ id }) => id === opponentActiveProgressId);
  const opponentProgressIndex = activeOpponentProgressIndex >= 0
    ? activeOpponentProgressIndex : Math.max(0, opponentProgressItems.length - 1);
  const opponentActionY = (id: string, y: number) => { opponentSectionYs.current[id] = y; };
  const changeOpponentSelection = (anchorId: string, menuId: string | null = anchorId) => {
    setExpandedOpponentChoiceId(menuId ?? anchorId);
    if (anchorId === 'fouled-player' || anchorId === 'restart-taker' || anchorId === 'turnover-lost') {
      const selectedPlayerId = anchorId === 'fouled-player'
        ? foulVictimPlayerId
        : anchorId === 'restart-taker' ? foulRestartTakerId : turnoverLostPlayerId;
      const onFieldIds = new Set(goalMatchOnField.map((starter) => starter.playerId));
      setFoulPlayerBenchExpanded(!!selectedPlayerId && !onFieldIds.has(selectedPlayerId));
    } else {
      setFoulPlayerBenchExpanded(false);
    }
    if ((menuId ?? anchorId) === 'card-recipient' || (menuId ?? anchorId) === 'foul-card-recipient') {
      setExpandedOpponentCardRecipient(opponentCardRecipientType !== 'player' ? 'coach' : null);
    }
    requestAnimationFrame(() => opponentActionScrollRef.current?.scrollTo({
      y: Math.max(0, opponentSectionYs.current[anchorId] ?? 0),
      animated: true,
    }));
  };
  const playerSummaryName = (id: string | null) => {
    const player = eligiblePlayers.find((candidate) => candidate.id === id);
    return player
      ? `${player.jerseyNumber.trim() ? `#${player.jerseyNumber.trim()} ` : ''}${player.nickname.trim() || player.firstName.trim() || player.lastName.trim()}`
      : '';
  };
  const summaryInfractionLabel = FOUL_INFRACTION_OPTIONS.find(({ id }) => id === opponentInfraction)?.label;
  const summaryRestartLabel = RESTART_OPTIONS.find(({ id }) => id === foulRestartType)?.label;
  const summarySaveTypeLabel = SAVE_TYPE_OPTIONS.find(({ id }) => id === opponentSaveType)?.label;
  const summaryCardRecipientLabel = CARD_RECIPIENT_OPTIONS.find(({ id }) => id === opponentCardRecipientType)?.label;
  const showOpponentCoachChoices =
    (pendingSharedAction?.type === 'card' || (pendingSharedAction?.type === 'foul' && !!opponentCard)) &&
    expandedOpponentCardRecipient === 'coach';
  const chooseOpponentCardRecipientOption = (value: string) => {
    if (value === 'player') {
      setOpponentCardRecipientType('player');
      setExpandedOpponentCardRecipient(null);
      return;
    }
    setOpponentCardRecipientType((current) => current === 'player' ? null : current);
    setExpandedOpponentCardRecipient('coach');
  };
  const chooseOpponentStaffRecipient = (role: 'coach' | 'assistant-coach') => {
    setOpponentCardRecipientType(role);
    setExpandedOpponentCardRecipient(null);
    if (pendingSharedAction?.type === 'card') setOpponentActionPlayer(null);
    setExpandedOpponentChoiceId(pendingSharedAction?.type === 'foul'
      ? eligiblePlayers.length ? 'fouled-player' : 'restart-awarded'
      : null);
  };
  const summarySaveStancesLabel = SAVE_STANCE_OPTIONS.find(({ id }) => id === opponentSaveStances[0])?.label;
  const summaryTackleTypeLabel = TACKLE_TYPE_OPTIONS.find(({ id }) => id === opponentTackleType)?.label;
  const opponentEventSummary: EventSelectionSummaryRow[] = pendingSharedAction?.type === 'foul'
    ? [
        { id: 'infraction', label: 'Foul / violation', value: summaryInfractionLabel ?? 'Choose violation', complete: !!opponentInfraction, onChange: () => changeOpponentSelection('infraction') },
        ...(opponentInfraction === 'other' ? [{ id: 'description', label: 'Description', value: opponentInfractionNotes.trim() || 'Describe what happened', complete: !!opponentInfractionNotes.trim(), onChange: () => changeOpponentSelection('other-description', null) }] : []),
        { id: 'card', label: 'Card', value: opponentCard ? opponentCard === 'yellow' ? 'Yellow card' : 'Red card' : 'No card', complete: true, optional: true, onChange: () => changeOpponentSelection('foul-card') },
        ...(opponentCard ? [
          { id: 'card-recipient', label: 'Card recipient', value: summaryCardRecipientLabel ?? 'Choose recipient', complete: !!opponentCardRecipientType, onChange: () => changeOpponentSelection('foul-card-recipient') },
        ] : []),
        ...(eligiblePlayers.length
          ? [{ id: 'fouled', label: 'Our player fouled', value: playerSummaryName(foulVictimPlayerId) || 'Choose player', complete: !!foulVictimPlayerId, onChange: () => changeOpponentSelection('fouled-player') }]
          : []),
        { id: 'restart', label: 'Restart awarded', value: summaryRestartLabel ?? 'Choose restart', complete: !!foulRestartType, onChange: () => changeOpponentSelection('restart-awarded') },
        ...(eligiblePlayers.length
          ? [{ id: 'restart-taker', label: 'Restart taker', value: playerSummaryName(foulRestartTakerId) || 'Choose player', complete: !!foulRestartTakerId, onChange: () => changeOpponentSelection('restart-taker') }]
          : [{ id: 'restart-number', label: 'Restart taker #', value: foulRestartTakerNumber.trim() || 'Not entered', complete: !!foulRestartTakerNumber.trim(), optional: true, onChange: () => changeOpponentSelection('restart-number') }]),
        { id: 'player', label: 'Opponent player', value: opponentActionPlayer || 'Unassigned', complete: true, optional: true, onChange: () => changeOpponentSelection('opponent-player') },
      ]
    : [
        ...(pendingSharedAction?.type === 'shot' ? [
          {
            id: 'shot-target',
            label: 'Shot target',
            value: opponentShotPairedToSave ? 'On goal · paired save' : opponentShotTarget === null ? 'Optional' : opponentShotTarget ? 'On goal' : 'Off target',
            complete: true,
            optional: !opponentShotPairedToSave,
            ...(opponentShotPairedToSave ? {} : { onChange: () => changeOpponentSelection('shot-target') }),
          },
        ] : []),
        ...(pendingSharedAction?.type === 'card' ? [
          { id: 'card', label: 'Card', value: opponentCard ? opponentCard === 'yellow' ? 'Yellow card' : 'Red card' : 'Choose card', complete: !!opponentCard, onChange: () => changeOpponentSelection('card-color') },
          { id: 'card-recipient', label: 'Card recipient', value: summaryCardRecipientLabel ?? 'Choose recipient', complete: !!opponentCardRecipientType, onChange: () => changeOpponentSelection('card-recipient') },
          ...(opponentCardRecipientType === 'player' ? [
            { id: 'player', label: 'Player carded', value: opponentActionPlayer || 'Unassigned', complete: true, optional: true, onChange: () => changeOpponentSelection('opponent-player') },
          ] : []),
        ] : []),
        ...(pendingSharedAction?.type === 'good-save' ? [
          { id: 'save-type', label: 'Save technique', value: summarySaveTypeLabel ?? 'Optional', complete: true, optional: true, onChange: () => changeOpponentSelection('save-type') },
          { id: 'save-stance', label: 'Stance / movement', value: summarySaveStancesLabel ?? 'Optional', complete: true, optional: true, onChange: () => changeOpponentSelection('save-stance') },
        ] : []),
        ...(pendingSharedAction?.type === 'good-tackle' ? [
          { id: 'tackle-type', label: 'Tackle type', value: summaryTackleTypeLabel ?? 'Optional', complete: true, optional: true, onChange: () => changeOpponentSelection('tackle-type') },
        ] : []),
        ...(eligiblePlayers.length && (
          pendingSharedAction?.type === 'good-tackle' || pendingSharedAction?.type === 'interception'
        ) ? [
          {
            id: 'turnover-lost',
            label: 'Our player who lost possession',
            value: playerSummaryName(turnoverLostPlayerId) || 'Choose player',
            complete: !!turnoverLostPlayerId,
            onChange: () => changeOpponentSelection('turnover-lost'),
          },
        ] : []),
        ...(pendingSharedAction?.type === 'card' && (opponentCardRecipientType === 'coach' || opponentCardRecipientType === 'assistant-coach') ? [] : [
          { id: 'player', label: pendingSharedAction?.type === 'good-save' ? 'Goalkeeper' : 'Opponent player', value: opponentActionPlayer || 'Unassigned', complete: true, optional: true, onChange: () => changeOpponentSelection('opponent-player') },
        ]),
      ];
  const opponentFormComplete = pendingSharedAction?.type === 'card'
    ? !!opponentCard && !!opponentCardRecipientType
    : pendingSharedAction?.type === 'foul'
      ? !!opponentInfraction && (opponentInfraction !== 'other' || !!opponentInfractionNotes.trim()) &&
        !!foulRestartType && (!opponentCard || !!opponentCardRecipientType) &&
        (!eligiblePlayers.length || (!!foulVictimPlayerId && !!foulRestartTakerId))
      : (pendingSharedAction?.type === 'good-tackle' || pendingSharedAction?.type === 'interception')
        ? !eligiblePlayers.length || !!turnoverLostPlayerId
        : true;
  const opponentAddDisabled = (pendingSharedAction?.type === 'card' && !opponentCard) ||
    (pendingSharedAction?.type === 'card' && !opponentCardRecipientType) ||
    ((pendingSharedAction?.type === 'good-tackle' || pendingSharedAction?.type === 'interception') &&
      eligiblePlayers.length > 0 && !turnoverLostPlayerId) ||
    (pendingSharedAction?.type === 'foul' && (
      !opponentInfraction ||
      (opponentInfraction === 'other' && !opponentInfractionNotes.trim()) ||
      !foulRestartType ||
      (!!opponentCard && !opponentCardRecipientType) ||
      (eligiblePlayers.length > 0 && (!foulVictimPlayerId || !foulRestartTakerId))
    ));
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
  const goalBreakdown = useMemo(() => {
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
  }, [activeMatch?.goals]);
  const actionCounts = useMemo(() => {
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
  }, [activeMatch?.actions]);
  const eventTimeline = useMemo(() => {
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
  }, [activeMatch?.actions, activeMatch?.goals, activeMatch?.opponentEvents]);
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

  const addNewMatch = () => {
    const matchId = createMatch();
    selectMatch(matchId);
    setMatchDetailsExpanded(true);
    setIsAddingMatch(true);
    setManageMatchVisible(true);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  };

  const updateCurrentMatch = (patch: Partial<Pick<GameDayMatch, 'opponentId' | 'opponentName' | 'opponentAbbreviation' | 'date' | 'time' | 'location' | 'locationMapsUrl' | 'opponentFormationId' | 'teamSide' | 'kitChoice' | 'periodFormat' | 'opponentRoster' | 'absentPlayerIds' | 'captainPlayerIds' | 'lineupFormationId' | 'starterAssignments'>>) => {
    if (activeMatch) updateMatch(activeMatch.id, patch);
  };

  const openCaptainPicker = () => {
    if (!activeMatch || activeMatch.status === 'ended') return;
    setCaptainDraftIds([...selectedCaptainIds]);
    setCaptainPickerVisible(true);
  };

  const saveCaptainAssignments = () => {
    if (!activeMatch || activeMatch.status === 'ended') return;
    updateCurrentMatch({ captainPlayerIds: normalizeMatchCaptainIds(captainDraftIds) });
    setCaptainPickerVisible(false);
  };

  const chooseMatchSide = (teamSide: 'home' | 'away') => {
    const availableKits = getFieldKitOptions(kit);
    const defaultKit = availableKits.find((option) => option.id === teamSide)?.id
      ?? availableKits[0]?.id
      ?? ('home' as KitChoice);
    const opponent = activeMatch?.opponentId
      ? opponents.find((item) => item.id === activeMatch.opponentId)
      : undefined;
    updateCurrentMatch({
      teamSide,
      kitChoice: defaultKit,
      location: teamSide === 'home'
        ? activeSquad?.homeVenueAddress || (activeSquad?.homeVenueMapsUrl ? 'Home Venue' : '')
        : opponent?.venueAddress || opponent?.name || '',
      locationMapsUrl: teamSide === 'home'
        ? activeSquad?.homeVenueMapsUrl ?? ''
        : opponent?.mapsUrl ?? '',
    });
  };

  const selectOpponent = (opponent: OpponentRecord) => {
    if (!activeMatch) return;
    updateCurrentMatch({
      opponentId: opponent.id,
      opponentName: opponent.name,
      opponentAbbreviation: opponent.abbreviation,
      ...(activeMatch.teamSide === 'away'
        ? {
            location: opponent.venueAddress || opponent.name,
            locationMapsUrl: opponent.mapsUrl,
          }
        : {}),
    });
  };
  const updateSavedOpponent = (opponent: OpponentRecord) => {
    if (activeMatch?.opponentId !== opponent.id) return;
    updateCurrentMatch({
      opponentName: opponent.name,
      opponentAbbreviation: opponent.abbreviation,
      ...(activeMatch.teamSide === 'away'
        ? {
            location: opponent.venueAddress || opponent.name,
            locationMapsUrl: opponent.mapsUrl,
          }
        : {}),
    });
  };
  const openMatchMap = async () => {
    if (!activeMatch) return;
    const url = googleMapsUrlForVenue(activeMatch.location, activeMatch.locationMapsUrl);
    if (!url) return;
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('Could not open Maps', 'Check that a browser or Maps app is available on this device.');
    }
  };

  const openLineupForMatch = () => {
    if (!activeMatch) return;
    selectMatch(activeMatch.id);
    if (activeMatch.status === 'scheduled') {
      router.push({ pathname: '/', params: { matchSetup: activeMatch.id } });
    } else {
      router.push('/');
    }
  };
  const chooseStartingLineup = (lineupId: string) => {
    if (!activeMatch) return;
    const error = addMatchLineupPlan(activeMatch.id, lineupId, 'start', 0);
    setLineupIssue(error);
    if (!error) setStartingLineupPickerVisible(false);
  };
  const focusRequiredMatchLineup = (clearIssue = true) => {
    if (!activeMatch) return;
    if (!players.length) {
      router.push('/team/roster');
      return;
    }
    if (clearIssue) setLineupIssue(null);
    setActiveMatchMenu('lineup');
    setStartingLineupPickerVisible(true);
  };

  const addOpponentPlayer = () => {
    const name = opponentPlayerDraft.trim().slice(0, 48);
    if (!name || !activeMatch) return;
    const alreadyListed = activeMatch.opponentRoster.some((player) => player.toLowerCase() === name.toLowerCase());
    if (!alreadyListed) updateCurrentMatch({ opponentRoster: [...activeMatch.opponentRoster, name] });
    setOpponentPlayerDraft('');
  };

  const removeOpponentPlayer = (name: string) => {
    updateCurrentMatch({
      opponentRoster: activeMatch?.opponentRoster.filter((player) => player !== name) ?? [],
    });
  };

  const removeGoal = (goalId: string, scorerName: string) => {
    if (!activeMatch) return;
    confirmAction(
      'Delete goal?',
      `Remove ${scorerName}’s goal from this match’s stats?`,
      () => deleteGoal(activeMatch.id, goalId),
    );
  };

  const removeMatchAction = (actionId: string, label: string) => {
    if (!activeMatch) return;
    confirmAction(
      'Delete event?',
      `Remove this ${label.toLowerCase()} from the match log?`,
      () => deleteMatchAction(activeMatch.id, actionId),
    );
  };

  const removeOpponentEvent = (eventId: string, type: GameDayMatch['opponentEvents'][number]['type']) => {
    if (!activeMatch) return;
    confirmAction(
      `Delete opponent ${type}?`,
      `Remove this opponent ${type} from the match log?`,
      () => deleteOpponentEvent(activeMatch.id, eventId),
    );
  };

  const removeCurrentMatch = () => {
    if (!activeMatch) return;
    confirmAction(
      'Delete this match?',
      'This also deletes its opponent details and match events. This cannot be undone.',
      () => {
        deleteMatch(activeMatch.id);
        setManageMatchVisible(false);
        setIsAddingMatch(false);
      },
    );
  };

  const startOrResumeMatchClock = () => {
    if (!activeMatch) return;
    if (activeMatch.clockStartedAt) return;
    if (activeMatch.status === 'scheduled') {
      const issue = startMatch(activeMatch.id);
      setLineupIssue(issue);
      if (issue && lineupNeedsSetup) focusRequiredMatchLineup(false);
      return;
    }
    if (nextPeriodStatus) {
      setMatchStatus(activeMatch.id, nextPeriodStatus, teamHalfLengthMinutes);
      return;
    }
    if (isMatchClockPeriod(activeMatch.status)) {
      resumeMatchClock(activeMatch.id);
    }
  };
  const pauseMatchClock = () => {
    if (!activeMatch?.clockStartedAt) return;
    stopMatchClock(activeMatch.id, 'other');
    setClockPauseModalVisible(true);
  };
  const openClockEditor = () => {
    if (!activeMatch) return;
    const seconds = getMatchElapsedSeconds(activeMatch, Date.now());
    setClockMinutesDraft(String(Math.floor(seconds / 60)));
    setClockSecondsDraft(String(seconds % 60).padStart(2, '0'));
    setClockPeriodDraft(activeMatch.status);
    setClockEditModalVisible(true);
  };
  const clockCanStart = !!activeMatch && !clockIsRunning && (
    activeMatch.status === 'scheduled' ||
    isMatchClockPeriod(activeMatch.status) ||
    nextPeriodStatus !== null
  );
  const clockCanRespond = clockIsRunning || clockCanStart;
  const renderClockFace = (compact = false, raised = false, landscape = false) => (
    <View style={styles.scoreboardClock}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={clockIsRunning ? 'Stop clock' : activeMatch?.status === 'scheduled' ? 'Start match clock' : 'Start clock'}
        accessibilityState={{ disabled: !clockCanRespond }}
        disabled={!clockCanRespond}
        hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
        onPress={clockIsRunning ? pauseMatchClock : startOrResumeMatchClock}
        style={styles.clockActionButton}
        testID="gameday-clock-action"
      >
        <MatchClockText
          match={activeMatch}
          style={[
            styles.matchClock,
            compact ? styles.matchClockCompact : null,
            raised ? styles.raisedMatchClock : null,
            raised && compact ? styles.raisedMatchClockCompact : null,
            landscape ? styles.raisedMatchClockLandscape : null,
            { color: colors.foreground },
          ]}
        />
      </Pressable>
      <View
        accessibilityLabel={clockStateLabel}
        accessibilityLiveRegion="polite"
        style={[
          styles.matchStatusBadge,
          {
            backgroundColor: clockStateEmphasized ? colors.primarySoft : colors.secondary,
            borderColor: clockStateEmphasized ? colors.primary : colors.border,
          },
        ]}
        testID="gameday-clock-status"
      >
        <Feather name={clockStateIcon} size={11} color={clockStateEmphasized ? colors.primary : colors.mutedForeground} />
        <Text numberOfLines={1} style={[styles.matchStatus, { color: clockStateEmphasized ? colors.primary : colors.mutedForeground }]}>
          {clockStateLabel}
        </Text>
      </View>
    </View>
  );
  const renderScoreboard = (landscape = false) => (
    <View
      style={[
        compactCardStyle(styles.scoreboard),
        scoreboardLayout === 'compact' ? styles.scoreboardCompact : null,
        landscape ? styles.scoreboardLandscapeCompact : null,
        contentCardPalette(colors),
      ]}
      testID="gameday-scoreboard"
    >
      {landscape || scoreboardLayout === 'scores-up' ? (
        <View style={[styles.scoreboardRaisedRow, landscape ? styles.scoreboardRaisedRowLandscape : null]}>
          {renderScoreTeam(scoreboardSides[0], false, true, landscape)}
          <View style={[styles.scoreboardRaisedClock, landscape ? styles.scoreboardRaisedClockLandscape : null]}>
            {renderClockFace(false, true, landscape)}
            {scoreboardShowPeriod && activeMatch ? (
              <Text
                style={[styles.scorePeriodInline, { color: colors.mutedForeground }]}
                testID="gameday-scoreboard-period"
              >
                {activeMatch.periodFormat === 'quarters' ? 'Quarter' : 'Half'} {getMatchPeriodNumber(activeMatch)}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit match time"
              onPress={openClockEditor}
              style={[
                styles.scoreboardRaisedEditButton,
                landscape ? styles.scoreboardRaisedEditButtonLandscape : null,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
              testID="gameday-edit-clock"
            >
              <Feather name="edit-2" size={12} color={colors.foreground} />
            </Pressable>
          </View>
          {renderScoreTeam(scoreboardSides[1], false, true, landscape)}
        </View>
      ) : (
        <>
          <View
            style={[
              styles.scoreboardClockRow,
              scoreboardLayout === 'compact' ? styles.scoreboardClockRowCompact : null,
              landscape ? styles.scoreboardClockRowLandscape : null,
            landscape ? styles.scoreboardClockRowLandscapeCompact : null,
            ]}
          >
            {renderClockFace(scoreboardLayout === 'compact')}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit match time"
              onPress={openClockEditor}
              style={[
                styles.scoreboardEditButton,
                landscape ? styles.scoreboardEditButtonLandscape : null,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
              testID="gameday-edit-clock"
            >
              <Feather name="edit-2" size={16} color={colors.foreground} />
            </Pressable>
          </View>
          <View style={styles.scoreboardScore}>
            {renderScoreTeam(scoreboardSides[0], scoreboardLayout === 'compact')}
            {scoreboardShowPeriod && activeMatch ? (
              <View style={styles.scorePeriod} testID="gameday-scoreboard-period">
                <Text style={[styles.scorePeriodText, { color: colors.mutedForeground }]}>
                  {activeMatch.periodFormat === 'quarters' ? 'Quarter' : 'Half'}
                </Text>
                <Text style={[styles.scorePeriodNumber, { color: colors.primary }]}>
                  {getMatchPeriodNumber(activeMatch)}
                </Text>
              </View>
            ) : null}
            {renderScoreTeam(scoreboardSides[1], scoreboardLayout === 'compact')}
          </View>
        </>
      )}
      {scoreboardQuickStats.length && matchTeamStats ? (
        <>
        <InsetDivider testID="gameday-scoreboard-quick-stats-divider" />
        <View
          style={styles.scoreboardQuickStats}
          testID="gameday-scoreboard-quick-stats"
        >
          {scoreboardQuickStats.map((stat) => {
            const option = SCOREBOARD_QUICK_STAT_OPTIONS.find(({ id }) => id === stat);
            const values = scoreboardSides.map(({ side }) => {
              const value = matchTeamStats[side][stat];
              return value == null ? '—' : String(value);
            });
            return (
            <View
              key={stat}
              style={[
                styles.scoreboardQuickStatRow,
                landscape ? styles.scoreboardQuickStatRowLandscape : null,
                { borderTopColor: colors.border },
              ]}
            >
                <Text style={[styles.scoreboardQuickStatValue, styles.scoreboardQuickStatSideValue, { color: colors.foreground }]}>
                  {values[0]}
                </Text>
                <Text style={[styles.scoreboardQuickStatLabel, { color: colors.mutedForeground }]}>
                  {option?.label ?? stat}
                </Text>
                <Text style={[styles.scoreboardQuickStatValue, styles.scoreboardQuickStatSideValue, { color: colors.foreground }]}>
                  {values[1]}
                </Text>
              </View>
            );
          })}
        </View>
        </>
      ) : null}
      {captainSummary ? (
        <Text
          numberOfLines={1}
          style={[styles.scoreboardCaptains, { color: colors.mutedForeground }]}
          testID="gameday-match-captains-summary"
        >
          Captains · {captainSummary}
        </Text>
      ) : null}
    </View>
  );
  const renderScoreTeam = (side: typeof scoreboardSides[number], compact = false, raised = false, landscape = false) => (
    <View key={side.side} style={[
      styles.scoreTeam,
      compact ? styles.scoreTeamCompact : null,
      raised ? styles.raisedScoreTeam : null,
    ]} testID={`gameday-score-team-${side.side}`}>
      <Text
        numberOfLines={1}
        style={[
          styles.scoreTeamName,
          landscape ? styles.scoreTeamNameLandscape : null,
          { color: colors.mutedForeground },
        ]}
        testID={`gameday-score-team-name-${side.side}`}
      >
        {side.label}
      </Text>
      <Text style={[
        styles.scoreNumber,
        compact ? styles.scoreNumberCompact : null,
        raised ? (compact ? styles.raisedScoreNumberCompact : styles.raisedScoreNumber) : null,
        landscape ? styles.raisedScoreNumberLandscape : null,
        { color: colors.foreground },
      ]} testID={`gameday-score-team-value-${side.side}`}>{side.score}</Text>
    </View>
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
  const renderMatchCaptains = () => {
    if (!activeMatch) return null;
    const readOnly = activeMatch.status === 'ended';
    return (
      <View style={styles.matchCaptainSection} testID="gameday-captains">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Assign captains. Current captains: ${captainSummary || 'none assigned'}${staleCaptainIds.length ? ', review required' : ''}`}
          accessibilityHint={readOnly ? 'Captain assignments are read-only after a match ends' : 'Choose up to three players from the starting lineup or bench'}
          accessibilityState={{ disabled: readOnly }}
          disabled={readOnly}
          onPress={openCaptainPicker}
          style={[
            styles.matchCaptainButton,
            {
              backgroundColor: colors.secondary,
              borderColor: colors.border,
              opacity: readOnly ? 0.68 : 1,
            },
          ]}
          testID="gameday-assign-captains"
        >
          <View style={[styles.matchCaptainIcon, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.matchCaptainIconLetter, { color: colors.primary }]}>C</Text>
          </View>
          <View style={styles.matchCaptainButtonCopy}>
            <Text style={[styles.matchCaptainButtonTitle, { color: colors.foreground }]}>Assign Captains</Text>
            <Text
              numberOfLines={2}
              style={[
                styles.matchCaptainButtonSummary,
                { color: staleCaptainIds.length ? colors.destructive : colors.mutedForeground },
              ]}
              testID="gameday-captain-summary"
            >
              {captainSummary || 'None assigned'}{staleCaptainIds.length ? ' · Review needed' : ''}
            </Text>
          </View>
          <Text style={[styles.matchCaptainCount, { color: colors.mutedForeground }]} testID="gameday-captain-count">
            {selectedCaptainIds.length}/3
          </Text>
          <Feather name={readOnly ? 'lock' : 'chevron-right'} size={17} color={colors.mutedForeground} />
        </Pressable>
      </View>
    );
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
  const renderLineupContent = () => activeMatch ? (
    <View style={styles.lineupSectionContent} testID="gameday-lineup-section">
      {lineupIssue ? <Text accessibilityRole="alert" style={[styles.body, { color: colors.destructive }]}>{lineupIssue}</Text> : null}
      {activeMatch.status === 'scheduled' ? (
            <>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Unavailable</Text>
              <View style={styles.rosterChips}>
                {players.map((player) => {
                  const absent = activeMatch.absentPlayerIds.includes(player.id);
                  const name = player.nickname || player.firstName || player.lastName || 'Player';
                  const palette = nestedSubmenuChoicePalette(colors, absent);
                  return (
                    <Pressable
                      key={player.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: absent }}
                      accessibilityLabel={`${name}, ${absent ? 'unavailable' : 'available'}`}
                      onPress={() => updateCurrentMatch({
                        absentPlayerIds: absent
                          ? activeMatch.absentPlayerIds.filter((id) => id !== player.id)
                          : [...activeMatch.absentPlayerIds, player.id],
                      })}
                      style={[
                        styles.rosterChip,
                        styles.unavailablePlayerChip,
                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                      ]}
                      testID={`gameday-unavailable-player-${player.id}`}
                    >
                      <Text style={[
                        styles.rosterChipText,
                        styles.unavailablePlayerChipText,
                        { color: palette.textColor },
                      ]}>{absent ? '× ' : ''}{name}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <InsetDivider testID="gameday-lineup-divider-starting" />
              <View style={styles.startingLineupCard}>
                <View style={styles.startingLineupHeaderRow}>
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Starting lineup</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Edit or create a lineup"
                    onPress={openLineupForMatch}
                    style={[styles.startingLineupEditButton, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                    testID="gameday-set-lineup"
                  >
                    <Feather name="edit-3" size={14} color={colors.primary} />
                    <Text style={[styles.startingLineupEditText, { color: colors.foreground }]}>Edit / Create</Text>
                  </Pressable>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Choose a saved starting lineup"
                  accessibilityHint="Opens the lineup picker"
                  testID="gameday-starting-lineup-toggle"
                  onPress={() => setStartingLineupPickerVisible(true)}
                  style={[
                    styles.startingLineupDropdown,
                    {
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[styles.startingLineupName, { color: colors.foreground }]}>
                      {savedStartingPlan?.name === 'Current pitch'
                        ? 'Current lineup'
                        : savedStartingPlan?.name ?? (hasSavedMatchAssignments
                          ? 'Current lineup'
                          : startingLineupPreview.length ? 'Current lineup preview' : 'Choose a saved lineup')}
                    </Text>
                    <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                      {startingLineupPreview.length} players · {matchLineupFormation.name} · {!hasStartingLineupSelection ? 'Not applied' : startingLineupHasUnavailablePlayer ? 'Review lineup' : 'Set for kickoff'}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
                </Pressable>
              </View>
              {startingLineupPreview.length === 0 ? (
                <Text style={[styles.body, { color: colors.mutedForeground }]}>
                  Select or create a lineup with available players before starting the match.
                </Text>
              ) : null}
              {renderMatchCaptains()}
            </>
          ) : (
            <>
              <View style={styles.liveLineupStatus}>
                <View style={styles.flex}>
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Current lineup</Text>
                  <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                    {matchLineupFormation.name} · {onField.length} players on field
                  </Text>
                </View>
              </View>
              <View style={styles.lineupToolsActions} testID="gameday-live-lineup-actions">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit or create saved lineups"
                  onPress={openLineupForMatch}
                  style={[styles.lineupToolsAction, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                  testID="gameday-manage-saved-lineups"
                >
                  <Feather name="edit-3" size={14} color={colors.primary} />
                  <Text style={[styles.startingLineupEditText, { color: colors.foreground }]}>Edit / Create</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Choose a saved lineup for this match"
                  onPress={() => {
                    setSubstitutionModalInitialMode('saved');
                    setSubstitutionModalVisible(true);
                  }}
                  style={[styles.lineupToolsAction, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                  testID="gameday-use-saved-lineup"
                >
                  <Feather name="folder" size={14} color={colors.primary} />
                  <Text style={[styles.startingLineupEditText, { color: colors.foreground }]}>Use saved lineup</Text>
                </Pressable>
              </View>
              {renderMatchCaptains()}
            </>
          )}
            {activeMatch.status !== 'scheduled' ? (
              <>
                <InsetDivider testID="gameday-lineup-divider-history" />
                <View style={styles.lineupInfoModeRow} testID="gameday-lineup-info-mode">
                  {([
                    ['history', 'History', 'clock'],
                    ['minutes', 'Minutes', 'bar-chart-2'],
                  ] as const).map(([id, label, icon]) => {
                    const selected = lineupInfoMode === id;
                    const palette = nestedSubmenuChoicePalette(colors, selected);
                    return (
                      <Pressable
                        key={id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setLineupInfoMode(id)}
                        style={[
                          styles.lineupInfoModeButton,
                          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                        ]}
                        testID={`gameday-lineup-info-${id}`}
                      >
                        <Feather name={icon} size={14} color={palette.textColor} />
                        <Text style={[styles.startingLineupEditText, { color: palette.textColor }]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {lineupInfoMode === 'history' ? (
                  <>
                    <MatchLineupPlanner
                      key={activeMatch.id}
                      match={activeMatch}
                      openRequest={planOpenRequest}
                      allowPlanning={false}
                      inlineHistory
                    />
                    {!getMatchLineupHistory(activeMatch).length &&
                      !(activeMatch.lineupPlans ?? []).some((plan) => plan.timing !== 'start') ? (
                        <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                          No lineup changes have been recorded yet.
                        </Text>
                      ) : null}
                  </>
                ) : (
                  <MatchLineupMinutes
                    match={activeMatch}
                    participants={matchParticipants}
                    onField={onField}
                  />
                )}
              </>
            ) : (
            <MatchLineupPlanner
              key={activeMatch.id}
              match={activeMatch}
              openRequest={planOpenRequest}
              allowPlanning={false}
            />
      )}
    </View>
  ) : null;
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
