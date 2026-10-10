import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import {
  FOUL_INFRACTION_OPTIONS,
  MATCH_ACTION_OPTIONS,
  type CardType,
  type FoulInfractionType,
  type MatchActionType,
  type NewMatchAction,
} from '@/data/gameday';
import type { Player } from '@/data/squad';
import { useColors } from '@/hooks/useColors';

interface MatchActionModalProps {
  visible: boolean;
  actionType: MatchActionType;
  players: Player[];
  initialPlayerId?: string | null;
  onClose: () => void;
  onSave: (action: NewMatchAction) => string | null;
}

function playerLabel(player: Player): string {
  const name = player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Unnamed player';
  return player.jerseyNumber.trim() ? `#${player.jerseyNumber.trim()} ${name}` : name;
}

export function MatchActionModal({
  visible,
  actionType,
  players,
  initialPlayerId = null,
  onClose,
  onSave,
}: MatchActionModalProps) {
  const colors = useColors();
  const [fromPlayerId, setFromPlayerId] = useState<string | null>(null);
  const [toPlayerId, setToPlayerId] = useState<string | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [shotOnTarget, setShotOnTarget] = useState<boolean | null>(null);
  const [infractionType, setInfractionType] = useState<FoulInfractionType | null>(null);
  const [card, setCard] = useState<CardType | null>(null);
  const [spectacular, setSpectacular] = useState(false);
  const [diving, setDiving] = useState(false);
  const [notes, setNotes] = useState('');
  const [issue, setIssue] = useState<string | null>(null);
  const actionLabel = MATCH_ACTION_OPTIONS.find((option) => option.id === actionType)?.label ?? 'Log event';

  useEffect(() => {
    if (visible) {
      setFromPlayerId(null);
      setToPlayerId(null);
      setPlayerId(initialPlayerId);
      setShotOnTarget(null);
      setInfractionType(null);
      setCard(null);
      setSpectacular(false);
      setDiving(false);
      setNotes('');
      setIssue(null);
    }
  }, [visible, actionType, initialPlayerId]);

  const choices = (
    selectedId: string | null,
    onSelect: (id: string) => void,
    excludeId: string | null = null,
  ) => (
    <View style={styles.playerOptions}>
      {players.filter((player) => player.id !== excludeId).map((player) => {
        const selected = selectedId === player.id;
        return (
          <Pressable
            key={player.id}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => {
              onSelect(player.id);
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
  );

  const save = () => {
    if (actionType === 'good-pass') {
      if (!fromPlayerId || !toPlayerId) {
        setIssue('Select who made the pass and who received it.');
        return;
      }
      if (fromPlayerId === toPlayerId) {
        setIssue('The passer and receiver must be different players.');
        return;
      }
      const error = onSave({ type: 'good-pass', fromPlayerId, toPlayerId, notes });
      if (error) {
        setIssue(error);
        return;
      }
    } else if (actionType === 'foul') {
      if (!infractionType) {
        setIssue('Choose the foul or infraction.');
        return;
      }
      if (!playerId) {
        setIssue('Select the player involved.');
        return;
      }
      const error = onSave({ type: 'foul', playerId, infractionType, card, notes });
      if (error) {
        setIssue(error);
        return;
      }
    } else {
      if (!playerId) {
        setIssue(`Select the player for this ${actionLabel.toLowerCase()}.`);
        return;
      }
      if (actionType === 'shot' && shotOnTarget === null) {
        setIssue('Choose whether the shot was on goal.');
        return;
      }
      const error = actionType === 'shot'
        ? onSave({ type: 'shot', playerId, onTarget: shotOnTarget === true, notes })
        : actionType === 'good-save'
          ? onSave({ type: 'good-save', playerId, spectacular, diving, notes })
          : onSave({ type: actionType, playerId, notes });
      if (error) {
        setIssue(error);
        return;
      }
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
              <Text style={[styles.title, { color: colors.foreground }]}>{actionLabel}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close event form"
              onPress={onClose}
              style={styles.iconButton}
              testID="match-action-close"
            >
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
          </View>
          <KeyboardAwareScrollViewCompat
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {actionType === 'good-pass' ? (
              <>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>From player</Text>
                {players.length ? choices(fromPlayerId, setFromPlayerId, toPlayerId) : (
                  <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                )}
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>To player</Text>
                {players.length ? choices(toPlayerId, setToPlayerId, fromPlayerId) : null}
              </>
            ) : (
              <>
                {actionType === 'foul' ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Foul or infraction</Text>
                    {FOUL_INFRACTION_OPTIONS.map((option, index) => (
                      <View key={option.id}>
                        {index === 0 || option.group !== FOUL_INFRACTION_OPTIONS[index - 1].group ? (
                          <Text style={[styles.groupTitle, { color: colors.mutedForeground }]}>{option.group === 'Foul' ? 'COMMON FOULS' : 'TECHNICAL INFRACTIONS'}</Text>
                        ) : null}
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected: infractionType === option.id }}
                          onPress={() => {
                            if (infractionType !== option.id) setCard(null);
                            setInfractionType(option.id);
                            setIssue(null);
                          }}
                          style={[styles.infractionOption, {
                            backgroundColor: infractionType === option.id ? colors.primarySoft : colors.card,
                            borderColor: infractionType === option.id ? colors.primary : colors.border,
                          }]}
                        >
                          <Text style={[styles.infractionTitle, { color: colors.foreground }]}>{option.label}</Text>
                          <Text style={[styles.infractionDescription, { color: colors.mutedForeground }]}>{option.description}</Text>
                        </Pressable>
                      </View>
                    ))}
                  </>
                ) : null}
                {actionType === 'foul' && infractionType ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Who committed it?</Text>
                    {players.length ? choices(playerId, setPlayerId) : (
                      <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                    )}
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Card (optional)</Text>
                    <View style={styles.playerOptions}>
                      {[{ value: null, label: 'No card' }, { value: 'yellow', label: 'Yellow' }, { value: 'red', label: 'Red' }].map(({ value, label }) => {
                        const selected = card === value;
                        return (
                          <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => { setCard(value as CardType | null); setIssue(null); }}
                            style={[styles.playerOption, {
                              backgroundColor: selected ? colors.primary : colors.card,
                              borderColor: selected ? colors.primary : colors.border,
                            }]}
                          >
                            <Text style={[styles.playerOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : null}
                {actionType !== 'foul' ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                      {actionType === 'good-save' ? 'Who made the save?' :
                        actionType === 'shot' ? 'Who took the shot?' :
                        actionType === 'interception' ? 'Who made the interception?' : 'Who made the tackle?'}
                    </Text>
                    {players.length ? choices(playerId, setPlayerId) : (
                      <Text style={[styles.hint, { color: colors.mutedForeground }]}>Add players to this team’s roster first.</Text>
                    )}
                  </>
                ) : null}
                {actionType === 'shot' ? (
                  <>
                    <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Was it on goal?</Text>
                    <View style={styles.playerOptions}>
                      {[{ value: true, label: 'On goal' }, { value: false, label: 'Off target' }].map(({ value, label }) => {
                        const selected = shotOnTarget === value;
                        return (
                          <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            onPress={() => { setShotOnTarget(value); setIssue(null); }}
                            style={[styles.playerOption, {
                              backgroundColor: selected ? colors.primary : colors.card,
                              borderColor: selected ? colors.primary : colors.border,
                            }]}
                          >
                            <Text style={[styles.playerOptionText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                              {label}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </>
                ) : null}
                {actionType === 'good-save' ? (
                  <View style={styles.saveTags}>
                    {[
                      { value: spectacular, set: setSpectacular, label: 'Spectacular' },
                      { value: diving, set: setDiving, label: 'Diving' },
                    ].map((tag) => (
                      <Pressable
                        key={tag.label}
                        accessibilityRole="button"
                        accessibilityState={{ selected: tag.value }}
                        onPress={() => tag.set(!tag.value)}
                        style={[styles.playerOption, {
                          backgroundColor: tag.value ? colors.primary : colors.card,
                          borderColor: tag.value ? colors.primary : colors.border,
                        }]}
                      >
                        <Text style={[styles.playerOptionText, { color: tag.value ? colors.primaryForeground : colors.foreground }]}>{tag.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </>
            )}
            <Text style={[styles.sectionTitle, { color: colors.foreground, marginTop: 20 }]}>Notes (optional)</Text>
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder="Add a detail about the play"
              placeholderTextColor={colors.mutedForeground}
              maxLength={240}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              style={[styles.notesInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
              testID="match-action-notes"
            />
            {issue ? (
              <Text accessibilityRole="alert" style={[styles.issue, { color: colors.destructive }]}>{issue}</Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              onPress={save}
              style={[styles.saveButton, { backgroundColor: colors.primary }]}
              testID="match-action-save"
            >
              <Text style={[styles.saveText, { color: colors.primaryForeground }]}>Log {actionLabel.toLowerCase()}</Text>
            </Pressable>
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.58)' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, paddingTop: 18, paddingHorizontal: 20, paddingBottom: 26 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.3 },
  title: { fontSize: 22, fontWeight: TEXT_WEIGHT.bold },
  iconButton: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
  content: { paddingTop: 20, paddingBottom: 20 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, marginBottom: 10 },
  groupTitle: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.8, marginTop: 12, marginBottom: 5 },
  infractionOption: { borderWidth: 1, borderRadius: 11, paddingHorizontal: 12, paddingVertical: 8, marginTop: 6 },
  infractionTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  infractionDescription: { fontSize: TEXT_SIZE.caption, lineHeight: 17, marginTop: 2 },
  playerOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  saveTags: { flexDirection: 'row', gap: 8, marginTop: 12 },
  playerOption: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  playerOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  notesInput: { minHeight: 82, borderWidth: 1, borderRadius: 12, padding: 12, fontSize: TEXT_SIZE.body },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  issue: { marginTop: 12, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  saveButton: { marginTop: 20, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', padding: 12 },
  saveText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
