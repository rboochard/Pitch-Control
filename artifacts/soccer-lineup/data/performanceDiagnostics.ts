import { useEffect, useSyncExternalStore } from 'react';

export type DiagnosticScreen = 'Lineup' | 'Roster' | 'Game Day';

export type DiagnosticSnapshot = {
  sessionStartedAt: number;
  startup: null | {
    storageReadMs: number;
    readyDurationMs: number | null;
    storageBytes: number;
    teamCount: number;
    activePlayerCount: number;
    activeMatchCount: number;
    activePracticeCount: number;
  };
  startupFailures: number;
  persistence: {
    saves: number;
    failures: number;
    coalescedUpdates: number;
    totalBytesWritten: number;
    lastBytesWritten: number;
    lastDurationMs: number;
    maxDurationMs: number;
    lastSerializationMs: number;
    lastEncryptionMs: number;
    lastStorageWriteMs: number;
    lastSlicesWritten: number;
    lastSlicesSkipped: number;
  };
  screenCommits: Record<DiagnosticScreen, number>;
  wearable: {
    polls: number;
    failures: number;
    totalEventsSeen: number;
    lastQueueSize: number;
    largestQueueSize: number;
    oldestEventAgeMs: number;
    lastPollDurationMs: number;
  };
};

type PersistSample = {
  durationMs: number;
  bytesWritten: number;
  serializationMs: number;
  encryptionMs: number;
  storageWriteMs: number;
  slicesWritten: number;
  slicesSkipped: number;
};

type WearablePollSample = {
  durationMs: number;
  queueSize: number;
  oldestEventAgeMs: number;
  failed: boolean;
};

function createEmptySnapshot(sessionStartedAt = Date.now()): DiagnosticSnapshot {
  return {
    sessionStartedAt,
    startup: null,
    startupFailures: 0,
    persistence: {
      saves: 0,
      failures: 0,
      coalescedUpdates: 0,
      totalBytesWritten: 0,
      lastBytesWritten: 0,
      lastDurationMs: 0,
      maxDurationMs: 0,
      lastSerializationMs: 0,
      lastEncryptionMs: 0,
      lastStorageWriteMs: 0,
      lastSlicesWritten: 0,
      lastSlicesSkipped: 0,
    },
    screenCommits: { Lineup: 0, Roster: 0, 'Game Day': 0 },
    wearable: {
      polls: 0,
      failures: 0,
      totalEventsSeen: 0,
      lastQueueSize: 0,
      largestQueueSize: 0,
      oldestEventAgeMs: 0,
      lastPollDurationMs: 0,
    },
  };
}

let snapshot = createEmptySnapshot();
const listeners = new Set<() => void>();

function publish(next: DiagnosticSnapshot) {
  snapshot = next;
  listeners.forEach((listener) => listener());
}

function roundedDuration(value: number) {
  return Math.round(Math.max(0, value) * 10) / 10;
}

export function performanceNow() {
  const performanceApi = (globalThis as {
    performance?: { now?: () => number };
  }).performance;
  return performanceApi?.now ? performanceApi.now() : Date.now();
}

