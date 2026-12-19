import type { AttributeKey } from '@/data/squad';
import { localPracticeDate, type PracticeSession } from '@/data/practices';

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

export interface AttendanceBreakdown {
  present: number;
  absent: number;
  excused: number;
  unmarked: number;
  marked: number;
  total: number;
}

export function attendanceBreakdown(session: PracticeSession): AttendanceBreakdown {
  const breakdown: AttendanceBreakdown = {
    present: 0,
    absent: 0,
    excused: 0,
    unmarked: 0,
    marked: 0,
    total: session.attendance.length,
  };
  session.attendance.forEach((entry) => {
    if (entry.status === 'present') breakdown.present += 1;
    else if (entry.status === 'absent') breakdown.absent += 1;
    else if (entry.status === 'excused') breakdown.excused += 1;
    else breakdown.unmarked += 1;
  });
  breakdown.marked = breakdown.total - breakdown.unmarked;
  return breakdown;
}

export function attendanceSummary(session: PracticeSession): string {
  const breakdown = attendanceBreakdown(session);
  return breakdown.marked
    ? `${breakdown.present} present · ${breakdown.absent} absent${breakdown.excused ? ` · ${breakdown.excused} excused` : ''}`
    : `${session.attendance.length} players · attendance not marked`;
}

export function sessionSkillKeys(session: PracticeSession): AttributeKey[] {
  return [...new Set([
    ...session.drills.flatMap((drill) => drill.skillKeys),
    ...session.observations.flatMap((observation) =>
      observation.skillKey ? [observation.skillKey] : []),
  ])];
}

export interface PracticeInsights {
  sessions: number;
  upcoming: number;
  markedAttendance: number;
  present: number;
  attendanceRate: number | null;
  drills: number;
  targetSkills: number;
  checkIns: number;
  ratedCheckIns: number;
  averageRating: number | null;
}

export function practiceInsights(
  sessions: PracticeSession[],
  today = localPracticeDate(),
): PracticeInsights {
  let markedAttendance = 0;
  let present = 0;
  let drills = 0;
  let checkIns = 0;
  let ratedCheckIns = 0;
  let ratingTotal = 0;
  const skills = new Set<AttributeKey>();
  sessions.forEach((session) => {
    const breakdown = attendanceBreakdown(session);
    markedAttendance += breakdown.marked;
    present += breakdown.present;
    drills += session.drills.length;
    sessionSkillKeys(session).forEach((skillKey) => skills.add(skillKey));
    session.observations.forEach((observation) => {
      checkIns += 1;
      if (observation.rating !== null) {
        ratedCheckIns += 1;
        ratingTotal += observation.rating;
      }
    });
  });
  return {
    sessions: sessions.length,
    upcoming: sessions.filter((session) => session.date >= today).length,
    markedAttendance,
    present,
    attendanceRate: markedAttendance ? Math.round((present * 100) / markedAttendance) : null,
    drills,
    targetSkills: skills.size,
    checkIns,
    ratedCheckIns,
    averageRating: ratedCheckIns
      ? Math.round((ratingTotal / ratedCheckIns) * 10) / 10
      : null,
  };
}

export interface DrillCheckInSummary {
  entries: PracticeSession['observations'];
  count: number;
  ratedCount: number;
  averageRating: number | null;
}

export function drillCheckIns(session: PracticeSession, drillId: string): DrillCheckInSummary {
  const entries = session.observations.filter((observation) => observation.drillId === drillId);
  const rated = entries.filter((observation) => observation.rating !== null);
  return {
    entries,
    count: entries.length,
    ratedCount: rated.length,
    averageRating: rated.length
      ? Math.round((rated.reduce((total, observation) => total + (observation.rating ?? 0), 0) / rated.length) * 10) / 10
      : null,
  };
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

