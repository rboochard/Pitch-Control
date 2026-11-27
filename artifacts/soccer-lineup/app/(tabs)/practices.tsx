import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { PracticeSessionEditor } from '@/components/PracticeSessionEditor';
import { PracticeCalendar } from '@/components/PracticeCalendar';
import { RecurringPracticeSchedule } from '@/components/RecurringPracticeSchedule';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { TOP_MENU_CONTROL_MIN_HEIGHT, TOP_MENU_CONTROL_RADIUS, TopMenuRow } from '@/components/TopMenuRow';
import {
  SCREEN_STACK_GAP,
  ScreenContextRow,
  ScreenHeader,
  ScreenHeaderActionButton,
  ScreenHeaderContextGroup,
  screenHeaderTopPadding,
} from '@/components/ScreenHeader';
import { MAX_SCREEN_CONTENT_WIDTH, isWideWorkspace } from '@/constants/responsive';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import {
  PRACTICE_SKILL_RATINGS,
  getPracticeSkillHistory,
  skillLabelForPractice,
  type PracticeSession,
} from '@/data/practices';
import type { AttributeKey } from '@/data/squad';
import { formatIsoDate } from '@/data/dateFormat';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad } from '@/store/SquadContext';

type PracticeView = 'sessions' | 'calendar' | 'progress';
type ProgressFilter = 'player' | 'skill';

const PRACTICE_VIEWS: { id: PracticeView; label: string; icon: React.ComponentProps<typeof Feather>['name'] }[] = [
  { id: 'sessions', label: 'Sessions', icon: 'clipboard' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'progress', label: 'Progress', icon: 'trending-up' },
];

