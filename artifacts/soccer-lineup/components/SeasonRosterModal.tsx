import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import type { SeasonRosterInput } from '@/data/organizations';
import { useColors } from '@/hooks/useColors';

interface SeasonRosterModalProps {
  visible: boolean;
  editing: boolean;
  initialInput: SeasonRosterInput;
  onClose: () => void;
  onSave: (input: SeasonRosterInput, empty: boolean) => string | null;
}

const EMPTY_INPUT: SeasonRosterInput = {
  clubName: '',
  clubAbbreviation: '',
  teamName: '',
  teamAbbreviation: '',
  seasonName: '',
  startDate: '',
  endDate: '',
  rosterLabel: '',
};

export function SeasonRosterModal({
  visible,
  editing,
  initialInput,
  onClose,
  onSave,
}: SeasonRosterModalProps) {
  const colors = useColors();
  const [form, setForm] = useState<SeasonRosterInput>(EMPTY_INPUT);
  const [emptyRoster, setEmptyRoster] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setForm({ ...initialInput });
      setEmptyRoster(false);
      setIssue(null);
    }
  }, [visible]);

  const setField = (key: keyof SeasonRosterInput, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setIssue(null);
  };
  const save = () => {
    const error = onSave(form, emptyRoster);
    if (error) {
      setIssue(error);
      return;
    }
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>CLUB · TEAM · SEASON</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>
                {editing ? 'Edit season roster' : 'Add season roster'}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close roster setup" onPress={onClose} style={styles.close}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
          </View>
          <KeyboardAwareScrollViewCompat
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <Text style={[styles.intro, { color: colors.mutedForeground }]}>
              Assign this roster to a club, team, and date range. Game stats in the date range will count toward the season.
            </Text>
            <View style={styles.fieldRow}>
              <View style={styles.fieldColumn}>
                <Text style={[styles.label, { color: colors.foreground }]}>Club</Text>
                <TextInput
                  value={form.clubName}
                  onChangeText={(value) => setField('clubName', value)}
                  placeholder="AYSO"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={48}
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-club"
                />
              </View>
              <View style={[styles.fieldColumn, styles.abbreviationColumn]}>
                <Text style={[styles.label, { color: colors.foreground }]}>Club code</Text>
                <TextInput
                  value={form.clubAbbreviation}
                  onChangeText={(value) => setField('clubAbbreviation', value)}
                  placeholder="Optional"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={12}
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-club-code"
                />
              </View>
            </View>
            <View style={styles.fieldRow}>
              <View style={styles.fieldColumn}>
                <Text style={[styles.label, { color: colors.foreground }]}>Team</Text>
                <TextInput
                  value={form.teamName}
                  onChangeText={(value) => setField('teamName', value)}
                  placeholder="U10 Girls"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={48}
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-team"
                />
              </View>
              <View style={[styles.fieldColumn, styles.abbreviationColumn]}>
                <Text style={[styles.label, { color: colors.foreground }]}>Team code</Text>
                <TextInput
                  value={form.teamAbbreviation}
                  onChangeText={(value) => setField('teamAbbreviation', value)}
                  placeholder="Optional"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={12}
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-team-code"
                />
              </View>
            </View>
            <View style={styles.fieldColumn}>
              <Text style={[styles.label, { color: colors.foreground }]}>Season name</Text>
              <TextInput
                value={form.seasonName}
                onChangeText={(value) => setField('seasonName', value)}
                placeholder="Fall 2026"
                placeholderTextColor={colors.mutedForeground}
                maxLength={48}
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                testID="season-roster-season"
              />
            </View>
            <View style={styles.fieldRow}>
              <View style={styles.fieldColumn}>
                <Text style={[styles.label, { color: colors.foreground }]}>Starts (YYYY-MM-DD)</Text>
                <TextInput
                  value={form.startDate}
                  onChangeText={(value) => setField('startDate', value)}
                  placeholder="2026-08-01"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={10}
                  autoCapitalize="none"
                  keyboardType="numbers-and-punctuation"
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-start-date"
                />
              </View>
              <View style={styles.fieldColumn}>
                <Text style={[styles.label, { color: colors.foreground }]}>Ends (YYYY-MM-DD)</Text>
                <TextInput
                  value={form.endDate}
                  onChangeText={(value) => setField('endDate', value)}
                  placeholder="2026-12-15"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={10}
                  autoCapitalize="none"
                  keyboardType="numbers-and-punctuation"
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-end-date"
                />
              </View>
            </View>
            <View style={styles.fieldColumn}>
              <Text style={[styles.label, { color: colors.foreground }]}>Roster label (optional)</Text>
              <TextInput
                value={form.rosterLabel}
                onChangeText={(value) => setField('rosterLabel', value)}
                placeholder="Defaults to team and season"
                placeholderTextColor={colors.mutedForeground}
                maxLength={48}
                style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                testID="season-roster-label"
              />
            </View>
            {!editing ? (
              <View style={[styles.copyChoice, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <Text style={[styles.label, { color: colors.foreground }]}>Starting roster</Text>
                <View style={styles.choiceRow}>
                  {[false, true].map((empty) => (
                    <Pressable
                      key={String(empty)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: emptyRoster === empty }}
                      onPress={() => setEmptyRoster(empty)}
                      style={[
                        styles.choiceButton,
                        {
                          backgroundColor: emptyRoster === empty ? colors.primary : colors.card,
                          borderColor: emptyRoster === empty ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.choiceText, { color: emptyRoster === empty ? colors.primaryForeground : colors.foreground }]}>
                        {empty ? 'Start empty' : 'Copy current'}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                  Match history starts empty for every new season roster.
                </Text>
              </View>
            ) : null}
            {issue ? <Text accessibilityRole="alert" style={[styles.issue, { color: colors.destructive }]}>{issue}</Text> : null}
            <Pressable
              accessibilityRole="button"
              onPress={save}
              style={[styles.saveButton, { backgroundColor: colors.primary }]}
              testID="season-roster-save"
            >
              <Text style={[styles.saveText, { color: colors.primaryForeground }]}>
                {editing ? 'Save changes' : 'Create season roster'}
              </Text>
            </Pressable>
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.58)' },
  sheet: { maxHeight: '94%', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, paddingTop: 17, paddingHorizontal: 18, paddingBottom: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.1 },
  title: { fontSize: 22, fontWeight: TEXT_WEIGHT.bold },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { gap: 12, paddingTop: 12, paddingBottom: 20 },
  intro: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  fieldRow: { flexDirection: 'row', gap: 9 },
  fieldColumn: { flex: 1, gap: 5 },
  abbreviationColumn: { flex: 0.66 },
  label: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  input: { minHeight: 42, borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 8, fontSize: TEXT_SIZE.body },
  copyChoice: { borderWidth: 1, borderRadius: 13, padding: 11, gap: 8 },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choiceButton: { flex: 1, minHeight: 39, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 8 },
  choiceText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  issue: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  saveButton: { minHeight: 47, borderRadius: 13, alignItems: 'center', justifyContent: 'center', padding: 12, marginTop: 2 },
  saveText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
