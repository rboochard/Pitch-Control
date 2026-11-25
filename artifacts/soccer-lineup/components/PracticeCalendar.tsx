import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import type { AppDateFormat } from '@/data/dateFormat';
import { formatIsoDate } from '@/data/dateFormat';
import type { GameDayMatch } from '@/data/gameday';
import { localPracticeDate, type PracticeSession } from '@/data/practices';
import { useColors } from '@/hooks/useColors';

type CalendarItem =
  | { kind: 'practice'; id: string; date: string; time: string | null; title: string; session: PracticeSession }
  | { kind: 'match'; id: string; date: string; time: string; title: string; match: GameDayMatch };

function isoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function monthDates(year: number, month: number): string[] {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  const last = new Date(year, month + 1, 0);
  const count = Math.ceil((first.getDay() + last.getDate()) / 7) * 7;
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return localPracticeDate(date);
  });
}

function displayTime(value: string | null): string {
  if (!value) return 'All day';
  const matchTime = /^(\d{1,2}):([0-5]\d)\s*(AM|PM)$/i.exec(value.trim());
  if (matchTime) return `${matchTime[1]}:${matchTime[2]} ${matchTime[3].toUpperCase()}`;
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return 'All day';
  const [hours, minutes] = value.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function matchScore(match: GameDayMatch): string {
  return `${match.goals.length}–${match.opponentEvents.filter((event) => event.type === 'goal').length}`;
}

function makeCalendarItems(matches: GameDayMatch[], sessions: PracticeSession[]): CalendarItem[] {
  return [
    ...sessions.map((session): CalendarItem => ({
      kind: 'practice',
      id: session.id,
      date: session.date,
      time: session.time,
      title: session.title.trim() || 'Practice',
      session,
    })),
    ...matches.map((match): CalendarItem => ({
      kind: 'match',
      id: match.id,
      date: match.date,
      time: match.time,
      title: `vs. ${match.opponentName.trim() || 'Opponent TBD'}`,
      match,
    })),
  ];
}

export function PracticeCalendar({
  matches,
  sessions,
  dateFormat,
  wideLayout,
  onOpenPractice,
  onOpenMatch,
}: {
  matches: GameDayMatch[];
  sessions: PracticeSession[];
  dateFormat: AppDateFormat;
  wideLayout: boolean;
  onOpenPractice: (sessionId: string) => void;
  onOpenMatch: (matchId: string) => void;
}) {
  const colors = useColors();
  const today = useMemo(() => localPracticeDate(), []);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const items = useMemo(() => makeCalendarItems(matches, sessions), [matches, sessions]);
  const itemsByDate = useMemo(() => {
    const grouped = new Map<string, CalendarItem[]>();
    items.forEach((item) => {
      grouped.set(item.date, [...(grouped.get(item.date) ?? []), item]);
    });
    grouped.forEach((list) => list.sort((first, second) =>
      (first.time || '99:99').localeCompare(second.time || '99:99') ||
      first.title.localeCompare(second.title)));
    return grouped;
  }, [items]);
  const days = useMemo(
    () => monthDates(visibleMonth.year, visibleMonth.month),
    [visibleMonth],
  );
  const selectedItems = itemsByDate.get(selectedDate) ?? [];
  const monthLabel = new Date(visibleMonth.year, visibleMonth.month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const changeMonth = (delta: number) => {
    const next = new Date(visibleMonth.year, visibleMonth.month + delta, 1);
    setVisibleMonth({ year: next.getFullYear(), month: next.getMonth() });
    setSelectedDate(isoDate(next.getFullYear(), next.getMonth(), 1));
  };
  const dayRows = Array.from({ length: days.length / 7 }, (_, row) => days.slice(row * 7, row * 7 + 7));

  return (
    <View
      style={[styles.layout, wideLayout && styles.layoutWide]}
      testID="practice-calendar"
    >
      <View style={[styles.calendarCard, { backgroundColor: colors.card, borderColor: colors.border }, wideLayout && styles.calendarCardWide]}>
        <View style={styles.monthHeader}>
          <Text style={[styles.monthTitle, { color: colors.foreground }]} testID="calendar-month-label">{monthLabel}</Text>
          <View style={styles.monthActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={() => changeMonth(-1)}
              style={[styles.monthButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="calendar-prev"
            >
              <Feather name="chevron-left" size={18} color={colors.foreground} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                const now = new Date();
                setVisibleMonth({ year: now.getFullYear(), month: now.getMonth() });
                setSelectedDate(today);
              }}
              style={[styles.todayButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="calendar-today"
            >
              <Text style={[styles.todayText, { color: colors.foreground }]}>Today</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              onPress={() => changeMonth(1)}
              style={[styles.monthButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="calendar-next"
            >
              <Feather name="chevron-right" size={18} color={colors.foreground} />
            </Pressable>
          </View>
        </View>

        <View style={styles.weekHeader}>
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, index) => (
            <Text key={`${day}-${index}`} style={[styles.weekdayLabel, { color: colors.mutedForeground }]}>{day}</Text>
          ))}
        </View>
        <View style={styles.monthGrid}>
          {dayRows.map((row, rowIndex) => (
            <View key={`week-${rowIndex}`} style={styles.weekRow}>
              {row.map((date) => {
                const isCurrentMonth = date.slice(0, 7) === `${visibleMonth.year}-${String(visibleMonth.month + 1).padStart(2, '0')}`;
                const selected = date === selectedDate;
                const dayItems = itemsByDate.get(date) ?? [];
                const dayNumber = Number(date.slice(8, 10));
                return (
                  <Pressable
                    key={date}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatIsoDate(date, dateFormat)}${dayItems.length ? `, ${dayItems.length} scheduled events` : ''}`}
                    accessibilityState={{ selected }}
                    onPress={() => setSelectedDate(date)}
                    style={[
                      styles.dayCell,
                      {
                        backgroundColor: selected ? colors.secondary : 'transparent',
                        borderColor: selected ? colors.primary : 'transparent',
                        opacity: isCurrentMonth ? 1 : 0.42,
                      },
                    ]}
                    testID={`calendar-day-${date}`}
                  >
                    <Text style={[
                      styles.dayNumber,
                      { color: date === today ? colors.primary : colors.foreground },
                      date === today && styles.todayNumber,
                    ]}>
                      {dayNumber}
                    </Text>
                    <View style={styles.dayDots}>
                      {dayItems.slice(0, 3).map((item) => (
                        <View
                          key={`${item.kind}-${item.id}`}
                          style={[
                            styles.eventDot,
                            { backgroundColor: item.kind === 'match' ? colors.primary : colors.mutedForeground },
                          ]}
                        />
                      ))}
                      {dayItems.length > 3 ? (
                        <Text style={[styles.extraCount, { color: colors.mutedForeground }]}>+</Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
        <View style={[styles.legend, { borderTopColor: colors.border }]}>
          <View style={styles.legendItem}>
            <View style={[styles.eventDot, { backgroundColor: colors.mutedForeground }]} />
            <Text style={[styles.legendText, { color: colors.mutedForeground }]}>Practice</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.eventDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.legendText, { color: colors.mutedForeground }]}>Match</Text>
          </View>
        </View>
      </View>

      <View style={[styles.eventPanel, wideLayout && styles.eventPanelWide]}>
        <View style={styles.eventHeading}>
          <Text style={[styles.eventTitle, { color: colors.foreground }]}>
            {formatIsoDate(selectedDate, dateFormat)}
          </Text>
          <Text style={[styles.eventCount, { color: colors.mutedForeground }]}>
            {selectedItems.length} {selectedItems.length === 1 ? 'event' : 'events'}
          </Text>
        </View>
        {selectedItems.length ? selectedItems.map((item) => (
          <Pressable
            key={`${item.kind}-${item.id}`}
            accessibilityRole="button"
            accessibilityLabel={`${item.kind === 'match' ? 'Open match' : 'Edit practice'} ${item.title}`}
            onPress={() => item.kind === 'match' ? onOpenMatch(item.match.id) : onOpenPractice(item.session.id)}
            style={[styles.eventCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID={`calendar-event-${item.kind}-${item.id}`}
          >
            <View style={[
              styles.eventIcon,
              { backgroundColor: item.kind === 'match' ? colors.primary : colors.secondary },
            ]}>
              <Feather
                name={item.kind === 'match' ? 'flag' : 'activity'}
                size={15}
                color={item.kind === 'match' ? colors.primaryForeground : colors.primary}
              />
            </View>
            <View style={styles.eventCopy}>
              <Text numberOfLines={1} style={[styles.eventName, { color: colors.foreground }]}>{item.title}</Text>
              <Text style={[styles.eventMeta, { color: colors.mutedForeground }]}>
                {displayTime(item.time)}
                {item.kind === 'match'
                  ? ` · ${item.match.status === 'scheduled' ? 'Scheduled' : item.match.status === 'ended' ? `Final ${matchScore(item.match)}` : 'In progress'}`
                  : ''}
              </Text>
            </View>
            <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
          </Pressable>
        )) : (
          <View style={[styles.noEvents, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="calendar" size={18} color={colors.mutedForeground} />
            <Text style={[styles.noEventsText, { color: colors.mutedForeground }]}>No games or practices on this date.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layout: { gap: 10 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start' },
  calendarCard: { width: '100%', borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 9 },
  calendarCardWide: { flex: 1.35, minWidth: 0 },
  monthHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  monthTitle: { fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.heavy },
  monthActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  monthButton: { width: 34, height: 34, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  todayButton: { height: 34, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 9 },
  todayText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  weekHeader: { flexDirection: 'row' },
  weekdayLabel: { flex: 1, textAlign: 'center', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  monthGrid: { gap: 3 },
  weekRow: { flexDirection: 'row', gap: 3 },
  dayCell: { flex: 1, minWidth: 0, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 9, paddingTop: 3, paddingBottom: 2, gap: 3 },
  dayNumber: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  todayNumber: { fontWeight: TEXT_WEIGHT.heavy },
  dayDots: { minHeight: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  eventDot: { width: 5, height: 5, borderRadius: 3 },
  extraCount: { fontSize: 8, lineHeight: 9, fontWeight: TEXT_WEIGHT.bold },
  legend: { borderTopWidth: 1, paddingTop: 8, flexDirection: 'row', justifyContent: 'center', gap: 14 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  eventPanel: { gap: 8 },
  eventPanelWide: { flex: 1, minWidth: 0 },
  eventHeading: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 7 },
  eventTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  eventCount: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  eventCard: { minHeight: 62, borderWidth: 1, borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  eventIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  eventCopy: { flex: 1, minWidth: 0, gap: 2 },
  eventName: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  eventMeta: { fontSize: TEXT_SIZE.caption },
  noEvents: { minHeight: 60, borderWidth: 1, borderRadius: 12, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  noEventsText: { flex: 1, fontSize: TEXT_SIZE.small },
});
