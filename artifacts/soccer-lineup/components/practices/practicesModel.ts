import type { AttributeKey } from '@/data/squad';
import type { PracticeSession } from '@/data/practices';

export type PracticeView = 'sessions' | 'drills' | 'day' | 'progress';
export type ProgressFilter = 'player' | 'skill';

export const PRACTICE_VIEWS: {
  id: PracticeView;
  label: string;
  icon: 'calendar' | 'target' | 'play-circle' | 'trending-up';
  accessibilityLabel?: string;
}[] = [
  { id: 'sessions', label: 'Plan', icon: 'calendar' },
  { id: 'drills', label: 'Drills', icon: 'target' },
  { id: 'day', label: 'Day', icon: 'play-circle', accessibilityLabel: 'Practice day' },
  { id: 'progress', label: 'Growth', icon: 'trending-up', accessibilityLabel: 'Player growth' },
];

export function formatPracticeTime(time: string | null): string {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatRecordedTime(recordedAt: string): string {
  const parsed = new Date(recordedAt);
  return Number.isNaN(parsed.getTime())
    ? ''
    : parsed.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function attendanceSummary(session: PracticeSession): string {
  const counts = {
    present: session.attendance.filter((entry) => entry.status === 'present').length,
    absent: session.attendance.filter((entry) => entry.status === 'absent').length,
    excused: session.attendance.filter((entry) => entry.status === 'excused').length,
  };
  const marked = counts.present + counts.absent + counts.excused;
  return marked
    ? `${counts.present} present · ${counts.absent} absent${counts.excused ? ` · ${counts.excused} excused` : ''}`
    : `${session.attendance.length} players · attendance not marked`;
}

export type PracticeOverviewCheck = {
  id: string;
  sessionId: string;
  date: string;
  recordedAt: string;
  playerName: string;
  skillKey: AttributeKey;
  rating: number | null;
  previousRating: number | null;
};

export function practiceHistoryEntryKey(
  entry: { sessionId: string; date: string; drillName: string },
  index: number,
) {
  return `${entry.sessionId}:${entry.date}:${entry.drillName}:${index}`;
}

export function recentPracticeChecks(sessions: PracticeSession[]): PracticeOverviewCheck[] {
  const byPlayerAndSkill = new Map<string, Map<string, PracticeOverviewCheck>>();
  sessions.forEach((session) => session.observations.forEach((observation) => {
    if (!observation.skillKey) return;
    const key = `${observation.playerId}:${observation.skillKey}`;
    const checksByPractice = byPlayerAndSkill.get(key) ?? new Map<string, PracticeOverviewCheck>();
    const check = {
      id: observation.id,
      sessionId: session.id,
      date: session.date,
      recordedAt: observation.recordedAt,
      playerName: observation.playerName,
      skillKey: observation.skillKey,
      rating: observation.rating,
      previousRating: null,
    };
    const previous = checksByPractice.get(session.id);
    if (!previous || observation.recordedAt > previous.recordedAt) {
      checksByPractice.set(session.id, check);
    }
    byPlayerAndSkill.set(key, checksByPractice);
  }));
  const checks = [...byPlayerAndSkill.values()].flatMap((history) => {
    const entries = [...history.values()].sort((first, second) =>
      second.date.localeCompare(first.date) || second.recordedAt.localeCompare(first.recordedAt));
    return entries.map((entry, index) => ({
      ...entry,
      previousRating: entries[index + 1]?.rating ?? null,
    }));
  });
  return checks
    .sort((first, second) => second.date.localeCompare(first.date) || second.recordedAt.localeCompare(first.recordedAt))
    .slice(0, 3);
}

