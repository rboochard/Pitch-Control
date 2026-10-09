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
import { PlayerMarker } from '@/components/KitColors';
import { LineupDisplayControls } from '@/components/LineupDisplayControls';
import { lineupPlayerName } from '@/data/lineupDisplay';
import { sortBenchPlayersFirst } from '@/data/lineupPlayerSorting';
import { FormationSelector } from '@/components/FormationSelector';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';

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
    keeperAtTop,
    savedTeams,
    activeTeamId,
  } = useSquad();
  const fieldRows = keeperAtTop ? formation.rows : [...formation.rows].reverse();
  const teamName = savedTeams.find((team) => team.id === activeTeamId)?.name;
  const [selectedSlot, setSelectedSlot] = useState<FormationSlot | null>(null);
  const [pitchMode, setPitchMode] = useState<'lineup' | 'tactics'>('lineup');
  const [previewPhase, setPreviewPhase] = useState<'attack' | 'defense'>('attack');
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
            <View style={[styles.playerCount, { backgroundColor: colors.highlight }]}>
              <Text style={[styles.playerCountValue, { color: colors.highlightForeground }]}>
                {players.length}
              </Text>
              <Text style={[styles.playerCountLabel, { color: colors.highlightForeground }]}>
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
        <View style={{ flexDirection: 'row', gap: 6, marginTop: 6, marginBottom: 2 }}>
          {([{ id: 'lineup', label: 'Lineup' }, { id: 'tactics', label: 'Tactics' }] as const).map((mode) =>
            <Pressable key={mode.id} accessibilityRole="button" aria-pressed={pitchMode === mode.id}
              onPress={() => setPitchMode(mode.id)} testID={`pitch-mode-${mode.id}`}
              style={{ flex: 1, alignItems: 'center', paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: pitchMode === mode.id ? colors.primary : colors.border, backgroundColor: pitchMode === mode.id ? colors.primary : colors.secondary }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: pitchMode === mode.id ? colors.primaryForeground : colors.foreground }}>{mode.label}</Text>
            </Pressable>)}
        </View>
        {pitchMode === 'tactics' ? <PhaseBoard key={`${activeTeamId}-tactics`}
          phase={previewPhase} onPhaseChange={setPreviewPhase} /> :
        <View style={{ gap: 8 }}>
        <View style={[styles.pitch, { backgroundColor: colors.pitch }]}>
          <View style={[styles.pitchBorder, { borderColor: colors.pitchLine }]} />
          <View style={[styles.halfwayLine, { borderTopColor: colors.pitchLine }]} />
          <View style={[styles.centerCircle, { borderColor: colors.pitchLine }]} />
          <View style={[styles.centerDot, { backgroundColor: colors.pitchLine }]} />
          <View style={[styles.boxTop, { borderColor: colors.pitchLine }]} />
          <View style={[styles.boxBottom, { borderColor: colors.pitchLine }]} />
          <View style={[styles.goalTop, { borderColor: colors.pitchLine }]} />
          <View style={[styles.goalBottom, { borderColor: colors.pitchLine }]} />

          {fieldRows.map((formationRow, rowIndex) => (
            <View key={`${formation.id}-${formationRow.label}`} style={styles.fieldRow}>
              <View style={styles.fieldSlots}>
                {(keeperAtTop ? [...formationRow.slots].reverse() : formationRow.slots).map((slot) => {
                  const assignedPlayer = players.find(
                    (player) => player.id === assignments[slot.id],
                  );
                  return (
                    <FieldSlot
                      key={slot.id}
                      slot={slot}
                      player={assignedPlayer}
                      onPress={() => setSelectedSlot(slot)}
                    />
                  );
                })}
              </View>
              {rowIndex < formation.rows.length - 1 ? (
                <View style={styles.rowSpace} />
              ) : null}
            </View>
          ))}
        </View>
        </View>}

        {filledCount < 11 ? (
          <View style={[styles.openSlotsHint, { backgroundColor: colors.card }]}>
            <Feather name="info" size={15} color={colors.primary} />
            <Text style={[styles.openSlotsText, { color: colors.mutedForeground }]}>
              {11 - filledCount} {11 - filledCount === 1 ? 'spot is' : 'spots are'} open.
              {' '}Tap a position to choose a player.
            </Text>
          </View>
        ) : (
          <View style={[styles.completeHint, { backgroundColor: colors.accent }]}>
            <Feather name="check-circle" size={16} color={colors.accentForeground} />
            <Text style={[styles.completeText, { color: colors.accentForeground }]}>
              All eleven positions are filled.
            </Text>
          </View>
        )}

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
          <View style={[styles.autoIcon, { backgroundColor: colors.lime }]}>
            <Feather name="zap" size={17} color={colors.accentForeground} />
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