export function utf8ByteLength(value: string) {
  let bytes = 0;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        index += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

export function recordStartupMeasurement(
  data: Record<string, unknown> | null,
  durationMs: number,
  storageBytes: number,
) {
  const savedTeams = data && Array.isArray(data.savedTeams) ? data.savedTeams : [];
  publish({
    ...snapshot,
    startup: {
      storageReadMs: roundedDuration(durationMs),
      readyDurationMs: null,
      storageBytes: Math.max(0, Math.round(storageBytes)),
      teamCount: savedTeams.length,
      activePlayerCount: Array.isArray(data?.players) ? data.players.length : 0,
      activeMatchCount: Array.isArray(data?.matches) ? data.matches.length : 0,
      activePracticeCount: Array.isArray(data?.practiceSessions) ? data.practiceSessions.length : 0,
    },
  });
}

export function recordStartupReady(durationMs: number) {
  if (!snapshot.startup) return;
  publish({
    ...snapshot,
    startup: {
      ...snapshot.startup,
      readyDurationMs: roundedDuration(durationMs),
    },
  });
}

export function recordStartupFailure() {
  publish({ ...snapshot, startupFailures: snapshot.startupFailures + 1 });
}

export function recordPersistenceMeasurement(sample: PersistSample) {
  const previous = snapshot.persistence;
  const durationMs = roundedDuration(sample.durationMs);
  publish({
    ...snapshot,
    persistence: {
      ...previous,
      saves: previous.saves + 1,
      totalBytesWritten: previous.totalBytesWritten + Math.max(0, sample.bytesWritten),
      lastBytesWritten: Math.max(0, sample.bytesWritten),
      lastDurationMs: durationMs,
      maxDurationMs: Math.max(previous.maxDurationMs, durationMs),
      lastSerializationMs: roundedDuration(sample.serializationMs),
      lastEncryptionMs: roundedDuration(sample.encryptionMs),
      lastStorageWriteMs: roundedDuration(sample.storageWriteMs),
      lastSlicesWritten: Math.max(0, sample.slicesWritten),
      lastSlicesSkipped: Math.max(0, sample.slicesSkipped),
    },
  });
}

export function recordPersistenceFailure() {
  publish({
    ...snapshot,
    persistence: {
      ...snapshot.persistence,
      failures: snapshot.persistence.failures + 1,
    },
  });
}

export function recordCoalescedPersistenceUpdate() {
  publish({
    ...snapshot,
    persistence: {
      ...snapshot.persistence,
      coalescedUpdates: snapshot.persistence.coalescedUpdates + 1,
    },
  });
}

export function recordScreenCommit(screen: DiagnosticScreen) {
  publish({
    ...snapshot,
    screenCommits: {
      ...snapshot.screenCommits,
      [screen]: snapshot.screenCommits[screen] + 1,
    },
  });
}

export function usePerformanceScreenCommit(screen: DiagnosticScreen) {
  useEffect(() => {
    recordScreenCommit(screen);
  });
}

export function recordWearablePoll(sample: WearablePollSample) {
  const previous = snapshot.wearable;
  publish({
    ...snapshot,
    wearable: {
      ...previous,
      polls: previous.polls + 1,
      failures: previous.failures + (sample.failed ? 1 : 0),
      totalEventsSeen: previous.totalEventsSeen + Math.max(0, sample.queueSize),
      lastQueueSize: Math.max(0, sample.queueSize),
      largestQueueSize: Math.max(previous.largestQueueSize, sample.queueSize),
      oldestEventAgeMs: Math.max(0, sample.oldestEventAgeMs),
      lastPollDurationMs: roundedDuration(sample.durationMs),
    },
  });
}

export type DiagnosticsReport = {
  format: 'pitch-control-diagnostics';
  version: 1;
  generatedAt: string;
  sessionStartedAt: string;
  sessionDurationMs: number;
  environment: Record<string, string>;
  totals: DiagnosticSnapshot;
};

/** A plain JSON-safe copy of the counters, for support files and run comparison. */
export function createDiagnosticsReport(
  environment: Record<string, string> = {},
  now = Date.now(),
): DiagnosticsReport {
  return {
    format: 'pitch-control-diagnostics',
    version: 1,
    generatedAt: new Date(now).toISOString(),
    sessionStartedAt: new Date(snapshot.sessionStartedAt).toISOString(),
    sessionDurationMs: Math.max(0, Math.round(now - snapshot.sessionStartedAt)),
    environment,
    totals: snapshot,
  };
}

export function resetPerformanceCounters() {
  const next = createEmptySnapshot(snapshot.sessionStartedAt);
  next.startup = snapshot.startup;
  next.startupFailures = snapshot.startupFailures;
  publish(next);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

export function usePerformanceDiagnostics() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