function formatPracticeTime(time: string | null): string {
  if (!time) return '';
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString(undefined, {
    hour: 'numeric',
    minute: '2-digit',
  });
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

export default function PracticesScreen() {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wideLayout = isWideWorkspace(width, height);
  const topInset = screenHeaderTopPadding(insets.top);
  const {
    ready,
    activeTeamId,
    players,
    matches,
    practiceSessions,
    dateFormat,
    createPracticeSession,
    createPracticeSessions,
    updatePracticeSession,
    deletePracticeSession,
    selectMatch,
  } = useSquad();
  const [view, setView] = useState<PracticeView>('sessions');
  const [viewMenuOpen, setViewMenuOpen] = useState(false);
  const [openProgressFilter, setOpenProgressFilter] = useState<ProgressFilter | null>(null);
  const [scheduleVisible, setScheduleVisible] = useState(false);
  const [editingSessionId, setEditingSessionId] = useState<string | null>(null);
  const [isNewSession, setIsNewSession] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState('');
  const [selectedSkillKey, setSelectedSkillKey] = useState<AttributeKey | null>(null);
  const editingSession = practiceSessions.find((session) => session.id === editingSessionId) ?? null;
  const skillChoices = useMemo(
    () => [...new Set(practiceSessions.flatMap((session) => [
      ...session.drills.flatMap((drill) => drill.skillKeys),
      ...session.observations.map((observation) => observation.skillKey),
    ]))],
    [practiceSessions],
  );
  const playerChoices = useMemo(() => {
    const choices = new Map<string, { id: string; name: string; jerseyNumber: string }>();
    players.forEach((player) => choices.set(player.id, {
      id: player.id,
      name: player.nickname.trim() || [player.firstName, player.lastName].filter(Boolean).join(' ').trim() || 'Player',
      jerseyNumber: player.jerseyNumber,
    }));
    practiceSessions.forEach((session) => {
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
  }, [players, practiceSessions]);
  const effectivePlayerId = playerChoices.some((player) => player.id === selectedPlayerId)
    ? selectedPlayerId
    : playerChoices[0]?.id ?? '';
  const effectiveSkillKey = selectedSkillKey && skillChoices.includes(selectedSkillKey)
    ? selectedSkillKey
    : skillChoices[0] ?? null;
  const skillHistory = effectivePlayerId && effectiveSkillKey
    ? getPracticeSkillHistory(practiceSessions, effectivePlayerId, effectiveSkillKey)
    : [];
  const selectedPlayer = playerChoices.find((player) => player.id === effectivePlayerId);
  const activeView = PRACTICE_VIEWS.find((option) => option.id === view) ?? PRACTICE_VIEWS[0];
  const viewMenuPalette = submenuTogglePalette(colors, viewMenuOpen);
  const tabBarPadding = 110 + insets.bottom;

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
  };
  const saveRecurringPractices = (dates: string[], time: string | null) => {
    const existingSlots = new Set(practiceSessions.map((session) => `${session.date}|${session.time ?? ''}`));
    const datesToCreate = [...new Set(dates)].filter((date) => !existingSlots.has(`${date}|${time ?? ''}`));
    const created = createPracticeSessions(datesToCreate, time);
    const skipped = dates.length - created.length;
    setScheduleVisible(false);
    if (created.length) setView('sessions');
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
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this practice? This cannot be undone.')) remove();
      return;
    }
    Alert.alert('Delete practice?', 'This removes its attendance, drills, and progress checks.', [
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
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH, paddingBottom: tabBarPadding },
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
                <SettingsShortcut />
              </View>
            }
          />
          <ScreenContextRow>
            <TeamContextSwitcher />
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
            onAction={() => router.push('/teams')}
            testID="practice-no-team"
          />
        ) : (
          <>
            <TopMenuRow testID="practice-view-controls">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Practice view: ${activeView.label}`}
                accessibilityState={{ expanded: viewMenuOpen }}
                aria-expanded={viewMenuOpen}
                aria-controls="practice-view-options"
                onPress={() => setViewMenuOpen((current) => !current)}
                style={[
                  styles.viewMenuButton,
                  {
                    backgroundColor: viewMenuPalette.backgroundColor,
                    borderColor: viewMenuPalette.borderColor,
                  },
                ]}
                testID="practice-view-toggle"
              >
                <View style={styles.viewMenuButtonLabel}>
                  <Feather name={activeView.icon} size={16} color={viewMenuPalette.iconColor} />
                  <Text style={[styles.viewMenuButtonText, { color: viewMenuPalette.textColor }]}>
                    {activeView.label}
                  </Text>
                </View>
                <Feather
                  name={viewMenuOpen ? 'chevron-up' : 'chevron-down'}
                  size={16}
                  color={viewMenuPalette.chevronColor}
                />
              </Pressable>
            </TopMenuRow>
            {viewMenuOpen ? (
              <ExpandedMenuContent insetContent testID="practice-view-options">
                <View style={styles.viewOptions}>
                  {PRACTICE_VIEWS.map((option) => {
                    const selected = view === option.id;
                    const optionPalette = submenuChoicePalette(colors, selected);
                    return (
                      <Pressable
                        key={option.id}
                        accessibilityRole="button"
                        accessibilityLabel={option.label}
                        accessibilityState={{ selected }}
                        aria-pressed={selected}
                        onPress={() => {
                          setView(option.id);
                          setViewMenuOpen(false);
                          setOpenProgressFilter(null);
                        }}
                        style={[
                          styles.viewOption,
                          {
                            backgroundColor: optionPalette.backgroundColor,
                            borderColor: optionPalette.borderColor,
                          },
                        ]}
                        testID={`practice-view-${option.id}`}
                      >
                        <Feather name={option.icon} size={15} color={optionPalette.textColor} />
                        <Text numberOfLines={1} style={[styles.viewOptionText, { color: optionPalette.textColor }]}>
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ExpandedMenuContent>
            ) : null}

            {view === 'sessions' ? (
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

            {view === 'sessions' ? (
              practiceSessions.length ? (
                <View style={[styles.sessionGrid, wideLayout && styles.sessionGridWide]} testID="practice-session-list">
                  {practiceSessions.map((session) => (
                    <Pressable
                      key={session.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit practice ${formatIsoDate(session.date, dateFormat)}`}
                      onPress={() => {
                        setIsNewSession(false);
                        setEditingSessionId(session.id);
                      }}
                      style={[
                        compactCardStyle(styles.sessionCard),
                        {
                          backgroundColor: colors.card,
                          borderColor: colors.border,
                          width: wideLayout ? '48%' : '100%',
                        },
                      ]}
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
                            {session.observations.length} progress {session.observations.length === 1 ? 'check' : 'checks'}
                          </Text>
                        ) : null}
                        {!session.drills.length && !session.observations.length ? (
                          <Text style={[styles.attendanceOnly, { color: colors.mutedForeground }]}>Attendance only</Text>
                        ) : null}
                      </View>
                    </Pressable>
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
            ) : view === 'calendar' ? (
              <PracticeCalendar
                matches={matches}
                sessions={practiceSessions}
                dateFormat={dateFormat}
                wideLayout={wideLayout}
                onOpenPractice={(sessionId) => {
                  setIsNewSession(false);
                  setEditingSessionId(sessionId);
                }}
                onOpenMatch={(matchId) => {
                  selectMatch(matchId);
                  router.push('/gameday');
                }}
              />
            ) : skillChoices.length && playerChoices.length ? (
              <View style={[styles.progressLayout, wideLayout && styles.progressLayoutWide]} testID="practice-progress">
                <View style={[compactCardStyle(styles.filterCard), { backgroundColor: colors.card, borderColor: colors.border }, wideLayout && styles.filterCardWide]}>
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
                      setOpenProgressFilter(null);
                    }}
                    testID="practice-history-skill"
                  />
                </View>
                <View style={[styles.historyColumn, wideLayout && styles.historyColumnWide]}>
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
            ) : (
              <EmptyStateCard
                icon="trending-up"
                title="No skill history yet"
                message="Add a drill with target skills, then record optional progress checks for players."
                variant="embedded"
                testID="practice-progress-empty"
              />
            )}
          </>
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
  viewMenuButton: { width: '100%', minHeight: TOP_MENU_CONTROL_MIN_HEIGHT, borderWidth: 1, borderRadius: TOP_MENU_CONTROL_RADIUS, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  viewMenuButtonLabel: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 9 },
  viewMenuButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  viewOptions: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  viewOption: { minWidth: 0, minHeight: 40, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 6 },
  viewOptionText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  scheduleAction: { minHeight: 40, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 7 },
  scheduleActionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  sessionGrid: { gap: 10 },
  sessionGridWide: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
  sessionCard: { minHeight: 104, borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 8 },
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
  filterCard: { borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 8 },
  filterCardWide: { width: '34%', maxWidth: 390 },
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
  deltaText: { minWidth: 28, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, textAlign: 'right' },
  historyNote: { fontSize: TEXT_SIZE.body, lineHeight: 20 },
});