function FieldSlot({
  slot,
  player,
  onPress,
}: {
  slot: FormationSlot;
  player?: Player;
  onPress: () => void;
}) {
  const colors = useColors();
  const { kit, lineupDisplay } = useSquad();
  const name = player ? lineupPlayerName(player, lineupDisplay) : 'Add player';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        player
          ? `${slot.code}, ${displayName(player)}, number ${player.jerseyNumber || 'not set'}`
          : `Choose a player for ${slot.code}`
      }
      onPress={onPress}
      style={({ pressed }) => [
        styles.fieldSlot,
        {
          opacity: pressed ? 0.78 : 1,
          transform: [{ scale: pressed ? 0.96 : 1 }],
        },
      ]}
      testID={`lineup-slot-${slot.id}`}
    >
      <View
        style={[
          styles.playerMarker,
          {
            backgroundColor: player ? 'transparent' : 'rgba(255,255,255,0.12)',
            borderColor: player ? 'transparent' : 'rgba(255,255,255,0.42)',
          },
        ]}
      >
        {player ? (
          <PlayerMarker shape={lineupDisplay.markerShape} color={slot.code === 'GK' ? kit.keeper : kit.outfield}
            number={lineupDisplay.number ? player.jerseyNumber : ''} size={38} />
        ) : (
          <Feather name="plus" size={14} color={colors.pitchText} />
        )}
      </View>
      {!!name && <Text numberOfLines={1} style={[styles.fieldPlayerName, { color: colors.pitchText }]}>
        {name}
      </Text>}
      {(lineupDisplay.position || !player) && <Text style={[styles.fieldPosition, { color: colors.pitchLine }]}>
        {slot.code}
      </Text>}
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
                            ? colors.highlight
                            : colors.secondary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pickerNumberText,
                          {
                            color: player.goalkeeper
                              ? colors.highlightForeground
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
  pitch: {
    minHeight: 408,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 18,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  pitchBorder: {
    position: 'absolute',
    top: 8,
    bottom: 8,
    left: 8,
    right: 8,
    borderWidth: 1,
    borderRadius: 14,
    opacity: 0.55,
  },
  halfwayLine: {
    position: 'absolute',
    top: '50%',
    left: 8,
    right: 8,
    borderTopWidth: 1,
    opacity: 0.58,
  },
  centerCircle: {
    position: 'absolute',
    width: 82,
    height: 82,
    borderWidth: 1,
    borderRadius: 50,
    alignSelf: 'center',
    top: '50%',
    marginTop: -41,
    opacity: 0.58,
  },
  centerDot: {
    position: 'absolute',
    width: 4,
    height: 4,
    borderRadius: 3,
    alignSelf: 'center',
    top: '50%',
    marginTop: -2,
  },
  boxTop: {
    position: 'absolute',
    top: 8,
    width: 112,
    height: 30,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    alignSelf: 'center',
    opacity: 0.5,
  },
  boxBottom: {
    position: 'absolute',
    bottom: 8,
    width: 112,
    height: 30,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    alignSelf: 'center',
    opacity: 0.5,
  },
  goalTop: {
    position: 'absolute',
    top: 8,
    width: 48,
    height: 9,
    borderBottomWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    alignSelf: 'center',
    opacity: 0.5,
  },
  goalBottom: {
    position: 'absolute',
    bottom: 8,
    width: 48,
    height: 9,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    alignSelf: 'center',
    opacity: 0.5,
  },
  fieldRow: { flex: 1, zIndex: 1 },
  fieldSlots: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  rowSpace: { height: 1 },
  fieldSlot: {
    flex: 1,
    maxWidth: 68,
    minWidth: 43,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerMarker: {
    width: 31,
    height: 31,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerNumber: { fontSize: 11, fontWeight: '900' },
  fieldPlayerName: { maxWidth: '100%', fontSize: 10, fontWeight: TEXT_WEIGHT.semibold, marginTop: 4 },
  fieldPosition: { fontSize: 10, fontWeight: TEXT_WEIGHT.semibold, marginTop: 1 },
  openSlotsHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 11,
  },
  openSlotsText: { flex: 1, fontSize: 11, lineHeight: 16 },
  completeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 11,
  },
  completeText: { fontSize: 11, fontWeight: '700' },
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
