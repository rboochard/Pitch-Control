import AsyncStorage from '@react-native-async-storage/async-storage';
import { loadLocalDataSnapshot, persistLocalDataSnapshot } from '@/data/localDataPersistence';
import { performanceNow, recordCoalescedPersistenceUpdate, recordStartupReady, recordWearablePoll } from '@/data/performanceDiagnostics';
import { AppState, Appearance, NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { FORMATIONS, getCustomFormations, normalizeCustomFormations, registerCustomFormations, type Formation, type Player } from '@/data/squad';
import { normalizeLineup, normalizeSavedLineups, pruneSavedLineups, type SavedLineup } from '@/data/lineups';
import { getKitForChoice } from '@/data/kit';
import { getMatchElapsedSeconds, getMatchOnField, isMatchInProgress, type GameDayMatch, type NewMatchAction, type OpponentMatchEvent, type SaveStance } from '@/data/gameday';
import { createPracticeSession as makePracticeSession, mergePracticeSessions as mergePracticeSessionRecords, normalizePracticeSessions, type PracticeSession } from '@/data/practices';
import { activeTeamSnapshot, copyMatchForSnapshot } from '@/data/teamSnapshot';
import { DEFAULT_APP_BUTTON_SPACING, DEFAULT_APP_BUTTON_OUTLINE, DEFAULT_APP_BUTTON_SHAPE, DEFAULT_APP_BUTTON_TEXTURE, DEFAULT_APP_TEXT_SIZE, DEFAULT_INTERFACE_SCALE, DEFAULT_TAB_BAR_SPACING } from '@/constants/uiPreferences';
import { applyWearableEventOnce, parseWearableInboxPayload, summarizeWearableEvent, type WearableEvent, type WearableSyncIssue } from '@/data/wearableSync';

import { INITIAL_DATA, SquadContext, SquadSelectorStoreContext, WEARABLE_AUTO_IMPORT_PAUSED_KEY, WEARABLE_PROCESSED_EVENTS_KEY, WEARABLE_SYNC_REVIEW_KEY, mergeCustomFormationRecords, sameSnapshotFields, squadSelectionsEqual, type SquadContextValue, type SquadData, type SquadSelectorStore, type SquadSnapshot } from '@/store/squadContextModel';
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
    void Promise.all([
      AsyncStorage.getItem(WEARABLE_SYNC_REVIEW_KEY),
      AsyncStorage.getItem(WEARABLE_PROCESSED_EVENTS_KEY),
      AsyncStorage.getItem(WEARABLE_AUTO_IMPORT_PAUSED_KEY),
    ])
      .then(([reviewValue, processedValue, pausedValue]) => {
        if (!active) return;
        if (reviewValue) {
          const savedReview: unknown = JSON.parse(reviewValue);
          if (savedReview && typeof savedReview === 'object') {
            const review = savedReview as {
              accepted?: unknown;
              backlogIds?: unknown;
              approvedIds?: unknown;
            };
            wearableReviewBacklogIdsRef.current = new Set(
              Array.isArray(review.backlogIds)
                ? review.backlogIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
                : [],
            );
            wearableReviewApprovedIdsRef.current = new Set(
              Array.isArray(review.approvedIds)
                ? review.approvedIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
                : [],
            );
            setWearableSyncReviewAccepted(review.accepted === true);
          }
        }
        if (processedValue) {
          const ids: unknown = JSON.parse(processedValue);
          if (Array.isArray(ids)) {
            wearableProcessedEventIdsRef.current = new Set(
              ids.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(-5000),
            );
          }
        }
        setWearableSyncPausedState(pausedValue === 'true');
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
    void AsyncStorage.setItem(WEARABLE_AUTO_IMPORT_PAUSED_KEY, String(paused)).catch(() => {
      // Keep the setting for this session; it will default to active after a storage failure.
    });
  };

  const approveWearableSyncReview = (eventIds: string[]) => {
    const currentImportableIds = new Set(
      wearableSyncReviewItems
        .filter((item) => item.canImport && item.eventId)
        .map((item) => item.eventId as string),
    );
    const backlogIds = new Set(wearableReviewBacklogIdsRef.current);
    wearableSyncReviewItems.forEach((item) => {
      if (item.canImport && item.eventId) backlogIds.add(item.eventId);
    });
    const approvedIds = new Set(wearableReviewApprovedIdsRef.current);
    eventIds.forEach((eventId) => {
      if (currentImportableIds.has(eventId)) approvedIds.add(eventId);
    });
    wearableReviewBacklogIdsRef.current = backlogIds;
    wearableReviewApprovedIdsRef.current = approvedIds;
    const skippedItems = wearableSyncReviewItems.filter((item) =>
      item.canImport && item.eventId && !approvedIds.has(item.eventId),
    );
    setWearableSyncReviewAccepted(true);
    setWearableSyncReviewRequired(skippedItems.length > 0);
    setWearableSyncReviewItems(skippedItems);
    wearablePollRef.current();
    void AsyncStorage.setItem(WEARABLE_SYNC_REVIEW_KEY, JSON.stringify({
      accepted: true,
      backlogIds: [...backlogIds],
      approvedIds: [...approvedIds],
    })).catch(() => {
      // Keep the explicit approval for this session; review will be requested again after a restart.
    });
  };
  const discardWearableSyncReview = async (eventIds: string[]) => {
    const bridge = Platform.OS === 'android'
      ? NativeModules.PitchControlWearBridge as {
          acknowledgeEvent?: (eventId: string) => Promise<number>;
        } | undefined
      : undefined;
    if (!bridge?.acknowledgeEvent) {
      throw new Error('Watch queue controls are unavailable on this device.');
    }

    const reviewableIds = new Set(
      wearableSyncReviewItems
        .filter((item) => item.eventId)
        .map((item) => item.eventId as string),
    );
    const uniqueIds = [...new Set(eventIds)].filter((eventId) => reviewableIds.has(eventId));
    if (uniqueIds.length === 0) return 0;

    const discardedIds: string[] = [];
    const failures: string[] = [];
    for (const eventId of uniqueIds) {
      try {
        const deletedCount = await bridge.acknowledgeEvent(eventId);
        if (deletedCount === 0) {
          throw new Error('No matching queued event was found on the watch.');
        }
        discardedIds.push(eventId);
      } catch (error) {
        failures.push(error instanceof Error && error.message.trim()
          ? error.message
          : 'The watch event could not be removed.');
      }
    }

    if (discardedIds.length > 0) {
      const discarded = new Set(discardedIds);
      const backlogIds = new Set(wearableReviewBacklogIdsRef.current);
      const approvedIds = new Set(wearableReviewApprovedIdsRef.current);
      discardedIds.forEach((eventId) => {
        backlogIds.delete(eventId);
        approvedIds.delete(eventId);
      });
      wearableReviewBacklogIdsRef.current = backlogIds;
      wearableReviewApprovedIdsRef.current = approvedIds;
      const remaining = wearableSyncReviewItems.filter((item) =>
        !item.eventId || !discarded.has(item.eventId),
      );
      setWearableSyncReviewItems(remaining);
      setWearableSyncReviewRequired(remaining.length > 0);
      void AsyncStorage.setItem(WEARABLE_SYNC_REVIEW_KEY, JSON.stringify({
        accepted: wearableSyncReviewAccepted,
        backlogIds: [...backlogIds],
        approvedIds: [...approvedIds],
      })).catch(() => {
        // Watch-side deletion is complete; a stale review state is harmless and will be reconciled on the next poll.
      });
    }

    wearablePollRef.current();
    if (failures.length > 0) {
      throw new Error(
        `${discardedIds.length} removed; ${failures.length} could not be removed. ${failures[0]}`,
      );
    }
    return discardedIds.length;
  };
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

  const wearableActionHandlersRef = useRef({
    addGoal,
    addMatchAction,
    recordOpponentEvent,
    recordSubstitutions,
    resumeMatchClock,
    selectMatch,
    stopMatchClock,
  });
  wearableActionHandlersRef.current = {
    addGoal,
    addMatchAction,
    recordOpponentEvent,
    recordSubstitutions,
    resumeMatchClock,
    selectMatch,
    stopMatchClock,
  };

  const watchSavedTeamName = data.savedTeams.find((item) =>
    item.id === data.activeTeamId || item.teamId === data.activeTeamId,
  )?.name;
  const watchTeam = data.teams.find((item) => item.id === data.activeTeamId);
  const watchTeamName = watchTeam?.name ?? watchSavedTeamName ?? 'Our Team';
  const watchTeamAbbreviation = watchTeam?.abbreviation ?? '';

  const wearableContextJson = useMemo(() => {
    const toWatchMatch = (item: GameDayMatch) => {
      const onField = getMatchOnField(item);
      const currentKeeperId = onField.find((entry) => entry.positionCode === 'GK')?.playerId ?? null;
      const availablePlayers = data.players.filter((player) =>
        !item.absentPlayerIds.includes(player.id),
      );
      return {
        id: item.id,
        gameNumber: item.gameNumber,
        opponentName: item.opponentName || 'Opponent',
        opponentAbbreviation: item.opponentAbbreviation,
        teamSide: item.teamSide,
        date: item.date,
        time: item.time,
        status: item.status,
        ourScore: item.goals.length,
        theirScore: item.opponentEvents.filter((event) => event.type === 'goal').length,
        elapsedSeconds: item.elapsedSeconds,
        clockStartedAt: item.clockStartedAt,
        clockPauseReason: item.clockPauseReason,
        periodFormat: item.periodFormat,
        isInProgress: isMatchInProgress(item.status),
        currentKeeperId,
        opponentRoster: (item.opponentRoster ?? []).slice(0, 100),
        goalEventIds: [
          ...item.goals.map((goal) => goal.id),
          ...item.opponentEvents
            .filter((event) => event.type === 'goal')
            .map((event) => event.id),
        ].slice(-500),
        players: availablePlayers.slice(0, 100).map((player) => ({
          id: player.id,
          name: player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player',
          isOnField: onField.some((entry) => entry.playerId === player.id),
          isGoalkeeper: currentKeeperId === player.id,
        })),
      };
    };
    const activeMatches = data.matches.filter((item) => item.id === data.activeMatchId);
    const otherMatches = data.matches.filter((item) =>
      item.id !== data.activeMatchId &&
      (isMatchInProgress(item.status) || item.status === 'scheduled'),
    );
    const matchList = [...activeMatches, ...otherMatches.slice(-99)];
    const watchMatches = matchList.map(toWatchMatch);
    const selectedWatchMatch = watchMatches.find((item) => item.id === data.activeMatchId) ?? null;
    return JSON.stringify({
      version: 3,
      teamName: watchTeamName,
      teamAbbreviation: watchTeamAbbreviation,
      scoreboardLabelMode: data.scoreboardLabelMode,
      ourScoreSide: data.ourScoreSide,
      wearableLayout: data.wearableLayout,
      activeMatchId: data.activeMatchId,
      match: selectedWatchMatch,
      matches: watchMatches,
      players: selectedWatchMatch?.players ?? [],
    });
  }, [
    data.matches,
    data.activeMatchId,
    data.players,
    data.scoreboardLabelMode,
    data.ourScoreSide,
    data.wearableLayout,
    watchTeamName,
    watchTeamAbbreviation,
  ]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !ready || storageBlocked.current) return;
    const bridge = NativeModules.PitchControlWearBridge as {
      syncContext?: (json: string) => Promise<void>;
      getPendingEvents?: () => Promise<string>;
      acknowledgeEvent?: (eventId: string) => Promise<number>;
    } | undefined;
    if (!bridge?.syncContext || !bridge.getPendingEvents || !bridge.acknowledgeEvent) return;

    const eventEmitter = new NativeEventEmitter(NativeModules.PitchControlWearBridge);
    let cancelled = false;
    const publishContext = async () => {
      if (wearableContextPublishInFlightRef.current) {
        wearableContextPublishPendingRef.current = true;
        return;
      }
      wearableContextPublishPendingRef.current = false;
      const json = wearableContextJson;
      if (json.length > 256_000) {
        const issue: WearableSyncIssue = {
          key: 'wearable-context-size-limit',
          eventId: null,
          kind: 'Watch context',
          matchId: null,
          recordedAt: null,
          reason: 'This roster and match context is too large to send to the watch. Reduce the number of saved players or matches on this team.',
          summary: null,
        };
        setWearableSyncIssues((previous) =>
          previous.some((item) => item.key === issue.key)
            ? previous
            : [...previous.slice(-99), issue],
        );
        return;
      }
      setWearableSyncIssues((previous) =>
        previous.filter((item) => item.key !== 'wearable-context-size-limit'),
      );
      if (json === wearablePublishedContextRef.current) return;
      wearableContextPublishInFlightRef.current = true;
      try {
        await bridge.syncContext!(json);
        if (!cancelled) wearablePublishedContextRef.current = json;
      } catch {
        // Keep the last successful payload so the next publish trigger can retry.
      } finally {
        wearableContextPublishInFlightRef.current = false;
        if (wearableContextPublishPendingRef.current) {
          wearableContextPublishPendingRef.current = false;
          wearablePublishContextRef.current();
        }
      }
    };
    wearablePublishContextRef.current = () => {
      void publishContext();
    };

    const importEvent = (event: WearableEvent): string | null => {
      const actionHandlers = wearableActionHandlersRef.current;
      const match = dataRef.current.matches.find((item) => item.id === event.matchId);
      if (!match) return 'The watch event is waiting for its match to be available on this phone.';
      const recordedAt = event.recordedAt;
      const recordedMs = new Date(recordedAt).getTime();
      const minute = event.minute ?? Math.floor(getMatchElapsedSeconds(match, recordedMs) / 60);
      const baseId = `wear_${event.id}`;
      const hasId = (id: string) =>
        match.goals.some((entry) => entry.id === id) ||
        match.actions.some((entry) => entry.id === id) ||
        match.substitutions.some((entry) => entry.id === id) ||
        match.opponentEvents.some((entry) => entry.id === id);
      const ownPlayer = (id: string | null) => id
        ? dataRef.current.players.find((player) => player.id === id &&
          !match.absentPlayerIds.includes(player.id))
        : undefined;
      const opponentDetails = (playerName: string | null = event.opponentPlayerName) => ({
        playerName,
      });
      const addAction = (
        type: NewMatchAction['type'],
        id: string,
        playerId: string,
        extra: Partial<NewMatchAction> = {},
      ) => hasId(id) ? null : actionHandlers.addMatchAction(
        match.id,
        { type, playerId, ...extra } as NewMatchAction,
        recordedAt,
        id,
      );
      const addOpponent = (
        type: OpponentMatchEvent['type'],
        id: string,
        details: Parameters<typeof recordOpponentEvent>[4] = {},
      ) => hasId(id) ? null : actionHandlers.recordOpponentEvent(
        match.id,
        type,
        recordedAt,
        minute,
        details,
        id,
        true,
      ) ? null : 'The match could not accept this event yet.';
      const recordGoal = (
        scorerId: string,
        assisterId: string | null = event.assisterPlayerId,
      ) => hasId(baseId) ? null : actionHandlers.addGoal(
        match.id,
        scorerId,
        assisterId,
        event.goalType ?? 'open-play',
        '',
        recordedAt,
        event.assistType,
        baseId,
      );
      const keeperId = event.keeperPlayerId ?? getMatchOnField(match)
        .find((entry) => entry.positionCode === 'GK')?.playerId ?? null;

      if (event.kind === 'clock') {
        if (event.clockAction === 'pause') {
          actionHandlers.stopMatchClock(match.id, event.clockReason ?? 'other', recordedMs);
        } else {
          actionHandlers.resumeMatchClock(match.id, recordedMs);
        }
        return null;
      }
      if (event.kind === 'match-selection') {
        actionHandlers.selectMatch(match.id);
        return null;
      }
      if (!isMatchInProgress(match.status) && match.status !== 'ended') {
        return 'Start the match on the phone before recording watch events.';
      }

      if (event.kind === 'substitution') {
        if (!event.playerOffId || !ownPlayer(event.playerOffId)) {
          return 'Choose an available player leaving the field in the watch app.';
        }
        if (!event.playerOnId || !ownPlayer(event.playerOnId)) {
          return 'Choose an available player entering the match in the watch app.';
        }
        return actionHandlers.recordSubstitutions(
          match.id,
          [{ playerOffId: event.playerOffId, playerOnId: event.playerOnId }],
          recordedMs,
          baseId,
        );
      }

      if (event.kind === 'good-pass') {
        const passer = ownPlayer(event.fromPlayerId);
        const receiver = ownPlayer(event.toPlayerId);
        if (!passer || !receiver) return 'Choose the passer and receiver from this roster.';
        if (passer.id === receiver.id) return 'The passer and receiver must be different players.';
        return hasId(baseId) ? null : actionHandlers.addMatchAction(
          match.id,
          { type: 'good-pass', fromPlayerId: passer.id, toPlayerId: receiver.id },
          recordedAt,
          baseId,
        );
      }

      if (event.kind === 'foul') {
        if (!event.infractionType) return 'Choose the foul or infraction in the watch app.';
        if (event.card && !event.cardRecipientType) return 'Choose who received the card in the watch app.';
        if (event.side === 'them') {
          return addOpponent('foul', baseId, {
            playerName: event.opponentPlayerName,
            infractionType: event.infractionType,
            card: event.card,
            cardRecipientType: event.cardRecipientType,
          });
        }
        if (!ownPlayer(event.actorPlayerId)) return 'Choose the player who committed the foul.';
          return hasId(baseId) ? null : actionHandlers.addMatchAction(
          match.id,
          {
            type: 'foul',
            playerId: event.actorPlayerId!,
            infractionType: event.infractionType,
            card: event.card,
            cardRecipientType: event.cardRecipientType,
          },
          recordedAt,
          baseId,
        );
      }

      if (event.kind === 'interception') {
        if (event.side === 'us') {
          if (!ownPlayer(event.actorPlayerId)) return 'Choose the player who made the interception.';
          return addAction('interception', baseId, event.actorPlayerId!);
        }
        const turnoverPlayer = ownPlayer(event.turnoverLostPlayerId);
        if (!turnoverPlayer) return 'Choose our player who lost possession in the watch app.';
        return addOpponent('interception', baseId, {
          playerName: event.opponentPlayerName,
          turnoverLostPlayerId: turnoverPlayer.id,
          turnoverLostPlayerName: turnoverPlayer.nickname.trim() ||
            turnoverPlayer.firstName.trim() || turnoverPlayer.lastName.trim() || 'Player',
        });
      }

      if (event.kind === 'goal') {
        if (event.side === 'them') {
          const shotError = addOpponent('shot', `${baseId}_shot`, {
            ...opponentDetails(),
            onTarget: true,
          });
          if (shotError) return shotError;
          return addOpponent('goal', `${baseId}_goal`);
        }
        if (!ownPlayer(event.actorPlayerId)) return 'Choose an available scorer in the watch app.';
        if (event.assisterPlayerId && !ownPlayer(event.assisterPlayerId)) {
          return 'The selected assister is no longer available on this roster.';
        }
        return recordGoal(event.actorPlayerId!);
      }

      if (event.kind === 'shot') {
        if (event.side === 'us') {
          if (event.outcome === 'goal') {
            if (!ownPlayer(event.actorPlayerId)) return 'Choose an available scorer in the watch app.';
            return recordGoal(event.actorPlayerId!);
          }
          if (!ownPlayer(event.actorPlayerId)) return 'Choose an available shooter in the watch app.';
          const shotError = addAction(
            'shot',
            `${baseId}_shot`,
            event.actorPlayerId!,
            { onTarget: event.outcome !== 'off-target' },
          );
          if (shotError) return shotError;
          return event.outcome === 'saved'
            ? addOpponent('good-save', `${baseId}_save`, {
              saveType: event.saveType,
              saveStances: event.saveStances as SaveStance[],
            })
            : null;
        }

        const shotError = addOpponent('shot', `${baseId}_shot`, {
          ...opponentDetails(),
          onTarget: event.outcome !== 'off-target',
        });
        if (shotError) return shotError;
        if (event.outcome === 'goal') return addOpponent('goal', `${baseId}_goal`);
        if (event.outcome === 'saved') {
          const keeper = ownPlayer(keeperId);
          if (!keeper) return 'Choose the goalkeeper in the watch app before saving this shot.';
          return addAction('good-save', `${baseId}_save`, keeper.id, {
            saveType: event.saveType,
            saveStances: event.saveStances as SaveStance[],
          });
        }
        return null;
      }

      if (event.kind === 'save') {
        if (event.side === 'us') {
          const keeper = ownPlayer(keeperId);
          if (!keeper) return 'Choose the goalkeeper in the watch app before recording a save.';
          const shotError = addOpponent('shot', `${baseId}_shot`, {
            ...opponentDetails(),
            onTarget: true,
          });
          if (shotError) return shotError;
          return addAction('good-save', baseId, keeper.id, {
            saveType: event.saveType,
            saveStances: event.saveStances as SaveStance[],
          });
        }
        if (!ownPlayer(event.actorPlayerId)) return 'Choose an available shooter in the watch app.';
        const shotError = addAction('shot', `${baseId}_shot`, event.actorPlayerId!, { onTarget: true });
        if (shotError) return shotError;
        return addOpponent('good-save', baseId, {
          saveType: event.saveType,
          saveStances: event.saveStances as SaveStance[],
        });
      }

      if (event.kind === 'tackle') {
        if (event.side === 'us') {
          if (!ownPlayer(event.actorPlayerId)) return 'Choose an available player for this tackle.';
        return addAction('good-tackle', baseId, event.actorPlayerId!, {
          tackleType: event.tackleType,
        });
        }
        return addOpponent('good-tackle', baseId, {
          ...opponentDetails(),
          tackleType: event.tackleType,
        });
      }

      if (event.kind === 'card') {
        if (event.side === 'them') {
          return addOpponent('card', baseId, {
            ...opponentDetails(),
            card: event.card,
            cardRecipientType: event.cardRecipientType,
          });
        }
        const recipientType = event.cardRecipientType ?? 'player';
        const recipientId = recipientType === 'player' ? event.actorPlayerId ?? '' : '';
        if (recipientType === 'player' && !ownPlayer(recipientId)) {
          return 'Choose an available player for this card.';
        }
        return addAction('card', baseId, recipientId, {
          card: event.card,
          cardRecipientType: recipientType,
        });
      }

      return 'This watch event type is not supported.';
    };

    const persistWearableEventReceipt = async (eventId: string) => {
      const nextIds = new Set(wearableProcessedEventIdsRef.current);
      nextIds.add(eventId);
      const boundedIds = [...nextIds].slice(-5000);
      wearableProcessedEventIdsRef.current = new Set(boundedIds);
      await AsyncStorage.setItem(WEARABLE_PROCESSED_EVENTS_KEY, JSON.stringify(boundedIds));
    };

    const poll = async () => {
      if (
        cancelled ||
        AppState.currentState !== 'active' ||
        wearableSyncPaused ||
        !wearableSyncReviewReady
      ) return;
      if (wearablePollInFlightRef.current) {
        wearablePollRequestedRef.current = true;
        return;
      }
      wearablePollRequestedRef.current = false;
      const pollStartedAt = performanceNow();
      let queueSize = 0;
      let oldestEventAgeMs = 0;
      let failed = false;
      wearablePollInFlightRef.current = true;
      try {
        const raw = await bridge.getPendingEvents!();
        if (cancelled || wearableSyncPaused) return;
        const parsedInbox = parseWearableInboxPayload(raw);
        queueSize = parsedInbox.events.length;
        const oldestEventAt = parsedInbox.events.reduce(
          (oldest, event) => Math.min(oldest, Date.parse(event.recordedAt)),
          Number.POSITIVE_INFINITY,
        );
        oldestEventAgeMs = Number.isFinite(oldestEventAt)
          ? Math.max(0, Date.now() - oldestEventAt)
          : 0;
        const reviewItems = [
          ...parsedInbox.issues.map((issue) => ({ ...issue, canImport: false })),
          ...parsedInbox.events.map((event): WearableSyncIssue => {
            const match = dataRef.current.matches.find((item) => item.id === event.matchId);
            const needsStartedMatch = event.kind !== 'clock' && event.kind !== 'match-selection';
            const reason = !match
              ? 'This event’s match is not available on the phone.'
              : needsStartedMatch && !isMatchInProgress(match.status) && match.status !== 'ended'
                ? 'This match is still scheduled. Start that match on the phone before importing.'
                : 'Ready to import after review.';
            return {
              key: event.id,
              eventId: event.id,
              kind: event.kind,
              matchId: event.matchId,
              recordedAt: event.recordedAt,
              reason,
              canImport: true,
              summary: summarizeWearableEvent(event, (playerId) => {
                const player = dataRef.current.players.find((item) => item.id === playerId);
                return player
                  ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
                  : 'Unknown player';
              }),
            };
          }),
        ].sort((left, right) =>
          Date.parse(left.recordedAt ?? '') - Date.parse(right.recordedAt ?? '') ||
          left.key.localeCompare(right.key),
        );
        if (!wearableSyncReviewAccepted && reviewItems.length > 0) {
          wearablePendingPollRef.current = true;
          setWearableSyncReviewRequired(true);
          setWearableSyncReviewItems((previous) =>
            JSON.stringify(previous) === JSON.stringify(reviewItems) ? previous : reviewItems,
          );
          setWearableSyncIssues([]);
          return;
        }
        const skippedBacklogEvents = parsedInbox.events.filter((event) =>
          wearableReviewBacklogIdsRef.current.has(event.id) &&
          !wearableReviewApprovedIdsRef.current.has(event.id),
        );
        const skippedItems: WearableSyncIssue[] = skippedBacklogEvents.map((event) => {
          const match = dataRef.current.matches.find((item) => item.id === event.matchId);
          return {
            key: event.id,
            eventId: event.id,
            kind: event.kind,
            matchId: event.matchId,
            recordedAt: event.recordedAt,
            reason: 'Left queued during review. Select it if you want to import it.',
            canImport: true,
            summary: summarizeWearableEvent(event, (playerId) => {
              const player = dataRef.current.players.find((item) => item.id === playerId);
              return player
                ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
                : 'Unknown player';
            }),
          };
        });
        setWearableSyncReviewRequired(skippedItems.length > 0);
        setWearableSyncReviewItems((previous) =>
          JSON.stringify(previous) === JSON.stringify(skippedItems) ? previous : skippedItems,
        );
        const issues = [...parsedInbox.issues];
        const events = parsedInbox.events
          .filter((event) =>
            !wearableReviewBacklogIdsRef.current.has(event.id) ||
            wearableReviewApprovedIdsRef.current.has(event.id),
          )
          .sort((left, right) =>
            Date.parse(left.recordedAt) - Date.parse(right.recordedAt) ||
            left.id.localeCompare(right.id),
          );
        for (const event of events) {
          if (cancelled || wearableSyncPaused) break;
          if (wearableProcessingIdsRef.current.has(event.id)) continue;
          wearableProcessingIdsRef.current.add(event.id);
          const wasAlreadyApplied = wearableProcessedEventIdsRef.current.has(event.id);
          try {
            if (!wasAlreadyApplied) {
              const error = importEvent(event);
              if (error) {
                issues.push({
                  key: event.id,
                  eventId: event.id,
                  kind: event.kind,
                  matchId: event.matchId,
                  recordedAt: event.recordedAt,
                  reason: error,
                  summary: summarizeWearableEvent(event, (playerId) => {
                    const player = dataRef.current.players.find((item) => item.id === playerId);
                    return player
                      ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
                      : 'Unknown player';
                  }),
                });
                continue;
              }
            }
            await applyWearableEventOnce(
              event.id,
              wearableProcessedEventIdsRef.current,
              () => persistDataSnapshot(dataRef.current),
              () => persistWearableEventReceipt(event.id),
              async () => {
                const deletedCount = await bridge.acknowledgeEvent!(event.id);
                if (deletedCount === 0) {
                  throw new Error('Android found no matching watch event to remove.');
                }
              },
            );
          } catch (error) {
            const savedButNotAcknowledged =
              wasAlreadyApplied || wearableProcessedEventIdsRef.current.has(event.id);
            issues.push({
              key: event.id,
              eventId: event.id,
              kind: event.kind,
              matchId: event.matchId,
              recordedAt: event.recordedAt,
              reason: savedButNotAcknowledged
                ? `The phone saved this event but could not clear it from the watch queue${error instanceof Error && error.message.trim() ? `: ${error.message}` : '.'}`
                : error instanceof Error && error.message.trim()
                  ? `The phone could not save this event: ${error.message}`
                  : 'The phone could not save this event.',
              summary: summarizeWearableEvent(event, (playerId) => {
                const player = dataRef.current.players.find((item) => item.id === playerId);
                return player
                  ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
                  : 'Unknown player';
              }),
            });
          } finally {
            wearableProcessingIdsRef.current.delete(event.id);
          }
        }
        const nextIssues = issues.slice(0, 100);
        wearablePendingPollRef.current = nextIssues.length > 0 || skippedItems.length > 0;
        setWearableSyncIssues((previous) =>
          JSON.stringify(previous) === JSON.stringify(nextIssues) ? previous : nextIssues,
        );
      } catch (error) {
        failed = true;
        wearablePendingPollRef.current = true;
        const issue: WearableSyncIssue = {
          key: 'inbox-read-error',
          eventId: null,
          kind: 'Watch inbox',
          matchId: null,
          recordedAt: null,
          reason: error instanceof Error && error.message.trim()
            ? `The phone could not read watch events: ${error.message}`
            : 'The phone could not read watch events.',
        };
        setWearableSyncIssues((previous) =>
          previous.length === 1 && previous[0].key === issue.key && previous[0].reason === issue.reason
            ? previous
            : [issue],
        );
      } finally {
        wearablePollInFlightRef.current = false;
        recordWearablePoll({
          durationMs: performanceNow() - pollStartedAt,
          queueSize,
          oldestEventAgeMs,
          failed,
        });
        if (wearablePollRequestedRef.current) {
          wearablePollRequestedRef.current = false;
          wearablePollRef.current();
        }
      }
    };

    wearablePollRef.current = () => {
      if (AppState.currentState === 'active' && !wearableSyncPaused) void poll();
    };
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void publishContext();
        if (!wearableSyncPaused) void poll();
      }
    });
    const inboxSubscription = eventEmitter.addListener('wearableInboxChanged', () => {
      if (AppState.currentState === 'active' && !wearableSyncPaused) {
        void publishContext();
        void poll();
      }
    });
    const contextChanged = wearableLastContextRef.current !== wearableContextJson;
    wearableLastContextRef.current = wearableContextJson;
    if (AppState.currentState === 'active') {
      void publishContext();
      if (!wearableSyncPaused && (!contextChanged || wearablePendingPollRef.current)) void poll();
    }
    return () => {
      cancelled = true;
      wearablePollRef.current = () => undefined;
      wearablePublishContextRef.current = () => undefined;
      appStateSubscription.remove();
      inboxSubscription.remove();
    };
  }, [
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