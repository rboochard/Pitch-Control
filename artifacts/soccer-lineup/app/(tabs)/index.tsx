import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LineupManager } from '@/components/LineupManager';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePitchColors as useColors } from '@/hooks/usePitchColors';
import { useSquadSelection } from '@/store/SquadContext';
import { usePerformanceScreenCommit } from '@/data/performanceDiagnostics';
import {
  FORMATIONS,
  autoFillLineup,
  formationDisplayName,
  getAutoFitScore,
  type Formation,
  type FormationSlot,
  type Player,
} from '@/data/squad';

import { TacticalControls } from '@/components/TacticalControls';
import { PhaseBoard } from '@/components/PhaseBoard';
import { LineupPitch } from '@/components/LineupPitch';
import { FormationEditorModal } from '@/components/FormationEditorModal';
import { LineupDisplayControls } from '@/components/LineupDisplayControls';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { sortBenchPlayersFirst } from '@/data/lineupPlayerSorting';
import { FormationSelector } from '@/components/FormationSelector';
import { RosterFitPanel } from '@/components/RosterFitPanel';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { PITCH_ASPECT_RATIO, type PitchSize } from '@/components/PitchMarkings';
import { LineupAssignmentPicker } from '@/components/LineupAssignmentPicker';
import { replaceLineupPlayer } from '@/data/lineups';
import { remapFormationAssignments } from '@/data/formationLayout';
import type { PhaseSettings } from '@/data/phases';
import type { TacticalSettings } from '@/data/tactics';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { SCREEN_STACK_GAP, ScreenContextRow, ScreenHeader, ScreenHeaderActionButton, ScreenHeaderContextGroup, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { TOP_MENU_CONTROL_MIN_HEIGHT, TOP_MENU_CONTROL_RADIUS } from '@/components/TopMenuRow';
import { PortraitMenuRow } from '@/components/PortraitMenuRow';
import { InsetDivider } from '@/components/InsetDivider';
import { getScreenContentBottomPadding, isWideWorkspace, MAX_SCREEN_CONTENT_WIDTH } from '@/constants/responsive';
import { MOTION_DURATION } from '@/constants/motion';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

type LineupDraft = {
  formationId: string;
  assignments: Record<string, string | null>;
  tactics: TacticalSettings;
  phases: PhaseSettings;
};

function sameLineupDraft(a: LineupDraft, b: LineupDraft) {
  if (
    a.formationId !== b.formationId ||
    a.tactics.highPressing !== b.tactics.highPressing ||
    a.phases.attackShape !== b.phases.attackShape ||
    a.phases.transition !== b.phases.transition ||
    a.phases.defense !== b.phases.defense
  ) return false;
  const slotIds = new Set([...Object.keys(a.assignments), ...Object.keys(b.assignments)]);
  for (const slotId of slotIds) {
    if ((a.assignments[slotId] ?? null) !== (b.assignments[slotId] ?? null)) return false;
  }
  return true;
}

function displayName(player: Player) {
  return (
    player.nickname ||
    [player.firstName, player.lastName].filter(Boolean).join(' ') ||
    'Player'
  );
}

export default function LineupScreen() {
  usePerformanceScreenCommit('Lineup');
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const wideWorkspace = isWideWorkspace(windowWidth, windowHeight);
  const {
    players,
    formation,
    tactics,
    phases,
    modelProfile,
    assignments,
    ready,
    storageError,
    setFormation,
    assignPlayer,
    setAssignments,
    applyLineupDraft,
    savedTeams,
    activeTeamId,
    activeLineupId,
    savedLineups,
    customFormations,
    clubs,
    teams,
    seasons,
    matches,
    addMatchLineupPlan,
    lineupDisplay,
  } = useSquadSelection([
    'players',
    'formation',
    'tactics',
    'phases',
    'modelProfile',
    'assignments',
    'ready',
    'storageError',
    'setFormation',
    'assignPlayer',
    'setAssignments',
    'applyLineupDraft',
    'savedTeams',
    'activeTeamId',
    'activeLineupId',
    'savedLineups',
    'customFormations',
    'clubs',
    'teams',
    'seasons',
    'matches',
    'addMatchLineupPlan',
    'lineupDisplay',
  ] as const);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeLineupName = savedLineups.find((lineup) => lineup.id === activeLineupId)?.name ?? 'Current draft';
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const footFitPreferences = activeTeam?.footFitPreferences;
  const routeParams = useLocalSearchParams<{ matchSetup?: string }>();
  const matchSetupId = typeof routeParams.matchSetup === 'string' ? routeParams.matchSetup : null;
  const matchSetup = matchSetupId ? matches.find((match) => match.id === matchSetupId) ?? null : null;
  const [selectedSlot, setSelectedSlot] = useState<FormationSlot | null>(null);
  const [editingLineup, setEditingLineup] = useState(!!matchSetupId);
  const [previewPhase, setPreviewPhase] = useState<'attack' | 'defense'>('attack');
  const [fullScreen, setFullScreen] = useState(false);
  const [activeControl, setActiveControl] = useState<'formation' | 'tactics' | 'display' | null>(null);
  const menuProgress = useSharedValue(0);
  const [lastSelectedControl, setLastSelectedControl] = useState<'formation' | 'tactics' | 'display' | null>(null);
  const [rosterFitFormationId, setRosterFitFormationId] = useState<string | null>(null);
  const [formationFitExpanded, setFormationFitExpanded] = useState(false);
  const [lineupDraft, setLineupDraft] = useState<LineupDraft | null>(null);
  const [lineupPickerAddMode, setLineupPickerAddMode] = useState(false);
  const [lineupPickerRequest, setLineupPickerRequest] = useState(0);
  const [matchSetupIssue, setMatchSetupIssue] = useState<string | null>(null);
  const [formationEditorSource, setFormationEditorSource] = useState<Formation | null>(null);
  const [measuredPitchTop, setMeasuredPitchTop] = useState<number | null>(null);
  const [measuredPitchWorkspaceWidth, setMeasuredPitchWorkspaceWidth] = useState<number | null>(null);
  const [measuredWorkspaceWidth, setMeasuredWorkspaceWidth] = useState<number | null>(null);
  const reportPitchTop = useCallback((top: number) => {
    setMeasuredPitchTop((current) =>
      current === null || Math.abs(current - top) > 1 ? top : current,
    );
  }, []);
  useEffect(() => {
    setActiveControl(null);
    setRosterFitFormationId(null);
    setFormationFitExpanded(false);
    setLineupDraft(null);
  }, [activeTeamId, activeLineupId]);
  useEffect(() => {
    if (activeControl) setLastSelectedControl(activeControl);
  }, [activeControl]);
  // The menu pane and the pitch column read this one number, so the two edges
  // open and close together at the shared motion duration.
  useEffect(() => {
    menuProgress.value = withTiming(activeControl ? 1 : 0, { duration: MOTION_DURATION });
  }, [activeControl, menuProgress]);

  const committedLineup: LineupDraft = { formationId: formation.id, assignments, tactics, phases };
  const stagedLineup = lineupDraft ?? committedLineup;
  const availableFormations = useMemo(
    () => [...FORMATIONS, ...customFormations],
    [customFormations],
  );
  const previewFormation = useMemo(
    () => availableFormations.find((item) => item.id === stagedLineup.formationId) ?? formation,
    [availableFormations, stagedLineup.formationId, formation],
  );
  const previewAssignments = stagedLineup.assignments;
  const hasLineupDraft = !!lineupDraft && !sameLineupDraft(lineupDraft, committedLineup);
  const updateLineupDraft = (update: (current: LineupDraft) => LineupDraft) => {
    setLineupDraft((previous) => {
      const next = update(previous ?? committedLineup);
      return sameLineupDraft(next, committedLineup) ? null : next;
    });
  };
  const chooseDraftFormation = (formationId: string) => {
    const nextFormation = availableFormations.find((item) => item.id === formationId);
    if (!nextFormation) return;
    setSelectedSlot(null);
    updateLineupDraft((current) => {
      if (current.formationId === formationId) return current;
      const previousFormation = availableFormations.find((item) => item.id === current.formationId) ?? formation;
      return {
        ...current,
        formationId,
        assignments: remapFormationAssignments(previousFormation, nextFormation, current.assignments),
      };
    });
  };
  const updateTacticalDraft = (next: {
    formationId: string;
    tactics: TacticalSettings;
    phases: PhaseSettings;
  }) => updateLineupDraft((current) => ({
    ...current,
    formationId: next.formationId,
    tactics: next.tactics,
    phases: next.phases,
  }));

  const slots = useMemo(
    () => previewFormation.rows.flatMap((formationRow) => formationRow.slots),
    [previewFormation],
  );
  const filledCount = slots.filter(
    (slot) =>
      previewAssignments[slot.id] &&
      players.some((player) => player.id === previewAssignments[slot.id]),
  ).length;
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = getScreenContentBottomPadding(Platform.OS === 'web', insets.bottom);
  const fullScreenTopInset = Platform.OS === 'web' ? 67 : insets.top;
  const fullScreenBottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const wideUprightPitch = wideWorkspace && windowWidth > windowHeight;
  const compactLandscape = wideUprightPitch && windowHeight < 600;
  // The menu pane and the pitch column share one row. Give the pitch column an
  // exact width, so the pitch stays centred in the space the menu leaves and
  // the two can never overlap on a device that lays the row out slowly.
  const wideContentWidth = Math.min(windowWidth, MAX_SCREEN_CONTENT_WIDTH) - 32;
  // Size both wide columns from the row the screen really lays out. The window
  // width can be out of date on a resized window, and a column sized from it
  // then overflows and pushes the pitch to the right edge.
  const wideRowWidth = measuredWorkspaceWidth ?? wideContentWidth;
  const widePaneExpandedWidth = Math.min(420, Math.max(320, wideRowWidth * 0.36));
  const widePaneWidth = activeControl ? widePaneExpandedWidth : 44;
  const widePitchColumnWidth = Math.max(160, wideRowWidth - widePaneWidth - SCREEN_STACK_GAP);
  const pitchColumnStyle = useAnimatedStyle(() => ({
    width: Math.max(
      160,
      wideRowWidth - interpolate(menuProgress.value, [0, 1], [44, widePaneExpandedWidth]) - SCREEN_STACK_GAP,
    ),
  }), [wideRowWidth, widePaneExpandedWidth]);
  const fallbackWidePitchHeight = compactLandscape
    ? Math.max(120, Math.min(windowHeight * 0.53, 240))
    : Math.max(120, Math.min(windowHeight * 0.68, 420));
  const heightFitPitchHeight = Math.min(
    windowHeight,
    measuredPitchTop === null
      ? fallbackWidePitchHeight
      : Math.max(120, windowHeight - measuredPitchTop - insets.bottom - 8),
  );
  const widthFitPitchWidth = Math.max(
    120,
    (measuredPitchWorkspaceWidth ?? windowWidth * 0.58) - (editingLineup ? 0 : 56),
  );
  // Keep the pitch and its phase rail inside the column, so a tall pitch cannot
  // push the rail off the screen edge.
  const widePitchMaxWidth = Math.max(120, widePitchColumnWidth - (editingLineup ? 0 : 56));
  const wideUprightPitchHeight = Math.min(
    lineupDisplay.fieldFit === 'width'
      ? widthFitPitchWidth / PITCH_ASPECT_RATIO
      : heightFitPitchHeight,
    wideUprightPitch ? widePitchMaxWidth / PITCH_ASPECT_RATIO : Infinity,
  );
  const wideUprightPitchSize: PitchSize = {
    width: wideUprightPitchHeight * PITCH_ASPECT_RATIO,
    height: wideUprightPitchHeight,
  };
  const fullScreenAvailableHeight =
    windowHeight - fullScreenTopInset - fullScreenBottomInset - 80;
  const fullScreenPitchWidth = windowWidth - 32;
  const fullScreenPitchHeight = Math.max(180, lineupDisplay.fieldFit === 'width'
    ? fullScreenPitchWidth / PITCH_ASPECT_RATIO
    : Math.min(fullScreenPitchWidth / PITCH_ASPECT_RATIO, fullScreenAvailableHeight));
  const fullScreenPitchSize: PitchSize = {
    width: fullScreenPitchHeight * PITCH_ASPECT_RATIO,
    height: fullScreenPitchHeight,
  };
  const pitchActions = (isFullScreen: boolean) => (
    <>
      <PitchFullscreenToggle
        fullScreen={isFullScreen}
        onPress={() => setFullScreen(!isFullScreen)}
      />
      <EditLineupToggle
        editing={editingLineup}
        onPress={() => setEditingLineup((value) => !value)}
        fullScreen={isFullScreen}
      />
    </>
  );

  useEffect(() => {
    if (matchSetupId) {
      setEditingLineup(true);
      setActiveControl(null);
      setLineupDraft(null);
      const plannedStart = matchSetup?.lineupPlans?.find((plan) => plan.timing === 'start');
      if (plannedStart && matchSetup?.status === 'scheduled') {
        setFormation(plannedStart.formationId);
        setAssignments(Object.fromEntries(plannedStart.players.map((entry) => [entry.slotId, entry.playerId])));
      }
      setMatchSetupIssue(null);
    }
  }, [matchSetupId]);

  const runAutoFill = () => {
    const nextAssignments = autoFillLineup(
      players,
      previewFormation,
      stagedLineup.tactics,
      modelProfile,
      includeRatings,
      footFitPreferences,
    );
    if (lineupDraft) {
      updateLineupDraft((current) => ({ ...current, assignments: nextAssignments }));
    } else {
      setAssignments(nextAssignments);
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
      () => undefined,
    );
  };

  const availablePlayers = useMemo(() => {
    if (!selectedSlot) return [];
    return sortBenchPlayersFirst(
      players.filter((player) => selectedSlot.code !== 'GK' || player.goalkeeper),
      slots.map((slot) => slot.id),
      previewAssignments,
      (a, b) =>
        getAutoFitScore(b, selectedSlot.code, { formationId: previewFormation.id, tactics: stagedLineup.tactics, modelProfile, footFitPreferences }, includeRatings) -
          getAutoFitScore(a, selectedSlot.code, { formationId: previewFormation.id, tactics: stagedLineup.tactics, modelProfile, footFitPreferences }, includeRatings) ||
        displayName(a).localeCompare(displayName(b)),
    );
  }, [players, selectedSlot, previewFormation.id, stagedLineup.tactics, modelProfile, footFitPreferences, slots, previewAssignments, includeRatings]);

  const choosePlayer = (playerId: string | null) => {
    if (!selectedSlot) return;
    if (playerId) {
      if (lineupDraft) {
        updateLineupDraft((current) => ({
          ...current,
          assignments: replaceLineupPlayer(current.assignments, selectedSlot, playerId, slots, players),
        }));
      } else {
        setAssignments(replaceLineupPlayer(assignments, selectedSlot, playerId, slots, players));
      }
    } else if (lineupDraft) {
      updateLineupDraft((current) => ({ ...current, assignments: { ...current.assignments, [selectedSlot.id]: null } }));
    } else {
      assignPlayer(selectedSlot.id, null);
    }
    void Haptics.selectionAsync().catch(() => undefined);
    setSelectedSlot(null);
  };

  const openSlotsHint = filledCount < 11 ? (
    <View style={[styles.openSlotsHint, { backgroundColor: colors.card }]}>
      <Feather name="info" size={15} color={colors.primary} />
      <Text style={[styles.openSlotsText, { color: colors.mutedForeground }]}>
        {11 - filledCount} {11 - filledCount === 1 ? 'spot is' : 'spots are'} open.
        {editingLineup
          ? ' Tap a position to choose a player.'
          : ' Select Edit to fill the remaining positions.'}
      </Text>
    </View>
  ) : null;
  const autoFillButton = (
    <Pressable
      accessibilityRole="button"
      onPress={runAutoFill}
      disabled={players.length === 0}
      style={({ pressed }) => [
        styles.autoButton,
        {
          backgroundColor: colors.primary,
          opacity: players.length === 0 ? 0.45 : pressed ? 0.86 : 1,
        },
      ]}
      testID="auto-fill-lineup"
    >
      <View style={[styles.autoIcon, { backgroundColor: colors.primaryForeground }]}>
        <Feather name="zap" size={17} color={colors.primary} />
      </View>
      <View style={styles.autoCopy}>
        <Text style={[styles.autoTitle, { color: colors.primaryForeground }]}>
          Auto-fill lineup
        </Text>
        <Text style={[styles.autoSubtitle, { color: colors.primaryForeground }]}>
          {includeRatings ? 'Coach fit, preferences & ratings' : 'Coach & player position preferences'}
        </Text>
      </View>
      <Feather name="arrow-up-right" size={18} color={colors.primaryForeground} />
    </Pressable>
  );
  const addPlayersLink = players.length === 0 ? (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate('/(tabs)/roster')}
      style={styles.addPlayersLink}
      testID="go-to-roster"
    >
      <Text style={[styles.addPlayersText, { color: colors.primary }]}>
        Add players to build your first lineup
      </Text>
      <Feather name="arrow-right" size={15} color={colors.primary} />
    </Pressable>
  ) : null;
  const renderExpandedControl = (controlId: NonNullable<typeof activeControl>) => (
    <ExpandedMenuContent insetContent testID="lineup-expanded-menu">
      {controlId === 'formation' ? (
        <View style={styles.formationControls}>
          <RosterFitPanel
            key={`formation-fit:${activeTeamId ?? 'no-active-team'}`}
            expanded={formationFitExpanded}
            onExpandedChange={setFormationFitExpanded}
            selectedFormationId={rosterFitFormationId}
            onSelectedFormationChange={setRosterFitFormationId}
          />
          <InsetDivider testID="lineup-formation-menu-divider-base" />
          <FormationSelector
            formationId={stagedLineup.formationId}
            onChange={chooseDraftFormation}
            onCustomize={() => setFormationEditorSource(previewFormation)}
          />
        </View>
      ) : null}
      {controlId === 'tactics' ? (
        <TacticalControls
          embedded
          showFormation={false}
          initiallyOpen
          model={stagedLineup}
          onModelChange={updateTacticalDraft}
          onEdit={(phase) => {
            setEditingLineup(false);
            if (phase) setPreviewPhase(phase);
          }}
        />
      ) : null}
      {controlId === 'display' ? (
        <LineupDisplayControls
          embedded
          initiallyOpen
          showFitControl={wideUprightPitch}
        />
      ) : null}
    </ExpandedMenuContent>
  );
  const lineupDraftActions = hasLineupDraft ? (
    <ExpandedMenuContent style={styles.draftActions} testID="lineup-draft-actions">
      <View style={styles.draftCopy}>
        <View style={styles.draftHeading}>
          <Feather name="edit-3" size={14} color={colors.primary} />
          <Text style={[styles.draftTitle, { color: colors.foreground }]}>Previewing changes</Text>
        </View>
        <Text style={[styles.draftDescription, { color: colors.mutedForeground }]}>
          {formationDisplayName(previewFormation.id)} · Save applies; use Lineup above for a named preset
        </Text>
      </View>
      <View style={styles.draftButtons}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Discard lineup preview changes"
          onPress={() => {
            setLineupDraft(null);
            setSelectedSlot(null);
          }}
          style={[styles.draftButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
          testID="lineup-draft-discard"
        >
          <Feather name="x" size={15} color={colors.foreground} />
          <Text style={[styles.draftButtonText, { color: colors.foreground }]}>Discard</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Save lineup preview changes to the working lineup"
          onPress={() => {
            if (!lineupDraft) return;
            applyLineupDraft(lineupDraft);
            setLineupDraft(null);
            setSelectedSlot(null);
          }}
          style={[styles.draftButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          testID="lineup-draft-save"
        >
          <Feather name="check" size={15} color={colors.primaryForeground} />
          <Text style={[styles.draftButtonText, { color: colors.primaryForeground }]}>Save</Text>
        </Pressable>
      </View>
    </ExpandedMenuContent>
  ) : null;
  const lineupStorageWarning = storageError ? (
    <View style={[styles.storageWarning, { backgroundColor: colors.warningSurface }]}>
      <Feather name="alert-circle" size={15} color={colors.destructive} />
      <Text style={[styles.storageWarningText, { color: colors.foreground }]}>
        {storageError}
      </Text>
    </View>
  ) : null;

  // Android can keep an animated width from the wide layout after a rotation.
  // Use a plain View in portrait, so the pitch column always fits the screen.
  const PitchWorkspaceContainer: React.ElementType = wideWorkspace ? Animated.View : View;

  if (!ready) {
    return (
      <View style={[styles.loadingScreen, { backgroundColor: colors.background }]}>
        <ActivityIndicator color={colors.primary} />
        <Text style={[styles.loadingLabel, { color: colors.mutedForeground }]}>
          Loading your team
        </Text>
      </View>
    );
  }

  return (
    <View style={[
      styles.screen,
      {
        backgroundColor: colors.background,
        paddingTop: Platform.OS === 'web' ? 0 : topInset,
      },
    ]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH },
          { paddingTop: Platform.OS === 'web' ? topInset : 0, paddingBottom: bottomInset },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeaderContextGroup>
          <ScreenHeader
            title="Lineup"
            rightAction={
              <View style={styles.headerActions}>
                <ScreenHeaderActionButton
                  label="Add lineup"
                  onPress={() => {
                    setLineupPickerAddMode(true);
                    setLineupPickerRequest((value) => value + 1);
                  }}
                  testID="add-lineup"
                  disabled={hasLineupDraft}
                />
                <CalendarShortcut />
              </View>
            }
            context={<View style={styles.lineupManagerWrap} testID="lineup-manager-row">
              <ScreenContextRow>
              <TeamContextSwitcher
                openContextPickerRequest={lineupPickerRequest}
                contextSegments={[{
                  id: 'lineup',
                  label: activeLineupName,
                  accessibilityLabel: `Choose saved lineup. Current: ${activeLineupName}`,
                  disabled: hasLineupDraft,
                  onPress: () => setLineupPickerAddMode(false),
                  testID: 'lineup-manager-toggle',
                  picker: {
                    stepLabel: 'Lineup',
                    title: 'Saved lineups',
                    summary: `${activeLineupName} · ${savedLineups.length} saved${hasLineupDraft ? ' · Unsaved changes' : ''}`,
                    hint: 'Select a saved lineup to load it. Changes to the pitch stay separate until saved.',
                    renderContent: (onComplete) => (
                      <LineupManager
                        key={`lineup-manager:${activeTeamId ?? 'current-team'}`}
                        disabled={hasLineupDraft}
                        showTrigger={false}
                        inlinePicker
                        startAddFlow={lineupPickerAddMode}
                        onComplete={onComplete}
                      />
                    ),
                  },
                }]}
              />
            </ScreenContextRow>
            </View>}
          />
        </ScreenHeaderContextGroup>

        {matchSetup ? (
          <View style={[styles.matchSetupCard, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
            <View style={styles.matchSetupCopy}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                {titleCaseHeader(`Set lineup for ${matchSetup.opponentName.trim() || 'this match'}`)}
              </Text>
              <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
                Edit the pitch or load a saved lineup. Return to match saves this match’s starting lineup.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                if (matchSetup.status === 'scheduled') {
                  const error = addMatchLineupPlan(matchSetup.id, '@draft', 'start', 0);
                  if (error) { setMatchSetupIssue(error); return; }
                }
                router.replace('/gameday');
              }}
              style={[styles.matchSetupButton, { backgroundColor: colors.primary }]}
              testID="return-to-match"
            >
              <Text style={[styles.matchSetupButtonText, { color: colors.primaryForeground }]}>Return to match</Text>
              <Feather name="arrow-right" size={15} color={colors.primaryForeground} />
            </Pressable>
          </View>
        ) : null}
        {matchSetupIssue ? <Text accessibilityRole="alert" style={{ color: colors.destructive, fontSize: TEXT_SIZE.small }}>{matchSetupIssue}</Text> : null}

        <View
          style={[styles.adaptiveWorkspace, wideWorkspace && styles.adaptiveWorkspaceWide]}
          onLayout={(event) => {
            const nextWidth = event.nativeEvent.layout.width;
            setMeasuredWorkspaceWidth((current) =>
              current !== null && Math.abs(current - nextWidth) < 1 ? current : nextWidth,
            );
          }}
          testID="lineup-adaptive-workspace"
        >
          {wideWorkspace ? (
            <ProgressiveControlPane
              expanded={activeControl !== null}
              expansionProgress={menuProgress}
              expandedWidthOverride={widePaneExpandedWidth}
              style={[styles.controlWorkspace, styles.controlWorkspaceWide]}
              testID="lineup-control-workspace"
            >
              <ProgressiveMenuRail
                items={[
                  { id: 'formation', label: 'Formation', icon: 'git-commit', testID: 'lineup-control-formation' },
                  { id: 'tactics', label: 'Adjust', icon: 'sliders', testID: 'lineup-control-tactics' },
                  { id: 'display', label: 'Display', icon: 'eye', testID: 'lineup-control-display' },
                ]}
                activeId={activeControl}
                selectedId={lastSelectedControl}
                onSelect={(id) => {
                  setFormationFitExpanded(false);
                  setActiveControl(id as typeof activeControl);
                }}
                panel={activeControl ? (
                  <>
                    {renderExpandedControl(activeControl)}
                    {lineupDraftActions}
                    {lineupStorageWarning}
                    {openSlotsHint}
                    {autoFillButton}
                    {addPlayersLink}
                  </>
                ) : null}
                testID="lineup-menu-row"
                panelTestID="lineup-control-panel"
              />
            </ProgressiveControlPane>
          ) : (
            <View style={styles.controlWorkspace} testID="lineup-control-workspace">
              <PortraitMenuRow
                items={[
                  { id: 'formation', label: 'Formation', icon: 'git-commit', testID: 'lineup-control-formation', titleGroupTestID: 'lineup-control-formation-title-group' },
                  { id: 'tactics', label: 'Adjust', icon: 'sliders', testID: 'lineup-control-tactics', titleGroupTestID: 'lineup-control-tactics-title-group' },
                  { id: 'display', label: 'Display', icon: 'eye', testID: 'lineup-control-display', titleGroupTestID: 'lineup-control-display-title-group' },
                ]}
                activeId={activeControl}
                onSelect={(id) => {
                  setFormationFitExpanded(false);
                  setActiveControl(id as typeof activeControl);
                }}
                panel={activeControl ? renderExpandedControl(activeControl) : null}
                testID="lineup-menu-row"
              />
              {lineupDraftActions}
              {lineupStorageWarning}
            </View>
          )}

          <PitchWorkspaceContainer
            style={[
              styles.pitchWorkspace,
              // The pitch column takes what the menu leaves. It reads the same
              // progress as the menu pane, so both edges move at one speed.
              // Only the wide layout gets the animated width. A plain View in
              // portrait cannot keep an old wide width when the screen rotates.
              wideWorkspace && pitchColumnStyle,
              wideWorkspace && {
                flexGrow: 0,
                flexShrink: 0,
                minWidth: 0,
                alignItems: 'center',
              },
            ]}
            onLayout={(event: { nativeEvent: { layout: { width: number } } }) => {
              const nextWidth = event.nativeEvent.layout.width;
              setMeasuredPitchWorkspaceWidth((current) =>
                current !== null && Math.abs(current - nextWidth) < 1 ? current : nextWidth,
              );
            }}
            testID="lineup-pitch-workspace"
          >
        {editingLineup ? (
          <LineupPitch
            onSelectSlot={setSelectedSlot}
            landscape={false}
            pitchSize={wideUprightPitch ? wideUprightPitchSize : undefined}
            onPitchLayout={reportPitchTop}
            pitchActions={pitchActions(false)}
            previewFormation={hasLineupDraft ? previewFormation : undefined}
            previewAssignments={hasLineupDraft ? previewAssignments : undefined}
          />
        ) : (
          <PhaseBoard
            key={`${activeTeamId}-attacking-shape`}
            phase={previewPhase}
            onPhaseChange={setPreviewPhase}
            compact
            landscape={false}
            phaseTogglePlacement={wideWorkspace ? 'right' : 'top'}
            pitchSize={wideUprightPitch ? wideUprightPitchSize : undefined}
            onPitchLayout={reportPitchTop}
            pitchActions={pitchActions(false)}
            previewModel={hasLineupDraft ? {
              formation: previewFormation,
              assignments: previewAssignments,
              tactics: stagedLineup.tactics,
              phases: stagedLineup.phases,
            } : undefined}
          />
        )}

        {!wideWorkspace ? openSlotsHint : null}
        {!wideWorkspace ? autoFillButton : null}
        {!wideWorkspace ? addPlayersLink : null}
          </PitchWorkspaceContainer>
        </View>
      </ScrollView>

      <Modal
        visible={fullScreen}
        animationType="fade"
        onRequestClose={() => setFullScreen(false)}
        presentationStyle="fullScreen"
        statusBarTranslucent
      >
        <View style={[styles.fullScreenModal, { backgroundColor: colors.background }]}>
          <ScrollView
            style={styles.fullScreenScroll}
            contentContainerStyle={[
              styles.fullScreenStage,
              {
                minHeight: windowHeight,
                paddingTop: fullScreenTopInset + 8,
                paddingBottom: fullScreenBottomInset + 8,
              },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {editingLineup ? (
              <LineupPitch
                key={`${activeTeamId}-lineup-fullscreen`}
                onSelectSlot={setSelectedSlot}
                landscape={false}
                pitchSize={fullScreenPitchSize}
                pitchActions={pitchActions(true)}
                previewFormation={hasLineupDraft ? previewFormation : undefined}
                previewAssignments={hasLineupDraft ? previewAssignments : undefined}
              />
            ) : (
              <PhaseBoard
                key={`${activeTeamId}-attacking-shape-fullscreen`}
                phase={previewPhase}
                onPhaseChange={setPreviewPhase}
                compact
                landscape={false}
                pitchSize={fullScreenPitchSize}
                pitchActions={pitchActions(true)}
                previewModel={hasLineupDraft ? {
                  formation: previewFormation,
                  assignments: previewAssignments,
                  tactics: stagedLineup.tactics,
                  phases: stagedLineup.phases,
                } : undefined}
              />
            )}
          </ScrollView>
        </View>
      </Modal>

      <LineupAssignmentPicker
        key={selectedSlot?.id ?? 'no-selected-position'}
        slot={selectedSlot}
        rosterPlayers={players}
        eligiblePlayers={availablePlayers}
        assignments={previewAssignments}
        slots={slots}
        onClose={() => setSelectedSlot(null)}
        onChoose={choosePlayer}
      />
      {formationEditorSource ? (
        <FormationEditorModal
          key={formationEditorSource.id}
          source={formationEditorSource}
          onClose={() => setFormationEditorSource(null)}
        />
      ) : null}
    </View>
  );
}

function EditLineupToggle({
  editing,
  onPress,
  fullScreen = false,
}: {
  editing: boolean;
  onPress: () => void;
  fullScreen?: boolean;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={editing ? 'Finish editing lineup' : 'Edit lineup'}
      accessibilityState={{ selected: editing }}
      aria-pressed={editing}
      onPress={onPress}
      style={[styles.editLineupButton, fullScreen && styles.fullScreenEditLineupButton]}
      testID={fullScreen ? 'fullscreen-edit-lineup' : 'edit-lineup'}
    >
      <Feather
        name={editing ? 'check' : 'edit-2'}
        size={fullScreen ? 16 : 14}
        color={colors.pitchText}
      />
      <Text style={[styles.editLineupText, { color: colors.pitchText }]}>
        {editing ? 'Done' : 'Edit'}
      </Text>
    </Pressable>
  );
}

function PitchFullscreenToggle({
  fullScreen,
  onPress,
}: {
  fullScreen: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={fullScreen ? 'Exit full screen' : 'Open pitch full screen'}
      onPress={onPress}
      style={styles.pitchActionButton}
      testID={fullScreen ? 'exit-fullscreen' : 'enter-fullscreen'}
    >
      <Feather
        name={fullScreen ? 'minimize-2' : 'maximize-2'}
        size={16}
        color={colors.pitchText}
      />
      <Text style={[styles.editLineupText, { color: colors.pitchText }]}>
        {fullScreen ? 'Exit' : 'Full screen'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  loadingScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingLabel: { fontSize: 12 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  adaptiveWorkspace: { width: '100%', gap: SCREEN_STACK_GAP },
  adaptiveWorkspaceWide: { flexDirection: 'row', alignItems: 'stretch' },
  controlWorkspace: { width: '100%', gap: SCREEN_STACK_GAP },
  controlWorkspaceWide: { minWidth: 0, maxWidth: 420, flexShrink: 0 },
  pitchWorkspace: { width: '100%', gap: SCREEN_STACK_GAP },

  lineupManagerWrap: { alignSelf: 'stretch' },
  matchSetupCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    gap: 9,
  },
  matchSetupCopy: { gap: 3 },
  matchSetupButton: {
    minHeight: 40,
    borderRadius: 11,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  matchSetupButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  formationControls: { gap: 9 },
  draftActions: { gap: 8 },
  draftCopy: { gap: 3 },
  draftHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  draftTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  draftDescription: { fontSize: TEXT_SIZE.caption, lineHeight: 15 },
  draftButtons: { flexDirection: 'row', gap: 8 },
  draftButton: {
    flex: 1,
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1,
    borderRadius: TOP_MENU_CONTROL_RADIUS,
    paddingHorizontal: 10,
  },
  draftButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  sectionTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  sectionHint: { fontSize: TEXT_SIZE.small, marginTop: 3 },
  storageWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 11,
  },
  storageWarningText: { flex: 1, fontSize: TEXT_SIZE.small, lineHeight: 18 },
  editLineupButton: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  fullScreenEditLineupButton: {
    minHeight: 40,
    paddingHorizontal: 10,
  },
  editLineupText: {
    fontSize: TEXT_SIZE.small,
    fontWeight: TEXT_WEIGHT.bold,
  },
  pitchActionButton: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 8,
  },
  fullScreenModal: { flex: 1 },
  fullScreenScroll: { flex: 1 },
  fullScreenStage: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  openSlotsHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 11,
  },
  openSlotsText: { flex: 1, fontSize: 11, lineHeight: 16 },
  autoButton: {
    minHeight: 52,
    borderRadius: 15,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  autoIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  autoCopy: { flex: 1 },
  autoTitle: { fontSize: TEXT_ROLE_SIZE.cardHeading, fontWeight: TEXT_WEIGHT.heavy },
  autoSubtitle: { fontSize: TEXT_ROLE_SIZE.metadata, opacity: 0.82, marginTop: 3 },
  addPlayersLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 4,
  },
  addPlayersText: { fontSize: 11, fontWeight: '700' },
});
