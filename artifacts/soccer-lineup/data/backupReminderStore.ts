import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  emptyBackupReminderState,
  markBackupCompletedState,
  parseBackupReminderState,
  snoozeBackupReminderState,
  type BackupReminderState,
} from '@/data/backupReminder';

export const BACKUP_REMINDER_STORAGE_KEY = '@pitch-control/backup-reminder-v1';

type Listener = (state: BackupReminderState) => void;

let cachedState: BackupReminderState | null = null;
let loadPromise: Promise<BackupReminderState> | null = null;
const listeners = new Set<Listener>();

function notify() {
  if (!cachedState) return;
  for (const listener of listeners) listener(cachedState);
}

export function getCachedBackupReminderState(): BackupReminderState | null {
  return cachedState;
}

export function subscribeBackupReminder(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function loadBackupReminderState(): Promise<BackupReminderState> {
  if (cachedState) return Promise.resolve(cachedState);
  if (!loadPromise) {
    loadPromise = AsyncStorage.getItem(BACKUP_REMINDER_STORAGE_KEY)
      .then((raw) => {
        cachedState = parseBackupReminderState(raw);
        notify();
        return cachedState;
      })
      .catch(() => {
        cachedState = emptyBackupReminderState();
        notify();
        return cachedState;
      });
  }
  return loadPromise;
}

async function persistBackupReminderState(state: BackupReminderState) {
  cachedState = state;
  notify();
  try {
    await AsyncStorage.setItem(BACKUP_REMINDER_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // The reminder still hides for this session if storage is unavailable.
  }
}

export async function recordBackupCompleted(now: Date = new Date()): Promise<void> {
  await loadBackupReminderState();
  await persistBackupReminderState(markBackupCompletedState(now));
}

export async function dismissBackupReminder(now: Date = new Date()): Promise<void> {
  const current = cachedState ?? await loadBackupReminderState();
  await persistBackupReminderState(snoozeBackupReminderState(current, now));
}
