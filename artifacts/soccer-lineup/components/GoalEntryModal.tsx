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

type GoalSelectionStage = 'scorer' | 'assist' | 'details';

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
  const [benchExpanded, setBenchExpanded] = useState(onFieldPlayers.length === 0);
  const [goalType, setGoalType] = useState<GoalType>('open-play');
  const [assistType, setAssistType] = useState<AssistType | null>(null);
  const [openTypeSelector, setOpenTypeSelector] = useState<'goal' | 'assist' | null>(null);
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
      setBenchExpanded(onFieldPlayers.length === 0);
      setGoalType('open-play');
      setAssistType(null);
      setOpenTypeSelector(null);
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
        setSelectionStage('assist');
      } else {
        setSelectionStage(assisterId ? 'details' : 'assist');
      }
    } else if (playerId !== scorerId) {
      setAssisterId(playerId);
      setSelectionStage('details');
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

  const renderTypeSelector = (
    kind: 'goal' | 'assist',
    label: string,
    value: string | null,
    options: readonly { id: string; label: string }[],
    optional = false,
  ) => {
    const expanded = openTypeSelector === kind;
    const selectedLabel = options.find((option) => option.id === value)?.label ?? 'Choose a type';
    const testIdPrefix = kind === 'goal' ? 'goal-type' : 'assist-type';

    return (
      <View style={styles.typeSelectorSection}>
        <Text style={[styles.typeSelectorTitle, { color: colors.foreground }]}>
          {label}{optional ? <Text style={{ color: colors.mutedForeground }}> · optional</Text> : null}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${expanded ? 'Close' : 'Change'} ${label.toLowerCase()}`}
          accessibilityState={{ expanded }}
          onPress={() => {
            setOpenTypeSelector((current) => current === kind ? null : kind);
            setIssue(null);
          }}
          style={[
            styles.typeSelectorRow,
            {
              backgroundColor: expanded ? colors.secondary : colors.card,
              borderColor: expanded ? colors.primary : colors.border,
              borderBottomLeftRadius: expanded ? 0 : 11,
              borderBottomRightRadius: expanded ? 0 : 11,
            },
          ]}
          testID={`${testIdPrefix}-toggle`}
        >
          <Text
            numberOfLines={1}
            style={[styles.typeSelectorValue, { color: value ? colors.primary : colors.mutedForeground }]}
          >
            {selectedLabel}
          </Text>
          <View style={styles.typeSelectorActions}>
            <Text style={[styles.typeSelectorActionText, { color: colors.mutedForeground }]}>
              {expanded ? 'Close' : value ? 'Change' : 'Choose'}
            </Text>
            <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={colors.mutedForeground} />
          </View>
        </Pressable>
        {expanded ? (
          <View style={[styles.typeSelectorOptions, { borderColor: colors.primary }]}>
            {options.map((option) => {
              const selected = value === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={option.label}
                  onPress={() => {
                    if (kind === 'goal') setGoalType(option.id as GoalType);
                    else setAssistType(option.id as AssistType);
                    setOpenTypeSelector(null);
                    setIssue(null);
                  }}
                  style={[
                    styles.typeSelectorOption,
                    { backgroundColor: selected ? colors.secondary : colors.background },
                  ]}
                  testID={`${testIdPrefix}-option-${option.id}`}
                >
                  <Text style={[styles.typeSelectorOptionText, { color: selected ? colors.primary : colors.foreground }]}>
                    {option.label}
                  </Text>
                  {selected ? <Feather name="check" size={16} color={colors.primary} /> : null}
                </Pressable>
              );
            })}
            {kind === 'assist' && value ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear assist type"
                onPress={() => {
                  setAssistType(null);
                  setOpenTypeSelector(null);
                  setIssue(null);
                }}
                style={[styles.typeSelectorClear, { backgroundColor: colors.background }]}
                testID="assist-type-clear"
              >
                <Text style={[styles.typeSelectorClearText, { color: colors.mutedForeground }]}>Clear assist type</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  const currentStep = selectionStage === 'scorer' ? 1 : selectionStage === 'assist' ? 2 : 3;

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
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add goal"
                testID="goal-add"
                onPress={save}
                style={[styles.headerSave, { backgroundColor: colors.primary, opacity: players.length ? 1 : 0.55 }]}
              >
                <Text style={[styles.headerSaveText, { color: colors.primaryForeground }]}>Add Goal</Text>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel="Close goal form" testID="goal-modal-close"
                onPress={onClose} style={styles.iconButton}>
                <Feather name="x" size={22} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
          <KeyboardAwareScrollViewCompat
            style={styles.scroll}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <View style={styles.progressRow} accessibilityLabel={`Goal entry step ${currentStep} of 3`}>
              {[
                { label: 'Scorer', index: 1 },
                { label: 'Assist', index: 2 },
                { label: 'Details', index: 3 },
              ].map(({ label, index }) => {
                const completed = index < currentStep;
                const active = index === currentStep;
                return (
                  <View key={label} style={styles.progressItem}>
                    <View style={[
                      styles.progressNumber,
                      {
                        backgroundColor: completed || active ? colors.primary : colors.card,
                        borderColor: completed || active ? colors.primary : colors.border,
                      },
                    ]}>
                      {completed ? (
                        <Feather name="check" size={11} color={colors.primaryForeground} />
                      ) : (
                        <Text style={[styles.progressNumberText, { color: active ? colors.primaryForeground : colors.mutedForeground }]}>
                          {index}
                        </Text>
                      )}
                    </View>
                    <Text style={[
                      styles.progressLabel,
                      { color: active ? colors.foreground : colors.mutedForeground },
                    ]}>
                      {label}
                    </Text>
                    {index < 3 ? <View style={[styles.progressConnector, { backgroundColor: completed ? colors.primary : colors.border }]} /> : null}
                  </View>
                );
              })}
            </View>

            <View style={[styles.selectedPlayersCard, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectionStage === 'scorer' }}
                accessibilityLabel={`${selectedScorer ? 'Change' : 'Choose'} goal scorer`}
                onPress={() => { setSelectionStage('scorer'); setOpenTypeSelector(null); setIssue(null); }}
                style={styles.selectedPlayerRow}
                testID="goal-change-scorer"
              >
                <View style={[styles.selectionIndex, { backgroundColor: scorerId ? colors.primary : colors.card, borderColor: scorerId ? colors.primary : colors.border }]}>
                  {scorerId ? <Feather name="check" size={12} color={colors.primaryForeground} /> : <Text style={[styles.selectionIndexText, { color: colors.mutedForeground }]}>1</Text>}
                </View>
                <View style={styles.selectedPlayerCopy}>
                  <Text style={[styles.selectedPlayerLabel, { color: colors.mutedForeground }]}>SCORER</Text>
                  <Text numberOfLines={1} style={[styles.selectedPlayerName, { color: colors.foreground }]}>
                    {selectedScorer ? playerLabel(selectedScorer) : 'Choose player'}
                  </Text>
                </View>
                <Text style={[styles.changeText, { color: colors.primary }]}>{selectedScorer ? 'Change' : 'Select'}</Text>
              </Pressable>
              <View style={[styles.selectedPlayerDivider, { backgroundColor: colors.border }]} />
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: selectionStage === 'assist', disabled: !scorerId }}
                accessibilityLabel={`${selectedAssister ? 'Change' : 'Choose'} assist`}
                disabled={!scorerId}
                onPress={() => { setSelectionStage('assist'); setOpenTypeSelector(null); setIssue(null); }}
                style={[styles.selectedPlayerRow, !scorerId ? styles.disabledRow : null]}
                testID="goal-change-assist"
              >
                <View style={[styles.selectionIndex, { backgroundColor: assisterId ? colors.primary : colors.card, borderColor: assisterId ? colors.primary : colors.border }]}>
                  {assisterId ? <Feather name="check" size={12} color={colors.primaryForeground} /> : <Text style={[styles.selectionIndexText, { color: colors.mutedForeground }]}>2</Text>}
                </View>
                <View style={styles.selectedPlayerCopy}>
                  <Text style={[styles.selectedPlayerLabel, { color: colors.mutedForeground }]}>ASSIST · OPTIONAL</Text>
                  <Text numberOfLines={1} style={[styles.selectedPlayerName, { color: colors.foreground }]}>
                    {selectedAssister
                      ? playerLabel(selectedAssister)
                      : selectionStage === 'details' ? 'No assist' : 'Choose a player or skip'}
                  </Text>
                </View>
                {scorerId ? <Text style={[styles.changeText, { color: colors.primary }]}>{selectionStage === 'details' ? 'Change' : 'Select'}</Text> : null}
              </Pressable>
            </View>

            {players.length > 0 && selectionStage !== 'details' ? (
              <View style={styles.playerPickerSection}>
                <View style={styles.pickerHeading}>
                  <Text style={[styles.playerPickerTitle, { color: colors.foreground }]}>
                    {selectionStage === 'scorer' ? 'Choose the scorer' : 'Choose an assist'}
                  </Text>
                  <Text style={[styles.selectionHint, { color: colors.mutedForeground }]}>
                    {selectionStage === 'scorer'
                      ? 'Tap the player who scored.'
                      : 'Tap an assister, or choose No assist.'}
                  </Text>
                </View>
                {players.length > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{
                      selected: selectionStage === 'assist' && assisterId === null,
                      disabled: selectionStage !== 'assist',
                    }}
                    disabled={selectionStage !== 'assist'}
                    onPress={() => {
                      setAssisterId(null);
                      setAssistType(null);
                      setSelectionStage('details');
                      setIssue(null);
                    }}
                    style={[
                      styles.noAssistOption,
                      {
                        backgroundColor: selectionStage === 'assist' && assisterId === null ? colors.secondary : colors.card,
                        borderColor: selectionStage === 'assist' && assisterId === null ? colors.primary : colors.border,
                        opacity: selectionStage === 'assist' ? 1 : 0.6,
                      },
                    ]}
                    testID="goal-no-assist"
                  >
                    <Text style={[styles.playerOptionText, { color: selectionStage === 'assist' && assisterId === null ? colors.primary : colors.foreground }]}>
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
                      No match lineup is set. Choose a player from the roster below.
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
              </View>
            ) : players.length === 0 ? (
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Add players to this team’s roster before recording who scored.
              </Text>
            ) : null}

            {selectionStage === 'details' ? (
              <View style={styles.eventDetails}>
                {scorerId ? renderTypeSelector('goal', 'Goal type', goalType, GOAL_TYPE_OPTIONS) : null}
                {assisterId ? renderTypeSelector('assist', 'Assist type', assistType, ASSIST_TYPE_OPTIONS, true) : null}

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
              </View>
            ) : null}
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
    flex: 1,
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
  headerSave: { minHeight: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  headerSaveText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.3 },
  title: { fontSize: 22, fontWeight: TEXT_WEIGHT.bold },
  iconButton: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  scroll: { flex: 1 },
  content: { paddingTop: 10, paddingBottom: 8 },
  eventDetails: { marginTop: 8 },
  progressRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  progressItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  progressNumber: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  progressNumberText: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold },
  progressLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  progressConnector: { flex: 1, height: StyleSheet.hairlineWidth, marginHorizontal: 2 },
  selectedPlayersCard: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 8, marginBottom: 8 },
  selectedPlayerRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectionIndex: { width: 23, height: 23, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  selectionIndexText: { fontSize: 11, fontWeight: TEXT_WEIGHT.bold },
  selectedPlayerCopy: { flex: 1, minWidth: 0, gap: 1 },
  selectedPlayerLabel: { fontSize: 9, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  selectedPlayerName: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  changeText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  disabledRow: { opacity: 0.5 },
  selectedPlayerDivider: { height: StyleSheet.hairlineWidth, marginLeft: 31 },
  playerPickerSection: { marginTop: 2, marginBottom: 6 },
  pickerHeading: { marginBottom: 5 },
  playerPickerTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  selectionHint: { fontSize: TEXT_SIZE.small, marginTop: 2 },
  noAssistOption: { alignSelf: 'stretch', minHeight: 34, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, marginBottom: 7 },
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
  typeSelectorSection: { marginBottom: 12 },
  typeSelectorTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, marginBottom: 6 },
  typeSelectorRow: {
    minHeight: 45,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderRadius: 11,
  },
  typeSelectorValue: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  typeSelectorActions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  typeSelectorActionText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  typeSelectorOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 1,
    overflow: 'hidden',
    borderWidth: 1,
    borderTopWidth: 0,
    borderBottomLeftRadius: 11,
    borderBottomRightRadius: 11,
  },
  typeSelectorOption: {
    width: '49%',
    minHeight: 39,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 7,
    paddingHorizontal: 10,
  },
  typeSelectorOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  typeSelectorClear: { width: '100%', minHeight: 34, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 10 },
  typeSelectorClearText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  issue: { marginTop: 12, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
