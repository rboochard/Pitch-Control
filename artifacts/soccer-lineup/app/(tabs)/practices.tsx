import { Feather } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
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
import { VIRTUALIZED_LIST_PROPS } from '@/constants/listVirtualization';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { selectableCardPalette, submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import {
  PRACTICE_SKILL_RATINGS,
  buildPracticeSkillHistoryIndex,
  localPracticeDate,
  skillLabelForPractice,
  type PracticeSession,
  type PracticeSkillHistoryEntry,
} from '@/data/practices';
import type { AttributeKey } from '@/data/squad';
import { formatIsoDate } from '@/data/dateFormat';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad, useSquadSelection } from '@/store/SquadContext';

import { PracticesHeader, PracticeViewMenu } from '@/components/practices/PracticesChrome';
import { PracticeOverview } from '@/components/practices/PracticeOverview';
import { ProgressFilters } from '@/components/practices/PracticeFilters';
import { DrillPracticeOptions, PracticeSessionOptions } from '@/components/practices/PracticeMenuOptions';
import { ProgressHistoryOptions, RecordProgressAction } from '@/components/practices/PracticeProgressMenu';
import { PracticeSessionCard } from '@/components/practices/PracticeSessionCard';
import { PracticePlanReadiness } from '@/components/practices/PracticePlanReadiness';
import {
  PRACTICE_VIEWS,
  attendanceBreakdown,
  attendanceSummary,
  drillCheckIns,
  formatPracticeTime,
  formatRecordedTime,
  practiceHistoryEntryKey,
  sessionSkillKeys,
  type PracticeView,
  type ProgressFilter,
} from '@/components/practices/practicesModel';
import { styles } from '@/components/practices/practicesStyles';

