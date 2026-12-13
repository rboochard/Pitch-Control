import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Linking, Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions, type StyleProp, type TextStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { GoalEntryModal } from '@/components/GoalEntryModal';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { MatchActionModal } from '@/components/MatchActionModal';
import { CoachRecipientChoices } from '@/components/CoachRecipientChoices';
import { MatchLineupPlanner } from '@/components/MatchLineupPlanner';
import { MatchSubstitutionPlanner } from '@/components/MatchSubstitutionPlanner';
import { MatchSubstitutionModal } from '@/components/MatchSubstitutionModal';
import { MatchCaptainPicker } from '@/components/MatchCaptainPicker';
import { PlayerMarker } from '@/components/KitColors';
import { PitchMarkings, PITCH_ASPECT_RATIO } from '@/components/PitchMarkings';
import { OpponentManagerModal } from '@/components/OpponentManagerModal';
import { DateTimePickerButton } from '@/components/DateTimePickerButton';
import { EventChoiceMenu, type EventChoiceOption } from '@/components/EventChoiceMenu';
import { FoulInfractionMenu } from '@/components/FoulInfractionMenu';
import { EventProgress } from '@/components/EventProgress';
import { EventSelectionSummary, type EventSelectionSummaryRow } from '@/components/EventSelectionSummary';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import {
  nestedSubmenuChoicePalette,
  nestedSubmenuTogglePalette,
  selectableCardPalette,
  submenuChoicePalette,
  submenuTogglePalette,
} from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { getMatchGoalkeeperAtMoment, getMatchLineupHistory } from '@/data/matchLineups';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { SCREEN_STACK_GAP, ScreenContextRow, ScreenHeader, ScreenHeaderContextGroup, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { TopMenuButton, TopMenuRow } from '@/components/TopMenuRow';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { InsetDivider } from '@/components/InsetDivider';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import {
  formatSeasonRosterPath,
  generateTeamAbbreviation,
  googleMapsUrlForVenue,
  TEAM_WARMUP_CATEGORIES,
  type OpponentRecord,
} from '@/data/organizations';
import { lineupPlayerName } from '@/data/lineupDisplay';
import {
  getScoreboardSides,
  SCOREBOARD_LAYOUT_OPTIONS,
  SCOREBOARD_LABEL_OPTIONS,
  SCOREBOARD_QUICK_STAT_OPTIONS,
  SCOREBOARD_SIDE_OPTIONS,
} from '@/data/scoreboardDisplay';
import { getFieldKitOptions, getKitForChoice, type KitChoice } from '@/data/kit';
import { FORMATIONS, formationDisplayName } from '@/data/squad';
import { getMatchTeamStats } from '@/data/playerStats';
import { usePerformanceScreenCommit } from '@/data/performanceDiagnostics';
import {
  getAvailableMatchPlayers,
  getMatchElapsedSeconds,
  getMatchClockTickDelayMs,
  getMatchOnField,
  getMatchPeriodNumber,
  getMatchPlayerMinutes,
  getMatchStartingLineup,
  getDefaultHalfLengthMinutes,
  normalizeMatchCaptainIds,
  isMatchClockPeriod,
  isMatchInProgress,
  CLOCK_PAUSE_REASONS,
  FOUL_INFRACTION_OPTIONS,
  ASSIST_TYPE_OPTIONS,
  GOAL_TYPE_OPTIONS,
  MATCH_ACTION_OPTIONS,
  MATCH_PERIOD_OPTIONS,
  CARD_RECIPIENT_OPTIONS,
  RESTART_OPTIONS,
  SAVE_STANCE_OPTIONS,
  SAVE_TYPE_OPTIONS,
  TACKLE_TYPE_OPTIONS,
  type ClockPauseReason,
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
import { getRestartRule } from '@/data/restartRules';
import { useSquadSelection } from '@/store/SquadContext';
import { formatDateTime, formatIsoDate, parseDisplayDate } from '@/data/dateFormat';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { getScreenContentBottomPadding, isWideWorkspace, MAX_SCREEN_CONTENT_WIDTH } from '@/constants/responsive';

const CARD_RECIPIENT_MENU_OPTIONS: EventChoiceOption[] = [
  { id: 'player', label: 'Player' },
  { id: 'coach', label: 'Coach' },
];

const MATCH_EVENT_ICONS: Record<MatchActionType | 'goal', (typeof APP_ICON_REGISTRY.matchEvents)[keyof typeof APP_ICON_REGISTRY.matchEvents]> =
  APP_ICON_REGISTRY.matchEvents;
function displayMatchName(match: GameDayMatch, dateFormat: 'MDY' | 'DMY'): string {
  const opponent = match.opponentName.trim() || 'Opponent TBD';
  return `vs. ${opponent} · ${matchDateLabel(match.date, dateFormat)}`;
}

function matchDateLabel(date: string, dateFormat: 'MDY' | 'DMY'): string {
  if (!date) return 'Date not set';
  return formatIsoDate(date, dateFormat) || 'Date not set';
}

function localDateToIso(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function parseMatchTime(value: string): Date {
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

function formatPickerTime(value: Date): string {
  return value.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

function periodEndAction(match: Pick<GameDayMatch, 'status' | 'periodFormat'>): { status: MatchStatus; label: string } | null {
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

function nextPlayingPeriodStatus(status: MatchStatus, periodFormat: GameDayMatch['periodFormat']): MatchStatus | null {
  if (periodFormat === 'quarters') {
    if (status === 'quarter-break') return 'second-quarter';
    if (status === 'halftime') return 'third-quarter';
    if (status === 'three-quarter-break') return 'fourth-quarter';
  } else if (status === 'halftime') {
    return 'second-half';
  }
  return null;
}

function matchPeriodChoices(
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

function matchPeriodOptionLabel(status: MatchStatus, periodFormat: GameDayMatch['periodFormat']): string {
  return matchPeriodChoices(periodFormat).find((option) => option.status === status)?.label ?? 'Not started';
}

function suggestMatchPeriodForTime(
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

function actionParticipants(action: GameDayMatch['actions'][number]): string {
  if (action.type === 'good-pass') {
    return `${action.fromPlayerName ?? 'Unknown passer'} → ${action.toPlayerName ?? 'Unknown receiver'}`;
  }
  if (action.type === 'card' && action.cardRecipientType !== 'player') {
    return CARD_RECIPIENT_OPTIONS.find(({ id }) => id === action.cardRecipientType)?.label ?? 'Card recipient not recorded';
  }
  return action.playerName ?? 'Unknown player';
}

function cardRecipientText(type: CardRecipientType | null): string {
  return CARD_RECIPIENT_OPTIONS.find(({ id }) => id === type)?.label ?? '';
}

function confirmAction(title: string, message: string, action: () => void): void {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${message}`)) action();
  } else {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: action },
    ]);
  }
}

const MatchClockText = React.memo(function MatchClockText({
  match,
  style,
}: {
  match: GameDayMatch | null;
  style: StyleProp<TextStyle>;
}) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const clockStartedAt = match?.clockStartedAt;
    if (!clockStartedAt) return;

    let timer: ReturnType<typeof setTimeout> | null = null;
    let disposed = false;
    const scheduleNextTick = () => {
      if (disposed || AppState.currentState !== 'active') return;
      timer = setTimeout(() => {
        if (disposed) return;
        setTick((tick) => tick + 1);
        scheduleNextTick();
      }, getMatchClockTickDelayMs(clockStartedAt));
    };
    const subscription = AppState.addEventListener('change', (state) => {
      if (timer) clearTimeout(timer);
      timer = null;
      if (state === 'active') {
        setTick((tick) => tick + 1);
        scheduleNextTick();
      }
    });
    scheduleNextTick();
    return () => {
      disposed = true;
      if (timer) clearTimeout(timer);
      subscription.remove();
    };
  }, [match?.clockStartedAt]);

  const seconds = match ? getMatchElapsedSeconds(match) : 0;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  return (
    <Text style={style} testID="gameday-match-time">
      {clock}
    </Text>
  );
});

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
  const [, setMinuteClockTick] = useState(0);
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
  const toggleOpponentMenu = (id: string) => {
    const nextId = expandedOpponentChoiceId === id ? null : id;
    setExpandedOpponentChoiceId(nextId);
    if (id === 'card-recipient' || id === 'foul-card-recipient') {
      setExpandedOpponentCardRecipient(nextId && opponentCardRecipientType !== 'player' ? 'coach' : null);
    }
  };
  const nextOpponentChoiceId = (id: string, optionId: string): string | null => {
    const afterOptionalCard = eligiblePlayers.length ? 'fouled-player' : 'restart-awarded';
    if (id === 'infraction') return optionId === 'other' ? 'other-description' : 'foul-card';
    if (id === 'foul-card') return optionId === 'none' ? afterOptionalCard : 'foul-card-recipient';
    if (id === 'foul-card-recipient') return optionId === 'coach'
      ? id
      : eligiblePlayers.length ? 'fouled-player' : 'restart-awarded';
    if (id === 'fouled-player') return 'restart-awarded';
    if (id === 'restart-awarded') return eligiblePlayers.length ? 'restart-taker' : 'opponent-player';
    if (id === 'restart-taker' || id === 'restart-number') return 'opponent-player';
    if (id === 'shot-target') return 'opponent-player';
    if (id === 'save-type') return 'save-stance';
    if (id === 'tackle-type') return 'turnover-lost';
    if (id === 'turnover-lost') return 'opponent-player';
    if (id === 'save-stance') return 'opponent-player';
    if (id === 'card-color') return 'card-recipient';
    if (id === 'card-recipient') return optionId === 'coach' ? id : 'opponent-player';
    return null;
  };
  const renderOpponentChoiceMenu = (
    id: string,
    label: string,
    value: string | null,
    options: readonly EventChoiceOption[],
    onSelect: (optionId: string) => void,
    optional = false,
    placeholder = 'Choose',
  ) => (
    <EventChoiceMenu
      id={id}
      label={label}
      value={value}
      options={options}
      expanded={expandedOpponentChoiceId === id}
      onToggle={toggleOpponentMenu}
      onSelect={(optionId) => {
        onSelect(optionId);
        setExpandedOpponentChoiceId(nextOpponentChoiceId(id, optionId));
      }}
      optional={optional}
      placeholder={placeholder}
      testIDPrefix={`opponent-${id}`}
    />
  );
  const renderOpponentTextMenu = (
    id: string,
    label: string,
    value: string,
    placeholder: string,
    onChangeText: (value: string) => void,
    nextId: string | null,
    keyboardType?: 'default' | 'number-pad',
    testID?: string,
  ) => {
    const hasValue = !!value.trim();
    const options = hasValue ? [{ id: 'entered', label: value.trim() }] : [];
    return (
      <View onLayout={(event) => opponentActionY(id, event.nativeEvent.layout.y)}>
        <EventChoiceMenu
          id={id}
          label={label}
          value={hasValue ? 'entered' : null}
          options={options}
          expanded={expandedOpponentChoiceId === id}
          onToggle={toggleOpponentMenu}
          onSelect={() => {}}
          placeholder={placeholder}
          testIDPrefix={`opponent-${id}`}
        >
          <TextInput
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={() => setExpandedOpponentChoiceId(nextId)}
            keyboardType={keyboardType}
            returnKeyType="done"
            placeholder={placeholder}
            placeholderTextColor={colors.mutedForeground}
            maxLength={keyboardType === 'number-pad' ? 3 : 240}
            multiline={keyboardType !== 'number-pad'}
            style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
            testID={testID}
          />
        </EventChoiceMenu>
      </View>
    );
  };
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
  const renderFoulTeamPlayerMenu = (
    id: 'fouled-player' | 'restart-taker' | 'turnover-lost',
    label: string,
    selectedId: string | null,
    onSelect: (playerId: string) => void,
    placeholder = 'Choose player',
  ) => {
    const options = eligiblePlayers.map((player) => ({
      id: player.id,
      label: `${player.jerseyNumber.trim() ? `#${player.jerseyNumber.trim()} ` : ''}${player.nickname.trim() || player.firstName.trim() || player.lastName.trim()}`,
    }));
    const fieldIds = new Set(foulPickerOnField.map((starter) => starter.playerId));
    const benchPlayers = eligiblePlayers.filter((player) => !fieldIds.has(player.id));
    const sortedRows = foulPickerFormation
      ? keeperAtTop ? foulPickerFormation.rows : [...foulPickerFormation.rows].reverse()
      : [];
    const startersBySlot = new Map(foulPickerOnField.map((starter) => [starter.slotId, starter]));
    const selectPlayer = (playerId: string) => {
      onSelect(playerId);
      setFoulPlayerBenchExpanded(false);
      setExpandedOpponentChoiceId(nextOpponentChoiceId(id, playerId));
    };
    if (!foulPickerFormation || !foulPickerOnField.length) {
      return (
        <View onLayout={(event) => opponentActionY(id, event.nativeEvent.layout.y)}>
          {renderOpponentChoiceMenu(id, label, selectedId, options, selectPlayer, false, placeholder)}
        </View>
      );
    }
    return (
      <View onLayout={(event) => opponentActionY(id, event.nativeEvent.layout.y)}>
        <EventChoiceMenu
          id={id}
          label={label}
          value={selectedId}
          options={options}
          expanded={expandedOpponentChoiceId === id}
          onToggle={toggleOpponentMenu}
          onSelect={selectPlayer}
          placeholder={placeholder}
          testIDPrefix={`opponent-${id}`}
        >
          <View
            style={[
              styles.foulFormationPitch,
              foulPickerFormation.custom ? styles.customFoulFormationPitch : null,
              { backgroundColor: colors.pitch, borderColor: colors.pitchLine },
            ]}
            testID={`opponent-${id}-formation-picker`}
          >
            {foulPickerFormation.custom ? (
              <>
                <PitchMarkings color={colors.pitchLine} testID={`opponent-${id}-custom-pitch-markings`} />
                {foulPickerFormation.rows.flatMap((row) => row.slots.map((slot) => {
                  const starter = startersBySlot.get(slot.id);
                  const player = starter && eligiblePlayers.find((candidate) => candidate.id === starter.playerId);
                  if (!starter || !player) return null;
                  const selected = selectedId === player.id;
                  const name = lineupPlayerName(player, lineupDisplay) || player.nickname.trim() || player.firstName.trim() || 'Player';
                  return (
                    <Pressable
                      key={player.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${name}, ${slot.displayName || starter.positionCode}`}
                      accessibilityState={{ selected }}
                      onPress={() => selectPlayer(player.id)}
                      style={({ pressed }) => [
                        styles.foulFormationPlayer,
                        styles.customFoulFormationPlayer,
                        {
                          left: `${slot.x ?? 50}%`,
                          top: `${keeperAtTop ? 100 - (slot.y ?? 50) : slot.y ?? 50}%`,
                          opacity: pressed ? 0.72 : 1,
                        },
                      ]}
                      testID={`opponent-${id}-option-${player.id}`}
                    >
                      <View style={[styles.foulMarkerWrap, selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null]}>
                        <PlayerMarker
                          shape={lineupDisplay.markerShape}
                          color={starter.positionCode === 'GK' ? displayKit.keeper : displayKit.outfield}
                          number={lineupDisplay.number ? player.jerseyNumber : ''}
                          size={38}
                        />
                      </View>
                      <Text numberOfLines={1} style={[styles.foulFormationPlayerName, { color: colors.pitchText }]}>
                        {name} · {slot.displayName || starter.positionCode}
                      </Text>
                    </Pressable>
                  );
                }))}
              </>
            ) : sortedRows.map((row) => {
              const slots = keeperAtTop ? [...row.slots].reverse() : row.slots;
              const rowPlayers = slots.flatMap((slot) => {
                const starter = startersBySlot.get(slot.id);
                const player = starter ? eligiblePlayers.find((candidate) => candidate.id === starter.playerId) : null;
                return starter && player ? [{ starter, player }] : [];
              });
              if (!rowPlayers.length) return null;
              return (
                <View key={row.label} style={styles.foulFormationLine}>
                  {rowPlayers.map(({ starter, player }) => {
                    const selected = selectedId === player.id;
                    const name = lineupPlayerName(player, lineupDisplay) || player.nickname.trim() || player.firstName.trim() || 'Player';
                    return (
                      <Pressable
                        key={player.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${name}, ${starter.positionCode}`}
                        accessibilityState={{ selected }}
                        onPress={() => selectPlayer(player.id)}
                        style={({ pressed }) => [styles.foulFormationPlayer, { opacity: pressed ? 0.72 : 1 }]}
                        testID={`opponent-${id}-option-${player.id}`}
                      >
                        <View style={[styles.foulMarkerWrap, selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null]}>
                          <PlayerMarker
                            shape={lineupDisplay.markerShape}
                            color={starter.positionCode === 'GK' ? displayKit.keeper : displayKit.outfield}
                            number={lineupDisplay.number ? player.jerseyNumber : ''}
                            size={38}
                          />
                        </View>
                        <Text numberOfLines={1} style={[styles.foulFormationPlayerName, { color: colors.pitchText }]}>
                          {name} · {starter.positionCode}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              );
            })}
          </View>
          {benchPlayers.length ? (
            <View style={[styles.foulFormationBench, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: foulPlayerBenchExpanded }}
                onPress={() => setFoulPlayerBenchExpanded((expanded) => !expanded)}
                style={[
                  styles.foulFormationBenchHeader,
                  {
                    backgroundColor: submenuTogglePalette(colors, foulPlayerBenchExpanded).backgroundColor,
                    borderColor: submenuTogglePalette(colors, foulPlayerBenchExpanded).borderColor,
                    borderWidth: 1,
                    borderRadius: 8,
                  },
                ]}
                testID="opponent-foul-picker-bench-toggle"
              >
                <Text style={[styles.foulFormationBenchLabel, { color: colors.mutedForeground }]}>
                  Bench · {benchPlayers.length}
                </Text>
                <Feather
                  name={foulPlayerBenchExpanded ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={submenuTogglePalette(colors, foulPlayerBenchExpanded).chevronColor}
                />
              </Pressable>
              {foulPlayerBenchExpanded ? (
                <View style={styles.foulFormationLine}>
                  {benchPlayers.map((player) => {
                    const selected = selectedId === player.id;
                    const name = lineupPlayerName(player, lineupDisplay) || player.nickname.trim() || player.firstName.trim() || 'Player';
                    return (
                      <Pressable
                        key={player.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${name}, bench`}
                        accessibilityState={{ selected }}
                        onPress={() => selectPlayer(player.id)}
                        style={({ pressed }) => [styles.foulFormationPlayer, { opacity: pressed ? 0.72 : 1 }]}
                        testID={`opponent-${id}-option-${player.id}`}
                      >
                        <View style={[styles.foulMarkerWrap, selected ? { borderColor: colors.primary, backgroundColor: colors.primarySoft } : null]}>
                          <PlayerMarker
                            shape={lineupDisplay.markerShape}
                            color={displayKit.outfield}
                            number={lineupDisplay.number ? player.jerseyNumber : ''}
                            size={38}
                          />
                        </View>
                        <Text numberOfLines={1} style={[styles.foulFormationPlayerName, { color: colors.foreground }]}>
                          {name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
          ) : null}
        </EventChoiceMenu>
      </View>
    );
  };
  useEffect(() => {
    const match = activeMatch;
    const clockStartedAt = activeMatch?.clockStartedAt;
    if (!match || !clockStartedAt) return;
    const startedAtMs = Date.parse(clockStartedAt);
    if (!Number.isFinite(startedAtMs)) return;

    let timer: ReturnType<typeof setTimeout>;
    let cancelled = false;
    const scheduleNextMinute = () => {
      const now = Date.now();
      const elapsedSeconds = getMatchElapsedSeconds(match, now);
      const elapsedMilliseconds = Math.max(0, now - startedAtMs);
      const delayToNextMinute =
        (60 - (elapsedSeconds % 60)) * 1000 - (elapsedMilliseconds % 1000);
      timer = setTimeout(() => {
        if (cancelled) return;
        setMinuteClockTick((tick) => tick + 1);
        scheduleNextMinute();
      }, Math.max(1, delayToNextMinute));
    };
    scheduleNextMinute();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeMatch?.clockStartedAt, activeMatch?.elapsedSeconds]);
  const matchSeconds = activeMatch ? getMatchElapsedSeconds(activeMatch) : 0;
  const currentMinute = Math.floor(matchSeconds / 60);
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
  const dueLineupPlans = (activeMatch?.lineupPlans ?? []).filter((plan) => !plan.appliedAt &&
    activeMatch && isMatchInProgress(activeMatch.status) &&
    (plan.timing === 'minute' ? matchSeconds >= plan.minute * 60
      : plan.timing === 'halftime' && ['halftime', 'second-half', 'third-quarter', 'three-quarter-break', 'fourth-quarter'].includes(activeMatch.status)));
  const onField = useMemo(() => activeMatch ? getMatchOnField(activeMatch) : [], [
    activeMatch?.startingLineup,
    activeMatch?.substitutions,
    activeMatch?.lineupChanges,
  ]);
  const currentGoalkeeperId = onField.find((entry) => entry.positionCode === 'GK')?.playerId ?? null;
  const playerMinutes = useMemo(() => {
    if (!activeMatch) return new Map<string, number>();
    return getMatchPlayerMinutes(activeMatch);
  }, [activeMatch?.startingLineup, activeMatch?.substitutions, activeMatch?.lineupChanges, activeMatch?.elapsedSeconds, activeMatch?.clockStartedAt, currentMinute]);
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
      <View style={styles.eventList} testID="gameday-event-log-list">
        {eventTimeline.length ? eventTimeline.map((event) => (
            <View key={event.id} style={[styles.goalRow, { borderColor: colors.border }]} testID={`gameday-event-${event.id}`}>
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
        )) : (
          <Text style={[styles.body, { color: colors.mutedForeground }]}>No events yet.</Text>
        )}
      </View>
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
    setClockMinutesDraft(String(Math.floor(matchSeconds / 60)));
    setClockSecondsDraft(String(matchSeconds % 60).padStart(2, '0'));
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
  const renderTeamEventGroup = (
    team: typeof scoreboardSides[number],
    landscape = false,
  ) => (
    <View
      key={team.side}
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
            onPress={() => recordQuickEvent(team.side, type)}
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
  const renderOtherEventActions = (landscape = false) => (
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
              if (asksTeam) beginSharedAction(option.id as 'shot' | 'foul' | 'interception');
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
  const renderOtherEventsLandscape = () => (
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
      {renderOtherEventActions(true)}
    </View>
  );
  const renderEventTrackingContent = () => activeMatch ? (
    <View style={[styles.eventTrackingContent, contentCardPalette(colors)]} testID="gameday-event-tracking">
      {showEventTrackingHeader ? (
        <Text testID="gameday-track-events-heading" style={[styles.cardTitle, { color: colors.foreground }]}>Track Events</Text>
      ) : null}
      <View style={styles.eventTeamsRow}>
        {scoreboardSides.map((team) => renderTeamEventGroup(team))}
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
      {renderOtherEventActions()}
    </View>
  ) : null;
  const watchSyncPalette = submenuTogglePalette(colors, watchSyncExpanded);
  const renderWearableSyncIssues = () => wearableSyncIssues.length > 0 ? (
    <View
      style={[styles.watchSyncCard, contentCardPalette(colors)]}
      testID="gameday-watch-sync-issues"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: watchSyncExpanded }}
        onPress={() => setWatchSyncExpanded((expanded) => !expanded)}
        style={[
          styles.watchSyncHeader,
          {
            backgroundColor: watchSyncPalette.backgroundColor,
            borderColor: watchSyncPalette.borderColor,
            borderWidth: 1,
            borderRadius: 10,
            paddingHorizontal: 8,
          },
        ]}
      >
        <View style={styles.watchSyncHeaderText}>
          <Text style={[styles.watchSyncTitle, { color: colors.foreground }]}>
            Watch Sync · {wearableSyncIssues.length} need attention
          </Text>
          <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>
            Events are kept on the watch until the phone accepts them.
          </Text>
        </View>
        <Feather name={watchSyncExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={watchSyncPalette.chevronColor} />
      </Pressable>
      {watchSyncExpanded ? (
        <View style={styles.watchSyncIssues}>
          {(allWatchSyncIssuesVisible ? wearableSyncIssues : wearableSyncIssues.slice(0, 5)).map((issue) => {
            const issueMatch = issue.matchId
              ? matches.find((match) => match.id === issue.matchId)
              : null;
            const matchLabel = issueMatch
              ? `${issueMatch.opponentName.trim() || 'Opponent'} · ${issueMatch.status.replace(/-/g, ' ')}`
              : issue.matchId
                ? `Match not found on phone · ${issue.matchId.slice(0, 8)}`
                : 'Match not identified';
            const eventLabel = issue.kind === 'good-pass'
              ? 'Key pass'
              : issue.kind.replace(/-/g, ' ');
            const eventTime = issue.recordedAt && Number.isFinite(Date.parse(issue.recordedAt))
              ? formatDateTime(issue.recordedAt, dateFormat)
              : null;
            return (
              <View key={issue.key} style={[styles.watchSyncIssue, { borderTopColor: colors.border }]}>
                <Text style={[styles.watchSyncIssueTitle, { color: colors.foreground }]}>
                  {eventLabel}{eventTime ? ` · ${eventTime}` : ''}
                </Text>
                <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>
                  For: {matchLabel}
                </Text>
                <Text style={[styles.watchSyncReason, { color: colors.foreground }]}>
                  {issue.reason}
                </Text>
              </View>
            );
          })}
          {wearableSyncIssues.length > 5 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setAllWatchSyncIssuesVisible((visible) => !visible)}
              style={styles.watchSyncMore}
            >
              <Text style={[styles.watchSyncMoreText, { color: colors.primary }]}>
                {allWatchSyncIssuesVisible
                  ? 'Show fewer events'
                  : `Show all ${wearableSyncIssues.length} events`}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  ) : null;
  const renderWearableSyncReview = () => {
    if (!wearableSyncReviewRequired) return null;
    const importableIds = wearableSyncReviewItems
      .filter((issue) => issue.canImport && issue.eventId)
      .map((issue) => issue.eventId as string);
    const allImportableSelected = importableIds.length > 0 &&
      importableIds.every((id) => selectedWatchSyncReviewIds.includes(id));
    return (
    <View
      style={[styles.watchSyncCard, contentCardPalette(colors)]}
      testID="gameday-watch-sync-review"
    >
      <Text style={[styles.watchSyncTitle, { color: colors.foreground }]}>
        Review {wearableSyncReviewItems.length} queued watch events
      </Text>
      <EventProgress
        title="Watch event review"
        steps={['Review', 'Select', 'Finish']}
        activeIndex={selectedWatchSyncReviewIds.length > 0 ? 1 : 0}
      />
      <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>
        Choose which older events to import. Unchecked events stay on the watch; new events sync automatically.
      </Text>
      <View style={styles.watchSyncIssues}>
        {(allWatchSyncReviewVisible ? wearableSyncReviewItems : wearableSyncReviewItems.slice(0, 5)).map((issue) => {
          const issueMatch = issue.matchId
            ? matches.find((match) => match.id === issue.matchId)
            : null;
          const matchLabel = issueMatch
            ? `${issueMatch.opponentName.trim() || 'Opponent'} · ${issueMatch.status.replace(/-/g, ' ')}`
            : issue.matchId
              ? `Match not found on phone · ${issue.matchId.slice(0, 8)}`
              : 'Match not identified';
          const eventLabel = issue.kind === 'good-pass'
            ? 'Key pass'
            : issue.kind.replace(/-/g, ' ');
          const eventTime = issue.recordedAt && Number.isFinite(Date.parse(issue.recordedAt))
            ? formatDateTime(issue.recordedAt, dateFormat)
            : null;
          const selected = issue.eventId !== null &&
            selectedWatchSyncReviewIds.includes(issue.eventId);
          return (
            <View key={issue.key} style={[styles.watchSyncIssue, { borderTopColor: colors.border }]}>
              <View style={styles.watchSyncReviewTitleRow}>
                <Text style={[styles.watchSyncIssueTitle, { color: colors.foreground, flex: 1 }]}>
                  {eventLabel}{eventTime ? ` · ${eventTime}` : ''}
                </Text>
                {issue.canImport && issue.eventId ? (
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`${selected ? 'Remove' : 'Select'} ${eventLabel} for import`}
                    onPress={() => setSelectedWatchSyncReviewIds((current) =>
                      selected
                        ? current.filter((id) => id !== issue.eventId)
                        : [...current, issue.eventId as string],
                    )}
                    style={[
                      styles.watchSyncSelect,
                      { borderColor: selected ? colors.primary : colors.border },
                      selected ? { backgroundColor: colors.primary } : null,
                    ]}
                  >
                    <Text style={[
                      styles.watchSyncSelectText,
                      { color: selected ? colors.primaryForeground : colors.foreground },
                    ]}>{selected ? '✓' : ''}</Text>
                  </Pressable>
                ) : null}
              </View>
              {issue.summary ? (
                <Text style={[styles.watchSyncReason, { color: colors.foreground }]}>{issue.summary}</Text>
              ) : null}
              <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>For: {matchLabel}</Text>
              <Text style={[styles.watchSyncHint, { color: colors.mutedForeground }]}>{issue.reason}</Text>
            </View>
          );
        })}
        {wearableSyncReviewItems.length > 5 ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setAllWatchSyncReviewVisible((visible) => !visible)}
            style={styles.watchSyncMore}
          >
            <Text style={[styles.watchSyncMoreText, { color: colors.primary }]}>
              {allWatchSyncReviewVisible
                ? 'Show fewer events'
                : `Show all ${wearableSyncReviewItems.length} events`}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => setSelectedWatchSyncReviewIds((current) =>
          allImportableSelected ? [] : importableIds,
        )}
        style={styles.watchSyncMore}
      >
        <Text style={[styles.watchSyncMoreText, { color: colors.primary }]}>
          {allImportableSelected ? 'Clear selection' : 'Select all importable'}
        </Text>
      </Pressable>
      {selectedWatchSyncReviewIds.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Discard ${selectedWatchSyncReviewIds.length} selected queued events`}
          onPress={() => Alert.alert(
            `Discard ${selectedWatchSyncReviewIds.length} queued event${selectedWatchSyncReviewIds.length === 1 ? '' : 's'}?`,
            'These events will be permanently removed from the watch and will not be added to match stats.',
            [
              { text: 'Keep events', style: 'cancel' },
              {
                text: 'Discard',
                style: 'destructive',
                onPress: () => {
                  void discardWearableSyncReview(selectedWatchSyncReviewIds)
                    .then((discardedCount) => {
                      setSelectedWatchSyncReviewIds([]);
                      Alert.alert(
                        'Queued events discarded',
                        `${discardedCount} event${discardedCount === 1 ? '' : 's'} removed from the watch.`,
                      );
                    })
                    .catch((error: unknown) => {
                      Alert.alert(
                        'Could not discard all events',
                        error instanceof Error ? error.message : 'The selected events remain queued on the watch.',
                      );
                    });
                },
              },
            ],
          )}
          style={[
            styles.watchSyncApprove,
            styles.watchSyncDiscard,
            { borderColor: colors.destructive },
          ]}
          testID="gameday-watch-sync-discard"
        >
          <Feather name="trash-2" size={15} color={colors.destructive} />
          <Text style={[styles.watchSyncApproveText, { color: colors.destructive }]}>
            Discard {selectedWatchSyncReviewIds.length} selected
          </Text>
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          approveWearableSyncReview(selectedWatchSyncReviewIds);
          setSelectedWatchSyncReviewIds([]);
        }}
        style={[
          styles.watchSyncApprove,
          {
            backgroundColor: colors.primary,
            borderColor: colors.primary,
          },
        ]}
        testID="gameday-watch-sync-approve"
      >
        <Text style={[styles.watchSyncApproveText, { color: colors.primaryForeground }]}>
          {selectedWatchSyncReviewIds.length > 0
            ? `Import ${selectedWatchSyncReviewIds.length} selected and continue sync`
            : 'Leave queued and continue sync'}
        </Text>
      </Pressable>
    </View>
    );
  };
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
    const selectedGoalkeeper = startingLineupPreview.find((starter) => starter.positionCode.toUpperCase() === 'GK');
    const goalkeeperName = selectedGoalkeeper?.playerName ?? 'Not assigned';
    const periodLength = activeMatch.periodFormat === 'quarters'
      ? teamHalfLengthMinutes / 2
      : teamHalfLengthMinutes;
    const formattedPeriodLength = Number.isInteger(periodLength)
      ? String(periodLength)
      : periodLength.toFixed(1);
    const kickoffDate = activeMatch.date ? formatIsoDate(activeMatch.date, dateFormat) : 'Date not set';
    const kickoffTime = activeMatch.time || 'Time not set';
    const kickoffSummary = `${kickoffDate}, ${kickoffTime}`;
    const warmupSections = TEAM_WARMUP_CATEGORIES
      .map((category) => ({
        ...category,
        activities: activeSquad?.warmupPlan?.[category.id] ?? [],
      }))
      .filter((category) => category.activities.length > 0);
    const hasWarmups = warmupSections.length > 0;
    const lineupWarningTitle = startingLineupPreview.length > 0 && !hasStartingLineupSelection
      ? 'Starting lineup not applied'
      : startingLineupHasUnavailablePlayer
        ? 'Starting lineup needs an update'
        : 'Starting lineup required';
    const lineupWarningText = players.length === 0
      ? 'Add a player to this team before starting the match.'
      : eligiblePlayers.length === 0
        ? 'Mark at least one roster player available for this match.'
        : startingLineupHasUnavailablePlayer
          ? 'Replace unavailable or removed players before starting the match.'
          : startingLineupPreview.length > 0 && !hasStartingLineupSelection
            ? 'Apply the current lineup or choose a saved lineup before starting this match.'
            : 'Choose at least one available player before starting the clock.';

    return (
      <View
        style={[compactCardStyle(styles.preMatchReadinessCard), contentCardPalette(colors)]}
        testID="gameday-pregame-readiness"
      >
        <View style={styles.preMatchReadinessHeader}>
          <View style={styles.preMatchReadinessTitleGroup}>
            <Feather name="check-square" size={16} color={colors.primary} />
            <Text style={[styles.preMatchReadinessTitle, { color: colors.foreground }]}>Before kickoff</Text>
          </View>
          <View
            style={[
              styles.preMatchReadinessBadge,
              {
                backgroundColor: lineupIsReady ? colors.primarySoft : colors.secondary,
                borderColor: lineupIsReady ? colors.primary : colors.border,
              },
            ]}
            testID="gameday-pregame-status"
          >
            <Feather
              name={lineupIsReady ? 'check-circle' : 'alert-circle'}
              size={12}
              color={lineupIsReady ? colors.primary : colors.mutedForeground}
            />
            <Text style={[
              styles.preMatchReadinessBadgeText,
              { color: lineupIsReady ? colors.primary : colors.mutedForeground },
            ]}>
              {lineupIsReady ? 'Lineup applied' : 'Needs lineup'}
            </Text>
          </View>
        </View>
        <View style={styles.preMatchReadinessGrid}>
          {lineupNeedsSetup ? (
            <View
              style={[
                styles.requiredSetupCard,
                { backgroundColor: colors.primarySoft, borderColor: colors.primary },
              ]}
              testID="gameday-required-lineup"
            >
              <Feather name="alert-circle" size={18} color={colors.primary} />
              <View style={styles.requiredSetupCopy}>
                <Text style={[styles.requiredSetupTitle, { color: colors.foreground }]}>
                  {lineupWarningTitle}
                </Text>
                <Text style={[styles.requiredSetupText, { color: colors.mutedForeground }]}>
                  {lineupWarningText}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={players.length === 0 ? 'Add players to roster' : 'Complete starting lineup'}
                onPress={() => focusRequiredMatchLineup()}
                style={[styles.requiredSetupButton, { backgroundColor: colors.primary }]}
                testID="gameday-fix-required-lineup"
              >
                <Text numberOfLines={1} style={[styles.requiredSetupButtonText, { color: colors.primaryForeground }]}>
                  {players.length === 0 ? 'Add players' : eligiblePlayers.length === 0 ? 'Review' : 'Choose lineup'}
                </Text>
                <Feather name="chevron-right" size={15} color={colors.primaryForeground} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Starting lineup, ${startingLineupPreview.length} players applied`}
              accessibilityHint="Opens the starting-lineup options"
              onPress={() => focusRequiredMatchLineup()}
              style={[
                styles.preMatchReadinessItem,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
              testID="gameday-pregame-lineup"
            >
              <View style={styles.preMatchReadinessItemTopline}>
                <Feather name="users" size={14} color={colors.primary} />
                <Text style={[styles.preMatchReadinessLabel, { color: colors.mutedForeground }]}>Starting lineup</Text>
                <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
              </View>
              <Text numberOfLines={1} style={[styles.preMatchReadinessValue, { color: colors.foreground }]}>
                {startingLineupPreview.length} players applied
              </Text>
              <Text numberOfLines={1} style={[styles.preMatchReadinessMeta, { color: colors.mutedForeground }]}>
                {matchLineupFormation.name}
              </Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Goalkeeper, ${goalkeeperName}`}
            accessibilityHint="Opens the match lineup editor"
            onPress={openLineupForMatch}
            style={[
              styles.preMatchReadinessItem,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID="gameday-pregame-goalkeeper"
          >
            <View style={styles.preMatchReadinessItemTopline}>
              <Feather name="shield" size={14} color={selectedGoalkeeper ? colors.primary : colors.mutedForeground} />
              <Text style={[styles.preMatchReadinessLabel, { color: colors.mutedForeground }]}>Goalkeeper</Text>
              <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
            </View>
            <Text numberOfLines={1} style={[styles.preMatchReadinessValue, { color: colors.foreground }]}>
              {goalkeeperName}
            </Text>
            <Text numberOfLines={1} style={[styles.preMatchReadinessMeta, { color: colors.mutedForeground }]}>
              {selectedGoalkeeper ? 'In the starting lineup' : 'Tap to review the lineup'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Kickoff, ${kickoffSummary}`}
            accessibilityHint="Opens match details to edit kickoff date and time"
            onPress={openMatchSetupDetails}
            style={[
              styles.preMatchReadinessItem,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID="gameday-pregame-kickoff"
          >
            <View style={styles.preMatchReadinessItemTopline}>
              <Feather name="calendar" size={14} color={colors.primary} />
              <Text style={[styles.preMatchReadinessLabel, { color: colors.mutedForeground }]}>Kickoff</Text>
              <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
            </View>
            <Text numberOfLines={1} style={[styles.preMatchReadinessValue, { color: colors.foreground }]}>
              {kickoffDate}
            </Text>
            <Text numberOfLines={1} style={[styles.preMatchReadinessMeta, { color: colors.mutedForeground }]}>
              {kickoffTime}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Match format, ${MATCH_PERIOD_OPTIONS.find(({ id }) => id === activeMatch.periodFormat)?.label ?? '2 halves'}, ${formattedPeriodLength} minutes each`}
            accessibilityHint="Opens match details to edit the period format"
            onPress={openMatchSetupDetails}
            style={[
              styles.preMatchReadinessItem,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID="gameday-pregame-format"
          >
            <View style={styles.preMatchReadinessItemTopline}>
              <Feather name="clock" size={14} color={colors.primary} />
              <Text style={[styles.preMatchReadinessLabel, { color: colors.mutedForeground }]}>Match format</Text>
              <Feather name="chevron-right" size={14} color={colors.mutedForeground} />
            </View>
            <Text numberOfLines={1} style={[styles.preMatchReadinessValue, { color: colors.foreground }]}>
              {MATCH_PERIOD_OPTIONS.find(({ id }) => id === activeMatch.periodFormat)?.label ?? '2 halves'}
            </Text>
            <Text numberOfLines={1} style={[styles.preMatchReadinessMeta, { color: colors.mutedForeground }]}>
              {formattedPeriodLength} min each
            </Text>
          </Pressable>
        </View>
        <View
          style={[
            styles.preMatchWarmups,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="gameday-pregame-warmups"
        >
          <View style={styles.preMatchWarmupsHeader}>
            <View style={styles.preMatchReadinessTitleGroup}>
              <Feather name="activity" size={15} color={colors.primary} />
              <Text style={[styles.preMatchWarmupsTitle, { color: colors.foreground }]}>Warmups</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit team warmup defaults"
              onPress={() => router.push({ pathname: '/teams', params: { openSetup: 'warmups' } })}
              style={styles.preMatchWarmupsEdit}
              testID="gameday-edit-team-warmups"
            >
              <Text style={[styles.preMatchWarmupsEditText, { color: colors.primary }]}>Edit team defaults</Text>
              <Feather name="chevron-right" size={14} color={colors.primary} />
            </Pressable>
          </View>
          {hasWarmups ? (
            <View style={styles.preMatchWarmupSections}>
              {warmupSections.map((section) => (
                <View key={section.id} style={styles.preMatchWarmupCategory} testID={`gameday-warmup-${section.id}`}>
                  <Text style={[styles.preMatchWarmupCategoryLabel, { color: colors.mutedForeground }]}>
                    {section.label}
                  </Text>
                  <View style={styles.preMatchWarmupActivities}>
                    {section.activities.map((activity, index) => (
                      <View key={`${section.id}-${index}`} style={styles.preMatchWarmupActivity}>
                        <View style={[styles.preMatchWarmupBullet, { backgroundColor: colors.primary }]} />
                        <Text style={[styles.preMatchWarmupActivityText, { color: colors.foreground }]}>
                          {activity}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.preMatchWarmupsEmpty, { color: colors.mutedForeground }]} testID="gameday-warmups-empty">
              No defaults yet. Set the team’s calisthenics, stretches, and warm-up drills here.
            </Text>
          )}
        </View>
      </View>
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
                      seconds={matchSeconds}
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
                  <View style={styles.lineupMinutesRows} testID="gameday-lineup-minutes-list">
                    {matchParticipants.map((participant) => {
                      const position = onField.find((entry) => entry.playerId === participant.id)?.positionCode;
                      return (
                        <View key={participant.id} style={[styles.lineupMinuteRow, { borderBottomColor: colors.border }]}
                          testID={`gameday-lineup-minute-${participant.id}`}>
                          <Text style={[styles.lineupMinutePosition, { color: position ? colors.primary : colors.mutedForeground }]}>
                            {position ?? 'SUB'}
                          </Text>
                          <View style={styles.lineupMinuteNameWrap}>
                            <Text numberOfLines={1} style={[styles.lineupMinuteName, { color: colors.foreground }]}>{participant.name}</Text>
                            {activeMatch.captainPlayerIds.includes(participant.id) ? (
                              <View style={[styles.captainMark, { backgroundColor: colors.primarySoft }]} testID={`gameday-captain-mark-${participant.id}`}>
                                <Text style={[styles.captainMarkText, { color: colors.primary }]}>C</Text>
                              </View>
                            ) : null}
                          </View>
                          <Text style={[styles.lineupMinuteValue, { color: colors.foreground }]}>{playerMinutes.get(participant.id) ?? 0}′</Text>
                        </View>
                      );
                    })}
                  </View>
                )}
              </>
            ) : (
            <MatchLineupPlanner
              key={activeMatch.id}
              match={activeMatch}
              seconds={matchSeconds}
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
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add match"
                  onPress={addNewMatch}
                  style={[styles.newMatchButton, { backgroundColor: colors.primary }]}
                  testID="gameday-new-match"
                >
                  <Feather name="plus" size={19} color={colors.primaryForeground} />
                  <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Add match</Text>
                </Pressable>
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
                        <ScrollView style={styles.matchOptions}>
                          {matches.map((match) => {
                            const selected = match.id === activeMatchId;
                            const palette = selectableCardPalette(colors, selected);
                            return (
                              <Pressable
                                key={match.id}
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
                          })}
                        </ScrollView>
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
            <TopMenuRow testID="gameday-menu-row">
              {([
                ['lineup', 'Lineup', 'layout'],
                ['events', 'Events', 'activity'],
                ['display', 'Display', 'eye'],
              ] as const).map(([id, label, icon]) => {
                const selected = activeMatchMenu === id;
                const needsSetup = id === 'lineup' && lineupNeedsSetup;
                const palette = submenuTogglePalette(colors, selected);
                return (
                  <TopMenuButton
                    key={id}
                    label={label}
                    icon={icon}
                    expanded={selected}
                    selected={selected}
                    palette={palette}
                    accessibilityLabel={needsSetup ? 'Lineup, starting player required' : label}
                    leadingAccessory={needsSetup ? (
                      <Feather name="alert-circle" size={14} color={colors.primary} testID="gameday-menu-lineup-required" />
                    ) : undefined}
                    onPress={() => {
                      if (selected) {
                        setActiveMatchMenu(null);
                        return;
                      }
                      setActiveMatchMenu(id);
                    }}
                    testID={`gameday-menu-${id}`}
                    titleGroupTestID={`gameday-menu-${id}-title-group`}
                  />
                );
              })}
            </TopMenuRow>
            {activeMatchMenu ? (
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
                      {renderTeamEventGroup(scoreboardSides[0], true)}
                      <View
                        style={[styles.matchLandscapeCenter, landscapeClockRoom && styles.matchLandscapeCenterRoomy]}
                        testID="gameday-score-center"
                      >
                        {renderScoreboard(true)}
                        {renderMatchControlRow()}
                        {renderOtherEventsLandscape()}
                        <MatchSubstitutionPlanner
                          key={`sub-plans-${activeMatch.id}`}
                          match={activeMatch}
                          showMinutePlanning={showMinuteSubstitutionPlanning}
                          landscape
                          players={players}
                          seconds={matchSeconds}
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
                      {renderTeamEventGroup(scoreboardSides[1], true)}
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
                    {renderEventTrackingContent()}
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
                seconds={matchSeconds}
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

            <Modal
              visible={manageMatchVisible}
              transparent
              animationType="fade"
              onRequestClose={() => {
                setManageMatchVisible(false);
                setIsAddingMatch(false);
              }}
            >
              <View style={styles.modalOverlay}>
                <Pressable accessibilityLabel="Close match manager" onPress={() => { setManageMatchVisible(false); setIsAddingMatch(false); }} style={StyleSheet.absoluteFill} />
                <View
                  testID="gameday-match-manager"
                  style={[
                    styles.matchSheet,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      maxHeight: matchSheetMaxHeight,
                    },
                  ]}
                >
                  <View style={styles.sheetHeader}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{isAddingMatch ? 'Add Match' : 'Edit Match'}</Text>
                    <Pressable accessibilityLabel="Close match manager" onPress={() => { setManageMatchVisible(false); setIsAddingMatch(false); }} hitSlop={8}>
                      <Feather name="x" size={20} color={colors.mutedForeground} />
                    </Pressable>
                  </View>
                  <KeyboardAwareScrollViewCompat
                    keyboardShouldPersistTaps="handled"
                    style={[
                      styles.manageMatchScroll,
                      { maxHeight: matchDetailsScrollMaxHeight },
                    ]}
                    contentContainerStyle={styles.manageMatchContent}
                    testID="gameday-match-manager-scroll"
                  >
                <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: matchDetailsExpanded }}
                    onPress={() => setMatchDetailsExpanded((expanded) => !expanded)}
                    style={[
                      styles.sectionToggle,
                      {
                        backgroundColor: submenuTogglePalette(colors, matchDetailsExpanded).backgroundColor,
                        borderColor: submenuTogglePalette(colors, matchDetailsExpanded).borderColor,
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                      },
                    ]}
                    testID="match-details-toggle"
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Match details</Text>
                      {!matchDetailsExpanded ? (
                        <Text style={[styles.body, { color: colors.mutedForeground }]}>
                          {[activeMatch.opponentName.trim() || 'Opponent TBD', activeMatch.teamSide === 'home' ? 'Home' : 'Away', MATCH_PERIOD_OPTIONS.find(({ id }) => id === activeMatch.periodFormat)?.label, activeMatch.date ? formatIsoDate(activeMatch.date, dateFormat) : null, activeMatch.time, activeMatch.location, activeMatch.opponentFormationId ? formationDisplayName(activeMatch.opponentFormationId) : null].filter(Boolean).join(' · ')}
                        </Text>
                      ) : null}
                    </View>
                    <Feather
                      name={matchDetailsExpanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={submenuTogglePalette(colors, matchDetailsExpanded).chevronColor}
                    />
                  </Pressable>
                  {matchDetailsExpanded ? <>
                  <View style={styles.fieldHeadingRow}>
                    <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Opponent Team</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Choose or add a saved opponent"
                      onPress={() => setOpponentManagerVisible(true)}
                      style={[styles.opponentsButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                      testID="gameday-opponents"
                    >
                      <Feather name="users" size={15} color={colors.primary} />
                      <Text style={[styles.opponentsButtonText, { color: colors.foreground }]}>Opponents</Text>
                    </Pressable>
                  </View>
                  <TextInput
                    value={activeMatch.opponentName}
                    onChangeText={(opponentName) => {
                      const oldGeneratedCode = generateTeamAbbreviation(activeMatch.opponentName);
                      const shouldRegenerateCode = !activeMatch.opponentAbbreviation ||
                        activeMatch.opponentAbbreviation === oldGeneratedCode;
                      updateCurrentMatch({
                        opponentName,
                        ...(opponentName !== activeMatch.opponentName
                          ? {
                              opponentId: null,
                              ...(activeMatch.teamSide === 'away'
                                ? { location: '', locationMapsUrl: '' }
                                : {}),
                            }
                          : {}),
                        ...(shouldRegenerateCode
                          ? { opponentAbbreviation: generateTeamAbbreviation(opponentName) }
                          : {}),
                      });
                    }}
                    placeholder="Team name"
                    placeholderTextColor={colors.mutedForeground}
                    maxLength={72}
                    style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                    testID="gameday-opponent-name"
                  />
                  {scoreboardLabelMode === 'abbreviation' ? (
                    <>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Opponent code · 3–4</Text>
                      <TextInput
                        value={activeMatch.opponentAbbreviation}
                        onChangeText={(value) => updateCurrentMatch({
                          opponentAbbreviation: value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4),
                        })}
                        placeholder="Generated from opponent name"
                        placeholderTextColor={colors.mutedForeground}
                        maxLength={4}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                        testID="gameday-opponent-code"
                      />
                    </>
                  ) : null}
                  <View style={styles.fieldRow}>
                    <View testID="gameday-date-column" style={[styles.fieldColumn, styles.dateColumn]}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Date</Text>
                      <View style={styles.pickerInputRow}>
                        <TextInput
                          value={dateDraft}
                          onChangeText={(value) => {
                            setDateDraft(value);
                            setDateInputIssue(false);
                            if (!value.trim()) updateCurrentMatch({ date: '' });
                            else {
                              const isoDate = parseDisplayDate(value, dateFormat);
                              if (isoDate) updateCurrentMatch({ date: isoDate });
                            }
                          }}
                          onEndEditing={() => {
                            const parsed = parseDisplayDate(dateDraft, dateFormat);
                            if (dateDraft.trim() && !parsed) {
                              setDateInputIssue(true);
                              setDateDraft(activeMatch.date ? formatIsoDate(activeMatch.date, dateFormat) : '');
                            } else if (parsed) setDateDraft(formatIsoDate(parsed, dateFormat));
                          }}
                          placeholder={dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'}
                          placeholderTextColor={colors.mutedForeground}
                          maxLength={10}
                          autoCapitalize="none"
                          keyboardType="numbers-and-punctuation"
                          style={[styles.input, styles.pickerTextInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                          testID="gameday-date"
                        />
                        <DateTimePickerButton
                          value={activeMatch.date ? new Date(`${activeMatch.date}T12:00:00`) : new Date()}
                          mode="date"
                          label="Choose match date"
                          onSelect={(selected) => {
                            const isoDate = localDateToIso(selected);
                            setDateDraft(formatIsoDate(isoDate, dateFormat));
                            setDateInputIssue(false);
                            updateCurrentMatch({ date: isoDate });
                          }}
                          testID="gameday-date-picker"
                        />
                      </View>
                    </View>
                    <View testID="gameday-time-column" style={[styles.fieldColumn, styles.timeColumn]}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Time</Text>
                      <View style={styles.pickerInputRow}>
                        <TextInput
                          value={activeMatch.time}
                          onChangeText={(time) => updateCurrentMatch({ time })}
                          placeholder="h:mm AM"
                          placeholderTextColor={colors.mutedForeground}
                          maxLength={12}
                          keyboardType="numbers-and-punctuation"
                          style={[styles.input, styles.pickerTextInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                          testID="gameday-time"
                        />
                        <DateTimePickerButton
                          value={parseMatchTime(activeMatch.time)}
                          mode="time"
                          label="Choose kickoff time"
                          onSelect={(selected) => updateCurrentMatch({ time: formatPickerTime(selected) })}
                          testID="gameday-time-picker"
                        />
                      </View>
                    </View>
                  </View>
                  <View style={styles.matchRoleAndKit}>
                    <View style={styles.sideColumn}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Our team is</Text>
                      <View style={styles.matchRoleOptions}>
                        {(['home', 'away'] as const).map((side) => {
                          const selected = activeMatch.teamSide === side;
                          const palette = submenuChoicePalette(colors, selected);
                          return (
                            <Pressable
                              key={side}
                              accessibilityRole="button"
                              accessibilityLabel={`Our team is ${side}`}
                              accessibilityState={{ selected }}
                              onPress={() => chooseMatchSide(side)}
                              style={[
                                styles.periodOption,
                                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                              ]}
                              testID={`gameday-side-${side}`}
                            >
                              <Text numberOfLines={1} style={[styles.periodOptionText, { color: palette.textColor }]}>
                                {side === 'home' ? 'Home' : 'Away'}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                    <View style={styles.kitColumn}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Kit</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.kitChoiceOptions}>
                        {getFieldKitOptions(kit).map((option) => {
                          const selected = activeMatch.kitChoice === option.id;
                          const palette = submenuChoicePalette(colors, selected);
                          return (
                            <Pressable
                              key={option.id}
                              accessibilityRole="button"
                              accessibilityLabel={`Kit ${option.label}, ${option.abbreviation}`}
                              accessibilityState={{ selected }}
                              onPress={() => updateCurrentMatch({ kitChoice: option.id })}
                              style={[
                                styles.kitChoiceOption,
                                {
                                  backgroundColor: palette.backgroundColor,
                                  borderColor: palette.borderColor,
                                },
                              ]}
                              testID={`gameday-kit-${option.id}`}
                            >
                              <View style={[styles.kitColorDot, { backgroundColor: option.color }]} />
                              <Text style={[styles.periodOptionText, { color: palette.textColor }]}>
                                {option.abbreviation}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                  </View>
                  {dateInputIssue ? (
                    <Text style={[styles.body, { color: colors.destructive }]}>
                      Enter a valid date as {dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'}.
                    </Text>
                  ) : null}
                  <View style={styles.fieldHeadingRow}>
                    <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Location</Text>
                    {activeMatch.location || activeMatch.locationMapsUrl ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Open match location in Maps"
                        onPress={openMatchMap}
                        style={styles.mapLinkButton}
                        testID="gameday-open-map"
                      >
                        <Feather name="map-pin" size={16} color={colors.primary} />
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={styles.locationInputRow}>
                    <TextInput
                      value={activeMatch.location}
                      onChangeText={(location) => updateCurrentMatch({ location, locationMapsUrl: '' })}
                      placeholder="Field or venue"
                      placeholderTextColor={colors.mutedForeground}
                      maxLength={160}
                      style={[styles.input, styles.locationInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                      testID="gameday-location"
                    />
                  </View>
                  </> : null}
                </View>

                {matchDetailsExpanded ? <>
                <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: opponentDetailsExpanded }}
                    onPress={() => setOpponentDetailsExpanded((expanded) => !expanded)}
                    style={[
                      styles.sectionToggle,
                      {
                        backgroundColor: submenuTogglePalette(colors, opponentDetailsExpanded).backgroundColor,
                        borderColor: submenuTogglePalette(colors, opponentDetailsExpanded).borderColor,
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                      },
                    ]}
                    testID="gameday-opponent-details-toggle"
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Opponent details</Text>
                      <Text numberOfLines={1} style={[styles.body, { color: colors.mutedForeground }]}>
                        {activeMatch.opponentFormationId
                          ? formationDisplayName(activeMatch.opponentFormationId)
                          : 'Formation not set'}
                        {' · '}
                        {activeMatch.opponentRoster.length
                          ? `${activeMatch.opponentRoster.length} roster ${activeMatch.opponentRoster.length === 1 ? 'player' : 'players'}`
                          : 'No roster players'}
                      </Text>
                    </View>
                    <Feather
                      name={opponentDetailsExpanded ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={submenuTogglePalette(colors, opponentDetailsExpanded).chevronColor}
                    />
                  </Pressable>
                  {opponentDetailsExpanded ? (
                    <>
                    <InsetDivider testID="gameday-opponent-details-divider" />
                    <View style={styles.opponentDetailsContent}>
                      <View style={styles.opponentDetailGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Formation</Text>
                        <View style={styles.formationGrid}>
                          {formationOptions.map((formation) => {
                            const selected = formation.id === activeMatch.opponentFormationId;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable
                                key={formation.id}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                onPress={() => updateCurrentMatch({ opponentFormationId: formation.id })}
                                style={[
                                  styles.formationOption,
                                  {
                                    backgroundColor: palette.backgroundColor,
                                    borderColor: palette.borderColor,
                                  },
                                ]}
                                testID={`opponent-formation-${formation.id}`}
                              >
                                <Text style={[styles.formationText, { color: palette.textColor }]}>
                                  {formation.name}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                      <InsetDivider testID="gameday-opponent-roster-divider" />
                      <View style={[styles.opponentDetailGroup, styles.opponentRosterGroup]}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Roster</Text>
                        <Text style={[styles.body, { color: colors.mutedForeground }]}>
                          Optional. Add names or jersey numbers for match notes.
                        </Text>
                        <View style={styles.addRosterRow}>
                          <TextInput
                            value={opponentPlayerDraft}
                            onChangeText={setOpponentPlayerDraft}
                            placeholder="Player name or #"
                            placeholderTextColor={colors.mutedForeground}
                            maxLength={48}
                            returnKeyType="done"
                            onSubmitEditing={addOpponentPlayer}
                            style={[styles.input, styles.flex, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                            testID="opponent-roster-input"
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Add opponent player"
                            onPress={addOpponentPlayer}
                            style={[styles.addButton, { backgroundColor: colors.secondary }]}
                            testID="opponent-roster-add"
                          >
                            <Feather name="plus" size={20} color={colors.primary} />
                          </Pressable>
                        </View>
                        {activeMatch.opponentRoster.length ? (
                          <View style={styles.rosterChips}>
                            {activeMatch.opponentRoster.map((name) => (
                              <View key={name} style={[styles.rosterChip, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                <Text style={[styles.rosterChipText, { color: colors.foreground }]}>{name}</Text>
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`Remove ${name} from opponent roster`}
                                  onPress={() => removeOpponentPlayer(name)}
                                  hitSlop={7}
                                >
                                  <Feather name="x" size={14} color={colors.mutedForeground} />
                                </Pressable>
                              </View>
                            ))}
                          </View>
                        ) : (
                          <Text style={[styles.emptyRoster, { color: colors.mutedForeground }]}>No opponent players added</Text>
                        )}
                      </View>
                    </View>
                    </>
                  ) : null}
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={removeCurrentMatch}
                  style={styles.deleteMatchButton}
                  testID="gameday-delete-match"
                >
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                  <Text style={[styles.deleteText, { color: colors.destructive }]}>Delete match</Text>
                </Pressable>
                <Pressable accessibilityRole="button" testID="gameday-match-details-done" onPress={() => { setMatchDetailsExpanded(false); setManageMatchVisible(false); setIsAddingMatch(false); }} style={[styles.doneButton, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.actionButtonText, { color: colors.foreground }]}>Done</Text>
                </Pressable>
                </> : null}
                  </KeyboardAwareScrollViewCompat>
                </View>
              </View>
            </Modal>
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

      <Modal
        visible={startingLineupPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setStartingLineupPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityLabel="Close starting lineup picker"
            onPress={() => setStartingLineupPickerVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              styles.matchSheet,
              styles.startingLineupPickerSheet,
              { backgroundColor: colors.background, borderColor: colors.border },
            ]}
            testID="gameday-starting-lineup-picker"
          >
            <View style={styles.sheetHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Choose starting lineup</Text>
              <Pressable
                accessibilityLabel="Close starting lineup picker"
                onPress={() => setStartingLineupPickerVisible(false)}
                hitSlop={8}
              >
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            {lineupIssue ? (
              <Text accessibilityRole="alert" style={[styles.body, { color: colors.destructive }]}>
                {lineupIssue}
              </Text>
            ) : null}
            <ScrollView
              style={styles.matchOptions}
              contentContainerStyle={styles.startingLineupOptionsContent}
              testID="gameday-starting-lineup-options"
            >
              {(() => {
                const currentAssigned = Object.values(assignments).filter(Boolean).length;
                const currentSelected = savedStartingPlan?.name === 'Current pitch' ||
                  (!savedStartingPlan && hasSavedMatchAssignments && activeMatch?.lineupFormationId === formation.id &&
                    Object.entries(assignments).filter(([, id]) => !!id)
                      .every(([slotId, id]) => matchStarterAssignments[slotId] === id));
                const palette = selectableCardPalette(colors, currentSelected);
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: currentSelected }}
                    testID="gameday-starting-lineup-option-current"
                    onPress={() => chooseStartingLineup('@draft')}
                    style={[
                      styles.startingLineupOption,
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]}
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.startingLineupOptionName, { color: palette.textColor }]}>Current lineup</Text>
                      <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                        {currentAssigned} players · {formation.name}
                      </Text>
                    </View>
                    {currentSelected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                  </Pressable>
                );
              })()}
              {savedLineups.map((lineup) => {
                const assigned = Object.entries(lineup.assignments).filter(([, id]) => !!id);
                const selected = savedStartingPlan?.name === lineup.name &&
                  savedStartingPlan.formationId === lineup.formationId;
                const palette = selectableCardPalette(colors, selected);
                return (
                  <Pressable
                    key={lineup.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    testID={`gameday-starting-lineup-option-${lineup.id}`}
                    onPress={() => chooseStartingLineup(lineup.id)}
                    style={[
                      styles.startingLineupOption,
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]}
                  >
                    <View style={styles.flex}>
                      <Text numberOfLines={1} style={[styles.startingLineupOptionName, { color: palette.textColor }]}>
                        {lineup.name}
                      </Text>
                      <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                        {assigned.length} players · {lineup.formationId}
                      </Text>
                    </View>
                    {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
              {!savedLineups.length ? (
                <Text style={[styles.emptyRoster, { color: colors.mutedForeground }]}>
                  No saved lineups yet. Use Edit / Create to build one.
                </Text>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={shotPromptVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setShotPromptVisible(false)}
      >
        <View style={styles.quickChoiceOverlay}>
          <View style={[styles.quickChoiceCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Was the shot on target?</Text>
              <Pressable
                accessibilityLabel="Close shot target question"
                onPress={() => setShotPromptVisible(false)}
                hitSlop={8}
              >
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <View style={styles.shotAnswerRow}>
              {[
                { value: true, label: 'On target' },
                { value: false, label: 'Off target' },
              ].map(({ value, label }) => (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  onPress={() => {
                    if (pendingShot) updateOpponentShotTarget(pendingShot.matchId, pendingShot.eventId, value);
                    setShotPromptVisible(false);
                    if (value) setShotResolutionSide('them');
                    else setPendingShot(null);
                  }}
                  style={[styles.shotAnswerButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID={`gameday-shot-${value ? 'on-target' : 'off-target'}`}
                >
                  <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={shotResolutionSide !== null}
        transparent
        animationType="fade"
        onRequestClose={savePendingShotOnly}
      >
        <View style={styles.quickChoiceOverlay}>
          <View style={[styles.quickChoiceCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                {shotResolutionSide === 'them' ? 'Opponent shot: outcome' : 'Our shot: outcome'}
              </Text>
              <Pressable accessibilityLabel="Close shot outcome" onPress={savePendingShotOnly} hitSlop={8}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <View style={styles.shotAnswerRow}>
              {[
                { value: 'goal', label: 'Goal' },
                { value: 'saved', label: shotResolutionSide === 'them' ? 'Saved by our keeper' : 'Saved by opponent' },
              ].map(({ value, label }) => (
                <Pressable
                  key={value}
                  accessibilityRole="button"
                  onPress={() => {
                    if (shotResolutionSide === 'them' && pendingShot) {
                      const shotDetails = {
                        onTarget: true,
                        playerName: pendingShot.playerName,
                        notes: pendingShot.notes,
                      };
                      recordOpponentEvent(
                        pendingShot.matchId,
                        'shot',
                        pendingShot.recordedAt,
                        pendingShot.minute,
                        shotDetails,
                      );
                      if (value === 'goal') {
                        stopMatchClock(pendingShot.matchId, 'goal');
                        recordOpponentEvent(pendingShot.matchId, 'goal', pendingShot.recordedAt, pendingShot.minute, {
                          playerName: pendingShot.playerName,
                        });
                        setLastShotPlayerId(null);
                      } else {
                        setActionRecordedAt(pendingShot.recordedAt);
                        setActionRecordedMinute(pendingShot.minute);
                        const shotMatch = matches.find((match) => match.id === pendingShot.matchId);
                        const shotGoalkeeperId = shotMatch
                          ? getMatchGoalkeeperAtMoment(shotMatch, {
                            recordedAt: pendingShot.recordedAt,
                            minute: pendingShot.minute,
                          })
                          : null;
                        if (shotGoalkeeperId) {
                          addMatchAction(pendingShot.matchId, {
                            type: 'good-save',
                            playerId: shotGoalkeeperId,
                            saveType: null,
                            saveStances: [],
                            notes: '',
                          }, pendingShot.recordedAt);
                        } else {
                          beginOurQuickAction('good-save', {
                            recordedAt: pendingShot.recordedAt,
                            minute: pendingShot.minute,
                          }, { saveAlreadyPaired: true, initialPlayerId: shotGoalkeeperId });
                        }
                      }
                      setPendingShot(null);
                    } else if (shotResolutionSide === 'us' && pendingTeamShot) {
                      setLastShotPlayerId(pendingTeamShot.playerId);
                      if (value === 'goal') {
                        stopMatchClock(pendingTeamShot.matchId, 'goal');
                        setGoalRecordedAt(pendingTeamShot.recordedAt);
                        setGoalScorerDefaultId(pendingTeamShot.playerId);
                        setGoalModalVisible(true);
                        setShotResolutionSide(null);
                        return;
                      } else {
                        addMatchAction(pendingTeamShot.matchId, {
                          type: 'shot',
                          playerId: pendingTeamShot.playerId,
                          onTarget: true,
                          notes: pendingTeamShot.notes,
                        }, pendingTeamShot.recordedAt);
                        if (activeMatch?.id === pendingTeamShot.matchId && activeMatch.opponentRoster.length > 0) {
                          beginOpponentQuickAction('good-save', {
                            recordedAt: pendingTeamShot.recordedAt,
                            minute: pendingTeamShot.minute,
                          }, { saveAlreadyPaired: true });
                        } else {
                          recordOpponentEvent(
                            pendingTeamShot.matchId,
                            'good-save',
                            pendingTeamShot.recordedAt,
                            pendingTeamShot.minute,
                          );
                        }
                      }
                      setPendingTeamShot(null);
                    }
                    setShotResolutionSide(null);
                  }}
                  style={[styles.shotAnswerButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                >
                  <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={clockPauseModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setClockPauseModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityLabel="Close clock stop options"
            onPress={() => setClockPauseModalVisible(false)}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.matchSheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Why stop the clock?</Text>
              <Pressable accessibilityLabel="Close clock stop options" onPress={() => setClockPauseModalVisible(false)} hitSlop={8}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            {CLOCK_PAUSE_REASONS.map((reason) => (
              <Pressable
                key={reason.id}
                accessibilityRole="button"
                onPress={() => {
                  if (activeMatch) stopMatchClock(activeMatch.id, reason.id as ClockPauseReason);
                  setClockPauseModalVisible(false);
                }}
                style={[styles.clockReasonOption, { backgroundColor: colors.card, borderColor: colors.border }]}
                testID={`gameday-clock-reason-${reason.id}`}
              >
                <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{reason.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Modal>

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
          seconds={matchSeconds}
          initialMode={substitutionModalInitialMode}
          onClose={() => setSubstitutionModalVisible(false)}
          onQueueEdits={(edits) => {
            const error = queueMatchLineupEditBatch(activeMatch.id, edits);
            return error;
          }}
          onQueueSavedLineup={(lineupId) => {
            const error = addMatchLineupPlan(activeMatch.id, lineupId, 'minute', Math.floor(matchSeconds / 60));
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
      <Modal
        visible={teamChoiceVisible}
        transparent
        animationType="fade"
        onRequestClose={() => { setTeamChoiceVisible(false); setPendingSharedAction(null); }}
      >
        <View style={styles.quickChoiceOverlay}>
          <View style={[styles.quickChoiceCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                {pendingSharedAction?.type === 'shot' ? 'Which team took the shot?' : 'Which team made this play?'}
              </Text>
              <Pressable accessibilityLabel="Close team selection" onPress={() => { setTeamChoiceVisible(false); setPendingSharedAction(null); }} hitSlop={8}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <View style={styles.goalSideOptions}>
              {scoreboardSides.map(({ side, label }) => (
                <Pressable
                  key={side}
                  accessibilityRole="button"
                  onPress={() => chooseSharedActionTeam(side)}
                  style={[styles.shotAnswerButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID={`gameday-action-team-${side}`}
                >
                  <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={opponentActionVisible}
        transparent
        animationType="fade"
        onRequestClose={closeOpponentAction}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.matchSheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>
                Opponent {pendingSharedAction?.type ?? 'event'}
              </Text>
              <View style={styles.opponentHeaderActions}>
                <Pressable accessibilityRole="button" accessibilityLabel="Add opponent event"
                  disabled={opponentAddDisabled}
                  onPress={saveOpponentAction}
                  style={[styles.headerLogButton, { backgroundColor: colors.primary, opacity: opponentAddDisabled ? 0.5 : 1 }]}
                >
                  <Text style={[styles.headerAddText, { color: colors.primaryForeground }]}>Add</Text>
                </Pressable>
                <Pressable accessibilityLabel="Close opponent event" onPress={closeOpponentAction} hitSlop={8}>
                  <Feather name="x" size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>
            </View>
            <EventProgress
              title={`Opponent ${pendingSharedAction?.type ?? 'event'}`}
              steps={opponentProgressSteps}
              activeIndex={opponentProgressIndex}
            />
            <ScrollView
              ref={opponentActionScrollRef}
              style={styles.opponentActionScroll}
              contentContainerStyle={styles.opponentActionContent}
            >
              <EventSelectionSummary rows={opponentEventSummary} />
              {pendingSharedAction?.type === 'shot' && !opponentShotPairedToSave ? (
                <View onLayout={(event) => opponentActionY('shot-target', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'shot-target',
                    'Shot target',
                    opponentShotTarget === null ? null : opponentShotTarget ? 'on' : 'off',
                    [
                      { id: 'on', label: 'On target' },
                      { id: 'off', label: 'Off target' },
                    ],
                    (value) => setOpponentShotTarget((current) => current === (value === 'on') ? null : value === 'on'),
                    true,
                    'Optional',
                  )}
                </View>
              ) : null}
              {pendingSharedAction?.type === 'good-save' ? (
                <>
                <View onLayout={(event) => opponentActionY('save-type', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'save-type',
                    'Save technique',
                    opponentSaveType,
                    SAVE_TYPE_OPTIONS,
                    (value) => setOpponentSaveType((current) => current === value ? null : value as SaveType),
                    true,
                    'Optional',
                  )}
                </View>
                <View onLayout={(event) => opponentActionY('save-stance', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'save-stance',
                    'Stance / movement',
                    opponentSaveStances[0] ?? null,
                    SAVE_STANCE_OPTIONS,
                    (value) => setOpponentSaveStances((current) =>
                      current[0] === value ? [] : [value as SaveStance]),
                    true,
                    'Optional',
                  )}
                </View>
                </>
              ) : null}
              {pendingSharedAction?.type === 'good-tackle' ? (
                <View onLayout={(event) => opponentActionY('tackle-type', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'tackle-type',
                    'Tackle type',
                    opponentTackleType,
                    TACKLE_TYPE_OPTIONS,
                    (value) => setOpponentTackleType((current) => current === value ? null : value as TackleType),
                    true,
                    'Optional',
                  )}
                </View>
              ) : null}
              {(pendingSharedAction?.type === 'good-tackle' || pendingSharedAction?.type === 'interception') && eligiblePlayers.length ? (
                renderFoulTeamPlayerMenu(
                  'turnover-lost',
                  'Our player who lost possession',
                  turnoverLostPlayerId,
                  setTurnoverLostPlayerId,
                )
              ) : null}
              {pendingSharedAction?.type === 'card' ? (
                <>
                <View onLayout={(event) => opponentActionY('card-color', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'card-color',
                    'Card color',
                    opponentCard,
                    [
                      { id: 'yellow', label: 'Yellow' },
                      { id: 'red', label: 'Red' },
                    ],
                    (value) => setOpponentCard(value as CardType),
                  )}
                </View>
                <View onLayout={(event) => opponentActionY('card-recipient', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'card-recipient',
                    'Card recipient',
                    opponentCardRecipientType === 'player' ? 'player' :
                      opponentCardRecipientType === 'coach' || opponentCardRecipientType === 'assistant-coach' || expandedOpponentCardRecipient === 'coach' ? 'coach' : null,
                    CARD_RECIPIENT_MENU_OPTIONS,
                    chooseOpponentCardRecipientOption,
                    false,
                    summaryCardRecipientLabel ?? (expandedOpponentCardRecipient === 'coach' ? 'Choose a coach' : 'Choose recipient'),
                  )}
                  {showOpponentCoachChoices ? (
                    <CoachRecipientChoices
                      selected={opponentCardRecipientType}
                      side="opponent"
                      testIDPrefix="opponent-event-card-coach"
                      onSelect={chooseOpponentStaffRecipient}
                    />
                  ) : null}
                </View>
                </>
              ) : null}
              {pendingSharedAction?.type === 'foul' ? (
                <>
                  <View onLayout={(event) => opponentActionY('infraction', event.nativeEvent.layout.y)}>
                    <FoulInfractionMenu
                      value={opponentInfraction}
                      expanded={expandedOpponentChoiceId === 'infraction'}
                      onToggle={toggleOpponentMenu}
                      testIDPrefix="opponent-infraction"
                      onSelect={(value) => {
                        if (opponentInfraction !== value) setOpponentCard(null);
                        setOpponentInfraction(value);
                        setFoulRestartType(getRestartRule(clubRestartRules, activeRoster?.clubId, activeRoster?.ageGroup, value));
                        setExpandedOpponentChoiceId(value === 'other' ? 'other-description' : 'foul-card');
                      }}
                    />
                  </View>
                  {opponentInfraction === 'other'
                    ? renderOpponentTextMenu(
                        'other-description',
                        'Description (required)',
                        opponentInfractionNotes,
                        'What happened?',
                        setOpponentInfractionNotes,
                        'foul-card',
                        'default',
                        'opponent-other-description',
                      )
                    : null}
                  <View onLayout={(event) => opponentActionY('foul-card', event.nativeEvent.layout.y)}>
                    {renderOpponentChoiceMenu(
                      'foul-card',
                      'Card',
                      opponentCard ?? 'none',
                      [
                        { id: 'none', label: 'No card' },
                        { id: 'yellow', label: 'Yellow' },
                        { id: 'red', label: 'Red' },
                      ],
                      (value) => {
                        const nextCard = value === 'none' ? null : value as CardType;
                        setOpponentCard(nextCard);
                        setOpponentCardRecipientType((current) => nextCard ? current ?? 'player' : null);
                      },
                      true,
                    )}
                  </View>
                  {opponentCard ? (
                    <View onLayout={(event) => opponentActionY('foul-card-recipient', event.nativeEvent.layout.y)}>
                      {renderOpponentChoiceMenu(
                        'foul-card-recipient',
                        'Card recipient',
                        opponentCardRecipientType === 'player' ? 'player' :
                          opponentCardRecipientType === 'coach' || opponentCardRecipientType === 'assistant-coach' || expandedOpponentCardRecipient === 'coach' ? 'coach' : null,
                        CARD_RECIPIENT_MENU_OPTIONS,
                        chooseOpponentCardRecipientOption,
                        false,
                        summaryCardRecipientLabel ?? (expandedOpponentCardRecipient === 'coach' ? 'Choose a coach' : 'Choose recipient'),
                      )}
                      {showOpponentCoachChoices ? (
                        <CoachRecipientChoices
                          selected={opponentCardRecipientType}
                          side="opponent"
                          testIDPrefix="opponent-foul-card-coach"
                          onSelect={chooseOpponentStaffRecipient}
                        />
                      ) : null}
                    </View>
                  ) : null}
                  {eligiblePlayers.length ? renderFoulTeamPlayerMenu(
                    'fouled-player',
                    'Who was fouled?',
                    foulVictimPlayerId,
                    setFoulVictimPlayerId,
                  ) : null}
                  <View onLayout={(event) => opponentActionY('restart-awarded', event.nativeEvent.layout.y)}>
                    {renderOpponentChoiceMenu(
                      'restart-awarded',
                      'Restart awarded',
                      foulRestartType,
                      RESTART_OPTIONS,
                      (value) => setFoulRestartType(value as RestartType),
                    )}
                  </View>
                  {eligiblePlayers.length ? (
                    renderFoulTeamPlayerMenu(
                      'restart-taker',
                      'Who will take it?',
                      foulRestartTakerId,
                      (value) => { setFoulRestartTakerId(value); setFoulRestartTakerNumber(''); },
                    )
                  ) : (
                    renderOpponentTextMenu(
                      'restart-number',
                      'Restart taker number · optional',
                      foulRestartTakerNumber,
                      'Player number',
                      setFoulRestartTakerNumber,
                      'opponent-player',
                      'number-pad',
                      'opponent-restart-taker-number',
                    )
                  )}
                </>
              ) : null}
              {!(pendingSharedAction?.type === 'card' && opponentCardRecipientType !== 'player') ? (
                <View onLayout={(event) => opponentActionY('opponent-player', event.nativeEvent.layout.y)}>
                  {renderOpponentChoiceMenu(
                    'opponent-player',
                    pendingSharedAction?.type === 'card' ? 'Player carded' : 'Player',
                    opponentActionPlayer ?? 'unassigned',
                    [
                      { id: 'unassigned', label: 'Unassigned' },
                      ...(activeMatch?.opponentRoster ?? []).map((name, index) => ({ id: `${index}:${name}`, label: name })),
                    ],
                    (value) => {
                      if (value === 'unassigned') setOpponentActionPlayer(null);
                      else {
                        const name = activeMatch?.opponentRoster[Number(value.slice(0, value.indexOf(':')))];
                        setOpponentActionPlayer(name ?? null);
                      }
                    },
                    true,
                  )}
                </View>
              ) : null}
              {opponentFormComplete ? (
                <View style={styles.optionalEventNotes}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: opponentNotesExpanded }}
                    onPress={() => setOpponentNotesExpanded((expanded) => !expanded)}
                    style={[
                      styles.notesToggle,
                      {
                        backgroundColor: submenuTogglePalette(colors, opponentNotesExpanded).backgroundColor,
                        borderColor: submenuTogglePalette(colors, opponentNotesExpanded).borderColor,
                        borderWidth: 1,
                        borderRadius: 8,
                        paddingHorizontal: 8,
                      },
                    ]}
                    testID="opponent-event-notes-toggle"
                  >
                    <Text style={[styles.optionalNotesLabel, { color: submenuTogglePalette(colors, opponentNotesExpanded).textColor }]}>Add a note · optional</Text>
                    <Feather
                      name={opponentNotesExpanded ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={submenuTogglePalette(colors, opponentNotesExpanded).chevronColor}
                    />
                  </Pressable>
                  {opponentNotesExpanded ? (
                    <TextInput
                      value={opponentActionNotes}
                      onChangeText={setOpponentActionNotes}
                      placeholder="Add a detail about the play"
                      placeholderTextColor={colors.mutedForeground}
                      maxLength={240}
                      multiline
                      numberOfLines={3}
                      textAlignVertical="top"
                      style={[styles.input, styles.optionalNotesInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="opponent-event-notes"
                    />
                  ) : null}
                </View>
              ) : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
                minute: actionRecordedMinute ?? currentMinute,
              });
              setShotResolutionSide('us');
              return null;
            }
            const error = addMatchAction(activeMatch.id, input, recordedAt);
            if (!error && input.type === 'good-save') {
              const minute = actionRecordedMinute ?? currentMinute;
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
      <Modal
        visible={clockEditModalVisible && !!activeMatch}
        transparent
        animationType="fade"
        onRequestClose={() => setClockEditModalVisible(false)}
      >
        <View style={styles.clockEditOverlay}>
          <View style={[styles.clockEditSheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <View style={styles.sheetHeader}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Set match time</Text>
              <Pressable accessibilityLabel="Close time editor" onPress={() => setClockEditModalVisible(false)} hitSlop={8}>
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <View style={styles.clockEditInputs}>
              <View style={styles.clockEditField}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Minutes</Text>
                <TextInput
                  value={clockMinutesDraft}
                  onChangeText={(value) => setClockMinutesDraft(value.replace(/\D/g, '').slice(0, 4))}
                  keyboardType="number-pad"
                  maxLength={4}
                  selectTextOnFocus
                  style={[styles.clockInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="gameday-clock-minutes"
                />
              </View>
              <Text style={[styles.clockSeparator, { color: colors.foreground }]}>:</Text>
              <View style={styles.clockEditField}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Seconds</Text>
                <TextInput
                  value={clockSecondsDraft}
                  onChangeText={(value) => setClockSecondsDraft(value.replace(/\D/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  maxLength={2}
                  selectTextOnFocus
                  style={[styles.clockInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="gameday-clock-seconds"
                />
              </View>
            </View>
            {activeMatch?.status !== 'scheduled' && activeMatch ? (
              <View style={styles.clockPeriodEditor} testID="gameday-clock-period-editor">
                <Text style={[styles.fieldLabel, { color: colors.foreground }]}>
                  Match stage
                </Text>
                <View style={styles.clockPeriodChoices}>
                  {matchPeriodChoices(activeMatch.periodFormat, activeMatch.status !== 'ended').map((option) => {
                    const selected = clockPeriodDraft === option.status;
                    const palette = submenuChoicePalette(colors, selected);
                    return (
                      <Pressable
                        key={option.status}
                        accessibilityRole="button"
                        accessibilityLabel={option.label}
                        accessibilityState={{ selected }}
                        onPress={() => {
                          setClockPeriodDraft(option.status);
                          if (option.status === 'scheduled') {
                            setClockMinutesDraft('0');
                            setClockSecondsDraft('00');
                          }
                        }}
                        style={[
                          styles.clockPeriodChoice,
                          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                        ]}
                        testID={`gameday-clock-period-${option.status}`}
                      >
                        <Text style={[styles.displayChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {clockPeriodDraft === 'scheduled' ? (
                  <Text
                    style={[styles.body, { color: colors.mutedForeground }]}
                    testID="gameday-pregame-reset-hint"
                  >
                    Resets the clock to 0:00. Recorded events and the score stay saved.
                  </Text>
                ) : suggestedClockPeriod && suggestedClockPeriod !== clockPeriodDraft ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setClockPeriodDraft(suggestedClockPeriod)}
                    style={[styles.clockPeriodSuggestion, { backgroundColor: colors.primarySoft, borderColor: colors.primary }]}
                    testID="gameday-clock-use-suggested-period"
                  >
                    <Feather name="corner-down-right" size={14} color={colors.primary} />
                    <Text style={[styles.displayChoiceText, { color: colors.primary }]}>
                      Time suggests {matchPeriodOptionLabel(suggestedClockPeriod, activeMatch.periodFormat)} · Use
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : activeMatch ? (
              <Text style={[styles.body, { color: colors.mutedForeground }]}>The period is selected when the match starts.</Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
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
              style={[styles.clockResetButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="gameday-clock-reset"
            >
              <Feather name="rotate-ccw" size={15} color={colors.foreground} />
              <Text style={[styles.actionButtonText, { color: colors.foreground }]}>Reset to 0:00</Text>
            </Pressable>
            <View style={styles.clockEditActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setClockEditModalVisible(false)}
                style={[styles.periodOption, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              >
                <Text style={[styles.periodOptionText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  if (activeMatch) {
                    const minutes = Math.max(0, Math.min(1440, Number(clockMinutesDraft) || 0));
                    const seconds = Math.max(0, Math.min(59, Number(clockSecondsDraft) || 0));
                    const elapsedSeconds = clockPeriodDraft === 'scheduled' ? 0 : minutes * 60 + seconds;
                    setMatchClockTimeAndPeriod(activeMatch.id, elapsedSeconds, clockPeriodDraft);
                  }
                  setClockEditModalVisible(false);
                }}
                style={[styles.periodOption, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                testID="gameday-clock-save"
              >
                <Text style={[styles.periodOptionText, { color: colors.primaryForeground }]}>Save time</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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

const styles = StyleSheet.create({
  screen: { flex: 1 },
  flex: { flex: 1 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  matchMenuWorkspace: { width: '100%', gap: SCREEN_STACK_GAP },
  matchMenuWorkspaceWide: { flexDirection: 'row', alignItems: 'stretch' },
  matchControlRail: { width: '100%', minWidth: 0, gap: SCREEN_STACK_GAP },
  matchControlRailWide: { minWidth: 0, maxWidth: 420, flexShrink: 0 },
  matchMainPane: { width: '100%', minWidth: 0, gap: SCREEN_STACK_GAP },
  matchMainPaneWide: { flex: 1 },
  matchWorkspace: { width: '100%', gap: SCREEN_STACK_GAP },
  matchWorkspaceWide: { gap: 10 },
  matchWorkspaceColumn: { width: '100%', gap: 9 },
  matchLandscapePrimary: { width: '100%', gap: 8 },
  matchLandscapeColumns: { width: '100%', minWidth: 0, flexDirection: 'row', alignItems: 'stretch', gap: 9 },
  // The sides take a fixed share of the row, so the score column keeps the
  // rest on every landscape width. The center keeps a readable minimum, and
  // the sides shrink when the menu rail takes space.
  matchLandscapeCenter: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 300, gap: 8 },
  matchLandscapeCenterRoomy: { minWidth: 340 },
  matchLandscapeSecondary: { width: '100%', gap: 9 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  matchContextRowWide: { alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  newMatchButton: { height: 41, borderRadius: 12, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 6 },
  actionText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  matchPickerRow: { width: '100%' },
  matchPickerRowWide: { width: '29%', minWidth: 220, maxWidth: 320, flexShrink: 1 },
  matchPicker: { width: '100%', minHeight: 54, borderWidth: 1, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  matchChip: { minWidth: 116, maxWidth: 180, borderWidth: 1, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 12 },
  matchChipTitle: { fontSize: TEXT_ROLE_SIZE.choiceLabel, fontWeight: TEXT_WEIGHT.bold },
  matchChipDate: { fontSize: TEXT_ROLE_SIZE.metadata, marginTop: 2 },
  scoreboard: { borderWidth: 1, borderRadius: 16, padding: 16, gap: 8 },
  scoreboardCompact: { padding: 10, gap: 4 },
  scoreboardLandscapeCompact: { paddingVertical: 6, paddingHorizontal: 10, gap: 3 },
  scoreboardClockRow: { minHeight: 66, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  scoreboardClockRowCompact: { minHeight: 54 },
  scoreboardClockRowLandscape: { flexDirection: 'row', gap: 8 },
  scoreboardClockRowLandscapeCompact: { minHeight: 48 },
  scoreboardClock: { alignItems: 'center', gap: 2 },
  clockActionButton: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 7, borderRadius: 8 },
  scoreboardEditButton: { position: 'absolute', right: 0, top: 5, width: 38, height: 38, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  scoreboardEditButtonLandscape: { position: 'relative', right: 0, top: 0, width: 34, height: 34, alignSelf: 'center' },
  matchClock: { fontSize: 36, lineHeight: 42, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  matchClockCompact: { fontSize: 32, lineHeight: 36 },
  raisedMatchClock: { fontSize: 30, lineHeight: 36 },
  raisedMatchClockCompact: { fontSize: 26, lineHeight: 30 },
  raisedMatchClockLandscape: { fontSize: 42, lineHeight: 48 },
  matchStatusBadge: { minHeight: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderRadius: 999 },
  matchStatus: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.35 },
  scoreboardScore: { flexDirection: 'row', alignItems: 'center', gap: 0 },
  scoreboardRaisedRow: { minHeight: 86, flexDirection: 'row', alignItems: 'center', gap: 2 },
  scoreboardRaisedRowLandscape: { minHeight: 68 },
  raisedScoreTeam: { flex: 1, minWidth: 0 },
  raisedScoreNumber: { fontSize: 34, lineHeight: 40 },
  raisedScoreNumberCompact: { fontSize: 29, lineHeight: 34 },
  raisedScoreNumberLandscape: { fontSize: 42, lineHeight: 48 },
  scoreboardRaisedClock: { flex: 1.7, minWidth: 0, alignItems: 'center', position: 'relative' },
  // The landscape edit button sits at the right edge, so keep the clock clear of it.
  scoreboardRaisedClockLandscape: { paddingRight: 34 },
  raisedStatusBadge: { maxWidth: '100%', minHeight: 17, paddingHorizontal: 5, gap: 3 },
  scoreboardRaisedEditButton: { position: 'absolute', right: 0, top: -2, width: 26, height: 26, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  scoreboardRaisedEditButtonLandscape: { position: 'absolute', right: 0, top: 0, width: 34, height: 34, alignSelf: 'center' },
  scoreTeam: { flex: 1, minWidth: 0, alignItems: 'center', gap: 0 },
  scoreTeamCompact: { gap: 0 },
  scoreTeamName: { alignSelf: 'stretch', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  scoreTeamNameLandscape: { fontSize: 14 },
  scoreNumber: { fontSize: 34, lineHeight: 40, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  scoreNumberCompact: { fontSize: 30, lineHeight: 34 },
  scorePeriod: { width: 76, alignItems: 'center', justifyContent: 'center' },
  scorePeriodInline: { marginTop: 5, fontSize: TEXT_SIZE.small, lineHeight: 18, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  scorePeriodText: { fontSize: TEXT_SIZE.caption, lineHeight: 16, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  scorePeriodNumber: { fontSize: 20, lineHeight: 24, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  scoreboardQuickStats: { marginTop: 1, paddingTop: 1, gap: 0 },
  scoreboardCaptains: { alignSelf: 'center', maxWidth: '100%', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  scoreboardQuickStatRow: { minHeight: 24, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 4 },
  scoreboardQuickStatRowLandscape: { minHeight: 20 },
  scoreboardQuickStatLabel: { flex: 1.7, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium, textAlign: 'center' },
  scoreboardQuickStatValue: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  scoreboardQuickStatSideValue: { flex: 1, textAlign: 'center' },
  // The row must shrink with the center column, or a long warning pushes the
  // button under the right team panel on a small landscape screen.
  requiredSetupCard: { maxWidth: '100%', flexShrink: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  requiredSetupCopy: { flex: 1, minWidth: 0, gap: 2 },
  requiredSetupTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  requiredSetupText: { fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  requiredSetupButton: { minHeight: 36, borderRadius: 9, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  requiredSetupButtonText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  preMatchReadinessCard: { width: '100%', borderWidth: 1, borderRadius: 18, padding: 10, gap: 9 },
  preMatchReadinessHeader: { minHeight: 28, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  preMatchReadinessTitleGroup: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 },
  preMatchReadinessTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  preMatchReadinessBadge: { minHeight: 24, borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  preMatchReadinessBadgeText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  preMatchReadinessGrid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 7 },
  preMatchReadinessItem: { flexGrow: 1, flexShrink: 1, flexBasis: '46%', minWidth: 150, minHeight: 70, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 7, gap: 3 },
  preMatchReadinessItemTopline: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  preMatchReadinessLabel: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  preMatchReadinessValue: { fontSize: TEXT_SIZE.small, lineHeight: 17, fontWeight: TEXT_WEIGHT.bold },
  preMatchReadinessMeta: { fontSize: TEXT_SIZE.caption, lineHeight: 14 },
  preMatchWarmups: { width: '100%', borderWidth: 1, borderRadius: 11, padding: 9, gap: 8 },
  preMatchWarmupsHeader: { minHeight: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  preMatchWarmupsTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  preMatchWarmupsEdit: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2, paddingHorizontal: 4 },
  preMatchWarmupsEditText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  preMatchWarmupSections: { gap: 7 },
  preMatchWarmupCategory: { gap: 3 },
  preMatchWarmupCategoryLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  preMatchWarmupActivities: { gap: 3 },
  preMatchWarmupActivity: { flexDirection: 'row', alignItems: 'flex-start', gap: 7 },
  preMatchWarmupBullet: { width: 5, height: 5, borderRadius: 3, marginTop: 6 },
  preMatchWarmupActivityText: { flex: 1, fontSize: TEXT_SIZE.small, lineHeight: 18 },
  preMatchWarmupsEmpty: { fontSize: TEXT_SIZE.caption, lineHeight: 17 },
  matchMenuContentInset: { width: '100%', paddingVertical: 10, gap: 10 },
  matchMenuMatchOptions: { gap: 8 },
  matchMenuSummary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  matchMenuSummaryTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  matchMenuSummaryText: { fontSize: TEXT_SIZE.caption, lineHeight: 17, marginTop: 2 },
  matchMenuEditButton: { minHeight: 36, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  matchMenuEditText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  matchDisplayOptions: { gap: 8 },
  displaySection: { gap: 6 },
  displaySectionTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold, textAlign: 'left' },
  displayOptionLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium, marginTop: 3 },
  displaySectionContent: { gap: 6 },
  matchControlRow: { flexDirection: 'row', gap: 6, marginTop: 2 },
  matchControlButton: { flex: 1, minWidth: 0, minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  matchControlText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  clockMenuContent: { gap: 9 },
  matchDisplayGroup: { gap: 6 },
  matchDisplayChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  displayChoice: { flexGrow: 1, flexBasis: 90, minWidth: 0, minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  matchDisplayChoiceText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.medium, textAlign: 'center' },
  displayChoiceText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  clockPeriodEditor: { gap: 6 },
  clockPeriodChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  clockPeriodChoice: { minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  clockPeriodSuggestion: { minHeight: 36, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' },
  eventTrackingContent: { gap: 9, borderWidth: 1, borderRadius: 14, padding: 11 },
  watchSyncCard: { borderWidth: 1, borderRadius: 14, padding: 10, gap: 5 },
  watchSyncHeader: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8 },
  watchSyncHeaderText: { flex: 1, gap: 2 },
  watchSyncTitle: { fontSize: TEXT_ROLE_SIZE.choiceLabel, fontWeight: TEXT_WEIGHT.bold },
  watchSyncHint: { fontSize: TEXT_SIZE.caption, lineHeight: 15 },
  watchSyncIssues: { gap: 0 },
  watchSyncIssue: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 7, paddingBottom: 5, gap: 2 },
  watchSyncIssueTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  watchSyncReason: { fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  watchSyncMore: { alignSelf: 'flex-start', minHeight: 32, justifyContent: 'center', paddingHorizontal: 4 },
  watchSyncMoreText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  watchSyncReviewTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  watchSyncSelect: { width: 26, height: 26, borderWidth: 1, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  watchSyncSelectText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, lineHeight: 18 },
  watchSyncApprove: { minHeight: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  watchSyncDiscard: { backgroundColor: 'transparent' },
  watchSyncApproveText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  eventLogInline: { gap: 8 },
  eventLogHeading: { flexDirection: 'row', alignItems: 'center' },
  recentEventCard: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 7, gap: 3 },
  recentEventHeading: { minHeight: 22, flexDirection: 'row', alignItems: 'center', gap: 7 },
  recentEventTitle: { flex: 1, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  recentEventCount: { fontSize: TEXT_SIZE.caption, fontVariant: ['tabular-nums'] },
  recentEventList: { gap: 0 },
  recentEventRow: { minHeight: 42, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4, paddingBottom: 3, flexDirection: 'row', alignItems: 'center', gap: 8 },
  recentEventIcon: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  recentEventCopy: { flex: 1, minWidth: 0, gap: 1 },
  recentEventName: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  recentEventDetail: { fontSize: TEXT_SIZE.caption, lineHeight: 15 },
  recentEventUndo: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  lineupSectionContent: { gap: 10, paddingHorizontal: 2, paddingBottom: 2 },
  matchCaptainSection: { gap: 0 },
  matchCaptainButton: { minHeight: 60, width: '100%', borderWidth: 1, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  matchCaptainIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  matchCaptainIconLetter: { fontSize: 20, lineHeight: 23, fontWeight: '900' },
  matchCaptainButtonCopy: { flex: 1, minWidth: 0, gap: 2 },
  matchCaptainButtonTitle: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  matchCaptainButtonSummary: { fontSize: TEXT_SIZE.caption, lineHeight: 15 },
  matchCaptainCount: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, fontVariant: ['tabular-nums'] },
  liveLineupStatus: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineupInfoModeRow: { flexDirection: 'row', gap: 7 },
  lineupInfoModeButton: { minHeight: 38, flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  lineupToolsActions: { flexDirection: 'row', gap: 7 },
  lineupToolsAction: { minHeight: 38, flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  lineupMinutesRows: { gap: 0 },
  lineupMinuteRow: { minHeight: 27, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  lineupMinutePosition: { width: 34, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  lineupMinuteNameWrap: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  lineupMinuteName: { flex: 1, fontSize: TEXT_SIZE.caption },
  captainMark: { minWidth: 17, height: 17, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  captainMarkText: { fontSize: 11, lineHeight: 13, fontWeight: '900' },
  lineupMinuteValue: { width: 34, textAlign: 'right', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  sideButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  eventActionRow: { flexDirection: 'row', gap: 7 },
  // A tighter gap keeps the three center buttons at least 150 wide beside the
  // fixed 160 team columns.
  eventActionRowLandscape: { flexWrap: 'wrap', gap: 5 },
  eventActionButton: { flex: 1, minWidth: 0, minHeight: 46, paddingHorizontal: 4 },
  eventActionButtonLandscape: { minWidth: 120, minHeight: 46, paddingHorizontal: 10 },
  eventTeamsRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  eventTeamGroup: { flex: 1, minWidth: 0, gap: 5, marginTop: 2 },
  // The sides keep a fixed width so the center keeps enough room for two
  // queued changes, but they can shrink on a small screen.
  eventTeamGroupLandscape: {
    width: 160,
    flexBasis: 160,
    flexGrow: 0,
    flexShrink: 1,
    minWidth: 0,
    alignSelf: 'flex-start',
    marginTop: 12,
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    padding: 9,
  },
  eventQuickGrid: { gap: 5 },
  eventQuickGridLandscape: { flexDirection: 'column' },
  quickEventButton: { width: '100%', minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  // The side panels can shrink beside an open menu rail, so keep the label room.
  quickEventButtonLandscape: { width: '100%', flexBasis: 'auto', flexGrow: 0, minWidth: 0, height: 58, minHeight: 58, paddingHorizontal: 4, gap: 5 },
  trackingButton: { minWidth: 56, flexGrow: 1, minHeight: 42, borderWidth: 1, borderRadius: 10, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  goalSideOptions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  opponentActionScroll: { maxHeight: 690, marginTop: 6 },
  opponentActionContent: { gap: 7, paddingBottom: 4 },
  optionalEventNotes: { marginTop: 4, paddingTop: 4 },
  notesToggle: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 2, paddingHorizontal: 2 },
  optionalNotesLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  optionalNotesInput: { minHeight: 58, marginTop: 4 },
  trackingButtonText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  trackingButtonTextLandscape: { fontSize: 14 },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: MODAL_SCRIM_COLOR,
  },
  matchSheet: { width: '100%', maxWidth: 480, borderWidth: 1, borderRadius: 22, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 10 },
  startingLineupPickerSheet: { maxWidth: 420 },
  quickChoiceOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18, backgroundColor: MODAL_SCRIM_COLOR },
  quickChoiceCard: { width: '100%', maxWidth: 460, borderWidth: 1, borderRadius: 20, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 16 },
  clockEditOverlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 18, backgroundColor: MODAL_SCRIM_COLOR },
  clockEditSheet: { width: '100%', maxWidth: 420, borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  clockEditInputs: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 12 },
  clockEditField: { width: 100, gap: 6 },
  clockInput: { minHeight: 54, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, textAlign: 'center', fontSize: 25, fontVariant: ['tabular-nums'], fontWeight: TEXT_WEIGHT.bold },
  clockSeparator: { paddingBottom: 12, fontSize: 30, fontWeight: TEXT_WEIGHT.bold },
  clockResetButton: { minHeight: 42, borderWidth: 1, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  clockEditActions: { flexDirection: 'row', gap: 8 },
  sheetHeader: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  opponentHeaderActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerLogButton: { minHeight: 38, minWidth: 54, borderRadius: 11, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  headerAddText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  matchOptions: { flexGrow: 0, maxHeight: 420, marginTop: 12 },
  startingLineupOptionsContent: { gap: 8, paddingBottom: 2 },
  matchOption: { minHeight: 56, borderWidth: 1, borderRadius: 12, marginBottom: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  manageMatchButton: { minHeight: 44, borderWidth: 1, borderRadius: 12, marginTop: 10, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  manageMatchText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  manageMatchScroll: { flexGrow: 0, marginTop: 6 },
  manageMatchContent: { gap: 10, paddingBottom: 10 },
  card: { borderWidth: 1, borderRadius: 18, padding: CARD_SPACING.standard.padding, gap: CARD_SPACING.standard.gap },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  cardTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  body: { fontSize: TEXT_SIZE.small, lineHeight: 19 },
  fieldLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, marginTop: 3 },
  fieldHeadingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  opponentsButton: { minHeight: 34, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  opponentsButtonText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 9, fontSize: TEXT_SIZE.body },
  fieldRow: { flexDirection: 'row', gap: 10 },
  fieldColumn: { gap: 7 },
  dateColumn: { flex: 1.06, minWidth: 0 },
  timeColumn: { flex: 0.94, minWidth: 0 },
  pickerInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pickerTextInput: { flex: 1, minWidth: 0 },
  locationInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  locationInput: { flex: 1, minWidth: 0 },
  mapLinkButton: { width: 36, height: 34, alignItems: 'center', justifyContent: 'center' },
  matchRoleAndKit: { flexDirection: 'column', gap: 10, marginTop: 2 },
  sideColumn: { minWidth: 0, gap: 6 },
  matchRoleOptions: { flexDirection: 'row', gap: 8 },
  kitColumn: { minWidth: 0, gap: 6 },
  periodSetting: { gap: 6, marginTop: 2 },
  kitChoiceOptions: { flexDirection: 'row', gap: 6, paddingEnd: 4 },
  kitChoiceOption: { minWidth: 54, minHeight: 42, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7, gap: 5 },
  kitColorDot: { width: 11, height: 11, borderRadius: 6 },
  periodOption: { flex: 1, minHeight: 42, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  periodOptionText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  sectionToggle: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eventCountRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  eventCountLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  eventList: { gap: 4 },
  doneButton: { minHeight: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  formationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 5 },
  formationOption: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 9 },
  formationText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  opponentDetailsContent: { gap: 12, marginTop: 2 },
  opponentDetailGroup: { gap: 6 },
  opponentRosterGroup: {},
  addRosterRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  addButton: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rosterChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 2 },
  rosterChip: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 30, paddingVertical: 6, paddingHorizontal: 10 },
  unavailablePlayerChip: { minHeight: 44, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 12 },
  unavailablePlayerChipText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  startingLineupCard: { gap: 6 },
  startingLineupHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  startingLineupEditButton: { minHeight: 32, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  startingLineupEditText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  startingLineupDropdown: { minHeight: 42, borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 8 },
  startingLineupName: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  startingLineupOption: { minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 7 },
  startingLineupOptionName: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  starterSlotWrap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  clearStarterButton: { width: 30, height: 32, alignItems: 'center', justifyContent: 'center' },
  rosterChipText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  emptyRoster: { fontSize: TEXT_SIZE.caption, marginTop: 2 },
  deleteMatchButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 4 },
  deleteText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  statsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  goalCount: { fontSize: 34, lineHeight: 40, fontWeight: TEXT_WEIGHT.bold },
  statsNote: { fontSize: TEXT_SIZE.caption, marginTop: -5 },
  primaryButton: { minHeight: 44, borderRadius: 13, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionButtons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionButton: { flexGrow: 1, minWidth: '30%', minHeight: 42, borderWidth: 1, borderRadius: 12, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  clockControlRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  shotAnswerRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  shotAnswerButton: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  clockReasonOption: { minHeight: 46, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center', marginTop: 8 },
  foulFormationPitch: { borderWidth: 1, borderRadius: 12, padding: 8, gap: 6 },
  customFoulFormationPitch: { aspectRatio: PITCH_ASPECT_RATIO, position: 'relative', padding: 0, overflow: 'hidden' },
  customFoulFormationPlayer: { position: 'absolute', width: 82, marginLeft: -41, marginTop: -25, zIndex: 2 },
  foulFormationLine: { flexDirection: 'row', justifyContent: 'space-around', gap: 2 },
  foulFormationPlayer: { flex: 1, minWidth: 0, maxWidth: 96, alignItems: 'center', justifyContent: 'center', paddingVertical: 3 },
  foulMarkerWrap: { borderWidth: 2, borderColor: 'transparent', borderRadius: 14, padding: 2 },
  foulFormationPlayerName: { maxWidth: '100%', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  foulFormationBench: { borderWidth: 1, borderRadius: 12, marginTop: 8, paddingHorizontal: 8, paddingVertical: 5 },
  foulFormationBenchHeader: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  foulFormationBenchLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  opponentEventRow: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 4 },
  actionButtonText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  actionSummary: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionStat: { width: '22%', minHeight: 57, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 7 },
  actionStatCount: { fontSize: 18, lineHeight: 22, fontWeight: TEXT_WEIGHT.bold },
  actionStatLabel: { fontSize: TEXT_SIZE.caption, textAlign: 'center' },
  subheading: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, marginTop: 16, marginBottom: 3 },
  goalList: { gap: 8 },
  goalRow: { minHeight: 58, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalNumber: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  goalNumberText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  goalScorer: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  eventMeta: { fontSize: TEXT_SIZE.caption, lineHeight: 16, marginTop: 2 },
  eventNotes: { fontSize: TEXT_SIZE.caption, lineHeight: 17, marginTop: 4 },
  goalDelete: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  emptyStats: { borderRadius: 12, padding: 12, marginTop: 8 },
  breakdown: { marginTop: 16 },
  breakdownRow: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  breakdownCount: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeCard: { width: '31%', minHeight: 60, borderWidth: 1, borderRadius: 12, padding: 9, alignItems: 'center', justifyContent: 'center', gap: 3 },
});
