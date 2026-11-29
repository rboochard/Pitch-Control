import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { PracticeSessionEditor } from '@/components/PracticeSessionEditor';
import { PracticeQuickLog } from '@/components/PracticeQuickLog';
import { PracticeRatingSuggestion, type RatedPracticeHistoryEntry } from '@/components/PracticeRatingSuggestion';
import { RecurringPracticeSchedule } from '@/components/RecurringPracticeSchedule';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { TopMenuButton, TopMenuRow } from '@/components/TopMenuRow';
import {
  SCREEN_STACK_GAP,
  ScreenContextRow,
  ScreenHeader,
  ScreenHeaderActionButton,
  ScreenHeaderContextGroup,
  screenHeaderTopPadding,
} from '@/components/ScreenHeader';
import { getScreenContentBottomPadding, MAX_SCREEN_CONTENT_WIDTH, isWideWorkspace } from '@/constants/responsive';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { selectableCardPalette, submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import {
  PRACTICE_SKILL_RATINGS,
  getPracticeSkillHistory,
  localPracticeDate,
  skillLabelForPractice,
  type PracticeSession,
} from '@/data/practices';
import type { AttributeKey } from '@/data/squad';
import { formatIsoDate } from '@/data/dateFormat';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad } from '@/store/SquadContext';

type PracticeView = 'sessions' | 'drills' | 'day' | 'progress';
type ProgressFilter = 'player' | 'skill';

