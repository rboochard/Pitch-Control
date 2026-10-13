import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { GOAL_TYPE_OPTIONS, type GoalType } from '@/data/gameday';
import type { Player } from '@/data/squad';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

interface GoalEntryModalProps {
  visible: boolean;
  players: Player[];
  initialScorerId?: string | null;
  onClose: () => void;
  onSave: (scorerPlayerId: string, assisterPlayerId: string | null, type: GoalType, notes: string) => string | null;
}

function playerLabel(player: Player): string {
  const name = player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Unnamed player';
  return player.jerseyNumber.trim() ? `#${player.jerseyNumber.trim()} ${name}` : name;
}

export function GoalEntryModal({ visible, players, initialScorerId, onClose, onSave }: GoalEntryModalProps) {
  const colors = useColors();
  const [scorerId, setScorerId] = useState<string | null>(null);
  const [assisterId, setAssisterId] = useState<string | null>(null);
  const [goalType, setGoalType] = useState<GoalType>('open-play');
  const [notes, setNotes] = useState('');
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const validInitialScorerId = initialScorerId && players.some((player) => player.id === initialScorerId)
    ? initialScorerId
    : null;

  useEffect(() => {
    if (visible) {
      setScorerId(validInitialScorerId);
      setAssisterId(null);
      setGoalType('open-play');
      setNotes('');
      setNotesExpanded(false);
      setIssue(null);
    }
  }, [visible, validInitialScorerId]);

  const save = () => {
    if (!scorerId) {
      setIssue('Select the player who scored.');
      return;
    }
    const error = onSave(scorerId, assisterId, goalType, notes);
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
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Scorer</Text>
            {players.length ? (
              <View style={styles.playerOptions}>
                {players.map((player) => {
                  const selected = scorerId === player.id;
                  return (
                    <Pressable
                      key={player.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => {
                        setScorerId(player.id);
                        if (assisterId === player.id) setAssisterId(null);
                        setIssue(null);
                      }}
                      style={[
                        styles.playerOption,
                        {
                          backgroundColor: selected ? colors.primary : colors.card,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.playerOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                        {playerLabel(player)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Add players to this team’s roster before recording who scored.
              </Text>
            )}

            <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 12 }]}>Assist</Text>
            <View style={styles.playerOptions}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: assisterId === null }}
                onPress={() => setAssisterId(null)}
                style={[
                  styles.playerOption,
                  {
                    backgroundColor: assisterId === null ? colors.primary : colors.card,
                    borderColor: assisterId === null ? colors.primary : colors.border,
                  },
                ]}
              >
                <Text style={[styles.playerOptionText, { color: assisterId === null ? colors.primaryForeground : colors.foreground }]}>
                  No assist
                </Text>
              </Pressable>
              {players.filter((player) => player.id !== scorerId).map((player) => {
                const selected = assisterId === player.id;
                return (
                  <Pressable
                    key={player.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setAssisterId(player.id)}
                    style={[
                      styles.playerOption,
                      {
                        backgroundColor: selected ? colors.primary : colors.card,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text style={[styles.playerOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                      {playerLabel(player)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 12 }]}>Type of goal</Text>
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
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, marginBottom: 6 },
  playerOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  playerOption: {
    minHeight: 34,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  playerOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  notesInput: { minHeight: 58, borderWidth: 1, borderRadius: 12, padding: 9, fontSize: TEXT_SIZE.body },
  notesSection: { marginTop: 10, marginBottom: 2 },
  notesToggle: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 3 },
  goalTypes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  goalType: {
    minWidth: '30%',
    minHeight: 34,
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
