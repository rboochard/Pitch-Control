import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadLocalDataSnapshot, persistLocalDataSnapshot } from '@/data/localDataPersistence';
import { performanceNow, recordCoalescedPersistenceUpdate, recordStartupReady, recordWearablePoll } from '@/data/performanceDiagnostics';
import { AppState, Appearance, Platform } from 'react-native';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { FORMATIONS, getCustomFormations, normalizeCustomFormations, registerCustomFormations, type Formation, type Player } from '@/data/squad';
import { normalizeLineup, normalizeSavedLineups, pruneSavedLineups, type SavedLineup } from '@/data/lineups';
import { getKitForChoice } from '@/data/kit';
import { getMatchElapsedSeconds, getMatchOnField, isMatchInProgress, type GameDayMatch, type NewMatchAction, type OpponentMatchEvent, type SaveStance } from '@/data/gameday';
import { createPracticeSession as makePracticeSession, mergePracticeSessions as mergePracticeSessionRecords, normalizePracticeSessions, type PracticeAttendanceStatus, type PracticeSession } from '@/data/practices';
import { activeTeamSnapshot, copyMatchForSnapshot } from '@/data/teamSnapshot';
import { DEFAULT_APP_BUTTON_SPACING, DEFAULT_APP_BUTTON_OUTLINE, DEFAULT_APP_BUTTON_SHAPE, DEFAULT_APP_BUTTON_TEXTURE, DEFAULT_APP_TEXT_SIZE, DEFAULT_INTERFACE_SCALE, DEFAULT_TAB_BAR_SPACING } from '@/constants/uiPreferences';
import { type WearableSyncIssue } from '@/data/wearableSync';
import { buildWearableContextJson } from '@/data/wearableContext';
import { loadWearableSyncSettings, saveWearableSyncPaused, startWearableWatchSync } from '@/data/wearableWatchSync';
import { approveWearableSyncReview as approveWearableReview, discardWearableSyncReview as discardWearableReview } from '@/data/wearableSyncReview';

import { INITIAL_DATA, SquadContext, SquadSelectorStoreContext, mergeCustomFormationRecords, sameSnapshotFields, squadSelectionsEqual, type SquadContextValue, type SquadData, type SquadSelectorStore, type SquadSnapshot } from '@/store/squadContextModel';
import { buildLoadedSquadData } from '@/store/squadLoadData';
import { createMatchActions } from '@/store/squadMatchActions';
import { createPreferenceActions } from '@/store/squadPreferenceActions';
import { createRosterActions } from '@/store/squadRosterActions';
import { createTeamActions } from '@/store/squadTeamActions';

