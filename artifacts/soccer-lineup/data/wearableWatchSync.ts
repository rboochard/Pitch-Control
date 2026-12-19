import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppState, NativeEventEmitter, NativeModules, Platform } from 'react-native';
import { performanceNow, recordWearablePoll } from '@/data/performanceDiagnostics';
import {
  applyWearableEventOnce,
  parseWearableInboxPayload,
  summarizeWearableEvent,
  WEARABLE_AUTO_IMPORT_PAUSED_KEY,
  WEARABLE_PROCESSED_EVENTS_KEY,
  WEARABLE_SYNC_REVIEW_KEY,
  type WearableEvent,
  type WearableSyncIssue,
} from '@/data/wearableSync';
import { importWearableEvent, type WearableActionHandlers } from '@/data/wearableEventImport';
import { isMatchInProgress } from '@/data/gameday';
import type { SquadData } from '@/store/squadContextModel';

type StateSetter<T> = (update: T | ((previous: T) => T)) => void;

export interface WearableWatchSyncOptions {
  ready: boolean;
  storageBlocked: boolean;
  dataRef: { current: SquadData };
  wearableContextJson: string;
  wearableSyncPaused: boolean;
  wearableSyncReviewReady: boolean;
  wearableSyncReviewAccepted: boolean;
  wearablePublishedContextRef: { current: string };
  wearableContextPublishInFlightRef: { current: boolean };
  wearableContextPublishPendingRef: { current: boolean };
  wearablePublishContextRef: { current: () => void };
  wearablePollInFlightRef: { current: boolean };
  wearablePollRequestedRef: { current: boolean };
  wearablePollRef: { current: () => void };
  wearablePendingPollRef: { current: boolean };
  wearableLastContextRef: { current: string };
  wearableProcessingIdsRef: { current: Set<string> };
  wearableProcessedEventIdsRef: { current: Set<string> };
  wearableReviewBacklogIdsRef: { current: Set<string> };
  wearableReviewApprovedIdsRef: { current: Set<string> };
  wearableActionHandlersRef: { current: WearableActionHandlers };
  persistDataSnapshot: (snapshot: SquadData) => Promise<void>;
  setWearableSyncIssues: StateSetter<WearableSyncIssue[]>;
  setWearableSyncReviewRequired: StateSetter<boolean>;
  setWearableSyncReviewItems: StateSetter<WearableSyncIssue[]>;
}

export interface WearableSyncSettings {
  accepted: boolean;
  backlogIds: Set<string>;
  approvedIds: Set<string>;
  processedIds: Set<string>;
  paused: boolean;
}

export function parseWearableSyncSettings(
  reviewValue: string | null,
  processedValue: string | null,
  pausedValue: string | null,
): WearableSyncSettings {
  let accepted = false;
  const backlogIds = new Set<string>();
  const approvedIds = new Set<string>();
  if (reviewValue) {
    const savedReview: unknown = JSON.parse(reviewValue);
    if (savedReview && typeof savedReview === 'object') {
      const review = savedReview as {
        accepted?: unknown;
        backlogIds?: unknown;
        approvedIds?: unknown;
      };
      if (Array.isArray(review.backlogIds)) {
        for (const id of review.backlogIds) {
          if (typeof id === 'string' && id.length > 0) backlogIds.add(id);
        }
      }
      if (Array.isArray(review.approvedIds)) {
        for (const id of review.approvedIds) {
          if (typeof id === 'string' && id.length > 0) approvedIds.add(id);
        }
      }
      accepted = review.accepted === true;
    }
  }
  const processedIds = new Set<string>();
  if (processedValue) {
    const ids: unknown = JSON.parse(processedValue);
    if (Array.isArray(ids)) {
      ids
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
        .slice(-5000)
        .forEach((id) => processedIds.add(id));
    }
  }
  return {
    accepted,
    backlogIds,
    approvedIds,
    processedIds,
    paused: pausedValue === 'true',
  };
}

