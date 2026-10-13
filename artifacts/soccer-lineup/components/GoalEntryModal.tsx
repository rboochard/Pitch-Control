import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import {
  ASSIST_TYPE_OPTIONS,
  GOAL_TYPE_OPTIONS,
  type AssistType,
  type GoalType,
} from '@/data/gameday';
import { FORMATIONS, type Player } from '@/data/squad';
import type { MatchStarter } from '@/data/gameday';
import { lineupPlayerName } from '@/data/lineupDisplay';
import { PlayerMarker } from '@/components/KitColors';
import { useSquad } from '@/store/SquadContext';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { usePitchColors } from '@/hooks/usePitchColors';

type GoalSelectionStage = 'scorer' | 'assist';

interface GoalEntryModalProps {
  visible: boolean;
  players: Player[];
  onFieldPlayers?: MatchStarter[];
  matchFormationId?: string | null;
  initialScorerId?: string | null;
  onClose: () => void;
  onSave: (
    scorerPlayerId: string,
    assisterPlayerId: string | null,
    type: GoalType,
    assistType: AssistType | null,
    notes: string,
  ) => string | null;
}

function playerLabel(player: Player): string {
  const name = player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Unnamed player';
  return player.jerseyNumber.trim() ? `#${player.jerseyNumber.trim()} ${name}` : name;
}

function darkenHex(color: string, factor = 0.9): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const channels = color.slice(1).match(/.{2}/g);
  if (!channels) return color;
  return `#${channels.map((channel) =>
    Math.round(Number.parseInt(channel, 16) * factor).toString(16).padStart(2, '0'),
  ).join('')}`;
}

