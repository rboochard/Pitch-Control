import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { LineupManager } from '@/components/LineupManager';
import { SettingsShortcut } from '@/components/SettingsShortcut';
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
import { useSquad } from '@/store/SquadContext';
import {
  autoFillLineup,
  getAutoFitScore,
  type FormationSlot,
  type Player,
} from '@/data/squad';

import { TacticalControls } from '@/components/TacticalControls';
import { PhaseBoard } from '@/components/PhaseBoard';
import { LineupPitch } from '@/components/LineupPitch';
import { LineupDisplayControls } from '@/components/LineupDisplayControls';
import { sortBenchPlayersFirst } from '@/data/lineupPlayerSorting';
import { FormationSelector } from '@/components/FormationSelector';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { PITCH_ASPECT_RATIO, type PitchSize } from '@/components/PitchMarkings';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';

function displayName(player: Player) {
  return (
    player.nickname ||
    [player.firstName, player.lastName].filter(Boolean).join(' ') ||
    'Player'
  );
}

export default function LineupScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const {
    players,
    formation,
    tactics,
    modelProfile,
    assignments,
    ready,
    storageError,
    setFormation,
    assignPlayer,
    setAssignments,
    savedTeams,
    activeTeamId,
    clubs,
    teams,
    seasons,
    matches,
    addMatchLineupPlan,
  } = useSquad();
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const routeParams = useLocalSearchParams<{ matchSetup?: string }>();
  const matchSetupId = typeof routeParams.matchSetup === 'string' ? routeParams.matchSetup : null;
  const matchSetup = matchSetupId ? matches.find((match) => match.id === matchSetupId) ?? null : null;
  const [selectedSlot, setSelectedSlot] = useState<FormationSlot | null>(null);
  const [editingLineup, setEditingLineup] = useState(!!matchSetupId);
  const [previewPhase, setPreviewPhase] = useState<'attack' | 'defense'>('attack');
  const [fullScreen, setFullScreen] = useState(false);
  const [activeControl, setActiveControl] = useState<'formation' | 'tactics' | 'display' | null>(null);
  const [addLineupRequest, setAddLineupRequest] = useState(0);
  const [matchSetupIssue, setMatchSetupIssue] = useState<string | null>(null);
  const slots = useMemo(
    () => formation.rows.flatMap((formationRow) => formationRow.slots),
    [formation],
  );
  const filledCount = slots.filter(
    (slot) =>
      assignments[slot.id] &&
      players.some((player) => player.id === assignments[slot.id]),
  ).length;
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = Platform.OS === 'web' ? 106 : insets.bottom + 93;
  const fullScreenTopInset = Platform.OS === 'web' ? 67 : insets.top;
  const fullScreenBottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  const fullScreenPitchHeight = Math.max(
    180,
    Math.min(
      (windowWidth - 16) / PITCH_ASPECT_RATIO,
      windowHeight - fullScreenTopInset - fullScreenBottomInset - 80,
    ),
  );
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
      const plannedStart = matchSetup?.lineupPlans?.find((plan) => plan.timing === 'start');
      if (plannedStart && matchSetup?.status === 'scheduled') {
        setFormation(plannedStart.formationId);
        setAssignments(Object.fromEntries(plannedStart.players.map((entry) => [entry.slotId, entry.playerId])));
      }
      setMatchSetupIssue(null);
    }
  }, [matchSetupId]);

  const runAutoFill = () => {
    const nextAssignments = autoFillLineup(players, formation, tactics, modelProfile, includeRatings);
    setAssignments(nextAssignments);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
      () => undefined,
    );
  };

  const availablePlayers = useMemo(() => {
    if (!selectedSlot) return [];
    return sortBenchPlayersFirst(
      players.filter((player) => selectedSlot.code !== 'GK' || player.goalkeeper),
      slots.map((slot) => slot.id),
      assignments,
      (a, b) =>
        getAutoFitScore(b, selectedSlot.code, { formationId: formation.id, tactics, modelProfile }, includeRatings) -
          getAutoFitScore(a, selectedSlot.code, { formationId: formation.id, tactics, modelProfile }, includeRatings) ||
        displayName(a).localeCompare(displayName(b)),
    );
  }, [players, selectedSlot, formation.id, tactics, modelProfile, slots, assignments]);

  const choosePlayer = (playerId: string | null) => {
    if (!selectedSlot) return;
    assignPlayer(selectedSlot.id, playerId);
    void Haptics.selectionAsync().catch(() => undefined);
    setSelectedSlot(null);
  };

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
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset, paddingBottom: bottomInset },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Lineup"
          subtitle={<View><TeamContextSwitcher /><Text style={{ color: colors.mutedForeground, fontSize: TEXT_SIZE.small, marginTop: 4 }}>{players.length} players</Text></View>}
          rightAction={
            <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Add lineup"
              onPress={() => setAddLineupRequest((value) => value + 1)}
              style={[styles.addLineupButton, { backgroundColor: colors.primary }]}
              testID="add-lineup"
            >
              <Feather name="plus" size={19} color={colors.primaryForeground} />
              <Text style={[styles.addLineupText, { color: colors.primaryForeground }]}>Add lineup</Text>
            </Pressable>
            <SettingsShortcut />
            </View>
          }
        />

        <LineupManager key={activeTeamId ?? 'current-team'} addRequest={addLineupRequest} />

        {matchSetup ? (
          <View style={[styles.matchSetupCard, { backgroundColor: colors.secondary, borderColor: colors.primary }]}>
            <View style={styles.matchSetupCopy}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                Set lineup for {matchSetup.opponentName.trim() || 'this match'}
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

        <View style={styles.controlToolbar}>
          {([
            { id: 'formation', label: 'Formation', summary: formation.shape, icon: 'git-commit' },
            { id: 'tactics', label: 'Adjust', summary: 'Attack · defense', icon: 'sliders' },
            { id: 'display', label: 'Display', summary: 'Labels & shape', icon: 'eye' },
          ] as const).map((control) => {
            const expanded = activeControl === control.id;
            return (
              <Pressable
                key={control.id}
                accessibilityRole="button"
                accessibilityLabel={`${control.label}: ${control.summary}`}
                accessibilityState={{ expanded }}
                aria-expanded={expanded}
                onPress={() => setActiveControl((current) => current === control.id ? null : control.id)}
                style={[
                  styles.controlToolButton,
                  {
                    backgroundColor: expanded ? colors.secondary : colors.card,
                    borderColor: expanded ? colors.primary : colors.border,
                  },
                ]}
                testID={`lineup-control-${control.id}`}
              >
                <Feather
                  name={control.icon}
                  size={14}
                  color={expanded ? colors.primary : colors.mutedForeground}
                />
                <View style={styles.controlButtonCopy}>
                  <Text numberOfLines={1} style={[styles.controlToolText, { color: colors.foreground }]}>
                    {control.label}
                  </Text>
                  <Text numberOfLines={1} style={[styles.controlToolSummary, { color: colors.mutedForeground }]}>
                    {control.summary}
                  </Text>
                </View>
                <Feather
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={13}
                  color={colors.mutedForeground}
                />
              </Pressable>
            );
          })}
        </View>

        {activeControl === 'formation' ? (
          <View style={[styles.formationControls, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.formationHeading}>
              <View>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Formation</Text>
                <Text style={[styles.sectionHint, { color: colors.mutedForeground }]}>
                  Base shape and variation
                </Text>
              </View>
              <View style={[styles.shapePill, { backgroundColor: colors.secondary }]}>
                <Feather name="git-commit" size={13} color={colors.primary} />
                <Text style={[styles.shapeText, { color: colors.secondaryForeground }]}>
                  {formation.shape}
                </Text>
              </View>
            </View>
            <FormationSelector formationId={formation.id} onChange={setFormation} />
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/suggestions', params: { view: 'formations', from: 'lineup' } })}
              style={styles.formationSuggestionLink}
              testID="lineup-formation-suggestions"
            >
              <Feather name="compass" size={16} color={colors.primary} />
              <Text style={[styles.formationSuggestionText, { color: colors.primary }]}>
                Compare suggested formations
              </Text>
              <Feather name="arrow-up-right" size={14} color={colors.primary} />
            </Pressable>
          </View>
        ) : null}
        {activeControl === 'tactics' ? (
          <TacticalControls
            showFormation={false}
            initiallyOpen
            onEdit={(phase) => {
              setEditingLineup(false);
              if (phase) setPreviewPhase(phase);
            }}
          />
        ) : null}
        {activeControl === 'display' ? <LineupDisplayControls initiallyOpen /> : null}

        {storageError ? (
          <View style={[styles.storageWarning, { backgroundColor: colors.warningSurface }]}>
            <Feather name="alert-circle" size={15} color={colors.destructive} />
            <Text style={[styles.storageWarningText, { color: colors.foreground }]}>
              {storageError}
            </Text>
          </View>
        ) : null}

        {editingLineup ? (
          <LineupPitch
            onSelectSlot={setSelectedSlot}
            pitchActions={pitchActions(false)}
          />
        ) : (
          <PhaseBoard
            key={`${activeTeamId}-attacking-shape`}
            phase={previewPhase}
            onPhaseChange={setPreviewPhase}
            compact
            pitchActions={pitchActions(false)}
          />
        )}

        {filledCount < 11 ? (
          <View style={[styles.openSlotsHint, { backgroundColor: colors.card }]}>
            <Feather name="info" size={15} color={colors.primary} />
            <Text style={[styles.openSlotsText, { color: colors.mutedForeground }]}>
              {11 - filledCount} {11 - filledCount === 1 ? 'spot is' : 'spots are'} open.
              {editingLineup
                ? ' Tap a position to choose a player.'
                : ' Select Edit to fill the remaining positions.'}
            </Text>
          </View>
        ) : null}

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

        {players.length === 0 ? (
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
        ) : null}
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
                pitchSize={fullScreenPitchSize}
                pitchActions={pitchActions(true)}
              />
            ) : (
              <PhaseBoard
                key={`${activeTeamId}-attacking-shape-fullscreen`}
                phase={previewPhase}
                onPhaseChange={setPreviewPhase}
                compact
                pitchSize={fullScreenPitchSize}
                pitchActions={pitchActions(true)}
              />
            )}
          </ScrollView>
        </View>
      </Modal>

      <PlayerPicker
        slot={selectedSlot}
        players={availablePlayers}
        assignments={assignments}
        slots={slots}
        onClose={() => setSelectedSlot(null)}
        onChoose={choosePlayer}
      />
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

function PlayerPicker({
  slot,
  players,
  assignments,
  slots,
  onClose,
  onChoose,
}: {
  slot: FormationSlot | null;
  players: Player[];
  assignments: Record<string, string | null>;
  slots: FormationSlot[];
  onClose: () => void;
  onChoose: (playerId: string | null) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const assignedTo = (playerId: string) =>
    slots.find((candidate) => assignments[candidate.id] === playerId);
  return (
    <Modal
      visible={slot !== null}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.modalOverlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          style={[
            styles.pickerSheet,
            {
              backgroundColor: colors.background,
              paddingBottom: Math.max(insets.bottom, 16) + 12,
            },
          ]}
        >
          <View style={[styles.sheetHandle, { backgroundColor: colors.border }]} />
          <View style={styles.pickerHeader}>
            <View style={styles.pickerHeading}>
              <Text style={[styles.pickerEyebrow, { color: colors.primary }]}>
                CHOOSE PLAYER
              </Text>
              <Text style={[styles.pickerTitle, { color: colors.foreground }]}>
                {slot ? `Play ${slot.code}` : 'Choose player'}
              </Text>
              <Text style={[styles.pickerSubtitle, { color: colors.mutedForeground }]}>
                Bench players first; best positional fit within each group.
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close player picker"
              onPress={onClose}
              style={styles.closePicker}
            >
              <Feather name="x" size={19} color={colors.foreground} />
            </Pressable>
          </View>
          {slot && assignments[slot.id] ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => onChoose(null)}
              style={[styles.clearButton, { backgroundColor: colors.secondary }]}
            >
              <Feather name="user-x" size={15} color={colors.secondaryForeground} />
              <Text style={[styles.clearText, { color: colors.secondaryForeground }]}>
                Clear this position
              </Text>
            </Pressable>
          ) : null}
          <ScrollView
            style={styles.pickerList}
            contentContainerStyle={styles.pickerListContent}
            showsVerticalScrollIndicator={false}
          >
            {players.length ? (
              players.map((player) => {
                const currentSlot = assignedTo(player.id);
                const isCurrent = !!slot && assignments[slot.id] === player.id;
                return (
                  <Pressable
                    key={player.id}
                    accessibilityRole="button"
                    onPress={() => onChoose(player.id)}
                    style={({ pressed }) => [
                      styles.pickerPlayer,
                      {
                        backgroundColor: colors.card,
                        borderColor: isCurrent ? colors.primary : colors.border,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                    testID={`choose-player-${player.id}`}
                  >
                    <View
                      style={[
                        styles.pickerNumber,
                        {
                          backgroundColor: player.goalkeeper
                            ? colors.primary
                            : colors.secondary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pickerNumberText,
                          {
                            color: player.goalkeeper
                              ? colors.primaryForeground
                              : colors.primary,
                          },
                        ]}
                      >
                        {player.jerseyNumber || '—'}
                      </Text>
                    </View>
                    <View style={styles.pickerPlayerCopy}>
                      <Text style={[styles.pickerPlayerName, { color: colors.foreground }]}>
                        {displayName(player)}
                      </Text>
                      <Text style={[styles.pickerPlayerMeta, { color: colors.mutedForeground }]}>
                        {currentSlot && !isCurrent
                          ? `Currently at ${currentSlot.code} · tap to move`
                          : player.coachPositions.includes(slot?.code ?? 'ST')
                            ? 'Coach-approved position'
                            : player.preferredPositions.includes(slot?.code ?? 'ST')
                              ? 'Player preference'
                              : 'Available for this position'}
                      </Text>
                    </View>
                    {isCurrent ? (
                      <Feather name="check-circle" size={19} color={colors.primary} />
                    ) : (
                      <Feather
                        name="chevron-right"
                        size={18}
                        color={colors.mutedForeground}
                      />
                    )}
                  </Pressable>
                );
              })
            ) : (
              <View style={styles.noKeepers}>
                <Feather name="shield" size={20} color={colors.mutedForeground} />
                <Text style={[styles.noKeepersText, { color: colors.mutedForeground }]}>
                  No players are marked as goalkeepers yet. Add a player or turn on
                  their goalkeeper switch in the roster.
                </Text>
              </View>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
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
  content: { paddingHorizontal: 16, gap: 14 },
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
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  formationSuggestionLink: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 4 },
  formationSuggestionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  addLineupButton: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 13, height: 41, borderRadius: 12 },
  addLineupText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  controlToolbar: { flexDirection: 'row', gap: 7 },
  controlToolButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 11,
  },
  controlButtonCopy: { flex: 1, minWidth: 0 },
  controlToolText: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold },
  controlToolSummary: { fontSize: 9, fontWeight: TEXT_WEIGHT.semibold, marginTop: 1 },
  formationControls: { padding: 12, borderWidth: 1, borderRadius: 14, gap: 9 },
  formationHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  sectionHint: { fontSize: TEXT_SIZE.small, marginTop: 3 },
  shapePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
  },
  shapeText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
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
  autoTitle: { fontSize: 13, fontWeight: '800' },
  autoSubtitle: { fontSize: 9, opacity: 0.82, marginTop: 3 },
  addPlayersLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 4,
  },
  addPlayersText: { fontSize: 11, fontWeight: '700' },
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(13, 26, 17, 0.42)',
  },
  pickerSheet: {
    maxHeight: '78%',
    minHeight: 290,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingTop: 10,
    paddingHorizontal: 17,
  },
  sheetHandle: {
    width: 37,
    height: 4,
    borderRadius: 4,
    alignSelf: 'center',
    marginBottom: 17,
  },
  pickerHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 13 },
  pickerHeading: { flex: 1 },
  pickerEyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 1.2 },
  pickerTitle: { fontSize: 19, fontWeight: '800', marginTop: 2 },
  pickerSubtitle: { fontSize: 11, marginTop: 3 },
  closePicker: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  clearButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 11,
    marginBottom: 9,
  },
  clearText: { fontSize: 11, fontWeight: '700' },
  pickerList: { flexGrow: 0 },
  pickerListContent: { gap: 8, paddingBottom: 8 },
  pickerPlayer: {
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  pickerNumber: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerNumberText: { fontSize: 13, fontWeight: '800' },
  pickerPlayerCopy: { flex: 1 },
  pickerPlayerName: { fontSize: 12, fontWeight: '700' },
  pickerPlayerMeta: { fontSize: 9, marginTop: 3 },
  noKeepers: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  noKeepersText: { fontSize: 11, lineHeight: 17, textAlign: 'center' },
});