export async function loadWearableSyncSettings(): Promise<WearableSyncSettings> {
  const [reviewValue, processedValue, pausedValue] = await Promise.all([
    AsyncStorage.getItem(WEARABLE_SYNC_REVIEW_KEY),
    AsyncStorage.getItem(WEARABLE_PROCESSED_EVENTS_KEY),
    AsyncStorage.getItem(WEARABLE_AUTO_IMPORT_PAUSED_KEY),
  ]);
  return parseWearableSyncSettings(reviewValue, processedValue, pausedValue);
}

export function saveWearableSyncPaused(paused: boolean): void {
  void AsyncStorage.setItem(WEARABLE_AUTO_IMPORT_PAUSED_KEY, String(paused)).catch(() => {
    // Keep the setting for this session; it will default to active after a storage failure.
  });
}

export function canRunWearablePoll({
  cancelled,
  appState,
  paused,
  reviewReady,
}: {
  cancelled: boolean;
  appState: string;
  paused: boolean;
  reviewReady: boolean;
}): boolean {
  return !cancelled && appState === 'active' && !paused && reviewReady;
}

export function startWearableWatchSync(options: WearableWatchSyncOptions): (() => void) | undefined {
  if (Platform.OS !== 'android' || !options.ready || options.storageBlocked) return;
  const bridge = NativeModules.PitchControlWearBridge as {
    syncContext?: (json: string) => Promise<void>;
    getPendingEvents?: () => Promise<string>;
    acknowledgeEvent?: (eventId: string) => Promise<number>;
  } | undefined;
  if (!bridge?.syncContext || !bridge.getPendingEvents || !bridge.acknowledgeEvent) return;

  const {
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
    setWearableSyncIssues,
    setWearableSyncReviewRequired,
    setWearableSyncReviewItems,
  } = options;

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

  const importEvent = (event: WearableEvent): string | null =>
    importWearableEvent(event, dataRef.current, wearableActionHandlersRef.current);

  const persistWearableEventReceipt = async (eventId: string) => {
    const nextIds = new Set(wearableProcessedEventIdsRef.current);
    nextIds.add(eventId);
    const boundedIds = [...nextIds].slice(-5000);
    wearableProcessedEventIdsRef.current = new Set(boundedIds);
    await AsyncStorage.setItem(WEARABLE_PROCESSED_EVENTS_KEY, JSON.stringify(boundedIds));
  };

  const poll = async () => {
    if (!canRunWearablePoll({
      cancelled,
      appState: AppState.currentState,
      paused: wearableSyncPaused,
      reviewReady: wearableSyncReviewReady,
    })) return;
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
      const summarizeEvent = (event: WearableEvent) =>
        summarizeWearableEvent(event, (playerId) => {
          const player = dataRef.current.players.find((item) => item.id === playerId);
          return player
            ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
            : 'Unknown player';
        });
      const reviewItems = [
        ...parsedInbox.issues.map((issue) => ({ ...issue, canImport: false })),
        ...parsedInbox.events.map((event): WearableSyncIssue => {
          if (event.kind === 'practice-attendance') {
            const practice = dataRef.current.practiceSessions.find((item) => item.id === event.practiceId);
            return {
              key: event.id,
              eventId: event.id,
              kind: event.kind,
              matchId: null,
              recordedAt: event.recordedAt,
              reason: practice
                ? 'Ready to import after review.'
                : 'This event’s practice is not available on the phone.',
              canImport: true,
              summary: summarizeEvent(event),
            };
          }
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
            summary: summarizeEvent(event),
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
      const skippedItems: WearableSyncIssue[] = skippedBacklogEvents.map((event) => ({
          key: event.id,
          eventId: event.id,
          kind: event.kind,
          matchId: event.kind === 'practice-attendance' ? null : event.matchId,
          recordedAt: event.recordedAt,
          reason: 'Left queued during review. Select it if you want to import it.',
          canImport: true,
          summary: summarizeEvent(event),
      }));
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
                summary: summarizeEvent(event),
              });
              continue;
            }
          }
          await applyWearableEventOnce(
            event.id,
            wearableProcessedEventIdsRef.current,
            () => options.persistDataSnapshot(dataRef.current),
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
            summary: summarizeEvent(event),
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
}