export function SquadProvider({ children }: { children: ReactNode }) {
  const [data, setDataState] = useState<SquadData>(INITIAL_DATA);
  const dataRef = useRef(data);
  const persistenceQueueRef = useRef<Promise<void>>(Promise.resolve());
  const persistenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSnapshotRef = useRef<SquadData | null>(null);
  const startupStartedAtRef = useRef(performanceNow());
  const flushPendingSnapshotRef = useRef<() => void>(() => undefined);
  const selectorStoreRef = useRef<SquadSelectorStore | null>(null);
  if (!selectorStoreRef.current) {
    const listeners = new Set<() => void>();
    selectorStoreRef.current = {
      snapshot: null,
      listeners,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  }
  const wearablePublishedContextRef = useRef('');
  const wearableContextPublishInFlightRef = useRef(false);
  const wearableContextPublishPendingRef = useRef(false);
  const wearablePublishContextRef = useRef<() => void>(() => undefined);
  const wearablePollInFlightRef = useRef(false);
  const wearablePollRequestedRef = useRef(false);
  const wearablePollRef = useRef<() => void>(() => undefined);
  const wearablePendingPollRef = useRef(true);
  const wearableLastContextRef = useRef('');
  const wearableProcessingIdsRef = useRef(new Set<string>());
  const wearableProcessedEventIdsRef = useRef(new Set<string>());
  const wearableReviewBacklogIdsRef = useRef(new Set<string>());
  const wearableReviewApprovedIdsRef = useRef(new Set<string>());
  const [wearableSyncIssues, setWearableSyncIssues] = useState<WearableSyncIssue[]>([]);
  const [wearableSyncReviewReady, setWearableSyncReviewReady] = useState(false);
  const [wearableSyncReviewAccepted, setWearableSyncReviewAccepted] = useState(false);
  const [wearableSyncPaused, setWearableSyncPausedState] = useState(false);
  const [wearableSyncSettingsReady, setWearableSyncSettingsReady] = useState(false);
  const [wearableSyncReviewRequired, setWearableSyncReviewRequired] = useState(false);
  const [wearableSyncReviewItems, setWearableSyncReviewItems] = useState<WearableSyncIssue[]>([]);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const storageBlocked = useRef(false);

  useEffect(() => {
    if (ready) recordStartupReady(performanceNow() - startupStartedAtRef.current);
  }, [ready]);

  useEffect(() => {
    let active = true;
    loadWearableSyncSettings()
      .then((settings) => {
        if (!active) return;
        wearableReviewBacklogIdsRef.current = settings.backlogIds;
        wearableReviewApprovedIdsRef.current = settings.approvedIds;
        wearableProcessedEventIdsRef.current = settings.processedIds;
        setWearableSyncReviewAccepted(settings.accepted);
        setWearableSyncPausedState(settings.paused);
        setWearableSyncSettingsReady(true);
        setWearableSyncReviewReady(true);
      })
      .catch(() => {
        if (!active) return;
        setWearableSyncReviewAccepted(false);
        setWearableSyncPausedState(false);
        setWearableSyncSettingsReady(true);
        setWearableSyncReviewReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setWearableSyncPaused = (paused: boolean) => {
    setWearableSyncPausedState(paused);
    saveWearableSyncPaused(paused);
  };

  const approveWearableSyncReview = (eventIds: string[]) => approveWearableReview({
    eventIds,
    items: wearableSyncReviewItems,
    backlogIdsRef: wearableReviewBacklogIdsRef,
    approvedIdsRef: wearableReviewApprovedIdsRef,
    setReviewAccepted: setWearableSyncReviewAccepted,
    setReviewRequired: setWearableSyncReviewRequired,
    setReviewItems: setWearableSyncReviewItems,
    pollRef: wearablePollRef,
  });
  const discardWearableSyncReview = (eventIds: string[]) => discardWearableReview({
    eventIds,
    items: wearableSyncReviewItems,
    reviewAccepted: wearableSyncReviewAccepted,
    backlogIdsRef: wearableReviewBacklogIdsRef,
    approvedIdsRef: wearableReviewApprovedIdsRef,
    setReviewRequired: setWearableSyncReviewRequired,
    setReviewItems: setWearableSyncReviewItems,
    pollRef: wearablePollRef,
  });
  const setData = (update: SquadData | ((previous: SquadData) => SquadData)) => {
    const nextData = typeof update === 'function'
      ? update(dataRef.current)
      : update;
    dataRef.current = nextData;
    setDataState(nextData);
  };
  const persistDataSnapshot = (snapshot: SquadData): Promise<void> => {
    const write = persistenceQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        await persistLocalDataSnapshot(snapshot as unknown as Record<string, unknown>);
      });
    persistenceQueueRef.current = write.then(
      () => undefined,
      () => undefined,
    );
    return write;
  };
  const flushPendingSnapshot = () => {
    if (persistenceTimerRef.current) {
      clearTimeout(persistenceTimerRef.current);
      persistenceTimerRef.current = null;
    }
    const snapshot = pendingSnapshotRef.current;
    if (!snapshot || !ready || storageBlocked.current) return;
    pendingSnapshotRef.current = null;
    try {
      void persistDataSnapshot(snapshot)
        .then(() => {
          if (dataRef.current === snapshot) setStorageError(null);
        })
        .catch(() => {
          if (dataRef.current === snapshot) {
            setStorageError('Changes could not be saved to this device.');
          }
        });
    } catch {
      if (dataRef.current === snapshot) {
        setStorageError('Changes could not be saved to this device.');
      }
    }
  };
  flushPendingSnapshotRef.current = flushPendingSnapshot;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushPendingSnapshotRef.current();
    });
    return () => {
      subscription.remove();
      flushPendingSnapshotRef.current();
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadLocalDataSnapshot()
      .then(async (loaded) => {
        if (!active) return;
        if (!loaded) {
          if (Platform.OS !== 'web') Appearance.setColorScheme('dark');
          return;
        }
        setData(buildLoadedSquadData(loaded));
      })
      .catch(() => {
        storageBlocked.current = true;
        if (active) setStorageError('Saved team data could not be read from this device.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || storageBlocked.current) return;
    pendingSnapshotRef.current = data;
    if (persistenceTimerRef.current) {
      recordCoalescedPersistenceUpdate();
      clearTimeout(persistenceTimerRef.current);
    }
    persistenceTimerRef.current = setTimeout(() => {
      persistenceTimerRef.current = null;
      flushPendingSnapshotRef.current();
    }, 400);
    return () => {
      if (persistenceTimerRef.current) {
        clearTimeout(persistenceTimerRef.current);
        persistenceTimerRef.current = null;
      }
    };
  }, [data, ready]);

  const beginEdit = () => {
    storageBlocked.current = false;
    setStorageError(null);
  };
  const snapshotOf = (source: SquadSnapshot): SquadSnapshot => ({
    players: source.players,
    formationId: source.formationId,
    tactics: { ...source.tactics },
    phases: { ...source.phases },
    kit: { ...source.kit },
    ageGroup: source.ageGroup,
    modelProfile: source.modelProfile,
    assignments: source.assignments,
    keeperAtTop: source.keeperAtTop,
    savedLineups: source.savedLineups,
    activeLineupId: source.activeLineupId,
    matches: source.matches.map(copyMatchForSnapshot),
    practiceSessions: normalizePracticeSessions(source.practiceSessions),
    nextGameNumber: source.nextGameNumber,
    activeMatchId: source.activeMatchId,
  });
  const saveActiveTeamSnapshot = (next: SquadData, previous?: SquadData): SquadData => {
    if (!next.activeTeamId) return next;
    const activeIndex = next.savedTeams.findIndex((team) => team.id === next.activeTeamId);
    if (activeIndex < 0) return next;
    const snapshot = previous ? activeTeamSnapshot(previous, next) : snapshotOf(next);
    const currentTeam = next.savedTeams[activeIndex];
    if (previous && sameSnapshotFields(currentTeam, snapshot)) return next;
    const savedTeams = next.savedTeams.slice();
    savedTeams[activeIndex] = {
      ...currentTeam,
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };
    return { ...next, savedTeams };
  };
  const updateSquad = (update: (previous: SquadData) => SquadData) => {
    beginEdit();
    setData((previous) => {
      const next = update(previous);
      if (next === previous) return previous;
      const savedLineups = next.savedLineups === previous.savedLineups && next.players === previous.players
        ? next.savedLineups
        : pruneSavedLineups(next.savedLineups, next.players);
      return saveActiveTeamSnapshot(
        savedLineups === next.savedLineups ? next : { ...next, savedLineups },
        previous,
      );
    });
  };
  const {
    addPlayer,
    addPlayers,
    updatePlayer,
    deletePlayer,
    replaceRoster,
    setFormation,
    applyLineupDraft,
    saveCustomFormation,
    assignPlayer,
    setTactics,
    setPhases,
    setKit,
    setLineupDisplay,
    setRosterDisplay,
    setTeamRatingsEnabled,
    setTeamFootFitPreferences,
    setTeamHalfLengthMinutes,
    setTeamWarmupPlan,
    setTeamHomeVenue,
    saveOpponent,
    setAssignments,
    setKeeperAtTop,
    saveLineup,
    loadLineup,
    deleteLineup,
  } = createRosterActions({
    beginEdit,
    setData,
    updateSquad,
    saveActiveTeamSnapshot,
    snapshotOf,
    data,
  });

  const {
    setDarkMode,
    setColorTheme,
    setTextSize,
    setButtonSpacing,
    setButtonShape,
    setButtonTexture,
    setButtonOutline,
    setInterfaceScale,
    setTabBarSpacing,
    setDateFormat,
    setScoreboardLabelMode,
    setOurScoreSide,
    setScoreboardLayout,
    setScoreboardShowPeriod,
    setScoreboardQuickStats,
    setShowMinuteSubstitutionPlanning,
    setShowEventTrackingHeader,
    setCenterEventTeamLabels,
    setOtherEventsHeaderMode,
    setEventPlayerView,
    setWearableLayout,
    saveClubRestartRules,
    setModelProfile,
    setAgeGroup,
  } = createPreferenceActions({ beginEdit, setData, updateSquad });

  const {
    saveSeasonRoster,
    updateClubTeamIdentity,
    loadTeam,
    deleteTeam,
    importMatches,
    importSeasonArchive,
    restoreBackup,
    transferPlayer,
    linkPlayerIdentities,
  } = createTeamActions({
    beginEdit,
    setData,
    updateSquad,
    saveActiveTeamSnapshot,
    snapshotOf,
    data,
  });
  const {
    createMatch,
    selectMatch,
    updateMatch,
    addMatchSubstitutionPlan,
    queueMatchSubstitutions,
    queueMatchLineupEditBatch,
    removeMatchSubstitutionPlan,
    removeMatchLineupEditBatch,
    applyMatchSubstitutionPlan,
    addMatchLineupPlan,
    removeMatchLineupPlan,
    applyMatchLineupPlan,
    applySavedLineupToMatch,
    startMatch,
    setMatchStatus,
    stopMatchClock,
    setMatchElapsedSeconds,
    setMatchClockTimeAndPeriod,
    resumeMatchClock,
    recordSubstitutions,
    recordSubstitution,
    recordMatchLineupEdits,
    applyMatchLineupEditBatch,
    recordOpponentEvent,
    updateOpponentShotTarget,
    deleteOpponentEvent,
    deleteMatch,
    addGoal,
    deleteGoal,
    addMatchAction,
    deleteMatchAction,
  } = createMatchActions({ data, updateSquad });
  const createPracticeSessionRecord = (date?: string): string | null => {
    if (!data.activeTeamId) return null;
    const session = makePracticeSession(data.players, date);
    updateSquad((previous) => ({
      ...previous,
      practiceSessions: [session, ...previous.practiceSessions],
    }));
    return session.id;
  };
  const createPracticeSessions = (dates: string[], time: string | null): string[] => {
    if (!data.activeTeamId) return [];
    const sessions = dates.map((date) => ({
      ...makePracticeSession(data.players, date),
      time,
    }));
    if (!sessions.length) return [];
    updateSquad((previous) => ({
      ...previous,
      practiceSessions: normalizePracticeSessions([...sessions, ...previous.practiceSessions]),
    }));
    return sessions.map(({ id }) => id);
  };
  const mergePracticeSessionsIntoRoster = (rosterId: string, sessions: unknown) => {
    const roster = data.savedTeams.find((team) => team.id === rosterId);
    if (!roster) return { added: 0, skipped: 0 };
    const existingSessions = data.activeTeamId === rosterId ? data.practiceSessions : roster.practiceSessions;
    const existingIds = new Set(existingSessions.map(({ id }) => id));
    const initialMerge = mergePracticeSessionRecords(existingSessions, sessions);
    const additions = initialMerge.sessions.filter(({ id }) => !existingIds.has(id));
    if (!additions.length) return { added: 0, skipped: initialMerge.skipped };

    beginEdit();
    setData((previous) => {
      const target = previous.savedTeams.find((team) => team.id === rosterId);
      if (!target) return previous;
      const currentSessions = previous.activeTeamId === rosterId
        ? previous.practiceSessions
        : target.practiceSessions;
      const mergedSessions = mergePracticeSessionRecords(currentSessions, additions).sessions;
      const updatedAt = new Date().toISOString();
      const savedTeams = previous.savedTeams.map((team) => team.id === rosterId
        ? { ...team, practiceSessions: mergedSessions, updatedAt }
        : team);
      return previous.activeTeamId === rosterId
        ? { ...previous, practiceSessions: mergedSessions, savedTeams }
        : { ...previous, savedTeams };
    });
    return { added: initialMerge.added, skipped: initialMerge.skipped };
  };
  const importLineupArchive = (
    rosterId: string,
    rawLineups: unknown,
    rawCustomFormations: unknown,
  ) => {
    const emptyResult = {
      addedLineups: 0,
      skippedLineups: 0,
      addedFormations: 0,
      skippedFormations: 0,
    };
    if (data.activeTeamId !== rosterId) {
      return { ...emptyResult, error: 'Select the matching saved roster before importing lineups.' };
    }
    if (!Array.isArray(rawLineups) || !Array.isArray(rawCustomFormations)) {
      return { ...emptyResult, error: 'The lineup archive is incomplete.' };
    }
    const incomingFormations = normalizeCustomFormations(rawCustomFormations);
    if (incomingFormations.length !== rawCustomFormations.length) {
      return { ...emptyResult, error: 'Some custom formations in this file are invalid. No data was changed.' };
    }
    const existingFormations = getCustomFormations();
    const conflictingFormation = incomingFormations.find((formation) => {
      const existing = existingFormations.find((candidate) => candidate.id === formation.id);
      return existing && JSON.stringify(existing) !== JSON.stringify(formation);
    });
    if (conflictingFormation) {
      return {
        ...emptyResult,
        error: `Custom formation “${conflictingFormation.name}” has a different definition on this device. No data was changed.`,
      };
    }
    const mergedFormations = mergeCustomFormationRecords(existingFormations, incomingFormations);
    let normalizedLineups: SavedLineup[] = [];
    let validationError: string | null = null;
    try {
      registerCustomFormations(mergedFormations);
      const playerIds = new Set(data.players.map((player) => player.id));
      const lineupIds = new Set<string>();
      for (const value of rawLineups) {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          validationError = 'Some saved lineups in this file are invalid. No data was changed.';
          break;
        }
        const lineup = value as Partial<SavedLineup>;
        if (
          typeof lineup.id !== 'string' ||
          !lineup.id ||
          lineupIds.has(lineup.id) ||
          typeof lineup.name !== 'string' ||
          !lineup.name.trim() ||
          typeof lineup.formationId !== 'string' ||
          !lineup.assignments ||
          typeof lineup.assignments !== 'object' ||
          Array.isArray(lineup.assignments)
        ) {
          validationError = 'Some saved lineups in this file are incomplete or duplicated. No data was changed.';
          break;
        }
        lineupIds.add(lineup.id);
        const formation = FORMATIONS.find((candidate) => candidate.id === lineup.formationId);
        if (!formation) {
          validationError = `Formation for “${lineup.name}” is missing from this file. No data was changed.`;
          break;
        }
        const slotIds = new Set(formation.rows.flatMap((row) => row.slots.map((slot) => slot.id)));
        const assignedPlayers = new Set<string>();
        for (const [slotId, playerId] of Object.entries(lineup.assignments)) {
          if (!slotIds.has(slotId) || (playerId !== null && typeof playerId !== 'string')) {
            validationError = `Lineup “${lineup.name}” contains an invalid position assignment. No data was changed.`;
            break;
          }
          if (typeof playerId === 'string') {
            if (!playerIds.has(playerId) || assignedPlayers.has(playerId)) {
              validationError = `Lineup “${lineup.name}” refers to a missing or repeated player. Select the matching roster and try again.`;
              break;
            }
            assignedPlayers.add(playerId);
          }
        }
        if (validationError) break;
      }
      if (!validationError) {
        normalizedLineups = normalizeSavedLineups(
          rawLineups,
          data.players,
          normalizeLineup(data, data.players),
        );
        if (normalizedLineups.length !== rawLineups.length) {
          validationError = 'Some saved lineups could not be read. No data was changed.';
        }
      }
    } finally {
      registerCustomFormations(existingFormations);
    }
    if (validationError) return { ...emptyResult, error: validationError };

    const existingLineupIds = new Set(data.savedLineups.map((lineup) => lineup.id));
    const additions = normalizedLineups.filter((lineup) => !existingLineupIds.has(lineup.id));
    const skippedLineups = normalizedLineups.length - additions.length;
    const addedFormations = mergedFormations.length - existingFormations.length;
    const skippedFormations = incomingFormations.length - addedFormations;
    if (additions.length || addedFormations) {
      beginEdit();
      registerCustomFormations(mergedFormations);
      setData((previous) => {
        if (previous.activeTeamId !== rosterId) return previous;
        return saveActiveTeamSnapshot({
          ...previous,
          customFormations: mergedFormations,
          savedLineups: normalizeSavedLineups(
            [...previous.savedLineups, ...additions],
            previous.players,
            normalizeLineup(previous, previous.players),
          ),
        }, previous);
      });
    }
    return { addedLineups: additions.length, skippedLineups, addedFormations, skippedFormations };
  };
  const updatePracticeSession = (
    sessionId: string,
    patch: Partial<Pick<PracticeSession, 'date' | 'time' | 'title' | 'notes' | 'attendance' | 'drills' | 'observations'>>,
  ) => updateSquad((previous) => {
    if (!previous.practiceSessions.some((session) => session.id === sessionId)) return previous;
    const updatedAt = new Date().toISOString();
    return {
      ...previous,
      practiceSessions: normalizePracticeSessions(previous.practiceSessions.map((session) =>
        session.id === sessionId
          ? { ...session, ...patch, id: session.id, createdAt: session.createdAt, updatedAt }
          : session)),
    };
  });
  const deletePracticeSession = (sessionId: string) =>
    updateSquad((previous) => ({
      ...previous,
      practiceSessions: previous.practiceSessions.filter((session) => session.id !== sessionId),
    }));
  const recordPracticeAttendance = (
    sessionId: string,
    playerId: string,
    status: PracticeAttendanceStatus,
    recordedAt: string,
  ) => updateSquad((previous) => {
    const session = previous.practiceSessions.find((item) => item.id === sessionId);
    if (!session || !session.attendance.some((entry) => entry.playerId === playerId)) return previous;
    return {
      ...previous,
      practiceSessions: normalizePracticeSessions(previous.practiceSessions.map((item) =>
        item.id === sessionId
          ? {
            ...item,
            attendance: item.attendance.map((entry) =>
              entry.playerId === playerId ? { ...entry, status } : entry),
            updatedAt: recordedAt,
          }
          : item)),
    };
  });

  const wearableActionHandlersRef = useRef({
    addGoal,
    addMatchAction,
    recordOpponentEvent,
    recordSubstitutions,
    resumeMatchClock,
    selectMatch,
    stopMatchClock,
    recordPracticeAttendance,
  });
  wearableActionHandlersRef.current = {
    addGoal,
    addMatchAction,
    recordOpponentEvent,
    recordSubstitutions,
    resumeMatchClock,
    selectMatch,
    stopMatchClock,
    recordPracticeAttendance,
  };

  const watchSavedTeamName = data.savedTeams.find((item) =>
    item.id === data.activeTeamId || item.teamId === data.activeTeamId,
  )?.name;
  const watchTeam = data.teams.find((item) => item.id === data.activeTeamId);
  const watchTeamName = watchTeam?.name ?? watchSavedTeamName ?? 'Our Team';
  const watchTeamAbbreviation = watchTeam?.abbreviation ?? '';

  const wearableContextJson = useMemo(() => buildWearableContextJson({
    teamName: watchTeamName,
    teamAbbreviation: watchTeamAbbreviation,
    scoreboardLabelMode: data.scoreboardLabelMode,
    ourScoreSide: data.ourScoreSide,
    wearableLayout: data.wearableLayout,
    activeMatchId: data.activeMatchId,
    players: data.players,
    matches: data.matches,
    practiceSessions: data.practiceSessions,
  }), [
    data.matches,
    data.activeMatchId,
    data.players,
    data.practiceSessions,
    data.scoreboardLabelMode,
    data.ourScoreSide,
    data.wearableLayout,
    watchTeamName,
    watchTeamAbbreviation,
  ]);

  useEffect(() => startWearableWatchSync({
    ready,
    storageBlocked: storageBlocked.current,
    dataRef,
    wearableContextJson,
    wearableSyncPaused,
    wearableSyncReviewReady,
    wearableSyncReviewAccepted,
    wearablePublishedContextRef,
    wearableContextPublishInFlightRef,
    wearableContextPublishPendingRef,
    wearablePublishContextRef,
    wearablePollInFlightRef,
    wearablePollRequestedRef,
    wearablePollRef,
    wearablePendingPollRef,
    wearableLastContextRef,
    wearableProcessingIdsRef,
    wearableProcessedEventIdsRef,
    wearableReviewBacklogIdsRef,
    wearableReviewApprovedIdsRef,
    wearableActionHandlersRef,
    persistDataSnapshot,
    setWearableSyncIssues,
    setWearableSyncReviewRequired,
    setWearableSyncReviewItems,
  }), [
    ready,
    wearableSyncPaused,
    wearableSyncReviewReady,
    wearableSyncReviewAccepted,
    wearableContextJson,
  ]);

  const formation = FORMATIONS.find((item) => item.id === data.formationId) ?? FORMATIONS[0];
  const selectedMatchForKit = data.matches.find((match) => match.id === data.activeMatchId);
  const displayKit = getKitForChoice(data.kit, selectedMatchForKit?.kitChoice ?? 'home');
  const value = useMemo<SquadContextValue>(
    () => ({
      ...data,
      ready,
      storageError,
      wearableSyncPaused,
      wearableSyncSettingsReady,
      setWearableSyncPaused,
      wearableSyncIssues,
      wearableSyncReviewRequired,
      wearableSyncReviewItems,
      approveWearableSyncReview,
      discardWearableSyncReview,
      formation,
      displayKit,
      addPlayer,
      addPlayers,
      updatePlayer,
      deletePlayer,
      replaceRoster,
      setFormation,
      applyLineupDraft,
      saveCustomFormation,
      setTactics,
      setPhases,
      setKit,
      setLineupDisplay,
      setRosterDisplay,
      assignPlayer,
      setAssignments,
      setKeeperAtTop,
      setDarkMode,
      setColorTheme,
      setTextSize,
      setButtonSpacing,
      setButtonShape,
      setButtonTexture,
      setButtonOutline,
      setInterfaceScale,
      setTabBarSpacing,
      setDateFormat,
      setScoreboardLabelMode,
      setOurScoreSide,
      setScoreboardLayout,
      setScoreboardShowPeriod,
      setScoreboardQuickStats,
      setShowMinuteSubstitutionPlanning,
      setShowEventTrackingHeader,
      setCenterEventTeamLabels,
      setOtherEventsHeaderMode,
      setEventPlayerView,
      setWearableLayout,
      saveClubRestartRules,
      setAgeGroup,
      setModelProfile,
      saveSeasonRoster,
      updateClubTeamIdentity,
      setTeamRatingsEnabled,
      setTeamFootFitPreferences,
      setTeamHalfLengthMinutes,
      setTeamWarmupPlan,
      setTeamHomeVenue,
      saveOpponent,
      loadTeam,
      deleteTeam,
      importMatches,
      importSeasonArchive,
      restoreBackup,
      saveLineup,
      loadLineup,
      deleteLineup,
      transferPlayer,
      linkPlayerIdentities,
      createMatch,
      createPracticeSession: createPracticeSessionRecord,
      createPracticeSessions,
      mergePracticeSessionsIntoRoster,
      importLineupArchive,
      updatePracticeSession,
      deletePracticeSession,
      selectMatch,
      updateMatch,
      setMatchStatus,
      startMatch,
      setMatchElapsedSeconds,
      setMatchClockTimeAndPeriod,
      addMatchLineupPlan,
      removeMatchLineupPlan,
      applyMatchLineupPlan,
      addMatchSubstitutionPlan,
      queueMatchSubstitutions,
      queueMatchLineupEditBatch,
      removeMatchLineupEditBatch,
      applyMatchLineupEditBatch,
      removeMatchSubstitutionPlan,
      applyMatchSubstitutionPlan,
      stopMatchClock,
      resumeMatchClock,
      recordSubstitution,
      recordSubstitutions,
      recordMatchLineupEdits,
      applySavedLineupToMatch,
      recordOpponentEvent,
      updateOpponentShotTarget,
      deleteOpponentEvent,
      deleteMatch,
      addGoal,
      deleteGoal,
      addMatchAction,
      deleteMatchAction,
    }),
    [
      data,
      ready,
      storageError,
      wearableSyncPaused,
      wearableSyncSettingsReady,
      wearableSyncIssues,
      wearableSyncReviewRequired,
      wearableSyncReviewItems,
      approveWearableSyncReview,
      discardWearableSyncReview,
      formation,
    ],
  );
  const currentValueRef = useRef(value);
  currentValueRef.current = value;
  const stableActionsRef = useRef<Record<string, (...args: any[]) => any> | null>(null);
  if (!stableActionsRef.current) {
    stableActionsRef.current = {};
    Object.keys(value).forEach((key) => {
      if (typeof value[key as keyof SquadContextValue] !== 'function') return;
      stableActionsRef.current![key] = (...args: any[]) => {
        const currentAction = currentValueRef.current[key as keyof SquadContextValue];
        if (typeof currentAction !== 'function') {
          throw new Error(`Squad action ${key} is unavailable.`);
        }
        return (currentAction as (...actionArgs: any[]) => any)(...args);
      };
    });
  }
  const selectorValue = useMemo(
    () => ({ ...value, ...stableActionsRef.current }) as SquadContextValue,
    [value],
  );
  const selectorStore = selectorStoreRef.current;
  selectorStore.snapshot = selectorValue;
  useEffect(() => {
    [...selectorStore.listeners].forEach((listener) => listener());
  }, [selectorStore, selectorValue]);

  return (
    <SquadSelectorStoreContext.Provider value={selectorStore}>
      <SquadContext.Provider value={value}>{children}</SquadContext.Provider>
    </SquadSelectorStoreContext.Provider>
  );
}

export function useSquad() {
  const context = useContext(SquadContext);
  if (!context) throw new Error('useSquad must be used inside SquadProvider');
  return context;
}

export function useSquadSelector<T>(selector: (value: SquadContextValue) => T): T {
  const store = useContext(SquadSelectorStoreContext);
  if (!store) throw new Error('useSquadSelector must be used inside SquadProvider');

  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const selectedRef = useRef<{ initialized: boolean; value: T }>({
    initialized: false,
    value: undefined as T,
  });

  const getSnapshot = useCallback(() => {
    const snapshot = store.snapshot;
    if (!snapshot) throw new Error('Squad state is not ready.');
    const next = selectorRef.current(snapshot);
    if (
      !selectedRef.current.initialized ||
      !squadSelectionsEqual(selectedRef.current.value, next)
    ) {
      selectedRef.current = { initialized: true, value: next };
    }
    return selectedRef.current.value;
  }, [store]);

  const subscribe = useCallback((listener: () => void) =>
    store.subscribe(() => {
      const snapshot = store.snapshot;
      if (!snapshot) return;
      const next = selectorRef.current(snapshot);
      if (
        !selectedRef.current.initialized ||
        !squadSelectionsEqual(selectedRef.current.value, next)
      ) {
        selectedRef.current = { initialized: true, value: next };
        listener();
      }
    }), [store]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useSquadSelection<Keys extends readonly (keyof SquadContextValue)[]>(
  keys: Keys,
): Pick<SquadContextValue, Keys[number]> {
  return useSquadSelector((value) => Object.fromEntries(
    keys.map((key) => [key, value[key]]),
  ) as Pick<SquadContextValue, Keys[number]>);
}

export function useSquadDarkMode() {
  return useSquadSelector((context) => context.darkMode);
}

export function useSquadColorTheme() {
  return useSquadSelector((context) => context.colorTheme);
}

export function useSquadTextSize() {
  return useSquadSelector((context) => context.textSize ?? DEFAULT_APP_TEXT_SIZE);
}

export function useSquadButtonSpacing() {
  return useSquadSelector((context) => context.buttonSpacing ?? DEFAULT_APP_BUTTON_SPACING);
}

export function useSquadButtonAppearance() {
  const context = useSquadSelector((value) => ({
    buttonShape: value.buttonShape,
    buttonTexture: value.buttonTexture,
    buttonOutline: value.buttonOutline,
  }));
  return {
    shape: context.buttonShape ?? DEFAULT_APP_BUTTON_SHAPE,
    texture: context.buttonTexture ?? DEFAULT_APP_BUTTON_TEXTURE,
    outline: context.buttonOutline ?? DEFAULT_APP_BUTTON_OUTLINE,
  };
}

export function useSquadInterfaceScale() {
  return useSquadSelector((context) => context.interfaceScale ?? DEFAULT_INTERFACE_SCALE);
}

export function useSquadTabBarSpacing() {
  return useSquadSelector((context) => context.tabBarSpacing ?? DEFAULT_TAB_BAR_SPACING);
}