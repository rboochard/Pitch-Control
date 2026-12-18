import { router } from 'expo-router';
import { Alert, Linking, type ScrollView } from 'react-native';
import type { Dispatch, SetStateAction } from 'react';
import { getFieldKitOptions, type KitColors, type KitChoice } from '@/data/kit';
import {
  getMatchElapsedSeconds,
  isMatchClockPeriod,
  normalizeMatchCaptainIds,
  type GameDayMatch,
  type MatchStatus,
} from '@/data/gameday';
import type { OpponentRecord, TeamRecord } from '@/data/organizations';
import type { Player } from '@/data/squad';
import type { SquadContextValue } from '@/store/squadContextModel';
import {
  confirmAction,
  nextPlayingPeriodStatus,
} from '@/components/gameday/gamedayHelpers';
import { googleMapsUrlForVenue } from '@/data/organizations';

type MatchActions = Pick<
  SquadContextValue,
  | 'createMatch'
  | 'selectMatch'
  | 'updateMatch'
  | 'addMatchLineupPlan'
  | 'deleteGoal'
  | 'deleteMatchAction'
  | 'deleteOpponentEvent'
  | 'deleteMatch'
  | 'startMatch'
  | 'setMatchStatus'
  | 'resumeMatchClock'
  | 'stopMatchClock'
>;

type MatchManagementInput = {
  activeMatch: GameDayMatch | null;
  activeSquad: TeamRecord | undefined;
  kit: KitColors;
  opponents: OpponentRecord[];
  players: Player[];
  lineupNeedsSetup: boolean;
  nextPeriodStatus: ReturnType<typeof nextPlayingPeriodStatus>;
  teamHalfLengthMinutes: number;
  clockIsRunning: boolean;
  selectedCaptainIds: string[];
  captainDraftIds: string[];
  opponentPlayerDraft: string;
  scrollRef: { current: ScrollView | null };
  setMatchDetailsExpanded: Dispatch<SetStateAction<boolean>>;
  setIsAddingMatch: Dispatch<SetStateAction<boolean>>;
  setManageMatchVisible: Dispatch<SetStateAction<boolean>>;
  setCaptainDraftIds: Dispatch<SetStateAction<string[]>>;
  setCaptainPickerVisible: Dispatch<SetStateAction<boolean>>;
  setOpponentPlayerDraft: Dispatch<SetStateAction<string>>;
  setLineupIssue: Dispatch<SetStateAction<string | null>>;
  setStartingLineupPickerVisible: Dispatch<SetStateAction<boolean>>;
  setActiveMatchMenu: Dispatch<SetStateAction<'lineup' | 'events' | 'display' | null>>;
  setClockPauseModalVisible: Dispatch<SetStateAction<boolean>>;
  setClockMinutesDraft: Dispatch<SetStateAction<string>>;
  setClockSecondsDraft: Dispatch<SetStateAction<string>>;
  setClockPeriodDraft: Dispatch<SetStateAction<MatchStatus>>;
  setClockEditModalVisible: Dispatch<SetStateAction<boolean>>;
} & MatchActions;

export function createGamedayMatchManagement({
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
}: MatchManagementInput) {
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

  return {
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
  };
}
