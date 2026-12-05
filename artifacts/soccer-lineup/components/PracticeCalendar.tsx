import { Feather } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import type { AppDateFormat } from '@/data/dateFormat';
import { formatIsoDate } from '@/data/dateFormat';
import type { GameDayMatch } from '@/data/gameday';
import { localPracticeDate, type PracticeSession } from '@/data/practices';
import { useColors } from '@/hooks/useColors';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { TEXT_ROLE_SIZE } from '@/constants/typography';

type CalendarItem =
  | { kind: 'practice'; id: string; date: string; time: string | null; title: string; session: PracticeSession }
  | { kind: 'match'; id: string; date: string; time: string; title: string; match: GameDayMatch };
type CalendarView = 'month' | 'week';
type CalendarFilter = 'all' | CalendarItem['kind'];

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
  const { width: viewportWidth } = useWindowDimensions();
  const controlPaneWidth = Math.min(320, Math.max(260, viewportWidth * 0.3));
  const today = useMemo(() => localPracticeDate(), []);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [weekAnchorDate, setWeekAnchorDate] = useState(today);
  const [view, setView] = useState<CalendarView>('month');
  const [filter, setFilter] = useState<CalendarFilter>('all');
  const [activeMenu, setActiveMenu] = useState<'view' | 'filter' | null>(null);
  const [lastSelectedMenu, setLastSelectedMenu] = useState<'view' | 'filter' | null>(null);
  const items = useMemo(() => makeCalendarItems(matches, sessions), [matches, sessions]);
  const visibleItems = useMemo(
    () => filter === 'all' ? items : items.filter((item) => item.kind === filter),
    [filter, items],
  );
  const itemsByDate = useMemo(() => {
    const grouped = new Map<string, CalendarItem[]>();
    visibleItems.forEach((item) => {
      grouped.set(item.date, [...(grouped.get(item.date) ?? []), item]);
    });
    grouped.forEach((list) => list.sort((first, second) =>
      (first.time || '99:99').localeCompare(second.time || '99:99') ||
      first.title.localeCompare(second.title)));
    return grouped;
  }, [visibleItems]);
  const days = useMemo(
    () => monthDates(visibleMonth.year, visibleMonth.month),
    [visibleMonth],
  );
  const selectedItems = selectedDate ? itemsByDate.get(selectedDate) ?? [] : [];
  const visibleMonthKey = isoDate(visibleMonth.year, visibleMonth.month, 1).slice(0, 7);
  const monthItems = useMemo(
    () => visibleItems
      .filter((item) => item.date.slice(0, 7) === visibleMonthKey)
      .slice()
      .sort((first, second) =>
        first.date.localeCompare(second.date) ||
        (first.time || '99:99').localeCompare(second.time || '99:99') ||
        first.title.localeCompare(second.title)),
    [visibleItems, visibleMonthKey],
  );
  const activeDate = selectedDate ?? weekAnchorDate;
  const weekDates = useMemo(() => {
    const selected = new Date(`${activeDate}T12:00:00`);
    const start = new Date(selected);
    start.setDate(selected.getDate() - selected.getDay());
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return localPracticeDate(date);
    });
  }, [activeDate]);
  const weekItems = weekDates.flatMap((date) => itemsByDate.get(date) ?? []);
  const weekLabel = `${formatIsoDate(weekDates[0], dateFormat)} – ${formatIsoDate(weekDates[6], dateFormat)}`;
  const monthLabel = new Date(visibleMonth.year, visibleMonth.month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });
  const selectCalendarDate = (date: string) => {
    setSelectedDate(date);
    setWeekAnchorDate(date);
    const parsed = new Date(`${date}T12:00:00`);
    setVisibleMonth({ year: parsed.getFullYear(), month: parsed.getMonth() });
  };
  const changeMonth = (delta: number) => {
    const next = new Date(visibleMonth.year, visibleMonth.month + delta, 1);
    setVisibleMonth({ year: next.getFullYear(), month: next.getMonth() });
    setSelectedDate(null);
  };
  const changeWeek = (delta: number) => {
    const next = new Date(`${activeDate}T12:00:00`);
    next.setDate(next.getDate() + delta * 7);
    const nextDate = localPracticeDate(next);
    setWeekAnchorDate(nextDate);
    const parsed = new Date(`${nextDate}T12:00:00`);
    setVisibleMonth({ year: parsed.getFullYear(), month: parsed.getMonth() });
    if (selectedDate) setSelectedDate(nextDate);
  };
  const goToToday = () => {
    const now = new Date();
    setVisibleMonth({ year: now.getFullYear(), month: now.getMonth() });
    setWeekAnchorDate(today);
    setSelectedDate(today);
  };
  const dayRows = Array.from({ length: days.length / 7 }, (_, row) => days.slice(row * 7, row * 7 + 7));

  const renderViewOptions = () => (
    <View style={styles.viewToggle}>
      {(['month', 'week'] as const).map((mode) => {
        const selected = view === mode;
        const palette = submenuChoicePalette(colors, selected);
        return (
          <Pressable
            key={mode}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => setView(mode)}
            style={[styles.viewOption, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
            testID={`calendar-view-${mode}`}
          >
            <Text style={[styles.viewOptionText, { color: palette.textColor }]}>
              {mode === 'month' ? 'Month' : 'Week'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  const renderFilterOptions = () => (
    <View style={styles.filterRow}>
      {([
        { id: 'all', label: 'All' },
        { id: 'match', label: 'Games' },
        { id: 'practice', label: 'Practices' },
      ] as const).map((option) => {
        const selected = filter === option.id;
        const palette = submenuChoicePalette(colors, selected);
        return (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => setFilter(option.id)}
            style={[styles.filterButton, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
            testID={`calendar-filter-${option.id}`}
          >
            <Text style={[styles.filterText, { color: palette.textColor }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
  const renderActiveMenu = () => {
    if (!activeMenu) return null;
    return (
      <ExpandedMenuContent insetContent testID={`calendar-${activeMenu}-options`}>
        <View style={styles.menuOptionGroup}>
          {activeMenu === 'view' ? renderViewOptions() : renderFilterOptions()}
        </View>
      </ExpandedMenuContent>
    );
  };
  const eventItems = view === 'month'
    ? selectedDate ? selectedItems : monthItems
    : selectedDate ? selectedItems : weekItems;
  const eventTitle = view === 'month'
    ? selectedDate ? formatIsoDate(selectedDate, dateFormat) : monthLabel
    : selectedDate ? formatIsoDate(selectedDate, dateFormat) : 'This week';
  const eventScope = view === 'month'
    ? selectedDate ? 'this date' : 'this month'
    : selectedDate ? 'this date' : 'this week';
  const eventTestID = view === 'week'
    ? 'calendar-week-events'
    : selectedDate ? 'calendar-selected-day-events' : 'calendar-month-events';
  const groupEventsByDate = !selectedDate;
  const eventGroups = useMemo(() => {
    const groups = new Map<string, CalendarItem[]>();
    eventItems.forEach((item) => {
      groups.set(item.date, [...(groups.get(item.date) ?? []), item]);
    });
    return Array.from(groups, ([date, dateItems]) => ({ date, items: dateItems }));
  }, [eventItems]);

  return (
    <View
      style={[styles.layout, wideLayout && styles.layoutWide]}
      testID="practice-calendar"
    >
      {wideLayout ? (
        <ProgressiveControlPane
          expanded={activeMenu !== null}
          expandedWidthOverride={controlPaneWidth}
          style={styles.calendarControlsWide}
          testID="calendar-control-pane"
        >
          <ProgressiveMenuRail
            items={[
              {
                id: 'view',
                label: 'View',
                icon: 'calendar',
                testID: 'calendar-menu-view',
                accessibilityLabel: `View, ${view}`,
              },
              {
                id: 'filter',
                label: 'Filter',
                icon: 'filter',
                testID: 'calendar-menu-filter',
                accessibilityLabel: `Filter, ${filter === 'all' ? 'All events' : filter === 'match' ? 'Games' : 'Practices'}`,
              },
            ]}
            activeId={activeMenu}
            selectedId={lastSelectedMenu}
            onSelect={(id) => {
              const nextMenu = id as 'view' | 'filter' | null;
              setActiveMenu(nextMenu);
              if (nextMenu) setLastSelectedMenu(nextMenu);
            }}
            panel={renderActiveMenu()}
            testID="calendar-controls"
            panelTestID="calendar-control-options"
          />
        </ProgressiveControlPane>
      ) : (
        <View style={styles.calendarControls}>
          {renderViewOptions()}
          {renderFilterOptions()}
        </View>
      )}

      {view === 'month' ? (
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
                goToToday();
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
                    onPress={() => selectCalendarDate(date)}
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
      ) : (
        <View style={[styles.calendarCard, { backgroundColor: colors.card, borderColor: colors.border }, wideLayout && styles.calendarCardWide]}>
          <View style={styles.monthHeader}>
            <Text style={[styles.monthTitle, { color: colors.foreground }]} testID="calendar-week-label">{weekLabel}</Text>
            <View style={styles.monthActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Previous week"
                onPress={() => changeWeek(-1)}
                style={[styles.monthButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="calendar-week-prev"
              >
                <Feather name="chevron-left" size={18} color={colors.foreground} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={goToToday}
                style={[styles.todayButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="calendar-week-today"
              >
                <Text style={[styles.todayText, { color: colors.foreground }]}>Today</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Next week"
                onPress={() => changeWeek(1)}
                style={[styles.monthButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="calendar-week-next"
              >
                <Feather name="chevron-right" size={18} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
          <View style={styles.weekGrid}>
            {weekDates.map((date) => {
              const selected = date === selectedDate;
              const dayItems = itemsByDate.get(date) ?? [];
              const weekday = new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' });
              return (
                <Pressable
                  key={date}
                  accessibilityRole="button"
                  accessibilityLabel={`${formatIsoDate(date, dateFormat)}${dayItems.length ? `, ${dayItems.length} scheduled events` : ''}`}
                  accessibilityState={{ selected }}
                  onPress={() => selectCalendarDate(date)}
                  style={[
                    styles.weekDay,
                    {
                      backgroundColor: selected ? colors.secondary : 'transparent',
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                  testID={`calendar-week-day-${date}`}
                >
                  <Text style={[styles.weekDayName, { color: selected ? colors.primary : colors.mutedForeground }]}>
                    {weekday}
                  </Text>
                  <Text style={[styles.weekDayNumber, { color: colors.foreground }]}>{Number(date.slice(8, 10))}</Text>
                  <View style={styles.dayDots}>
                    {dayItems.slice(0, 3).map((item) => (
                      <View
                        key={`${item.kind}-${item.id}`}
                        style={[styles.eventDot, { backgroundColor: item.kind === 'match' ? colors.primary : colors.mutedForeground }]}
                      />
                    ))}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View
        style={[styles.eventPanel, wideLayout && styles.eventPanelWide]}
        testID={eventTestID}
      >
        <View style={styles.eventHeading}>
          <Text style={[styles.eventTitle, { color: colors.foreground }]}>{eventTitle}</Text>
          <Text style={[styles.eventCount, { color: colors.mutedForeground }]}>
            {eventItems.length} {eventItems.length === 1 ? 'event' : 'events'}
          </Text>
        </View>
        {selectedDate ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Show full ${view}`}
            onPress={() => setSelectedDate(null)}
            style={[
              styles.clearDayButton,
              { backgroundColor: colors.secondary, borderColor: colors.border },
            ]}
            testID="calendar-clear-day"
          >
            <Feather name="x" size={13} color={colors.mutedForeground} />
            <Text style={[styles.clearDayText, { color: colors.foreground }]}>
              Show {view}
            </Text>
          </Pressable>
        ) : null}
        {eventGroups.length ? eventGroups.map((group) => (
          <View
            key={group.date}
            style={styles.eventGroup}
            testID={groupEventsByDate ? `calendar-event-group-${group.date}` : undefined}
          >
            {groupEventsByDate ? (
              <View style={styles.eventGroupHeading}>
                <Text
                  style={[styles.eventGroupDate, { color: colors.mutedForeground }]}
                  testID={`calendar-event-date-${group.date}`}
                >
                  {new Date(`${group.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' })}
                  {' · '}
                  {formatIsoDate(group.date, dateFormat)}
                </Text>
                <Text style={[styles.eventGroupCount, { color: colors.mutedForeground }]}>
                  {group.items.length} {group.items.length === 1 ? 'event' : 'events'}
                </Text>
              </View>
            ) : null}
            <View style={styles.eventGroupItems}>
              {group.items.map((item) => (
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
              ))}
            </View>
          </View>
        )) : (
          <View style={[styles.noEvents, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="calendar" size={18} color={colors.mutedForeground} />
            <Text style={[styles.noEventsText, { color: colors.mutedForeground }]}>
              No {filter === 'all' ? 'games or practices' : filter === 'match' ? 'games' : 'practices'} {eventScope}.
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layout: { gap: 10 },
  layoutWide: { flexDirection: 'row', alignItems: 'flex-start' },
  calendarControls: { gap: 8 },
  calendarControlsWide: { flexShrink: 0 },
  viewToggle: { flexDirection: 'row', gap: 4, padding: 4, borderWidth: 1, borderRadius: 12 },
  viewOption: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 9, paddingHorizontal: 8 },
  viewOptionText: { fontSize: TEXT_ROLE_SIZE.controlLabel, fontWeight: TEXT_WEIGHT.bold },
  filterRow: { flexDirection: 'row', gap: 7 },
  filterButton: { minHeight: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 10 },
  filterText: { fontSize: TEXT_ROLE_SIZE.controlLabel, fontWeight: TEXT_WEIGHT.bold },
  menuOptionGroup: { gap: 8 },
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
  weekGrid: { flexDirection: 'row', gap: 4 },
  weekDay: { flex: 1, minWidth: 0, minHeight: 66, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 1, borderRadius: 10, paddingVertical: 5 },
  weekDayName: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  weekDayNumber: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.heavy },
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
  clearDayButton: { minHeight: 30, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9 },
  clearDayText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  eventGroup: { gap: 6 },
  eventGroupHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingHorizontal: 2 },
  eventGroupDate: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  eventGroupCount: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  eventGroupItems: { gap: 7 },
  eventCard: { minHeight: 62, borderWidth: 1, borderRadius: 12, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 9 },
  eventIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  eventCopy: { flex: 1, minWidth: 0, gap: 2 },
  eventName: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  eventMeta: { fontSize: TEXT_SIZE.caption },
  noEvents: { minHeight: 60, borderWidth: 1, borderRadius: 12, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 8 },
  noEventsText: { flex: 1, fontSize: TEXT_SIZE.small },
});