const PRACTICE_VIEWS: {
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

function formatPracticeTime(time: string | null): string {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatRecordedTime(recordedAt: string): string {
  const parsed = new Date(recordedAt);
  return Number.isNaN(parsed.getTime())
    ? ''
    : parsed.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function attendanceSummary(session: PracticeSession): string {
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

type PracticeOverviewCheck = {
  id: string;
  sessionId: string;
  date: string;
  recordedAt: string;
  playerName: string;
  skillKey: AttributeKey;
  rating: number | null;
  previousRating: number | null;
};

function practiceHistoryEntryKey(
  entry: { sessionId: string; date: string; drillName: string },
  index: number,
) {
  return `${entry.sessionId}:${entry.date}:${entry.drillName}:${index}`;
}

function recentPracticeChecks(sessions: PracticeSession[]): PracticeOverviewCheck[] {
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

function ProgressFilterDropdown({
  title,
  value,
  selectedValue,
  options,
  expanded,
  onToggle,
  onSelect,
  testID,
}: {
  title: string;
  value: string;
  selectedValue: string;
  options: { value: string; label: string }[];
  expanded: boolean;
  onToggle: () => void;
  onSelect: (value: string) => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.filterDropdownGroup}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${value}`}
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        aria-controls={`${testID}-options`}
        onPress={onToggle}
        style={[
          styles.filterDropdownButton,
          {
            backgroundColor: expanded ? colors.secondary : colors.card,
            borderColor: expanded ? colors.primary : colors.border,
          },
        ]}
        testID={`${testID}-toggle`}
      >
        <View style={styles.filterDropdownCopy}>
          <Text style={[styles.filterDropdownTitle, { color: colors.mutedForeground }]}>{title}</Text>
          <Text numberOfLines={1} style={[styles.filterDropdownValue, { color: colors.foreground }]}>{value}</Text>
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={colors.mutedForeground} />
      </Pressable>
      {expanded ? (
        <ScrollView
          style={[styles.filterOptionList, { backgroundColor: colors.card, borderColor: colors.border }]}
          contentContainerStyle={styles.filterOptionListContent}
          nativeID={`${testID}-options`}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          testID={`${testID}-options`}
        >
          {options.map((option) => {
            const selected = option.value === selectedValue;
            const palette = submenuChoicePalette(colors, selected);
            return (
              <Pressable
                key={option.value}
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                onPress={() => onSelect(option.value)}
                style={[
                  styles.filterOption,
                  { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                ]}
                testID={`${testID}-${option.value}`}
              >
                <Text numberOfLines={1} style={[styles.filterOptionText, { color: palette.textColor }]}>
                  {option.label}
                </Text>
                {selected ? <Feather name="check" size={15} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

function PracticeSelector({
  sessions,
  selectedSessionId,
  dateFormat,
  wideLayout,
  expanded,
  onExpandedChange,
  showTrigger = true,
  inlinePicker = false,
  onComplete,
  onSelect,
}: {
  sessions: PracticeSession[];
  selectedSessionId: string | null;
  dateFormat: ReturnType<typeof useSquad>['dateFormat'];
  wideLayout: boolean;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  showTrigger?: boolean;
  inlinePicker?: boolean;
  onComplete?: () => void;
  onSelect: (sessionId: string | null) => void;
}) {
  const colors = useColors();
  const selectedSession = sessions.find((session) => session.id === selectedSessionId) ?? null;
  const palette = submenuTogglePalette(colors, expanded);
  const selectorSummary = selectedSession
    ? `${formatIsoDate(selectedSession.date, dateFormat)} · ${selectedSession.title.trim() || 'Practice'}`
    : `All practices · ${sessions.length} ${sessions.length === 1 ? 'session' : 'sessions'}`;

  const choose = (sessionId: string | null) => {
    onSelect(sessionId);
    if (inlinePicker) onComplete?.();
    else onExpandedChange(false);
  };
  const renderOption = (session: PracticeSession | null) => {
    const selected = (session?.id ?? null) === selectedSessionId;
    const optionPalette = selectableCardPalette(colors, selected);
    const label = session
      ? `${formatIsoDate(session.date, dateFormat)} · ${session.title.trim() || 'Practice'}`
      : 'All practices';
    const summary = session
      ? `${session.time ? `${formatPracticeTime(session.time)} · ` : ''}${attendanceSummary(session)}${session.drills.length ? ` · ${session.drills.length} ${session.drills.length === 1 ? 'drill' : 'drills'}` : ''}`
      : 'Show every practice in Sessions and Progress';
    return (
      <Pressable
        key={session?.id ?? 'all-practices'}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        aria-pressed={selected}
        onPress={() => choose(session?.id ?? null)}
        style={[
          styles.practiceSelectorOption,
          { backgroundColor: optionPalette.backgroundColor, borderColor: optionPalette.borderColor },
        ]}
        testID={session ? `practice-selector-option-${session.id}` : 'practice-selector-option-all'}
      >
        <View style={styles.selectorCopy}>
          <Text numberOfLines={1} style={[styles.practiceSelectorOptionTitle, { color: colors.foreground }]}>
            {label}
          </Text>
          <Text numberOfLines={1} style={[styles.helperText, { color: colors.mutedForeground }]}>
            {summary}
          </Text>
        </View>
        {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
      </Pressable>
    );
  };

  const optionList = (
    <ScrollView
      style={styles.practiceSelectorOptions}
      contentContainerStyle={styles.practiceSelectorOptionsContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {renderOption(null)}
      {sessions.map((session) => renderOption(session))}
    </ScrollView>
  );

  if (inlinePicker) return optionList;

  return (
    <>
      {showTrigger ? (
        <View
          style={[styles.practiceSelector, wideLayout && styles.practiceSelectorWide]}
          testID="practice-selector-row"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Select practice. ${selectorSummary}`}
            accessibilityState={{ expanded }}
            aria-expanded={expanded}
            aria-controls="practice-selector-sheet"
            onPress={() => onExpandedChange(!expanded)}
            style={[
              styles.practiceSelectorButton,
              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
            ]}
            testID="practice-selector-toggle"
          >
            <Feather name="calendar" size={18} color={palette.iconColor} />
            <View style={styles.selectorCopy}>
              <Text style={[styles.practiceSelectorTitle, { color: colors.foreground }]}>Practice</Text>
              <Text numberOfLines={1} style={[styles.practiceSelectorSummary, { color: colors.mutedForeground }]}>
                {selectorSummary}
              </Text>
            </View>
            <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={palette.chevronColor} />
          </Pressable>
        </View>
      ) : null}
      <Modal visible={expanded} transparent animationType="fade" onRequestClose={() => onExpandedChange(false)}>
        <View style={styles.practiceSelectorOverlay}>
          <Pressable
            accessibilityLabel="Close practice selector"
            onPress={() => onExpandedChange(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            nativeID="practice-selector-sheet"
            accessibilityViewIsModal
            style={[styles.practiceSelectorSheet, { backgroundColor: colors.background, borderColor: colors.border }]}
            testID="practice-selector-sheet"
          >
            <View style={styles.practiceSelectorHeader}>
              <View style={styles.selectorCopy}>
                <Text style={[styles.practiceSelectorHeading, { color: colors.foreground }]}>Select a practice</Text>
                <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                  Filter Sessions and Progress.
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close practice selector"
                onPress={() => onExpandedChange(false)}
                hitSlop={8}
                style={styles.practiceSelectorClose}
                testID="practice-selector-close"
              >
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>
            {optionList}
          </View>
        </View>
      </Modal>
    </>
  );
}

function OverviewPracticeCard({
  label,
  session,
  emptyMessage,
  dateFormat,
  wideLayout,
  onPress,
  onEmptyAction,
}: {
  label: string;
  session: PracticeSession | null;
  emptyMessage: string;
  dateFormat: ReturnType<typeof useSquad>['dateFormat'];
  wideLayout: boolean;
  onPress: (sessionId: string) => void;
  onEmptyAction?: () => void;
}) {
  const colors = useColors();
  const content = (
    <>
      <View style={styles.overviewCardHeading}>
        <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>{label}</Text>
        {session ? <Feather name="chevron-right" size={17} color={colors.mutedForeground} /> : null}
      </View>
      {session ? (
        <>
          <Text style={[styles.overviewDate, { color: colors.primary }]}>
            {formatIsoDate(session.date, dateFormat)}
            {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
          </Text>
          <Text numberOfLines={2} style={[styles.overviewSessionTitle, { color: colors.foreground }]}>
            {session.title.trim() || 'Practice'}
          </Text>
          <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>{attendanceSummary(session)}</Text>
          <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
            {session.drills.length} {session.drills.length === 1 ? 'drill' : 'drills'} ·{' '}
            {session.observations.length} {session.observations.length === 1 ? 'log entry' : 'log entries'}
          </Text>
        </>
      ) : (
        <>
          <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>{emptyMessage}</Text>
        </>
      )}
    </>
  );

  return session ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${label.toLowerCase()}: ${session.title.trim() || 'Practice'}, ${formatIsoDate(session.date, dateFormat)}`}
      onPress={() => onPress(session.id)}
      style={[
        styles.overviewPracticeCard,
        wideLayout && styles.overviewPracticeCardWide,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID={`practice-overview-${label.toLowerCase().replaceAll(' ', '-')}`}
    >
      {content}
    </Pressable>
  ) : (
    <View
      style={[
        styles.overviewPracticeCard,
        wideLayout && styles.overviewPracticeCardWide,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID={`practice-overview-${label.toLowerCase().replaceAll(' ', '-')}`}
    >
      {content}
      {onEmptyAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onEmptyAction}
          style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
          testID="practice-overview-add"
        >
          <Feather name="plus" size={15} color={colors.primary} />
          <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Add practice</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function CompactOverviewPractice({
  label,
  session,
  emptyMessage,
  dateFormat,
  onOpenSession,
  testID,
}: {
  label: string;
  session: PracticeSession | null;
  emptyMessage: string;
  dateFormat: ReturnType<typeof useSquad>['dateFormat'];
  onOpenSession: (sessionId: string) => void;
  testID: string;
}) {
  const colors = useColors();
  const content = (
    <>
      <Text style={[styles.overviewCompactLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {session ? (
        <>
          <Text numberOfLines={1} style={[styles.overviewCompactDate, { color: colors.primary }]}>
            {formatIsoDate(session.date, dateFormat)}{session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
          </Text>
          <Text numberOfLines={1} style={[styles.overviewCompactTitle, { color: colors.foreground }]}>
            {session.title.trim() || 'Practice'}
          </Text>
        </>
      ) : (
        <Text numberOfLines={1} style={[styles.overviewCompactTitle, { color: colors.foreground }]}>
          {emptyMessage}
        </Text>
      )}
    </>
  );
  const style = [
    styles.overviewCompactPractice,
    { backgroundColor: colors.secondary, borderColor: colors.border },
  ];
  return session ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${label.toLowerCase()}: ${session.title.trim() || 'Practice'}`}
      onPress={() => onOpenSession(session.id)}
      style={style}
      testID={testID}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style} testID={testID}>{content}</View>
  );
}

function PracticeOverview({
  sessions,
  selectedSession,
  dateFormat,
  wideLayout,
  compact,
  onOpenSession,
  onQuickLog,
  onAddPractice,
  onViewProgress,
}: {
  sessions: PracticeSession[];
  selectedSession: PracticeSession | null;
  dateFormat: ReturnType<typeof useSquad>['dateFormat'];
  wideLayout: boolean;
  compact: boolean;
  onOpenSession: (sessionId: string) => void;
  onQuickLog: (sessionId: string) => void;
  onAddPractice: () => void;
  onViewProgress: () => void;
}) {
  const colors = useColors();
  const today = localPracticeDate();
  const nextPractice = [...sessions]
    .filter((session) => session.date >= today)
    .sort((first, second) => first.date.localeCompare(second.date) || (first.time ?? '').localeCompare(second.time ?? ''))[0] ?? null;
  const recentPractice = [...sessions]
    .filter((session) => session.date < today)
    .sort((first, second) => second.date.localeCompare(first.date) || (second.time ?? '').localeCompare(first.time ?? ''))[0] ?? null;
  const checks = useMemo(() => recentPracticeChecks(sessions), [sessions]);
  const latestCheck = checks[0] ?? null;
  const selectedSkills = selectedSession
    ? [...new Set([
      ...selectedSession.drills.flatMap((drill) => drill.skillKeys),
      ...selectedSession.observations.flatMap((observation) =>
        observation.skillKey ? [observation.skillKey] : []),
    ])]
    : [];

  return (
    <View style={styles.practiceOverview} testID="practice-overview">
      <Text style={[styles.overviewHeading, { color: colors.foreground }]}>
        {selectedSession ? 'Selected practice' : 'Practice overview'}
      </Text>
      {compact ? !sessions.length ? (
        <View style={[styles.overviewCompactCard, { backgroundColor: colors.card, borderColor: colors.border }]} testID="practice-overview-compact-empty">
          <Text style={[styles.overviewCompactTitle, { color: colors.foreground }]}>No practices scheduled yet</Text>
          <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
            Start with attendance, then add drills and skill tracking when you need them.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onAddPractice}
            style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            testID="practice-overview-add-empty"
          >
            <Feather name="plus" size={15} color={colors.primary} />
            <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Add practice</Text>
          </Pressable>
        </View>
      ) : selectedSession ? (
        <View
          style={[styles.overviewCompactCard, { backgroundColor: colors.card, borderColor: colors.border }]}
          testID="practice-overview-compact-selected"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Open selected practice: ${selectedSession.title.trim() || 'Practice'}, ${formatIsoDate(selectedSession.date, dateFormat)}`}
            onPress={() => onOpenSession(selectedSession.id)}
            style={styles.overviewCompactTap}
          >
            <View style={styles.overviewCardHeading}>
              <View style={styles.overviewSkillCopy}>
                <Text style={[styles.overviewCompactDate, { color: colors.primary }]}>
                  {formatIsoDate(selectedSession.date, dateFormat)}
                  {selectedSession.time ? ` · ${formatPracticeTime(selectedSession.time)}` : ''}
                </Text>
                <Text numberOfLines={1} style={[styles.overviewCompactTitle, { color: colors.foreground }]}>
                  {selectedSession.title.trim() || 'Practice'}
                </Text>
              </View>
              <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
            </View>
            <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
              {attendanceSummary(selectedSession)} · {selectedSession.drills.length} {selectedSession.drills.length === 1 ? 'drill' : 'drills'} · {selectedSession.observations.length} {selectedSession.observations.length === 1 ? 'log entry' : 'log entries'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quick log activity for this practice"
            onPress={() => onQuickLog(selectedSession.id)}
            style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
            testID="practice-overview-quick-log"
          >
            <Feather name="plus" size={15} color={colors.primary} />
            <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Quick log</Text>
          </Pressable>
        </View>
      ) : (
        <View style={[styles.overviewCompactCard, { backgroundColor: colors.card, borderColor: colors.border }]} testID="practice-overview-compact-all">
          <View style={[styles.overviewCompactGrid, wideLayout && styles.overviewCompactGridWide]}>
            <CompactOverviewPractice
              label="Next practice"
              session={nextPractice}
              emptyMessage="No upcoming practice"
              dateFormat={dateFormat}
              onOpenSession={onOpenSession}
              testID="practice-overview-compact-next"
            />
            <CompactOverviewPractice
              label="Most recent"
              session={recentPractice}
              emptyMessage="No past practice yet"
              dateFormat={dateFormat}
              onOpenSession={onOpenSession}
              testID="practice-overview-compact-recent"
            />
          </View>
          {latestCheck ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`View recent skill progress for ${latestCheck.playerName}, ${skillLabelForPractice(latestCheck.skillKey)}`}
              onPress={onViewProgress}
              style={[styles.overviewCompactCheck, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-overview-compact-progress"
            >
              <Feather name="trending-up" size={15} color={colors.primary} />
              <Text numberOfLines={1} style={[styles.overviewCompactCheckText, { color: colors.foreground }]}>
                Recent skill · {latestCheck.playerName} · {skillLabelForPractice(latestCheck.skillKey)} · {latestCheck.rating ?? '—'}
              </Text>
              <Feather name="chevron-right" size={15} color={colors.mutedForeground} />
            </Pressable>
          ) : (
            <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>No skill check-ins yet.</Text>
          )}
        </View>
      ) : !sessions.length ? (
        <View style={styles.overviewEmptyGroup}>
          <EmptyStateCard
            icon="calendar"
            title="No practices scheduled yet"
            message="Start with attendance, then add drills and skill tracking when you need them."
            actionLabel="Add practice"
            onAction={onAddPractice}
            actionTestID="practice-overview-add-empty"
            variant="embedded"
          />
        </View>
      ) : selectedSession ? (
        <View style={[styles.overviewGrid, wideLayout && styles.overviewGridWide]}>
          <OverviewPracticeCard
            label="Practice details"
            session={selectedSession}
            emptyMessage=""
            dateFormat={dateFormat}
            wideLayout={wideLayout}
            onPress={onOpenSession}
          />
          <View style={[styles.overviewSkillCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.overviewCardHeading}>
              <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Skills tracked</Text>
              <Feather name="trending-up" size={16} color={colors.primary} />
            </View>
            {selectedSkills.length ? (
              selectedSkills.slice(0, 4).map((skillKey, index) => (
                <Text key={`${skillKey}-${index}`} style={[styles.overviewSkillName, { color: colors.foreground }]}>
                  {skillLabelForPractice(skillKey)}
                </Text>
              ))
            ) : (
              <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                No skills are linked to this practice yet.
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => onQuickLog(selectedSession.id)}
              style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-overview-quick-log"
            >
              <Feather name="plus" size={15} color={colors.primary} />
              <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Quick log</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onViewProgress}
              style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-overview-view-progress"
            >
              <Feather name="trending-up" size={15} color={colors.primary} />
              <Text style={[styles.overviewActionText, { color: colors.foreground }]}>View progress</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <>
          <View style={[styles.overviewGrid, wideLayout && styles.overviewGridWide]}>
            <OverviewPracticeCard
              label="Next practice"
              session={nextPractice}
              emptyMessage="No upcoming practice"
              dateFormat={dateFormat}
              wideLayout={wideLayout}
              onPress={onOpenSession}
              onEmptyAction={onAddPractice}
            />
            <OverviewPracticeCard
              label="Most recent practice"
              session={recentPractice}
              emptyMessage="No past practice yet"
              dateFormat={dateFormat}
              wideLayout={wideLayout}
              onPress={onOpenSession}
            />
          </View>
          <View style={[styles.overviewSkillCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.overviewCardHeading}>
              <View style={styles.overviewSkillHeadingCopy}>
                <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Recent skill checks</Text>
                <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                  Latest recorded ratings across practices
                </Text>
              </View>
              <Feather name="trending-up" size={17} color={colors.primary} />
            </View>
            {checks.length ? (
              checks.map((check) => {
                const delta = check.rating !== null && check.previousRating !== null
                  ? check.rating - check.previousRating
                  : null;
                const ratingLabel = PRACTICE_SKILL_RATINGS.find((option) => option.value === check.rating)?.label;
                return (
                  <View key={check.id} style={styles.overviewCheckRow}>
                    <View style={styles.overviewSkillCopy}>
                      <Text numberOfLines={1} style={[styles.overviewSkillName, { color: colors.foreground }]}>
                        {check.playerName} · {skillLabelForPractice(check.skillKey)}
                      </Text>
                      <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                        {formatIsoDate(check.date, dateFormat)}{ratingLabel ? ` · ${ratingLabel}` : ''}
                      </Text>
                    </View>
                    <Text style={[styles.overviewCheckRating, { color: colors.primary }]}>
                      {check.rating ?? '—'}
                    </Text>
                    {delta !== null ? (
                      <Text style={[
                        styles.overviewDelta,
                        { color: delta > 0 ? colors.primary : delta < 0 ? colors.destructive : colors.mutedForeground },
                      ]}>
                        {delta > 0 ? `+${delta}` : delta === 0 ? '—' : delta}
                      </Text>
                    ) : null}
                  </View>
                );
              })
            ) : (
              <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                No skill check-ins yet. Add drills and optional ratings to track progress.
              </Text>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={onViewProgress}
              style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="practice-overview-view-progress"
            >
              <Feather name="trending-up" size={15} color={colors.primary} />
              <Text style={[styles.overviewActionText, { color: colors.foreground }]}>View progress</Text>
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

export default function PracticesScreen() {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wideLayout = isWideWorkspace(width, height);
  const topInset = screenHeaderTopPadding(insets.top);
  const { editPracticeId } = useLocalSearchParams<{ editPracticeId?: string }>();
  const {
    ready,
    activeTeamId,
    players,
    teams,
    savedTeams,
    practiceSessions,
    dateFormat,
    createPracticeSession,
    createPracticeSessions,
    updatePracticeSession,
    deletePracticeSession,
    updatePlayer,
  } = useSquad();
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const [view, setView] = useState<PracticeView | null>('sessions');
  const [activePracticeMenu, setActivePracticeMenu] = useState<PracticeView | null>(null);
  const [selectedPracticeId, setSelectedPracticeId] = useState<string | null>(null);
  const [focusedPracticeId, setFocusedPracticeId] = useState<string | null>(null);
  const [selectedHistoryKey, setSelectedHistoryKey] = useState<string | null>(null);
  const [isChoosingProgressPractice, setIsChoosingProgressPractice] = useState(false);
  const [practiceSelectorOpen, setPracticeSelectorOpen] = useState(false);
  const [openProgressFilter, setOpenProgressFilter] = useState<ProgressFilter | null>(null);
  const [scheduleVisible, setScheduleVisible] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [quickLogSessionId, setQuickLogSessionId] = useState<string | null>(null);
  const [selectedDrillId, setSelectedDrillId] = useState<string | null>(null);
  const [isNewSession, setIsNewSession] = useState(false);
  const [returnToCalendar, setReturnToCalendar] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [selectedSkillKey, setSelectedSkillKey] = useState<AttributeKey | null>(null);
  useEffect(() => {
    if (!ready || typeof editPracticeId !== 'string') return;
    const session = practiceSessions.find((item) => item.id === editPracticeId);
    if (!session) {
      router.setParams({ editPracticeId: undefined });
      return;
    }
    setView('sessions');
    setActivePracticeMenu('sessions');
    setSelectedPracticeId(session.id);
    setIsNewSession(false);
    setReturnToCalendar(true);
    setEditingSessionId(session.id);
    router.setParams({ editPracticeId: undefined });
  }, [editPracticeId, practiceSessions, ready]);
  const editingSession = practiceSessions.find((session) => session.id === editingSessionId) ?? null;
  const quickLogSession = practiceSessions.find((session) => session.id === quickLogSessionId) ?? null;
  const selectedPractice = practiceSessions.find((session) => session.id === selectedPracticeId) ?? null;
  const practiceContextLabel = selectedPractice
    ? `${formatIsoDate(selectedPractice.date, dateFormat)} · ${selectedPractice.title.trim() || 'Practice'}`
    : `All practices · ${practiceSessions.length} ${practiceSessions.length === 1 ? 'session' : 'sessions'}`;
  const filteredPracticeSessions = useMemo(
    () => selectedPractice ? [selectedPractice] : practiceSessions,
    [practiceSessions, selectedPractice],
  );
  const focusedPractice = filteredPracticeSessions.find((session) => session.id === focusedPracticeId) ??
    selectedPractice ?? filteredPracticeSessions[0] ?? null;
  const focusedPracticeForDay = focusedPracticeId
    ? practiceSessions.find((session) => session.id === focusedPracticeId) ?? null
    : null;
  const practiceDaySession = selectedPractice ??
    focusedPracticeForDay ??
    practiceSessions.find((session) => session.date === localPracticeDate()) ??
    null;
  const practicePlanSession = selectedPractice ??
    (wideLayout && activePracticeMenu === 'sessions' ? focusedPractice : null);
  const skillChoices = useMemo(
    () => [...new Set(filteredPracticeSessions.flatMap((session) => [
      ...session.drills.flatMap((drill) => drill.skillKeys),
      ...session.observations.flatMap((observation) =>
        observation.skillKey ? [observation.skillKey] : []),
    ]))],
    [filteredPracticeSessions],
  );
  const playerChoices = useMemo(() => {
    const choices = new Map<string, { id: string; name: string; jerseyNumber: string }>();
    players.forEach((player) => choices.set(player.id, {
      id: player.id,
      name: player.nickname.trim() || [player.firstName, player.lastName].filter(Boolean).join(' ').trim() || 'Player',
      jerseyNumber: player.jerseyNumber,
    }));
    filteredPracticeSessions.forEach((session) => {
      [...session.attendance, ...session.observations.map((observation) => ({
        playerId: observation.playerId,
        playerName: observation.playerName,
        jerseyNumber: '',
      }))].forEach((entry) => {
        if (!choices.has(entry.playerId)) {
          choices.set(entry.playerId, {
            id: entry.playerId,
            name: entry.playerName || 'Former player',
            jerseyNumber: entry.jerseyNumber,
          });
        }
      });
    });
    return [...choices.values()].sort((first, second) => first.name.localeCompare(second.name));
  }, [filteredPracticeSessions, players]);
  const playerWithHistory = playerChoices.find((player) =>
    skillChoices.some((skillKey) =>
      getPracticeSkillHistory(filteredPracticeSessions, player.id, skillKey).length > 0));
  const effectivePlayerId = playerChoices.some((player) => player.id === selectedPlayerId)
    ? selectedPlayerId
    : playerWithHistory?.id ?? playerChoices[0]?.id ?? '';
  const skillWithHistory = skillChoices.find((skillKey) =>
    getPracticeSkillHistory(filteredPracticeSessions, effectivePlayerId, skillKey).length > 0);
  const effectiveSkillKey = selectedSkillKey && skillChoices.includes(selectedSkillKey)
    ? selectedSkillKey
    : skillWithHistory ?? skillChoices[0] ?? null;
  const skillHistory = effectivePlayerId && effectiveSkillKey
    ? getPracticeSkillHistory(filteredPracticeSessions, effectivePlayerId, effectiveSkillKey)
    : [];
  const selectedHistoryIndex = Math.max(
    0,
    selectedHistoryKey
      ? skillHistory.findIndex((entry, index) => practiceHistoryEntryKey(entry, index) === selectedHistoryKey)
      : 0,
  );
  const selectedHistoryEntry = skillHistory[selectedHistoryIndex] ?? null;
  const selectedHistoryPractice = selectedHistoryEntry
    ? practiceSessions.find((session) => session.id === selectedHistoryEntry.sessionId) ?? null
    : null;
  const selectedPlayer = playerChoices.find((player) => player.id === effectivePlayerId);
  const currentAttributePlayer = players.find((player) => player.id === effectivePlayerId) ?? null;
  const allRatedSkillHistory: RatedPracticeHistoryEntry[] = skillHistory.filter(
    (entry): entry is typeof entry & { rating: number } => entry.rating !== null,
  );
  const seenPracticeIds = new Set<string>();
  const ratedSkillHistory = allRatedSkillHistory.filter((entry) => {
    if (seenPracticeIds.has(entry.sessionId)) return false;
    seenPracticeIds.add(entry.sessionId);
    return true;
  });
  const latestRatedObservation = ratedSkillHistory[0] ?? null;
  const latestRatedSession = latestRatedObservation
    ? practiceSessions.find((session) => session.id === latestRatedObservation.sessionId) ?? null
    : null;
  const renderRatingSuggestion = () => effectiveSkillKey && selectedPlayer ? (
    <PracticeRatingSuggestion
      key={`${effectivePlayerId}:${effectiveSkillKey}:${ratedSkillHistory[0]?.sessionId ?? 'none'}:${ratedSkillHistory[1]?.sessionId ?? 'none'}`}
      playerName={selectedPlayer.name}
      skillKey={effectiveSkillKey}
      currentRating={currentAttributePlayer?.ratings[effectiveSkillKey] ?? null}
      history={ratedSkillHistory}
      includeRatings={includeRatings}
      canUpdate={currentAttributePlayer !== null}
      applied={Boolean(latestRatedSession?.observations.some((observation) =>
        observation.playerId === effectivePlayerId &&
        observation.skillKey === effectiveSkillKey &&
        observation.ratingSuggestionAppliedAt))}
      onApply={(rating) => {
        if (!currentAttributePlayer || !effectiveSkillKey || !latestRatedObservation || !latestRatedSession) return;
        updatePlayer({
          ...currentAttributePlayer,
          ratings: {
            ...currentAttributePlayer.ratings,
            [effectiveSkillKey]: rating,
          },
        });
        updatePracticeSession(latestRatedSession.id, {
          observations: latestRatedSession.observations.map((observation) =>
            observation.id === latestRatedObservation.observationId
              ? { ...observation, ratingSuggestionAppliedAt: new Date().toISOString() }
              : observation,
          ),
        });
      }}
    />
  ) : null;
  const contentBottomPadding = getScreenContentBottomPadding(Platform.OS === 'web', insets.bottom);
  const renderProgressFilters = () => (
    <View
      style={[styles.filterCard, wideLayout && styles.filterCardWide]}
      testID="practice-progress-filters"
    >
      <ProgressFilterDropdown
        title="Player"
        value={selectedPlayer?.name ?? 'Select player'}
        selectedValue={effectivePlayerId}
        options={playerChoices.map((player) => ({
          value: player.id,
          label: `${player.jerseyNumber ? `#${player.jerseyNumber} ` : ''}${player.name}`,
        }))}
        expanded={openProgressFilter === 'player'}
        onToggle={() => setOpenProgressFilter((current) => current === 'player' ? null : 'player')}
        onSelect={(value) => {
          setSelectedPlayerId(value);
          setSelectedHistoryKey(null);
          setOpenProgressFilter(null);
        }}
        testID="practice-history-player"
      />
      <ProgressFilterDropdown
        title="Skill"
        value={effectiveSkillKey ? skillLabelForPractice(effectiveSkillKey) : 'Select skill'}
        selectedValue={effectiveSkillKey ?? ''}
        options={skillChoices.map((skillKey) => ({
          value: skillKey,
          label: skillLabelForPractice(skillKey),
        }))}
        expanded={openProgressFilter === 'skill'}
        onToggle={() => setOpenProgressFilter((current) => current === 'skill' ? null : 'skill')}
        onSelect={(value) => {
          setSelectedSkillKey(value as AttributeKey);
          setSelectedHistoryKey(null);
          setOpenProgressFilter(null);
        }}
        testID="practice-history-skill"
      />
    </View>
  );
  const renderPracticeSessionOptions = (includeSchedule = true) => (
    <View style={styles.sessionMenuGroup}>
      {includeSchedule ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setScheduleVisible(true)}
          style={[
            styles.scheduleAction,
            styles.scheduleActionWide,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="practice-open-schedule"
        >
          <Feather name="repeat" size={16} color={colors.primary} />
          <Text style={[styles.scheduleActionText, { color: colors.foreground }]}>Schedule repeating practices</Text>
        </Pressable>
      ) : null}
      <View style={styles.sessionMenuHeading}>
        <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Practices</Text>
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{filteredPracticeSessions.length}</Text>
      </View>
      {filteredPracticeSessions.length ? (
        <View style={styles.sessionMenuList} testID="practice-session-list">
          {filteredPracticeSessions.map((session) => {
            const selected = focusedPractice?.id === session.id;
            return (
              <View key={session.id} style={styles.sessionMenuOptionRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Show practice details: ${formatIsoDate(session.date, dateFormat)}, ${session.title.trim() || 'Practice'}`}
                  accessibilityState={{ selected }}
                  aria-pressed={selected}
                  onPress={() => setFocusedPracticeId(session.id)}
                  style={[
                    styles.sessionMenuOption,
                    {
                      backgroundColor: selected ? colors.secondary : colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                  testID={`practice-session-select-${session.id}`}
                >
                  <View style={styles.sessionTitleGroup}>
                    <Text numberOfLines={1} style={[styles.sessionDate, { color: colors.primary }]}>
                      {formatIsoDate(session.date, dateFormat)}
                      {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
                    </Text>
                    <Text numberOfLines={2} style={[styles.sessionTitle, { color: colors.foreground }]}>
                      {session.title.trim() || 'Practice'}
                    </Text>
                  </View>
                  <Text numberOfLines={2} style={[styles.sessionSummary, { color: colors.mutedForeground }]}>
                    {attendanceSummary(session)} · {session.drills.length} {session.drills.length === 1 ? 'drill' : 'drills'}
                  </Text>
                  <Feather
                    name={selected ? 'check-circle' : 'chevron-right'}
                    size={16}
                    color={selected ? colors.primary : colors.mutedForeground}
                    style={styles.sessionMenuIndicator}
                  />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Quick log for ${session.title.trim() || 'Practice'}`}
                  onPress={() => setQuickLogSessionId(session.id)}
                  style={[styles.sessionQuickLogButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID={`practice-session-quick-log-${session.id}`}
                >
                  <Feather name="plus" size={15} color={colors.primary} />
                  <Text style={[styles.sessionQuickLogText, { color: colors.foreground }]}>Log</Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
          No practices match the current selection.
        </Text>
      )}
    </View>
  );
  const openPracticeEditor = (sessionId: string) => {
    setIsNewSession(false);
    setEditingSessionId(sessionId);
  };
  const renderDrillPracticeOptions = () => (
    <View style={styles.drillPracticeOptions} testID="practice-drill-practice-options">
      <View style={styles.sessionMenuHeading}>
        <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Practice to prepare</Text>
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{practiceSessions.length}</Text>
      </View>
      <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
        Choose a session to review or set up its drills.
      </Text>
      {practiceSessions.length ? (
        <View style={styles.sessionMenuList}>
          {practiceSessions.map((session) => {
            const selected = selectedPracticeId === session.id;
            return (
              <Pressable
                key={session.id}
                accessibilityRole="button"
                accessibilityLabel={`Prepare drills for ${formatIsoDate(session.date, dateFormat)}, ${session.title.trim() || 'Practice'}`}
                accessibilityState={{ selected }}
                aria-pressed={selected}
                onPress={() => {
                  setSelectedPracticeId(session.id);
                  setFocusedPracticeId(null);
                  setSelectedDrillId(null);
                }}
                style={[
                  styles.drillPracticeOption,
                  {
                    backgroundColor: selected ? colors.secondary : colors.card,
                    borderColor: selected ? colors.primary : colors.border,
                  },
                ]}
                testID={`practice-drill-session-${session.id}`}
              >
                <View style={styles.sessionTitleGroup}>
                  <Text numberOfLines={1} style={[styles.sessionDate, { color: colors.primary }]}>
                    {formatIsoDate(session.date, dateFormat)}
                    {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
                  </Text>
                  <Text numberOfLines={1} style={[styles.sessionTitle, { color: colors.foreground }]}>
                    {session.title.trim() || 'Practice'}
                  </Text>
                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                    {session.drills.length} {session.drills.length === 1 ? 'drill' : 'drills'}
                  </Text>
                </View>
                {selected ? <Feather name="check-circle" size={17} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={openNewSession}
          style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
          testID="practice-drill-add-practice"
        >
          <Feather name="plus" size={15} color={colors.primary} />
          <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Add a practice first</Text>
        </Pressable>
      )}
    </View>
  );
  const renderRecordProgressAction = () => {
    const today = localPracticeDate();
    const selectableSessions = [...practiceSessions].sort((first, second) => {
      const firstIsPast = first.date <= today;
      const secondIsPast = second.date <= today;
      if (firstIsPast !== secondIsPast) return firstIsPast ? -1 : 1;
      if (firstIsPast) {
        return second.date.localeCompare(first.date) || (second.time ?? '').localeCompare(first.time ?? '');
      }
      return first.date.localeCompare(second.date) || (first.time ?? '').localeCompare(second.time ?? '');
    });

    return (
      <View style={styles.recordProgressGroup} testID="practice-record-progress">
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: isChoosingProgressPractice }}
          aria-expanded={isChoosingProgressPractice}
          onPress={() => setIsChoosingProgressPractice((current) => !current)}
          style={[
            styles.recordProgressButton,
            { backgroundColor: colors.secondary, borderColor: colors.border },
          ]}
          testID="practice-record-progress-toggle"
        >
          <Feather name="plus-circle" size={17} color={colors.primary} />
          <View style={styles.recordProgressCopy}>
            <Text style={[styles.recordProgressTitle, { color: colors.foreground }]}>Record check-in</Text>
            <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
              Choose a practice to attach it to
            </Text>
          </View>
          <Feather
            name={isChoosingProgressPractice ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={colors.mutedForeground}
          />
        </Pressable>
        {isChoosingProgressPractice ? (
          <View style={[styles.recordPracticePicker, { backgroundColor: colors.card, borderColor: colors.border }]} testID="practice-record-practice-list">
            <Text style={[styles.recordPracticePickerTitle, { color: colors.mutedForeground }]}>Choose a practice</Text>
            {selectableSessions.length ? (
              <ScrollView
                style={styles.recordPracticeScroll}
                contentContainerStyle={styles.recordPracticeList}
                nestedScrollEnabled
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator
              >
                {selectableSessions.map((session) => (
                  <Pressable
                    key={session.id}
                    accessibilityRole="button"
                    accessibilityLabel={`Record a check-in for ${formatIsoDate(session.date, dateFormat)}, ${session.title.trim() || 'Practice'}`}
                    onPress={() => {
                      setIsChoosingProgressPractice(false);
                      setQuickLogSessionId(session.id);
                    }}
                    style={[
                      styles.recordPracticeOption,
                      { backgroundColor: colors.secondary, borderColor: colors.border },
                    ]}
                    testID={`practice-record-session-${session.id}`}
                  >
                    <View style={styles.sessionTitleGroup}>
                      <Text numberOfLines={1} style={[styles.sessionDate, { color: colors.primary }]}>
                        {formatIsoDate(session.date, dateFormat)}
                        {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
                      </Text>
                      <Text numberOfLines={1} style={[styles.recordPracticeOptionTitle, { color: colors.foreground }]}>
                        {session.title.trim() || 'Practice'}
                      </Text>
                    </View>
                    <Feather name="chevron-right" size={16} color={colors.mutedForeground} />
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.recordPracticeEmpty}>
                <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                  Add a practice first, then record its check-ins.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setIsChoosingProgressPractice(false);
                    openNewSession();
                  }}
                  style={[
                    styles.recordPracticeAdd,
                    { backgroundColor: colors.secondary, borderColor: colors.border },
                  ]}
                  testID="practice-record-add-practice"
                >
                  <Feather name="plus" size={15} color={colors.primary} />
                  <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Add practice</Text>
                </Pressable>
              </View>
            )}
          </View>
        ) : null}
      </View>
    );
  };
  const renderProgressHistoryOptions = () => (
    <View style={styles.progressHistoryMenu} testID="practice-progress-history-list">
      {renderRecordProgressAction()}
      <View style={styles.sessionMenuHeading}>
        <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Skill history</Text>
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{skillHistory.length}</Text>
      </View>
      {skillHistory.length ? (
        skillHistory.map((entry, index) => {
          const selected = index === selectedHistoryIndex;
          const ratingLabel = PRACTICE_SKILL_RATINGS.find((option) => option.value === entry.rating)?.label;
          const session = practiceSessions.find((item) => item.id === entry.sessionId);
          return (
            <Pressable
              key={practiceHistoryEntryKey(entry, index)}
              accessibilityRole="button"
              accessibilityLabel={`${formatIsoDate(entry.date, dateFormat)}, ${entry.drillName || session?.title || 'Progress check'}, ${entry.rating ?? 'not rated'}`}
              accessibilityState={{ selected }}
              aria-pressed={selected}
              onPress={() => setSelectedHistoryKey(practiceHistoryEntryKey(entry, index))}
              style={[
                styles.progressHistoryOption,
                {
                  backgroundColor: selected ? colors.secondary : colors.card,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
              testID={`practice-progress-history-${index}`}
            >
              <Text numberOfLines={1} style={[styles.sessionDate, { color: colors.primary }]}>
                  {formatIsoDate(entry.date, dateFormat)}
                  {entry.recordedAt ? ` · ${formatRecordedTime(entry.recordedAt)}` : ''}
              </Text>
              <Text numberOfLines={2} style={[styles.sessionTitle, { color: colors.foreground }]}>
                {entry.drillName || session?.title || 'Progress check'}
              </Text>
              <View style={styles.progressHistoryOptionFooter}>
                <Text numberOfLines={1} style={[styles.helperText, styles.progressHistoryOptionCopy, { color: colors.mutedForeground }]}>
                  {ratingLabel ?? 'Not rated'}{entry.notes ? ` · ${entry.notes}` : ''}
                </Text>
                <Text style={[styles.historyRatingValue, styles.progressHistoryRating, { color: colors.primary }]}>
                  {entry.rating ?? '—'}
                </Text>
              </View>
            </Pressable>
          );
        })
      ) : (
        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
          No progress checks match these filters.
        </Text>
      )}
    </View>
  );

  const openNewSession = () => {
    const sessionId = createPracticeSession();
    if (!sessionId) return;
    setIsNewSession(true);
    setEditingSessionId(sessionId);
  };
  const closeEditor = () => {
    if (isNewSession && editingSessionId) deletePracticeSession(editingSessionId);
    setEditingSessionId(null);
    setIsNewSession(false);
    if (returnToCalendar) {
      setReturnToCalendar(false);
      router.replace('/calendar');
    }
  };
  const saveEditor = (session: PracticeSession) => {
    updatePracticeSession(session.id, {
      date: session.date,
      time: session.time,
      title: session.title,
      notes: session.notes,
      attendance: session.attendance,
      drills: session.drills,
      observations: session.observations,
    });
    setEditingSessionId(null);
    setIsNewSession(false);
    if (returnToCalendar) {
      setReturnToCalendar(false);
      router.replace('/calendar');
    }
  };
  const saveRecurringPractices = (dates: string[], time: string | null) => {
    const existingSlots = new Set(practiceSessions.map((session) => `${session.date}|${session.time ?? ''}`));
    const datesToCreate = [...new Set(dates)].filter((date) => !existingSlots.has(`${date}|${time ?? ''}`));
    const created = createPracticeSessions(datesToCreate, time);
    const skipped = dates.length - created.length;
    setScheduleVisible(false);
    if (created.length) {
      setView('sessions');
      setActivePracticeMenu('sessions');
    }
    if (skipped) {
      const message = created.length
        ? `${created.length} practice${created.length === 1 ? '' : 's'} added. ${skipped} matching date${skipped === 1 ? ' already has' : 's already have'} a practice at that time and ${skipped === 1 ? 'was' : 'were'} skipped.`
        : 'Those dates already have practices at that time, so no duplicates were added.';
      if (Platform.OS === 'web') window.alert(message);
      else Alert.alert('Repeating practices', message);
    }
  };
  const confirmDeleteSession = () => {
    if (!editingSessionId) return;
    const remove = () => {
      deletePracticeSession(editingSessionId);
      setEditingSessionId(null);
      setIsNewSession(false);
      if (returnToCalendar) {
        setReturnToCalendar(false);
        router.replace('/calendar');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this practice? This cannot be undone.')) remove();
      return;
    }
    Alert.alert('Delete practice?', 'This removes its attendance, drills, progress notes, and skill checks.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: remove },
    ]);
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 0 : topInset }]}>
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH, paddingBottom: contentBottomPadding },
          { paddingTop: Platform.OS === 'web' ? topInset : 0 },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <ScreenHeaderContextGroup>
          <ScreenHeader
            title="Practices"
            rightAction={
              <View style={styles.headerActions}>
                <ScreenHeaderActionButton
                  label="Add practice"
                  disabled={!ready || !activeTeamId}
                  onPress={openNewSession}
                  testID="practice-new"
                />
                <CalendarShortcut />
              </View>
            }
          />
          <ScreenContextRow>
            <TeamContextSwitcher
              contextSegments={ready && activeTeamId ? [{
                id: 'practice',
                label: practiceContextLabel,
                accessibilityLabel: `Choose practice. Current: ${practiceContextLabel}`,
                expanded: practiceSelectorOpen,
                onPress: () => setPracticeSelectorOpen(true),
                testID: 'practice-selector-toggle',
                picker: {
                  stepLabel: 'Practice',
                  title: 'Choose a practice',
                  summary: practiceContextLabel,
                  hint: 'Choose a practice to focus the page.',
                  onClose: () => setPracticeSelectorOpen(false),
                  renderContent: (onComplete) => (
                    <PracticeSelector
                      sessions={practiceSessions}
                      selectedSessionId={selectedPractice?.id ?? null}
                      dateFormat={dateFormat}
                      wideLayout={wideLayout}
                      expanded={practiceSelectorOpen}
                      onExpandedChange={setPracticeSelectorOpen}
                      showTrigger={false}
                      inlinePicker
                      onComplete={onComplete}
                      onSelect={(sessionId) => {
                        setSelectedPracticeId(sessionId);
                        setFocusedPracticeId(null);
                        setSelectedHistoryKey(null);
                        setSelectedDrillId(null);
                        setIsChoosingProgressPractice(false);
                      }}
                    />
                  ),
                },
              }] : []}
            />
          </ScreenContextRow>
        </ScreenHeaderContextGroup>

        {!ready ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.helperText, { color: colors.mutedForeground }]}>Loading practices…</Text>
          </View>
        ) : !activeTeamId ? (
          <EmptyStateCard
            icon="users"
            title="Choose a team"
            message="Select a club, team, and season before recording practice."
            actionLabel="Open Teams"
            onAction={() => router.push('/team')}
            testID="practice-no-team"
          />
        ) : (
          <View style={[styles.practiceWorkspace, wideLayout && styles.practiceWorkspaceWide]} testID="practice-workspace">
            {wideLayout ? (
              <ProgressiveControlPane
                expanded={activePracticeMenu !== null}
                style={[styles.viewMenuRail, styles.viewMenuRailWide]}
                testID="practice-view-rail"
              >
                <ProgressiveMenuRail
                  items={PRACTICE_VIEWS.map((option) => ({
                    ...option,
                    testID: `practice-view-${option.id}`,
                  }))}
                  activeId={activePracticeMenu}
                  onSelect={(id) => {
                    if (!id) {
                      setActivePracticeMenu(null);
                      setIsChoosingProgressPractice(false);
                      return;
                    }
                    const nextView = id as PracticeView;
                    setActivePracticeMenu(nextView);
                    setView(nextView);
                    if (nextView !== 'drills') setSelectedDrillId(null);
                    setOpenProgressFilter(null);
                    setIsChoosingProgressPractice(false);
                  }}
                  panel={activePracticeMenu === 'sessions'
                    ? renderPracticeSessionOptions()
                    : activePracticeMenu === 'drills'
                      ? renderDrillPracticeOptions()
                      : activePracticeMenu === 'day'
                        ? renderPracticeSessionOptions(false)
                    : activePracticeMenu === 'progress'
                      ? (
                        <View style={styles.progressOptionsPanel} testID="practice-progress-options">
                          {renderProgressFilters()}
                          {renderProgressHistoryOptions()}
                        </View>
                      )
                      : null}
                  testID="practice-view-controls"
                  panelTestID="practice-view-options"
                />
              </ProgressiveControlPane>
            ) : (
              <View style={styles.viewMenuRail} testID="practice-view-rail">
                <TopMenuRow testID="practice-view-controls">
                  {PRACTICE_VIEWS.map((option) => {
                    const expanded = view === option.id;
                    const palette = submenuTogglePalette(colors, expanded);
                    return (
                      <TopMenuButton
                        key={option.id}
                        label={option.label}
                        accessibilityLabel={option.accessibilityLabel}
                        icon={option.icon}
                        style={styles.practiceFocusButton}
                        expanded={expanded}
                        palette={palette}
                        controls="practice-view-content"
                        onPress={() => {
                          setView((current) => current === option.id ? null : option.id);
                          setOpenProgressFilter(null);
                          setIsChoosingProgressPractice(false);
                        }}
                        testID={`practice-view-${option.id}`}
                        titleGroupTestID={`practice-view-label-group-${option.id}`}
                        iconTestID={`practice-view-icon-${option.id}`}
                        labelTestID={`practice-view-label-${option.id}`}
                      />
                    );
                  })}
                </TopMenuRow>
              </View>
            )}
            <View
              nativeID="practice-view-content"
              style={[styles.practiceViewContent, wideLayout && styles.practiceViewContentWide]}
              testID="practice-view-content"
            >
            {view === 'sessions' || view === null ? (
              <PracticeOverview
                sessions={filteredPracticeSessions}
                selectedSession={wideLayout && activePracticeMenu === 'sessions' ? focusedPractice : selectedPractice}
                dateFormat={dateFormat}
                wideLayout={wideLayout && activePracticeMenu !== 'sessions'}
                compact={!wideLayout && view !== null}
                onOpenSession={(sessionId) => {
                  setIsNewSession(false);
                  setEditingSessionId(sessionId);
                }}
                onQuickLog={setQuickLogSessionId}
                onAddPractice={openNewSession}
                onViewProgress={() => {
                  setView('progress');
                  if (wideLayout) setActivePracticeMenu('progress');
                  setOpenProgressFilter(null);
                }}
              />
            ) : null}

            {view === 'sessions' && practicePlanSession ? (
              <View
                style={[styles.planReadinessCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                testID="practice-plan-readiness"
              >
                <View style={styles.overviewCardHeading}>
                  <View style={styles.overviewSkillCopy}>
                    <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Practice setup</Text>
                    <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                      {practicePlanSession.title.trim() || 'Practice'}
                    </Text>
                  </View>
                  <Text style={[styles.helperText, { color: colors.primary, fontWeight: TEXT_WEIGHT.bold }]}>
                    {[practicePlanSession.date, practicePlanSession.attendance.length, practicePlanSession.drills.length]
                      .filter(Boolean).length}/3 ready
                  </Text>
                </View>
                <View style={styles.planReadinessItems}>
                  {[
                    { label: 'Scheduled', complete: Boolean(practicePlanSession.date) },
                    { label: 'Players on roster', complete: practicePlanSession.attendance.length > 0 },
                    { label: 'Drills planned', complete: practicePlanSession.drills.length > 0 },
                  ].map((item) => (
                    <View key={item.label} style={styles.planReadinessItem}>
                      <Feather
                        name={item.complete ? 'check-circle' : 'circle'}
                        size={15}
                        color={item.complete ? colors.primary : colors.mutedForeground}
                      />
                      <Text style={[styles.overviewMeta, { color: item.complete ? colors.foreground : colors.mutedForeground }]}>
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openPracticeEditor(practicePlanSession.id)}
                  style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="practice-plan-edit"
                >
                  <Feather name="edit-2" size={14} color={colors.primary} />
                  <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Edit practice setup</Text>
                </Pressable>
              </View>
            ) : null}

            {view === 'sessions' && !wideLayout ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setScheduleVisible(true)}
                style={[styles.scheduleAction, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="practice-open-schedule"
              >
                <Feather name="repeat" size={16} color={colors.primary} />
                <Text style={[styles.scheduleActionText, { color: colors.foreground }]}>Schedule repeating practices</Text>
              </Pressable>
            ) : null}

            {view === 'sessions' && !wideLayout ? (
              practiceSessions.length ? (
                <View style={[styles.sessionGrid, wideLayout && styles.sessionGridWide]} testID="practice-session-list">
                  {filteredPracticeSessions.map((session) => (
                    <View
                      key={session.id}
                      style={[
                        compactCardStyle(styles.sessionCard),
                        { backgroundColor: colors.card, borderColor: colors.border, width: '100%' },
                      ]}
                      testID={`practice-session-card-${session.id}`}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit practice ${formatIsoDate(session.date, dateFormat)}`}
                        onPress={() => {
                          setIsNewSession(false);
                          setEditingSessionId(session.id);
                        }}
                        style={styles.sessionCardMain}
                        testID={`practice-session-${session.id}`}
                      >
                      <View style={styles.sessionTopLine}>
                        <View style={styles.sessionTitleGroup}>
                          <Text style={[styles.sessionDate, { color: colors.primary }]}>
                            {formatIsoDate(session.date, dateFormat)}
                            {session.time ? ` · ${formatPracticeTime(session.time)}` : ''}
                          </Text>
                          <Text numberOfLines={1} style={[styles.sessionTitle, { color: colors.foreground }]}>
                            {session.title.trim() || 'Practice'}
                          </Text>
                        </View>
                        <Feather name="chevron-right" size={19} color={colors.mutedForeground} />
                      </View>
                      <Text style={[styles.sessionSummary, { color: colors.mutedForeground }]}>
                        {attendanceSummary(session)}
                      </Text>
                      <View style={styles.sessionMetadata}>
                        {session.drills.length ? (
                          <Text style={[styles.metadataChip, { backgroundColor: colors.secondary, color: colors.foreground }]}>
                            {session.drills.length} {session.drills.length === 1 ? 'drill' : 'drills'}
                          </Text>
                        ) : null}
                        {session.observations.length ? (
                          <Text style={[styles.metadataChip, { backgroundColor: colors.secondary, color: colors.foreground }]}>
                            {session.observations.length} log {session.observations.length === 1 ? 'entry' : 'entries'}
                          </Text>
                        ) : null}
                        {!session.drills.length && !session.observations.length ? (
                          <Text style={[styles.attendanceOnly, { color: colors.mutedForeground }]}>Attendance only</Text>
                        ) : null}
                      </View>
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Quick log for ${session.title.trim() || 'Practice'}`}
                      onPress={() => setQuickLogSessionId(session.id)}
                      style={[styles.sessionQuickLogButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                      testID={`practice-session-quick-log-${session.id}`}
                    >
                      <Feather name="plus" size={15} color={colors.primary} />
                      <Text style={[styles.sessionQuickLogText, { color: colors.foreground }]}>Quick log</Text>
                    </Pressable>
                    </View>
                  ))}
                </View>
              ) : (
                <EmptyStateCard
                  icon="calendar"
                  title="No practices yet"
                  message="Start with attendance. Add drills and skill tracking only when you need them."
                  actionLabel="Add practice"
                  onAction={openNewSession}
                  actionTestID="practice-empty-add"
                  testID="practice-empty"
                />
              )
            ) : view === 'drills' ? (
              <View style={styles.practiceAreaPage} testID="practice-drills">
                <View style={styles.practiceAreaHeading}>
                  <View style={styles.overviewSkillCopy}>
                    <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>Drill setup</Text>
                    <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                      Set the order, target skills, and notes for this practice’s drills.
                    </Text>
                  </View>
                  {selectedPractice ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Choose another practice for drill setup"
                      onPress={() => setPracticeSelectorOpen(true)}
                      style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                      testID="practice-drill-change-session"
                    >
                      <Feather name="repeat" size={14} color={colors.primary} />
                      <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Change practice</Text>
                    </Pressable>
                  ) : null}
                </View>
                {!selectedPractice ? (
                  <EmptyStateCard
                    icon="target"
                    title={practiceSessions.length ? 'Choose a practice' : 'Add a practice first'}
                    message={practiceSessions.length
                      ? 'Select the session whose drills you want to prepare.'
                      : 'Create a practice session before adding its drill plan.'}
                    actionLabel={practiceSessions.length ? 'Choose practice' : 'Add practice'}
                    onAction={() => practiceSessions.length ? setPracticeSelectorOpen(true) : openNewSession()}
                    actionTestID="practice-drill-choose-session"
                    testID="practice-drill-empty"
                    variant="embedded"
                  />
                ) : (
                  <>
                    <View style={[styles.drillPracticeSummary, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Text style={[styles.overviewDate, { color: colors.primary }]}>
                        {formatIsoDate(selectedPractice.date, dateFormat)}
                        {selectedPractice.time ? ` · ${formatPracticeTime(selectedPractice.time)}` : ''}
                      </Text>
                      <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>
                        {selectedPractice.title.trim() || 'Practice'}
                      </Text>
                      <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                        {selectedPractice.drills.length} {selectedPractice.drills.length === 1 ? 'planned drill' : 'planned drills'}
                      </Text>
                    </View>
                    {selectedPractice.drills.length ? (
                      <View style={styles.drillSetupList}>
                        {selectedPractice.drills.map((drill, index) => {
                          const selected = (selectedDrillId ?? selectedPractice.drills[0]?.id) === drill.id;
                          return (
                            <Pressable
                              key={drill.id}
                              accessibilityRole="button"
                              accessibilityLabel={`Select drill ${index + 1}: ${drill.name}`}
                              accessibilityState={{ selected }}
                              aria-pressed={selected}
                              onPress={() => setSelectedDrillId(drill.id)}
                              style={[
                                styles.drillSetupOption,
                                {
                                  backgroundColor: selected ? colors.secondary : colors.card,
                                  borderColor: selected ? colors.primary : colors.border,
                                },
                              ]}
                              testID={`practice-drill-summary-${drill.id}`}
                            >
                              <View style={[styles.drillOrderNumber, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                <Text style={[styles.overviewActionText, { color: colors.primary }]}>{index + 1}</Text>
                              </View>
                              <View style={styles.overviewSkillCopy}>
                                <Text style={[styles.sessionTitle, { color: colors.foreground }]}>{drill.name}</Text>
                                <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                                  {drill.skillKeys.length
                                    ? drill.skillKeys.map(skillLabelForPractice).join(' · ')
                                    : 'No target skills'}
                                </Text>
                                {selected && drill.notes ? (
                                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{drill.notes}</Text>
                                ) : null}
                              </View>
                              {selected ? <Feather name="check-circle" size={17} color={colors.primary} /> : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : (
                      <EmptyStateCard
                        icon="target"
                        title="No drills planned"
                        message="Add activities and target skills to make this session ready."
                        variant="embedded"
                        testID="practice-drill-empty-plan"
                      />
                    )}
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => openPracticeEditor(selectedPractice.id)}
                      style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                      testID="practice-drill-edit"
                    >
                      <Feather name="edit-2" size={15} color={colors.primary} />
                      <Text style={[styles.overviewActionText, { color: colors.foreground }]}>
                        {selectedPractice.drills.length ? 'Edit drill plan' : 'Add drills'}
                      </Text>
                    </Pressable>
                  </>
                )}
              </View>
            ) : view === 'day' ? (
              <View style={styles.practiceAreaPage} testID="practice-day-view">
                <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>Practice day</Text>
                {!practiceDaySession ? (
                  <EmptyStateCard
                    icon="play-circle"
                    title="Choose a practice day"
                    message="Select today’s session to see its drills and record player moments."
                    actionLabel="Choose practice"
                    onAction={() => setPracticeSelectorOpen(true)}
                    actionTestID="practice-day-choose-session"
                    testID="practice-day-empty"
                    variant="embedded"
                  />
                ) : (
                  <>
                    <View style={[styles.practiceDaySummary, { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Text style={[styles.overviewDate, { color: colors.primary }]}>
                        {formatIsoDate(practiceDaySession.date, dateFormat)}
                        {practiceDaySession.time ? ` · ${formatPracticeTime(practiceDaySession.time)}` : ''}
                      </Text>
                      <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>
                        {practiceDaySession.title.trim() || 'Practice'}
                      </Text>
                      <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                        {attendanceSummary(practiceDaySession)}
                      </Text>
                      <View style={styles.sessionMetadata}>
                        <Text style={[styles.metadataChip, { backgroundColor: colors.secondary, color: colors.foreground }]}>
                          {practiceDaySession.drills.length} {practiceDaySession.drills.length === 1 ? 'drill' : 'drills'}
                        </Text>
                        <Text style={[styles.metadataChip, { backgroundColor: colors.secondary, color: colors.foreground }]}>
                          {practiceDaySession.observations.length} {practiceDaySession.observations.length === 1 ? 'log entry' : 'log entries'}
                        </Text>
                      </View>
                      <View style={styles.practiceDayActions}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setQuickLogSessionId(practiceDaySession.id)}
                          style={[styles.practiceDayPrimaryAction, { backgroundColor: colors.primary }]}
                          testID="practice-day-quick-log"
                        >
                          <Feather name="plus" size={16} color={colors.background} />
                          <Text style={[styles.practiceDayPrimaryText, { color: colors.background }]}>Quick log</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => openPracticeEditor(practiceDaySession.id)}
                          style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                          testID="practice-day-edit-session"
                        >
                          <Feather name="edit-2" size={14} color={colors.primary} />
                          <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Edit setup</Text>
                        </Pressable>
                      </View>
                    </View>

                    <View style={styles.practiceDaySection}>
                      <View style={styles.overviewCardHeading}>
                        <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Drill order</Text>
                        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                          {practiceDaySession.drills.length}
                        </Text>
                      </View>
                      {practiceDaySession.drills.length ? practiceDaySession.drills.map((drill, index) => (
                        <View
                          key={drill.id}
                          style={[styles.practiceDayListItem, { backgroundColor: colors.card, borderColor: colors.border }]}
                        >
                          <View style={[styles.drillOrderNumber, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                            <Text style={[styles.overviewActionText, { color: colors.primary }]}>{index + 1}</Text>
                          </View>
                          <View style={styles.overviewSkillCopy}>
                            <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>{drill.name}</Text>
                            <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                              {drill.skillKeys.length
                                ? drill.skillKeys.map(skillLabelForPractice).join(' · ')
                                : 'No target skills'}
                            </Text>
                          </View>
                        </View>
                      )) : (
                        <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                          No drills planned. Add them from the Drills area.
                        </Text>
                      )}
                    </View>

                    <View style={styles.practiceDaySection}>
                      <View style={styles.overviewCardHeading}>
                        <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Player moments</Text>
                        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                          {practiceDaySession.observations.length}
                        </Text>
                      </View>
                      {practiceDaySession.observations.length ? (
                        [...practiceDaySession.observations]
                          .sort((first, second) => second.recordedAt.localeCompare(first.recordedAt))
                          .map((entry) => {
                            const drillName = practiceDaySession.drills.find((drill) => drill.id === entry.drillId)?.name;
                            return (
                              <View
                                key={entry.id}
                                style={[styles.practiceDayListItem, { backgroundColor: colors.card, borderColor: colors.border }]}
                                testID={`practice-day-log-${entry.id}`}
                              >
                                <View style={styles.practiceDayLogIcon}>
                                  <Feather
                                    name={entry.skillKey ? 'trending-up' : 'message-circle'}
                                    size={16}
                                    color={colors.primary}
                                  />
                                </View>
                                <View style={styles.overviewSkillCopy}>
                                  <View style={styles.practiceDayLogHeading}>
                                    <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>{entry.playerName}</Text>
                                    <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                                      {formatRecordedTime(entry.recordedAt)}
                                    </Text>
                                  </View>
                                  <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                                    {entry.skillKey ? skillLabelForPractice(entry.skillKey) : 'Practice note'}
                                    {entry.rating !== null ? ` · ${entry.rating}/5` : ''}
                                    {drillName ? ` · ${drillName}` : ''}
                                  </Text>
                                  {entry.notes ? (
                                    <Text style={[styles.overviewMeta, { color: colors.foreground }]}>{entry.notes}</Text>
                                  ) : null}
                                </View>
                              </View>
                            );
                          })
                      ) : (
                        <EmptyStateCard
                          icon="message-circle"
                          title="No moments logged yet"
                          message="Add quick notes while practice is happening so the details are easy to review later."
                          actionLabel="Quick log"
                          onAction={() => setQuickLogSessionId(practiceDaySession.id)}
                          actionTestID="practice-day-empty-log"
                          variant="embedded"
                        />
                      )}
                    </View>
                  </>
                )}
              </View>
            ) : view === 'progress' && wideLayout ? (
              <View style={styles.progressDetailColumn} testID="practice-progress">
                <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>Player growth</Text>
                {selectedHistoryEntry && effectiveSkillKey ? (
                  <View
                    style={[
                      styles.progressDetailCard,
                      { backgroundColor: colors.card, borderColor: colors.border },
                    ]}
                    testID="practice-progress-detail"
                  >
                    <View style={styles.progressDetailHeading}>
                      <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Selected skill check</Text>
                      <Text style={[styles.historyTitle, { color: colors.foreground }]}>
                        {skillLabelForPractice(effectiveSkillKey)}
                      </Text>
                      <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                        {formatIsoDate(selectedHistoryEntry.date, dateFormat)}
                        {selectedHistoryEntry.recordedAt
                          ? ` · ${formatRecordedTime(selectedHistoryEntry.recordedAt)}`
                          : ''}
                        {selectedHistoryPractice?.title.trim()
                          ? ` · ${selectedHistoryPractice.title.trim()}`
                          : ''}
                      </Text>
                    </View>
                    <View style={styles.progressDetailFacts}>
                      <View style={styles.progressDetailFact}>
                        <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Player</Text>
                        <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>
                          {selectedPlayer?.name ?? 'Player'}
                        </Text>
                      </View>
                      <View style={styles.progressDetailFact}>
                        <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Rating</Text>
                        <Text style={[styles.historyRatingValue, { color: colors.primary }]}>
                          {selectedHistoryEntry.rating ?? '—'}
                        </Text>
                        <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                          {PRACTICE_SKILL_RATINGS.find((option) => option.value === selectedHistoryEntry.rating)?.label ?? 'Not rated'}
                        </Text>
                      </View>
                    </View>
                    {selectedHistoryEntry.drillName ? (
                      <View style={styles.progressDetailSection}>
                        <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Drill</Text>
                        <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>
                          {selectedHistoryEntry.drillName}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.progressDetailSection}>
                      <Text style={[styles.overviewCardLabel, { color: colors.mutedForeground }]}>Coach notes</Text>
                      <Text style={[styles.overviewMeta, { color: colors.foreground }]}>
                        {selectedHistoryEntry.notes || 'No note was recorded for this check-in.'}
                      </Text>
                    </View>
                    {selectedHistoryPractice ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Open practice ${selectedHistoryPractice.title.trim() || formatIsoDate(selectedHistoryPractice.date, dateFormat)}`}
                        onPress={() => {
                          setIsNewSession(false);
                          setEditingSessionId(selectedHistoryPractice.id);
                        }}
                        style={[
                          styles.overviewActionButton,
                          { backgroundColor: colors.secondary, borderColor: colors.border },
                        ]}
                        testID="practice-history-open-session"
                      >
                        <Feather name="edit-2" size={15} color={colors.primary} />
                        <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Open practice</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : (
                  <EmptyStateCard
                    icon="trending-up"
                    title={selectedPractice ? 'No skill history for this practice' : 'No skill history yet'}
                    message={selectedPractice
                      ? 'Choose All practices or another session to see more progress checks.'
                      : 'Add a drill with target skills, then record optional progress checks for players.'}
                    variant="embedded"
                    testID="practice-progress-detail-empty"
                  />
                )}
                {renderRatingSuggestion()}
              </View>
            ) : view === 'progress' && skillChoices.length && playerChoices.length ? (
              <View style={[styles.progressLayout, wideLayout && styles.progressLayoutWide]} testID="practice-progress">
                <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>Player growth</Text>
                {!wideLayout ? renderProgressFilters() : null}
                <View style={[styles.historyColumn, wideLayout && styles.historyColumnWide]}>
                  {!wideLayout ? renderRecordProgressAction() : null}
                  {renderRatingSuggestion()}
                  <View style={[compactCardStyle(styles.historyHeader), { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.historyTitle, { color: colors.foreground }]}>
                      {selectedPlayer?.name ?? 'Player'} · {effectiveSkillKey ? skillLabelForPractice(effectiveSkillKey) : 'Skill'}
                    </Text>
                    <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
                      {skillHistory.length} {skillHistory.length === 1 ? 'check-in' : 'check-ins'}
                    </Text>
                  </View>
                  {skillHistory.length ? (
                    <View style={styles.historyList}>
                      {skillHistory.map((entry, index) => {
                        const older = skillHistory[index + 1];
                        const delta = entry.rating !== null && older?.rating !== null && older?.rating !== undefined
                          ? entry.rating - older.rating
                          : null;
                        const ratingLabel = PRACTICE_SKILL_RATINGS.find((option) => option.value === entry.rating)?.label;
                        return (
                          <View
                            key={`${entry.sessionId}-${index}`}
                            style={[compactCardStyle(styles.historyEntry), { backgroundColor: colors.card, borderColor: colors.border }]}
                          >
                            <View style={styles.historyEntryTop}>
                              <View style={styles.historyEntryCopy}>
                                <Text style={[styles.historyDate, { color: colors.foreground }]}>
                                  {formatIsoDate(entry.date, dateFormat)}
                                </Text>
                                {entry.drillName ? (
                                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{entry.drillName}</Text>
                                ) : null}
                              </View>
                              <View style={styles.historyRating}>
                                <Text style={[styles.historyRatingValue, { color: colors.primary }]}>{entry.rating ?? '—'}</Text>
                                {ratingLabel ? <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{ratingLabel}</Text> : null}
                              </View>
                              {delta !== null ? (
                                <Text style={[styles.deltaText, { color: delta > 0 ? colors.primary : delta < 0 ? colors.destructive : colors.mutedForeground }]}>
                                  {delta > 0 ? `+${delta}` : delta === 0 ? '—' : delta}
                                </Text>
                              ) : null}
                            </View>
                            {entry.notes ? <Text style={[styles.historyNote, { color: colors.mutedForeground }]}>{entry.notes}</Text> : null}
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    <EmptyStateCard
                      icon="trending-up"
                      title="No progress checks yet"
                      message="Add a drill with this skill and record a player check-in to start a history."
                      variant="embedded"
                      testID="practice-progress-empty"
                    />
                  )}
                </View>
              </View>
            ) : view === 'progress' ? (
              <View style={styles.progressEmptyGroup} testID="practice-progress-empty">
                <Text style={[styles.overviewSessionTitle, { color: colors.foreground }]}>Player growth</Text>
                {renderRecordProgressAction()}
                <EmptyStateCard
                  icon="trending-up"
                  title={selectedPractice ? 'No skill history for this practice' : 'No skill history yet'}
                  message={selectedPractice
                    ? 'Choose All practices or another session to see more progress checks.'
                    : 'Choose Record check-in to start tracking a player’s skill.'}
                  variant="embedded"
                  testID="practice-progress-empty-state"
                />
              </View>
            ) : null}
            </View>
          </View>
        )}
      </ScrollView>

      {editingSession ? (
        <PracticeSessionEditor
          key={editingSession.id}
          visible
          session={editingSession}
          players={players}
          dateFormat={dateFormat}
          isNew={isNewSession}
          onCancel={closeEditor}
          onSave={saveEditor}
          onDelete={!isNewSession ? confirmDeleteSession : undefined}
        />
      ) : null}
      {quickLogSession ? (
        <PracticeQuickLog
          key={quickLogSession.id}
          session={quickLogSession}
          dateFormat={dateFormat}
          onClose={() => setQuickLogSessionId(null)}
          onSave={(observation) => {
            const currentSession = practiceSessions.find((session) => session.id === quickLogSession.id);
            if (!currentSession) return;
            updatePracticeSession(currentSession.id, {
              observations: [...currentSession.observations, observation],
            });
          }}
        />
      ) : null}
      <RecurringPracticeSchedule
        visible={scheduleVisible}
        dateFormat={dateFormat}
        onCancel={() => setScheduleVisible(false)}
        onCreate={saveRecurringPractices}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  loading: { minHeight: 160, alignItems: 'center', justifyContent: 'center', gap: 9 },
  helperText: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  practiceSelector: { width: '100%' },
  practiceSelectorWide: { width: '29%', minWidth: 220, maxWidth: 320 },
  practiceSelectorButton: { minHeight: 54, borderWidth: 1, borderRadius: 14, paddingVertical: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  selectorCopy: { flex: 1, minWidth: 0 },
  practiceSelectorTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  practiceSelectorSummary: { fontSize: TEXT_SIZE.caption, lineHeight: 14, marginTop: 2 },
  practiceSelectorOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, backgroundColor: MODAL_SCRIM_COLOR },
  practiceSelectorSheet: { width: '100%', maxWidth: 480, maxHeight: '90%', borderWidth: 1, borderRadius: 22, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 12, gap: 8 },
  practiceSelectorHeader: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  practiceSelectorHeading: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  practiceSelectorClose: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  practiceSelectorOptions: { flexGrow: 0, maxHeight: 400, marginTop: 4 },
  practiceSelectorOptionsContent: { gap: 8 },
  practiceSelectorOption: { minHeight: 56, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 8 },
  practiceSelectorOptionTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  practiceOverview: { width: '100%', gap: 10 },
  overviewHeading: { fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.bold },
  overviewEmptyGroup: { gap: 8 },
  overviewGrid: { gap: 10 },
  overviewGridWide: { flexDirection: 'row', alignItems: 'stretch' },
  overviewCompactCard: { width: '100%', borderWidth: 1, borderRadius: 12, padding: 9, gap: 8 },
  overviewCompactTap: { width: '100%', alignSelf: 'stretch', gap: 5 },
  overviewCompactGrid: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  overviewCompactGridWide: { justifyContent: 'space-between' },
  overviewCompactPractice: { flex: 1, minWidth: 0, minHeight: 58, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6, justifyContent: 'center', gap: 2 },
  overviewCompactLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  overviewCompactDate: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  overviewCompactTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  overviewCompactCheck: { minHeight: 34, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 7 },
  overviewCompactCheckText: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  overviewPracticeCard: { width: '100%', minWidth: 0, borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 6 },
  overviewPracticeCardWide: { flex: 1 },
  overviewCardHeading: { minHeight: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  overviewCardLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  overviewDate: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  overviewSessionTitle: { fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.bold },
  overviewMeta: { fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  overviewActionButton: { minHeight: 36, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  overviewActionText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  overviewSkillCard: { width: '100%', borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 8 },
  planReadinessCard: { width: '100%', borderWidth: 1, borderRadius: 13, padding: CARD_SPACING.compact.padding, gap: 9 },
  planReadinessItems: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  planReadinessItem: { minHeight: 26, flexDirection: 'row', alignItems: 'center', gap: 5 },
  overviewSkillHeadingCopy: { flex: 1, minWidth: 0, gap: 1 },
  overviewCheckRow: { minHeight: 46, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  overviewSkillCopy: { flex: 1, minWidth: 0, gap: 1 },
  overviewSkillName: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  overviewCheckRating: { minWidth: 24, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy, textAlign: 'center' },
  overviewDelta: { minWidth: 26, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, textAlign: 'right' },
  practiceWorkspace: { width: '100%', gap: SCREEN_STACK_GAP },
  practiceWorkspaceWide: { flexDirection: 'row', alignItems: 'stretch' },
  viewMenuRail: { width: '100%' },
  practiceFocusButton: { paddingHorizontal: 5 },
  viewMenuRailWide: { minWidth: 0, maxWidth: 420, flexShrink: 0, gap: 8 },
  viewMenuRowWide: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'stretch', gap: 4 },
  practiceViewContent: { width: '100%', minWidth: 0, gap: SCREEN_STACK_GAP },
  practiceViewContentWide: { flex: 1 },
  scheduleAction: { minHeight: 40, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 7 },
  scheduleActionWide: { alignSelf: 'stretch', justifyContent: 'center' },
  scheduleActionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  sessionMenuGroup: { gap: 9 },
  sessionMenuHeading: { minHeight: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sessionMenuList: { gap: 7 },
  sessionMenuOptionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 7 },
  sessionMenuOption: { flex: 1, minWidth: 0, minHeight: 66, position: 'relative', borderWidth: 1, borderRadius: 11, paddingVertical: 8, paddingLeft: 9, paddingRight: 30, gap: 3 },
  sessionMenuIndicator: { position: 'absolute', top: 10, right: 9 },
  sessionGrid: { gap: 10 },
  sessionGridWide: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
  sessionCard: { minHeight: 104, borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 8 },
  sessionCardMain: { width: '100%', padding: 0, gap: 8 },
  sessionQuickLogButton: { minHeight: 40, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  sessionQuickLogText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  sessionTopLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sessionTitleGroup: { flex: 1, minWidth: 0, gap: 2 },
  sessionDate: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  sessionTitle: { fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.bold },
  sessionSummary: { fontSize: TEXT_SIZE.small },
  sessionMetadata: { minHeight: 22, flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  metadataChip: { overflow: 'hidden', borderRadius: 8, paddingHorizontal: 7, paddingVertical: 3, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  attendanceOnly: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  progressLayout: { gap: 10 },
  progressLayoutWide: { flexDirection: 'row', alignItems: 'flex-start' },
  progressOptionsPanel: { gap: 8 },
  filterCard: { gap: 8 },
  filterCardWide: { width: '100%', minWidth: 0, maxWidth: 390 },
  filterDropdownGroup: { gap: 5 },
  filterDropdownButton: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  filterDropdownCopy: { flex: 1, minWidth: 0, gap: 1 },
  filterDropdownTitle: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  filterDropdownValue: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  filterOptionList: { maxHeight: 260, borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  filterOptionListContent: { padding: 5, gap: 4 },
  filterOption: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, borderWidth: 1, borderRadius: 8, paddingHorizontal: 9, paddingVertical: 6 },
  filterOptionText: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  historyColumn: { gap: 8 },
  historyColumnWide: { flex: 1, minWidth: 0 },
  historyHeader: { borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 3 },
  historyTitle: { fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.bold },
  historyList: { gap: 8 },
  historyEntry: { borderWidth: 1, borderRadius: 13, padding: CARD_SPACING.compact.padding, gap: 7 },
  historyEntryTop: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  historyEntryCopy: { flex: 1, minWidth: 0, gap: 2 },
  historyDate: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  historyRating: { minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  historyRatingValue: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  progressHistoryMenu: { gap: 7 },
  practiceAreaPage: { width: '100%', gap: 12 },
  practiceAreaHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  drillPracticeOptions: { gap: 8 },
  drillPracticeOption: { minHeight: 70, borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  drillPracticeSummary: { borderWidth: 1, borderRadius: 13, padding: CARD_SPACING.compact.padding, gap: 4 },
  drillSetupList: { gap: 8 },
  drillSetupOption: { minHeight: 60, borderWidth: 1, borderRadius: 12, padding: CARD_SPACING.compact.padding, flexDirection: 'row', alignItems: 'center', gap: 9 },
  drillOrderNumber: { width: 32, height: 32, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  practiceDaySummary: { borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 8 },
  practiceDayActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 2 },
  practiceDayPrimaryAction: { minHeight: 44, borderRadius: 10, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  practiceDayPrimaryText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  practiceDaySection: { gap: 8 },
  practiceDayListItem: { minHeight: 54, borderWidth: 1, borderRadius: 12, padding: CARD_SPACING.compact.padding, flexDirection: 'row', alignItems: 'center', gap: 9 },
  practiceDayLogIcon: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  practiceDayLogHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  recordProgressGroup: { gap: 7 },
  recordProgressButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7 },
  recordProgressCopy: { flex: 1, minWidth: 0, gap: 1 },
  recordProgressTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  recordPracticePicker: { borderWidth: 1, borderRadius: 10, padding: 7, gap: 6 },
  recordPracticePickerTitle: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, paddingHorizontal: 3 },
  recordPracticeScroll: { maxHeight: 220 },
  recordPracticeList: { gap: 5 },
  recordPracticeOption: { minHeight: 49, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 6 },
  recordPracticeOptionTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  recordPracticeEmpty: { gap: 8 },
  recordPracticeAdd: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8 },
  progressEmptyGroup: { gap: 10 },
  progressHistoryOption: { minHeight: 70, borderWidth: 1, borderRadius: 11, padding: 8, gap: 3 },
  progressHistoryOptionFooter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressHistoryOptionCopy: { flex: 1, minWidth: 0 },
  progressHistoryRating: { fontSize: TEXT_SIZE.body, minWidth: 20, textAlign: 'right' },
  progressDetailColumn: { flex: 1, minWidth: 0, gap: 8 },
  progressDetailCard: { width: '100%', borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 12 },
  progressDetailHeading: { gap: 3 },
  progressDetailFacts: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  progressDetailFact: { flex: 1, minWidth: 0, gap: 3 },
  progressDetailSection: { gap: 4 },
  deltaText: { minWidth: 28, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, textAlign: 'right' },
  historyNote: { fontSize: TEXT_SIZE.body, lineHeight: 20 },
});
