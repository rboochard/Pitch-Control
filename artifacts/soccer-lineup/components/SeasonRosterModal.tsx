import { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { openNativeDateTimePicker } from '@/components/DateTimePicker';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import type { ClubRecord, SeasonRosterInput } from '@/data/organizations';
import { generateTeamAbbreviation } from '@/data/organizations';
import { useColors } from '@/hooks/useColors';
import { formatIsoDate, parseDisplayDate } from '@/data/dateFormat';
import { useSquad } from '@/store/SquadContext';

function localDateToIso(value: Date): string {
  const pad = (part: number) => String(part).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
}

function pickerDate(value: string, dateFormat: 'MDY' | 'DMY'): Date {
  const iso = parseDisplayDate(value, dateFormat);
  const parsed = iso ? new Date(`${iso}T12:00:00`) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

interface SeasonRosterModalProps {
  visible: boolean;
  editing: boolean;
  initialInput: SeasonRosterInput;
  clubs: ClubRecord[];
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
  clubs,
  onClose,
  onSave,
}: SeasonRosterModalProps) {
  const colors = useColors();
  const { dateFormat } = useSquad();
  const [form, setForm] = useState<SeasonRosterInput>(EMPTY_INPUT);
  const [startDateDraft, setStartDateDraft] = useState('');
  const [endDateDraft, setEndDateDraft] = useState('');
  const [emptyRoster, setEmptyRoster] = useState(false);
  const [issue, setIssue] = useState<string | null>(null);
  const [showSavedClubs, setShowSavedClubs] = useState(false);
  const [clubSearch, setClubSearch] = useState('');
  const [teamCodeEdited, setTeamCodeEdited] = useState(false);

  useEffect(() => {
    if (visible) {
      setForm({ ...initialInput });
      setTeamCodeEdited(!!initialInput.teamAbbreviation);
      setStartDateDraft(formatIsoDate(initialInput.startDate, dateFormat));
      setEndDateDraft(formatIsoDate(initialInput.endDate, dateFormat));
      setEmptyRoster(false);
      setIssue(null);
      setShowSavedClubs(false);
      setClubSearch('');
    }
  }, [visible]);

  const setField = (key: keyof SeasonRosterInput, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setIssue(null);
  };
  const setTeamName = (value: string) => {
    setForm((current) => ({
      ...current,
      teamName: value,
      ...(!teamCodeEdited ? { teamAbbreviation: generateTeamAbbreviation(value) } : {}),
    }));
    setIssue(null);
  };
  const save = () => {
    const startDate = startDateDraft.trim() ? parseDisplayDate(startDateDraft, dateFormat) : '';
    const endDate = endDateDraft.trim() ? parseDisplayDate(endDateDraft, dateFormat) : '';
    if ((startDateDraft.trim() && !startDate) || (endDateDraft.trim() && !endDate)) {
      setIssue(`Enter dates as ${dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'}.`);
      return;
    }
    const error = onSave({ ...form, startDate: startDate ?? '', endDate: endDate ?? '' }, emptyRoster);
    if (error) {
      setIssue(error);
      return;
    }
    onClose();
  };
  const matchingClubs = clubs
    .filter((club) => `${club.name} ${club.abbreviation}`.toLocaleLowerCase().includes(clubSearch.trim().toLocaleLowerCase()))
    .sort((first, second) => first.name.localeCompare(second.name));
  const selectClub = (club: ClubRecord) => {
    setForm((current) => ({
      ...current,
      clubName: club.name,
      clubAbbreviation: club.abbreviation,
    }));
    setShowSavedClubs(false);
    setClubSearch('');
    setIssue(null);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>CLUB · TEAM · SEASON</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>
                 {editing ? 'Edit team' : 'Add team'}
              </Text>
            </View>
             <Pressable accessibilityRole="button" accessibilityLabel="Close team setup" onPress={onClose} style={styles.close}>
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
          </View>
          <KeyboardAwareScrollViewCompat
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <Text style={[styles.intro, { color: colors.mutedForeground }]}>
               Enter your team, club, and season. Match stats in the season date range will count toward that season.
            </Text>
            <View style={styles.fieldRow}>
              <View style={styles.fieldColumn}>
                <View style={styles.labelRow}>
                  <Text style={[styles.label, { color: colors.foreground }]}>Club</Text>
                  {clubs.length > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={showSavedClubs ? 'Hide saved clubs' : 'Find saved club'}
                      onPress={() => {
                        setShowSavedClubs((current) => !current);
                        setClubSearch('');
                      }}
                      style={styles.savedClubsButton}
                      testID="season-roster-find-club"
                    >
                      <Feather name={showSavedClubs ? 'x' : 'search'} size={13} color={colors.primary} />
                      <Text style={[styles.savedClubsText, { color: colors.primary }]}>
                        {showSavedClubs ? 'Close' : 'Saved clubs'}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
                <TextInput
                  value={form.clubName}
                  onChangeText={(value) => setField('clubName', value)}
                  placeholder="AYSO"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={48}
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-club"
                />
                {showSavedClubs ? (
                  <View style={[styles.clubPicker, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <TextInput
                      value={clubSearch}
                      onChangeText={setClubSearch}
                      placeholder="Search saved clubs"
                      placeholderTextColor={colors.mutedForeground}
                      autoCapitalize="none"
                      style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="season-roster-club-search"
                    />
                    <ScrollView style={styles.clubOptions} keyboardShouldPersistTaps="handled">
                      {matchingClubs.length > 0 ? matchingClubs.map((club) => (
                        <Pressable
                          key={club.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Use ${club.name}${club.abbreviation ? `, ${club.abbreviation}` : ''}`}
                          onPress={() => selectClub(club)}
                          style={[styles.clubOption, { backgroundColor: colors.card }]}
                          testID={`select-saved-club-${club.id}`}
                        >
                          <Text style={[styles.clubOptionName, { color: colors.foreground }]}>{club.name}</Text>
                          {club.abbreviation ? (
                            <Text style={[styles.clubOptionCode, { color: colors.mutedForeground }]}>{club.abbreviation}</Text>
                          ) : null}
                        </Pressable>
                      )) : (
                        <Text style={[styles.clubEmpty, { color: colors.mutedForeground }]}>
                          No saved clubs match. Type a new club name above to create one.
                        </Text>
                      )}
                    </ScrollView>
                  </View>
                ) : null}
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
                  onChangeText={setTeamName}
                  placeholder="U10 Girls"
                  placeholderTextColor={colors.mutedForeground}
                  maxLength={48}
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-team"
                />
              </View>
              <View style={[styles.fieldColumn, styles.abbreviationColumn]}>
                <Text style={[styles.label, { color: colors.foreground }]}>Team code · 3–4</Text>
                <TextInput
                  value={form.teamAbbreviation}
                  onChangeText={(value) => {
                    const code = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
                    setTeamCodeEdited(!!code);
                    setField('teamAbbreviation', code);
                  }}
                  placeholder="ABC"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  maxLength={4}
                  style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                  testID="season-roster-team-code"
                />
              </View>
            </View>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              Generated from the team name. Edit it if needed; team codes are 3–4 letters or numbers.
            </Text>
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
              <Text style={[styles.label, { color: colors.foreground }]}>Starts ({dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'})</Text>
                <View style={styles.pickerInputRow}>
                  <TextInput
                    value={startDateDraft}
                    onChangeText={setStartDateDraft}
                    placeholder={dateFormat === 'MDY' ? '08/01/2026' : '01/08/2026'}
                    placeholderTextColor={colors.mutedForeground}
                    maxLength={10}
                    autoCapitalize="none"
                    keyboardType="numbers-and-punctuation"
                    style={[styles.input, styles.pickerTextInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                    testID="season-roster-start-date"
                  />
                  {Platform.OS === 'android' ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Choose season start date"
                      onPress={() => openNativeDateTimePicker({
                        value: pickerDate(startDateDraft, dateFormat),
                        mode: 'date',
                        onSelect: (selected) => setStartDateDraft(formatIsoDate(localDateToIso(selected), dateFormat)),
                      })}
                      style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="season-roster-start-date-picker"
                    >
                      <Feather name="calendar" size={17} color={colors.foreground} />
                    </Pressable>
                  ) : null}
                </View>
              </View>
              <View style={styles.fieldColumn}>
              <Text style={[styles.label, { color: colors.foreground }]}>Ends ({dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'})</Text>
                <View style={styles.pickerInputRow}>
                  <TextInput
                    value={endDateDraft}
                    onChangeText={setEndDateDraft}
                    placeholder={dateFormat === 'MDY' ? '12/15/2026' : '15/12/2026'}
                    placeholderTextColor={colors.mutedForeground}
                    maxLength={10}
                    autoCapitalize="none"
                    keyboardType="numbers-and-punctuation"
                    style={[styles.input, styles.pickerTextInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                    testID="season-roster-end-date"
                  />
                  {Platform.OS === 'android' ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Choose season end date"
                      onPress={() => openNativeDateTimePicker({
                        value: pickerDate(endDateDraft, dateFormat),
                        mode: 'date',
                        onSelect: (selected) => setEndDateDraft(formatIsoDate(localDateToIso(selected), dateFormat)),
                      })}
                      style={[styles.pickerButton, { backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="season-roster-end-date-picker"
                    >
                      <Feather name="calendar" size={17} color={colors.foreground} />
                    </Pressable>
                  ) : null}
                </View>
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
                {editing ? 'Save changes' : 'Add team'}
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
  pickerInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pickerTextInput: { flex: 1, minWidth: 0 },
  pickerButton: { width: 40, height: 42, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  abbreviationColumn: { flex: 0.66 },
  label: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 5 },
  savedClubsButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  savedClubsText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  input: { minHeight: 42, borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 8, fontSize: TEXT_SIZE.body },
  clubPicker: { borderWidth: 1, borderRadius: 11, padding: 8, gap: 7 },
  clubOptions: { maxHeight: 160 },
  clubOption: { minHeight: 38, borderRadius: 8, paddingHorizontal: 9, marginBottom: 5, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  clubOptionName: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  clubOptionCode: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  clubEmpty: { fontSize: TEXT_SIZE.caption, lineHeight: 17, paddingVertical: 5 },
  copyChoice: { borderWidth: 1, borderRadius: 13, padding: 11, gap: 8 },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choiceButton: { flex: 1, minHeight: 39, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 8 },
  choiceText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  issue: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  saveButton: { minHeight: 47, borderRadius: 13, alignItems: 'center', justifyContent: 'center', padding: 12, marginTop: 2 },
  saveText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