const EMPTY_SKILL_HISTORY: PracticeSkillHistoryEntry[] = [];
const practiceSessionKeyExtractor = (session: PracticeSession) => session.id;
const skillHistoryKey = (playerId: string, skillKey: AttributeKey) => `${playerId}:${skillKey}`;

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
  } = useSquadSelection([
    'ready',
    'activeTeamId',
    'players',
    'teams',
    'savedTeams',
    'practiceSessions',
    'dateFormat',
    'createPracticeSession',
    'createPracticeSessions',
    'updatePracticeSession',
    'deletePracticeSession',
    'updatePlayer',
  ] as const);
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
  const [practicePickerRequest, setPracticePickerRequest] = useState(0);
  // The header picker is the only practice chooser. A "Choose practice" action
  // counts a request up so that picker opens at the top of the screen.
  const openPracticePicker = () => {
    setPracticeSelectorOpen(true);
    setPracticePickerRequest((value) => value + 1);
  };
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
  const practiceDayAttendance = practiceDaySession ? attendanceBreakdown(practiceDaySession) : null;
  const practiceDayCheckIns = useMemo(
    () => practiceDaySession
      ? practiceDaySession.drills.map((drill) => drillCheckIns(practiceDaySession, drill.id))
      : [],
    [practiceDaySession],
  );
  const practiceDayMoments = useMemo(
    () => practiceDaySession
      ? [...practiceDaySession.observations].sort((first, second) =>
        second.recordedAt.localeCompare(first.recordedAt))
      : [],
    [practiceDaySession],
  );
  const selectedPracticeSkillCount = selectedPractice ? sessionSkillKeys(selectedPractice).length : 0;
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
  const skillHistoryIndex = useMemo(
    () => buildPracticeSkillHistoryIndex(filteredPracticeSessions),
    [filteredPracticeSessions],
  );
  const playerWithHistory = playerChoices.find((player) =>
    skillChoices.some((skillKey) => skillHistoryIndex.has(skillHistoryKey(player.id, skillKey))));
  const effectivePlayerId = playerChoices.some((player) => player.id === selectedPlayerId)
    ? selectedPlayerId
    : playerWithHistory?.id ?? playerChoices[0]?.id ?? '';
  const skillWithHistory = skillChoices.find((skillKey) =>
    skillHistoryIndex.has(skillHistoryKey(effectivePlayerId, skillKey)));
  const effectiveSkillKey = selectedSkillKey && skillChoices.includes(selectedSkillKey)
    ? selectedSkillKey
    : skillWithHistory ?? skillChoices[0] ?? null;
  const skillHistory = effectivePlayerId && effectiveSkillKey
    ? skillHistoryIndex.get(skillHistoryKey(effectivePlayerId, effectiveSkillKey)) ?? EMPTY_SKILL_HISTORY
    : EMPTY_SKILL_HISTORY;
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
  const progressFilterProps = {
    wideLayout,
    selectedPlayer,
    effectivePlayerId,
    playerChoices,
    openProgressFilter,
    setOpenProgressFilter,
    setSelectedPlayerId,
    setSelectedHistoryKey,
    effectiveSkillKey,
    skillChoices,
    setSelectedSkillKey,
  } as const;

  const openPracticeEditor = useCallback((sessionId: string) => {
    setIsNewSession(false);
    setEditingSessionId(sessionId);
  }, []);

  const recordProgressProps = {
    colors,
    practiceSessions,
    dateFormat,
    isChoosingProgressPractice,
    onToggleChoosing: () => setIsChoosingProgressPractice((current) => !current),
    onSelectSession: (sessionId: string) => {
      setIsChoosingProgressPractice(false);
      setQuickLogSessionId(sessionId);
    },
    onAddPracticeFirst: () => {
      setIsChoosingProgressPractice(false);
      openNewSession();
    },
  };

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

  const renderPracticeSessionCard = useCallback(({ item }: { item: PracticeSession }) => (
    <PracticeSessionCard
      session={item}
      dateFormat={dateFormat}
      onEdit={openPracticeEditor}
      onQuickLog={setQuickLogSessionId}
    />
  ), [dateFormat, openPracticeEditor]);

  const screenHeader = (
    <PracticesHeader
      ready={ready}
      activeTeamId={activeTeamId}
      onAddPractice={openNewSession}
      practicePickerRequest={practicePickerRequest}
      practiceContextLabel={practiceContextLabel}
      practiceSelectorOpen={practiceSelectorOpen}
      setPracticeSelectorOpen={setPracticeSelectorOpen}
      practiceSessions={practiceSessions}
      selectedPractice={selectedPractice}
      dateFormat={dateFormat}
      wideLayout={wideLayout}
      setSelectedPracticeId={setSelectedPracticeId}
      setFocusedPracticeId={setFocusedPracticeId}
      setSelectedHistoryKey={setSelectedHistoryKey}
      setSelectedDrillId={setSelectedDrillId}
      setIsChoosingProgressPractice={setIsChoosingProgressPractice}
    />
  );

  const phoneViewMenu = (
    <PracticeViewMenu
      colors={colors}
      view={view}
      setView={setView}
      setOpenProgressFilter={setOpenProgressFilter}
      setIsChoosingProgressPractice={setIsChoosingProgressPractice}
    />
  );

  const practiceOverview = (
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
  );

  const planReadinessSection = view === 'sessions' && practicePlanSession ? (
    <PracticePlanReadiness practicePlanSession={practicePlanSession} onEdit={openPracticeEditor} />
  ) : null;

  const phoneScheduleAction = view === 'sessions' && !wideLayout ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => setScheduleVisible(true)}
      style={[styles.scheduleAction, { backgroundColor: colors.secondary, borderColor: colors.border }]}
      testID="practice-open-schedule"
    >
      <Feather name="repeat" size={16} color={colors.primary} />
      <Text style={[styles.scheduleActionText, { color: colors.foreground }]}>Schedule repeating practices</Text>
    </Pressable>
  ) : null;

  const phoneSessionListMode = ready && activeTeamId && view === 'sessions' &&
    !wideLayout && practiceSessions.length > 0;

  const phoneSessionListHeader = (
    <View style={styles.practiceHeaderStack}>
      {phoneViewMenu}
      {practiceOverview}
      {planReadinessSection}
      {phoneScheduleAction}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 0 : topInset }]}>
      <View
        style={[
          styles.practiceScreenHeader,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH, paddingTop: Platform.OS === 'web' ? topInset : 0 },
        ]}
      >
        {screenHeader}
      </View>
      {phoneSessionListMode ? (
        <View style={[styles.practiceWorkspace, styles.practiceListWorkspace]} testID="practice-workspace">
          <View
            style={styles.practiceListViewContent}
            nativeID="practice-view-content"
            testID="practice-view-content"
          >
            <FlatList
              {...VIRTUALIZED_LIST_PROPS}
              style={styles.screen}
              contentContainerStyle={[
                styles.content,
                styles.practiceFlatListContent,
                { maxWidth: MAX_SCREEN_CONTENT_WIDTH, paddingBottom: contentBottomPadding },
              ]}
              data={filteredPracticeSessions}
              keyExtractor={practiceSessionKeyExtractor}
              renderItem={renderPracticeSessionCard}
              ListHeaderComponent={phoneSessionListHeader}
              testID="practice-session-list"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            />
          </View>
        </View>
      ) : (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[
          styles.content,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH, paddingBottom: contentBottomPadding },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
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
                  selectedId={view}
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
                    ? <PracticeSessionOptions
                        colors={colors}
                        dateFormat={dateFormat}
                        filteredPracticeSessions={filteredPracticeSessions}
                        focusedPractice={focusedPractice}
                        onOpenSchedule={() => setScheduleVisible(true)}
                        onFocusPractice={setFocusedPracticeId}
                      />
                    : activePracticeMenu === 'drills'
                      ? <DrillPracticeOptions
                        colors={colors}
                        dateFormat={dateFormat}
                        practiceSessions={practiceSessions}
                        selectedPracticeId={selectedPracticeId}
                        onSelectSession={(sessionId) => {
                          setSelectedPracticeId(sessionId);
                          setFocusedPracticeId(null);
                          setSelectedDrillId(null);
                        }}
                        onAddPracticeFirst={openNewSession}
                      />
                      : activePracticeMenu === 'day'
                        ? <PracticeSessionOptions
                          includeSchedule={false}
                          colors={colors}
                          dateFormat={dateFormat}
                          filteredPracticeSessions={filteredPracticeSessions}
                          focusedPractice={focusedPractice}
                          onOpenSchedule={() => setScheduleVisible(true)}
                          onFocusPractice={setFocusedPracticeId}
                        />
                    : activePracticeMenu === 'progress'
                      ? (
                        <View style={styles.progressOptionsPanel} testID="practice-progress-options">
                          <ProgressFilters {...progressFilterProps} />
                          <ProgressHistoryOptions
                    colors={colors}
                    practiceSessions={practiceSessions}
                    dateFormat={dateFormat}
                    skillHistory={skillHistory}
                    selectedHistoryIndex={selectedHistoryIndex}
                    onSelectHistory={setSelectedHistoryKey}
                    recordProgressProps={recordProgressProps}
                  />
                        </View>
                      )
                      : null}
                  testID="practice-view-controls"
                  panelTestID="practice-view-options"
                />
              </ProgressiveControlPane>
            ) : phoneViewMenu}
            <View
              nativeID="practice-view-content"
              style={[styles.practiceViewContent, wideLayout && styles.practiceViewContentWide]}
              testID="practice-view-content"
            >
            {view === 'sessions' || view === null ? practiceOverview : null}

            {planReadinessSection}

            {phoneScheduleAction}

            {view === 'sessions' && !wideLayout && !practiceSessions.length ? (
              <EmptyStateCard
                icon="calendar"
                title="No practices yet"
                message="Start with attendance. Add drills and skill tracking only when you need them."
                actionLabel="Add practice"
                onAction={openNewSession}
                actionTestID="practice-empty-add"
                testID="practice-empty"
              />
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
                      onPress={openPracticePicker}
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
                    onAction={() => practiceSessions.length ? openPracticePicker() : openNewSession()}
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
                        {' · '}{selectedPracticeSkillCount} target {selectedPracticeSkillCount === 1 ? 'skill' : 'skills'}
                        {' · '}{selectedPractice.observations.length} {selectedPractice.observations.length === 1 ? 'check-in' : 'check-ins'}
                      </Text>
                    </View>
                    {selectedPractice.drills.length ? (
                      <View style={styles.drillSetupList}>
                        {selectedPractice.drills.map((drill, index) => {
                          const selected = (selectedDrillId ?? selectedPractice.drills[0]?.id) === drill.id;
                          const checkIns = drillCheckIns(selectedPractice, drill.id);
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
                                {checkIns.count ? (
                                  <Text style={[styles.overviewMeta, { color: colors.primary }]}>
                                    {checkIns.count} {checkIns.count === 1 ? 'check-in' : 'check-ins'}
                                    {checkIns.averageRating !== null ? ` · average ${checkIns.averageRating.toFixed(1)}/5` : ''}
                                  </Text>
                                ) : null}
                                {selected && drill.notes ? (
                                  <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{drill.notes}</Text>
                                ) : null}
                                {selected && checkIns.entries.length ? (
                                  <View style={styles.drillCheckIns} testID={`practice-drill-checkins-${drill.id}`}>
                                    {checkIns.entries.slice(0, 3).map((entry) => (
                                      <Text
                                        key={entry.id}
                                        numberOfLines={1}
                                        style={[styles.drillCheckInRow, { color: colors.mutedForeground }]}
                                      >
                                        {entry.playerName}
                                        {entry.skillKey ? ` · ${skillLabelForPractice(entry.skillKey)}` : ''}
                                        {entry.rating !== null ? ` · ${entry.rating}/5` : ''}
                                        {entry.notes ? ` · ${entry.notes}` : ''}
                                      </Text>
                                    ))}
                                  </View>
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
                    onAction={openPracticePicker}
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
                      {practiceDayAttendance ? (
                        <Text style={[styles.overviewMeta, { color: colors.mutedForeground }]}>
                          Present {practiceDayAttendance.present} · Absent {practiceDayAttendance.absent}
                          {practiceDayAttendance.excused ? ` · Excused ${practiceDayAttendance.excused}` : ''}
                          {practiceDayAttendance.unmarked ? ` · Not marked ${practiceDayAttendance.unmarked}` : ''}
                        </Text>
                      ) : null}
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
                      {practiceDaySession.drills.length ? practiceDaySession.drills.map((drill, index) => {
                        const checkIns = practiceDayCheckIns[index];
                        return (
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
                              {checkIns.count
                                ? ` · ${checkIns.count} ${checkIns.count === 1 ? 'check-in' : 'check-ins'}`
                                : ''}
                            </Text>
                            {drill.notes ? (
                              <Text style={[styles.helperText, { color: colors.mutedForeground }]}>{drill.notes}</Text>
                            ) : null}
                          </View>
                        </View>
                        );
                      }) : (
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
                        practiceDayMoments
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
                {!wideLayout ? <ProgressFilters {...progressFilterProps} /> : null}
                <View style={[styles.historyColumn, wideLayout && styles.historyColumnWide]}>
                  {!wideLayout ? <RecordProgressAction {...recordProgressProps} /> : null}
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
                <RecordProgressAction {...recordProgressProps} />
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
      )}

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
