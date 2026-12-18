import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, Platform } from 'react-native';
import { WEARABLE_SYNC_REVIEW_KEY, type WearableSyncIssue } from '@/data/wearableSync';

type StateSetter<T> = (update: T | ((previous: T) => T)) => void;

export interface WearableReviewRefs {
  backlogIdsRef: { current: Set<string> };
  approvedIdsRef: { current: Set<string> };
  pollRef: { current: () => void };
}

export function approveWearableSyncReview({
  eventIds,
  items,
  backlogIdsRef,
  approvedIdsRef,
  setReviewAccepted,
  setReviewRequired,
  setReviewItems,
  pollRef,
}: WearableReviewRefs & {
  eventIds: string[];
  items: WearableSyncIssue[];
  setReviewAccepted: StateSetter<boolean>;
  setReviewRequired: StateSetter<boolean>;
  setReviewItems: StateSetter<WearableSyncIssue[]>;
}) {
  const currentImportableIds = new Set(
    items
      .filter((item) => item.canImport && item.eventId)
      .map((item) => item.eventId as string),
  );
  const backlogIds = new Set(backlogIdsRef.current);
  items.forEach((item) => {
    if (item.canImport && item.eventId) backlogIds.add(item.eventId);
  });
  const approvedIds = new Set(approvedIdsRef.current);
  eventIds.forEach((eventId) => {
    if (currentImportableIds.has(eventId)) approvedIds.add(eventId);
  });
  backlogIdsRef.current = backlogIds;
  approvedIdsRef.current = approvedIds;
  const skippedItems = items.filter((item) =>
    item.canImport && item.eventId && !approvedIds.has(item.eventId),
  );
  setReviewAccepted(true);
  setReviewRequired(skippedItems.length > 0);
  setReviewItems(skippedItems);
  pollRef.current();
  void AsyncStorage.setItem(WEARABLE_SYNC_REVIEW_KEY, JSON.stringify({
    accepted: true,
    backlogIds: [...backlogIds],
    approvedIds: [...approvedIds],
  })).catch(() => {
    // Keep the explicit approval for this session; review will be requested again after a restart.
  });
}

export async function discardWearableSyncReview({
  eventIds,
  items,
  reviewAccepted,
  backlogIdsRef,
  approvedIdsRef,
  setReviewRequired,
  setReviewItems,
  pollRef,
}: WearableReviewRefs & {
  eventIds: string[];
  items: WearableSyncIssue[];
  reviewAccepted: boolean;
  setReviewRequired: StateSetter<boolean>;
  setReviewItems: StateSetter<WearableSyncIssue[]>;
}) {
  const bridge = Platform.OS === 'android'
    ? NativeModules.PitchControlWearBridge as {
        acknowledgeEvent?: (eventId: string) => Promise<number>;
      } | undefined
    : undefined;
  if (!bridge?.acknowledgeEvent) {
    throw new Error('Watch queue controls are unavailable on this device.');
  }

  const reviewableIds = new Set(
    items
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
    const backlogIds = new Set(backlogIdsRef.current);
    const approvedIds = new Set(approvedIdsRef.current);
    discardedIds.forEach((eventId) => {
      backlogIds.delete(eventId);
      approvedIds.delete(eventId);
    });
    backlogIdsRef.current = backlogIds;
    approvedIdsRef.current = approvedIds;
    const remaining = items.filter((item) =>
      !item.eventId || !discarded.has(item.eventId),
    );
    setReviewItems(remaining);
    setReviewRequired(remaining.length > 0);
    void AsyncStorage.setItem(WEARABLE_SYNC_REVIEW_KEY, JSON.stringify({
      accepted: reviewAccepted,
      backlogIds: [...backlogIds],
      approvedIds: [...approvedIds],
    })).catch(() => {
      // Watch-side deletion is complete; a stale review state is harmless and will be reconciled on the next poll.
    });
  }

  pollRef.current();
  if (failures.length > 0) {
    throw new Error(
      `${discardedIds.length} removed; ${failures.length} could not be removed. ${failures[0]}`,
    );
  }
  return discardedIds.length;
}
