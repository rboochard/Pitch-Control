import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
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
import { useColors } from '@/hooks/useColors';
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
  } = useSquad();
  const teamName = savedTeams.find((team) => team.id === activeTeamId)?.name;
  const [selectedSlot, setSelectedSlot] = useState<FormationSlot | null>(null);
  const [pitchMode, setPitchMode] = useState<'lineup' | 'tactics'>('lineup');
  const [previewPhase, setPreviewPhase] = useState<'attack' | 'defense'>('attack');
  const [fullScreen, setFullScreen] = useState(false);
  const [activeControl, setActiveControl] = useState<'formation' | 'tactics' | 'display' | null>(null);
  const slots = useMemo(
    () => formation.rows.flatMap((formationRow) => formationRow.slots),
    [formation],
  );
  const filledCount = slots.filter(
    (slot) =>
      assignments[slot.id] &&
      players.some((player) => player.id === assignments[slot.id]),
  ).length;
  const topInset = Platform.OS === 'web' ? 16 : insets.top;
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

  const runAutoFill = () => {
    const nextAssignments = autoFillLineup(players, formation, tactics, modelProfile);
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
        getAutoFitScore(b, selectedSlot.code, { formationId: formation.id, tactics, modelProfile }) -
          getAutoFitScore(a, selectedSlot.code, { formationId: formation.id, tactics, modelProfile }) ||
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
          { paddingTop: topInset + 4, paddingBottom: bottomInset },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.headingCopy}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>
              PITCH CONTROL
            </Text>
            <Text style={[styles.title, { color: colors.foreground }]}>
              Lineup
            </Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              {teamName ?? 'Plan your team and tactics.'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <View style={[styles.playerCount, { backgroundColor: colors.primary }]}>
              <Text style={[styles.playerCountValue, { color: colors.primaryForeground }]}>
                {players.length}
              </Text>
              <Text style={[styles.playerCountLabel, { color: colors.primaryForeground }]}>
                IN SQUAD
              </Text>
            </View>
            <SettingsShortcut />
          </View>
        </View>

        <LineupManager key={activeTeamId ?? 'current-team'} />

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
          </View>
        ) : null}
        {activeControl === 'tactics' ? (
          <TacticalControls
            showFormation={false}
            initiallyOpen
            onEdit={(phase) => {
              setPitchMode('tactics');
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

        <View style={styles.lineupSummary}>
          <View style={styles.summaryLeft}>
            <View style={[styles.liveDot, { backgroundColor: colors.primary }]} />
            <Text style={[styles.summaryTitle, { color: colors.foreground }]}>
              Your lineup
            </Text>
          </View>
          <Text style={[styles.progressText, { color: colors.mutedForeground }]}>
            <Text style={[styles.progressNumber, { color: colors.primary }]}>
              {filledCount}
            </Text>
            {' / 11 selected'}
          </Text>
        </View>
        <View style={styles.pitchToolbar}>
          <PitchModeSelector mode={pitchMode} onChange={setPitchMode} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open pitch in full screen"
            onPress={() => setFullScreen(true)}
            style={[styles.fullScreenButton, { backgroundColor: colors.card, borderColor: colors.border }]}
            testID="enter-fullscreen"
          >
            <Feather name="maximize-2" size={17} color={colors.foreground} />
          </Pressable>
        </View>
        {pitchMode === 'tactics' ? (
          <PhaseBoard
            key={`${activeTeamId}-tactics`}
            phase={previewPhase}
            onPhaseChange={setPreviewPhase}
          />
        ) : (
          <LineupPitch onSelectSlot={setSelectedSlot} />
        )}

        {filledCount < 11 ? (
          <View style={[styles.openSlotsHint, { backgroundColor: colors.card }]}>
            <Feather name="info" size={15} color={colors.primary} />
            <Text style={[styles.openSlotsText, { color: colors.mutedForeground }]}>
              {11 - filledCount} {11 - filledCount === 1 ? 'spot is' : 'spots are'} open.
              {' '}Tap a position to choose a player.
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
              Coach fit, preferences & ratings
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
          <View
            style={[
              styles.fullScreenStage,
              {
                paddingTop: fullScreenTopInset + 52,
                paddingBottom: fullScreenBottomInset + 8,
              },
            ]}
          >
            <View style={[styles.fullScreenControls, { top: fullScreenTopInset + 8 }]}>
              {pitchMode === 'tactics' ? (
                <FullScreenPhaseSelector phase={previewPhase} onChange={setPreviewPhase} />
              ) : (
                <Text style={[styles.fullScreenModeLabel, { color: colors.foreground }]}>Lineup</Text>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Exit full screen"
                onPress={() => setFullScreen(false)}
                style={[
                  styles.fullScreenExit,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                testID="exit-fullscreen"
              >
                <Feather name="x" size={16} color={colors.foreground} />
                <Text style={[styles.fullScreenExitText, { color: colors.foreground }]}>
                  Exit
                </Text>
              </Pressable>
            </View>
            {pitchMode === 'tactics' ? (
              <PhaseBoard
                key={`${activeTeamId}-tactics-fullscreen`}
                phase={previewPhase}
                onPhaseChange={setPreviewPhase}
                compact
                pitchSize={fullScreenPitchSize}
              />
            ) : (
              <LineupPitch
                onSelectSlot={setSelectedSlot}
                pitchSize={fullScreenPitchSize}
              />
            )}
          </View>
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

function PitchModeSelector({
  mode,
  onChange,
  testIDSuffix,
}: {
  mode: 'lineup' | 'tactics';
  onChange: (mode: 'lineup' | 'tactics') => void;
  testIDSuffix?: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.pitchModeSelector}>
      {([
        { id: 'lineup' as const, label: 'Lineup' },
        { id: 'tactics' as const, label: 'Tactics' },
      ]).map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={`Show ${item.label.toLowerCase()} view`}
          accessibilityState={{ selected: mode === item.id }}
          aria-pressed={mode === item.id}
          onPress={() => onChange(item.id)}
          style={[
            styles.pitchModeButton,
            {
              borderColor: mode === item.id ? colors.primary : colors.border,
              backgroundColor: mode === item.id ? colors.primary : colors.secondary,
            },
          ]}
          testID={`pitch-mode-${item.id}${testIDSuffix ? `-${testIDSuffix}` : ''}`}
        >
          <Text
            style={{
              fontSize: 14,
              fontWeight: '700',
              color: mode === item.id ? colors.primaryForeground : colors.foreground,
            }}
          >
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function FullScreenPhaseSelector({
  phase,
  onChange,
}: {
  phase: 'attack' | 'defense';
  onChange: (phase: 'attack' | 'defense') => void;
}) {
  const colors = useColors();
  return (
    <View style={styles.fullScreenPhaseSelector}>
      {([
        { id: 'attack' as const, label: 'Offense' },
        { id: 'defense' as const, label: 'Defense' },
      ]).map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={`Show ${item.label.toLowerCase()} positioning`}
          accessibilityState={{ selected: phase === item.id }}
          aria-pressed={phase === item.id}
          onPress={() => onChange(item.id)}
          style={[
            styles.fullScreenPhaseButton,
            {
              backgroundColor: phase === item.id ? colors.primary : colors.card,
              borderColor: phase === item.id ? colors.primary : colors.border,
            },
          ]}
          testID={`fullscreen-phase-${item.id}`}
        >
          <Text
            style={{
              fontSize: 11,
              fontWeight: '700',
              color: phase === item.id ? colors.primaryForeground : colors.foreground,
            }}
          >
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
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
  header: { minHeight: 64, flexDirection: 'row', alignItems: 'center' },
  headingCopy: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  eyebrow: { fontSize: 9, fontWeight: '800', letterSpacing: 1.6 },
  title: { fontSize: TEXT_SIZE.page, fontWeight: TEXT_WEIGHT.heavy, letterSpacing: -0.5, marginTop: 2 },
  subtitle: { fontSize: TEXT_SIZE.small, marginTop: 4 },
  playerCount: {
    minWidth: 58,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 15,
  },
  playerCountValue: { fontSize: 19, fontWeight: '800', lineHeight: 21 },
  playerCountLabel: {
    fontSize: 7,
    fontWeight: '800',
    letterSpacing: 0.65,
    marginTop: 3,
  },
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
  lineupSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  summaryLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  liveDot: { width: 7, height: 7, borderRadius: 5 },
  summaryTitle: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.heavy },
  progressText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  progressNumber: { fontWeight: TEXT_WEIGHT.heavy },
  pitchToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
    marginBottom: 2,
  },
  pitchModeSelector: { flex: 1, flexDirection: 'row', gap: 6 },
  pitchModeButton: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 9,
    borderWidth: 1,
  },
  fullScreenButton: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 11,
  },
  fullScreenModal: { flex: 1 },
  fullScreenControls: {
    position: 'absolute',
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    zIndex: 2,
  },
  fullScreenModeLabel: { flex: 1, fontSize: 14, fontWeight: '800' },
  fullScreenPhaseSelector: { flex: 1, flexDirection: 'row', gap: 6 },
  fullScreenPhaseButton: {
    flex: 1,
    minHeight: 36,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 9,
    borderRadius: 9,
    borderWidth: 1,
  },
  fullScreenExit: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: 11,
    borderWidth: 1,
  },
  fullScreenExitText: { fontSize: 12, fontWeight: '700' },
  fullScreenStage: {
    flex: 1,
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