export function GoalEntryModal({
  visible,
  players,
  onFieldPlayers = [],
  matchFormationId = null,
  initialScorerId,
  onClose,
  onSave,
}: GoalEntryModalProps) {
  const colors = usePitchColors();
  const { kit, lineupDisplay, keeperAtTop, formation: teamFormation } = useSquad();
  const displayKit = {
    outfield: darkenHex(kit.outfield),
    keeper: darkenHex(kit.keeper),
  };
  const [scorerId, setScorerId] = useState<string | null>(null);
  const [assisterId, setAssisterId] = useState<string | null>(null);
  const [selectionStage, setSelectionStage] = useState<GoalSelectionStage>('scorer');
  const [formationExpanded, setFormationExpanded] = useState(true);
  const [benchExpanded, setBenchExpanded] = useState(onFieldPlayers.length === 0);
  const [goalType, setGoalType] = useState<GoalType>('open-play');
  const [assistType, setAssistType] = useState<AssistType | null>(null);
  const [notes, setNotes] = useState('');
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const validInitialScorerId = initialScorerId && players.some((player) => player.id === initialScorerId)
    ? initialScorerId
    : null;
  const activeFormation = FORMATIONS.find((candidate) => candidate.id === matchFormationId) ??
    FORMATIONS.find((candidate) => {
      const slots = candidate.rows.flatMap((row) => row.slots);
      const startersBySlot = new Map(onFieldPlayers.map((starter) => [starter.slotId, starter]));
      return slots.length === onFieldPlayers.length &&
        slots.every((slot) => startersBySlot.get(slot.id)?.positionCode === slot.code);
    }) ?? teamFormation;
  const formationRows = keeperAtTop ? activeFormation.rows : [...activeFormation.rows].reverse();
  const visibleFormationRows = formationRows.map((row) => ({
    ...row,
    slots: keeperAtTop ? [...row.slots].reverse() : [...row.slots],
  }));
  const onFieldIds = new Set(onFieldPlayers.map((starter) => starter.playerId));
  const startersBySlot = new Map(onFieldPlayers.map((starter) => [starter.slotId, starter]));
  const displayedSlotIds = new Set(visibleFormationRows.flatMap((row) => row.slots.map((slot) => slot.id)));
  const unmatchedOnField = onFieldPlayers.filter((starter) => !displayedSlotIds.has(starter.slotId));
  const benchPlayers = players.filter((player) => !onFieldIds.has(player.id));
  const selectedScorer = players.find((player) => player.id === scorerId);
  const selectedAssister = players.find((player) => player.id === assisterId);

  useEffect(() => {
    if (visible) {
      setScorerId(validInitialScorerId);
      setAssisterId(null);
      setSelectionStage(validInitialScorerId ? 'assist' : 'scorer');
      setFormationExpanded(true);
      setBenchExpanded(onFieldPlayers.length === 0);
      setGoalType('open-play');
      setAssistType(null);
      setNotes('');
      setNotesExpanded(false);
      setIssue(null);
    }
  }, [visible, validInitialScorerId, onFieldPlayers.length]);

  const choosePlayer = (playerId: string) => {
    if (!onFieldIds.has(playerId)) setBenchExpanded(true);
    if (selectionStage === 'scorer') {
      setScorerId(playerId);
      if (assisterId === playerId) {
        setAssisterId(null);
        setAssistType(null);
      }
      setSelectionStage('assist');
    } else if (playerId !== scorerId) {
      setAssisterId(playerId);
      setFormationExpanded(false);
    }
    setIssue(null);
  };

  function renderPlayer(player: Player, positionCode: string | null = null) {
    const assignedRole = scorerId === player.id ? 'scorer' : assisterId === player.id ? 'assist' : null;
    const selected = assignedRole !== null;
    const name = lineupPlayerName(player, lineupDisplay) || player.nickname.trim() || player.firstName.trim() || 'Player';
    return (
      <Pressable
        key={player.id}
        accessibilityRole="button"
        accessibilityLabel={`${playerLabel(player)}${positionCode ? `, ${positionCode}` : ', bench'}${assignedRole ? `, ${assignedRole === 'scorer' ? 'goal scorer' : 'assist'}` : ''}`}
        accessibilityState={{ selected }}
        disabled={selectionStage === 'assist' && player.id === scorerId}
        onPress={() => choosePlayer(player.id)}
        style={({ pressed }) => [styles.formationPlayer, { opacity: pressed ? 0.72 : 1 }]}
      >
        <View style={[
          styles.markerWrap,
          selected ? { borderColor: colors.primary, backgroundColor: colors.secondary } : null,
        ]}>
          <PlayerMarker
            shape={lineupDisplay.markerShape}
            color={positionCode === 'GK' ? displayKit.keeper : displayKit.outfield}
            number={lineupDisplay.number ? player.jerseyNumber : ''}
            size={38}
          />
          {assignedRole ? (
            <View style={[styles.markerBadge, { backgroundColor: colors.primary }]}>
              <Text style={[styles.markerBadgeText, { color: colors.primaryForeground }]}>
                {assignedRole === 'scorer' ? 'G' : 'A'}
              </Text>
            </View>
          ) : null}
        </View>
        <Text numberOfLines={1} style={[styles.formationPlayerName, { color: positionCode ? colors.pitchText : colors.foreground }]}>
          {positionCode ? `${name} · ${positionCode}` : name}
        </Text>
        {assignedRole ? (
          <Text style={[styles.assignedRole, { color: colors.primary }]}>
            {assignedRole === 'scorer' ? 'SCORER' : 'ASSIST'}
          </Text>
        ) : null}
      </Pressable>
    );
  }

  const save = () => {
    if (!scorerId) {
      setIssue('Select the player who scored.');
      return;
    }
    const error = onSave(scorerId, assisterId, goalType, assistType, notes);
    if (error) {
      setIssue(error);
      return;
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>MATCH STATS</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>Log a goal</Text>
            </View>
            <View style={styles.headerActions}>
              <Pressable accessibilityRole="button" accessibilityLabel="Add goal" testID="goal-add"
                onPress={save} style={[styles.headerSave, { backgroundColor: colors.primary, opacity: players.length ? 1 : 0.55 }]}>
                <Text style={[styles.headerSaveText, { color: colors.primaryForeground }]}>Add</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Close goal form" testID="goal-modal-close"
                onPress={onClose} style={styles.iconButton}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
          <KeyboardAwareScrollViewCompat
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {players.length > 0 && formationExpanded ? (
              <>
                <View style={styles.stageSwitch}>
                  {([
                    ['scorer', 'Scorer'],
                    ['assist', 'Assist'],
                  ] as const).map(([stage, label]) => {
                    const selected = selectionStage === stage;
                    const disabled = stage === 'assist' && !scorerId;
                    return (
                      <Pressable
                        key={stage}
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled }}
                        disabled={disabled}
                        onPress={() => { setSelectionStage(stage); setFormationExpanded(true); }}
                        style={[
                          styles.stageOption,
                          {
                            backgroundColor: selected ? colors.primary : colors.card,
                            borderColor: selected ? colors.primary : colors.border,
                            opacity: disabled ? 0.55 : 1,
                          },
                        ]}
                      >
                        <Text style={[styles.stageOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.selectionHint, { color: colors.mutedForeground }]}>
                  {selectionStage === 'scorer'
                    ? 'Choose the goal scorer.'
                    : 'Choose an assist, or leave it unassigned.'}
                </Text>
              </>
            ) : null}

            {players.length ? (
              <View style={styles.playerPickerSection}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: formationExpanded }}
                  accessibilityLabel={`${formationExpanded ? 'Collapse' : 'Edit'} player selection`}
                  onPress={() => setFormationExpanded((expanded) => !expanded)}
                  style={[styles.playerPickerHeader, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="goal-picker-formation-toggle"
                >
                  <View style={styles.playerPickerHeaderCopy}>
                    <Text style={[styles.playerPickerTitle, { color: colors.foreground }]}>Players</Text>
                    {!formationExpanded ? (
                      <Text numberOfLines={1} style={[styles.playerPickerSummary, { color: colors.mutedForeground }]}>
                        {selectedScorer ? playerLabel(selectedScorer) : 'Choose scorer'}
                        {scorerId ? ` · Assist: ${selectedAssister ? playerLabel(selectedAssister) : 'None'}` : ''}
                      </Text>
                    ) : null}
                  </View>
                  <Feather name={formationExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
                </Pressable>
                {formationExpanded ? (
                  <>
                    {selectionStage === 'assist' ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: assisterId === null }}
                        onPress={() => {
                          setAssisterId(null);
                          setAssistType(null);
                          setFormationExpanded(false);
                          setIssue(null);
                        }}
                        style={[
                          styles.noAssistOption,
                          {
                            backgroundColor: assisterId === null ? colors.secondary : colors.card,
                            borderColor: assisterId === null ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        <Text style={[styles.playerOptionText, { color: assisterId === null ? colors.primary : colors.foreground }]}>
                          No assist
                        </Text>
                      </Pressable>
                    ) : null}
                    <View style={[
                      styles.formationPitch,
                      { backgroundColor: colors.pitch, borderColor: colors.pitchLine },
                    ]}>
                      {visibleFormationRows.map((row) => {
                        const groupPlayers = row.slots.flatMap((slot) => {
                          const starter = startersBySlot.get(slot.id);
                          const player = starter && players.find((candidate) => candidate.id === starter.playerId);
                          return starter && player ? [{ starter, player }] : [];
                        });
                        if (!groupPlayers.length) return null;
                        return (
                          <View key={row.label} style={styles.formationLine}>
                            <View style={styles.formationLinePlayers}>
                              {groupPlayers.map(({ player, starter }) => renderPlayer(player, starter.positionCode))}
                            </View>
                          </View>
                        );
                      })}
                      {unmatchedOnField.length ? (
                        <View style={styles.formationLine}>
                          <View style={styles.formationLinePlayers}>
                            {unmatchedOnField.map((starter) => {
                              const player = players.find((candidate) => candidate.id === starter.playerId);
                              return player ? renderPlayer(player, starter.positionCode) : null;
                            })}
                          </View>
                        </View>
                      ) : null}
                      {!onFieldPlayers.length ? (
                        <Text style={[styles.hint, { color: colors.pitchText, padding: 12 }]}>
                          No match lineup is set. Choose a player from the expanded roster below.
                        </Text>
                      ) : null}
                    </View>
                    {benchPlayers.length ? (
                      <View style={[styles.benchGroup, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ expanded: benchExpanded }}
                          accessibilityLabel={`${onFieldPlayers.length ? 'Bench' : 'Roster'}, ${benchPlayers.length} players`}
                          onPress={() => setBenchExpanded((expanded) => !expanded)}
                          style={styles.benchHeader}
                          testID="goal-picker-bench-toggle"
                        >
                          <Text style={[styles.benchTitle, { color: colors.mutedForeground }]}>
                            {onFieldPlayers.length ? 'Bench' : 'Roster'} · {benchPlayers.length}
                          </Text>
                          <Feather name={benchExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
                        </Pressable>
                        {benchExpanded ? (
                          <View style={styles.formationLinePlayers}>
                            {benchPlayers
                              .filter((player) => selectionStage !== 'assist' || player.id !== scorerId)
                              .map((player) => renderPlayer(player))}
                          </View>
                        ) : null}
                      </View>
                    ) : null}
                  </>
                ) : null}
              </View>
            ) : (
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Add players to this team’s roster before recording who scored.
              </Text>
            )}

            <View style={styles.eventDetails}>
              {scorerId ? (
                <View style={styles.goalTypeSection}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 6 }]}>Goal type</Text>
                  <View style={styles.goalTypes}>
                    {GOAL_TYPE_OPTIONS.map((option) => {
                      const selected = goalType === option.id;
                      return (
                        <Pressable
                          key={option.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => setGoalType(option.id)}
                          style={[
                            styles.goalType,
                            {
                              backgroundColor: selected ? colors.secondary : colors.card,
                              borderColor: selected ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text style={[styles.goalTypeText, { color: selected ? colors.primary : colors.foreground }]}>
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {assisterId ? (
                <View style={styles.goalTypeSection}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 6 }]}>Assist type · optional</Text>
                  <View style={styles.goalTypes}>
                    {ASSIST_TYPE_OPTIONS.map((option) => {
                      const selected = assistType === option.id;
                      return (
                        <Pressable
                          key={option.id}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          onPress={() => setAssistType(option.id)}
                          style={[
                            styles.goalType,
                            {
                              backgroundColor: selected ? colors.secondary : colors.card,
                              borderColor: selected ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text style={[styles.goalTypeText, { color: selected ? colors.primary : colors.foreground }]}>
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {scorerId ? (
                <View style={[styles.goalEntrySummary, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: colors.primary }]}>GOAL</Text>
                    <Text numberOfLines={1} style={[styles.summaryName, { color: colors.foreground }]}>
                      {selectedScorer ? playerLabel(selectedScorer) : 'Selected scorer'}
                    </Text>
                    <Text numberOfLines={1} style={[styles.summaryType, { color: colors.mutedForeground }]}>
                      {GOAL_TYPE_OPTIONS.find((option) => option.id === goalType)?.label ?? 'Open play'}
                    </Text>
                  </View>
                  <View style={[styles.summaryDivider, { backgroundColor: colors.border }]} />
                  <View style={styles.summaryRow}>
                    <Text style={[styles.summaryLabel, { color: colors.primary }]}>ASSIST</Text>
                    <Text numberOfLines={1} style={[styles.summaryName, { color: colors.foreground }]}>
                      {assisterId
                        ? selectedAssister ? playerLabel(selectedAssister) : 'Selected player'
                        : 'None'}
                    </Text>
                    {assisterId && assistType ? (
                      <Text numberOfLines={1} style={[styles.summaryType, { color: colors.mutedForeground }]}>
                        {ASSIST_TYPE_OPTIONS.find((option) => option.id === assistType)?.label}
                      </Text>
                    ) : assisterId ? (
                      <Text numberOfLines={1} style={[styles.summaryType, { color: colors.mutedForeground }]}>
                        Type not set
                      </Text>
                    ) : null}
                  </View>
                </View>
              ) : null}
            </View>

            <View style={styles.notesSection}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: notesExpanded }}
                onPress={() => setNotesExpanded((expanded) => !expanded)}
                style={styles.notesToggle}
                testID="goal-notes-toggle"
              >
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 0 }]}>Notes (optional)</Text>
                <Feather name={notesExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
              </Pressable>
              {notesExpanded ? (
                <TextInput
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="Add a detail about the goal"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={240}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                  style={[
                    styles.notesInput,
                    { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                  testID="goal-notes"
                />
              ) : null}
            </View>
            {issue ? <Text accessibilityRole="alert" style={[styles.issue, { color: colors.destructive }]}>{issue}</Text> : null}
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
  },
  sheet: {
    maxHeight: '94%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    paddingTop: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  headerSave: { minHeight: 38, minWidth: 54, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  headerSaveText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.3 },
  title: { fontSize: 22, fontWeight: TEXT_WEIGHT.bold },
  iconButton: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 10, paddingBottom: 8 },
  goalTypeSection: { marginBottom: 10 },
  eventDetails: { marginTop: 4 },
  playerPickerSection: { marginBottom: 6 },
  playerPickerHeader: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, marginBottom: 5 },
  playerPickerHeaderCopy: { flex: 1, minWidth: 0, gap: 1 },
  playerPickerTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  playerPickerSummary: { fontSize: TEXT_SIZE.caption },
  stageSwitch: { flexDirection: 'row', gap: 8 },
  stageOption: { flex: 1, minHeight: 38, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stageOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  selectionHint: { fontSize: TEXT_SIZE.small, marginTop: 5, marginBottom: 8 },
  goalEntrySummary: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, gap: 6, marginBottom: 4 },
  summaryRow: { minHeight: 24, flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  summaryName: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  summaryType: { flexShrink: 0, maxWidth: '32%', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'right' },
  summaryDivider: { height: StyleSheet.hairlineWidth },
  noAssistOption: { alignSelf: 'flex-start', minHeight: 34, justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginBottom: 8 },
  formationPitch: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', paddingHorizontal: 5, paddingVertical: 3, marginTop: 2, marginBottom: 8 },
  formationLine: { minHeight: 52, justifyContent: 'center' },
  formationLinePlayers: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', flexWrap: 'wrap', rowGap: 2 },
  formationPlayer: { flex: 1, minWidth: 52, maxWidth: 82, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  markerWrap: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center' },
  markerBadge: { position: 'absolute', top: -3, right: -4, minWidth: 15, height: 15, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  markerBadgeText: { fontSize: 9, fontWeight: TEXT_WEIGHT.bold, lineHeight: 11 },
  formationPlayerName: { maxWidth: '100%', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center', marginTop: -1 },
  assignedRole: { fontSize: 8, fontWeight: TEXT_WEIGHT.bold, lineHeight: 10 },
  benchGroup: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 3, marginBottom: 3, gap: 2 },
  benchHeader: { minHeight: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 3 },
  benchTitle: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, marginBottom: 6 },
  playerOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center', lineHeight: 17 },
  notesInput: { minHeight: 58, borderWidth: 1, borderRadius: 12, padding: 9, fontSize: TEXT_SIZE.body },
  notesSection: { marginTop: 10, marginBottom: 2 },
  notesToggle: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 3 },
  goalTypes: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  goalType: {
    width: '31.5%',
    minHeight: 32,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  goalTypeText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  issue: { marginTop: 12, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
