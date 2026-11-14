import { useEffect, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, ScrollView, StyleSheet, View, type TextInput as NativeTextInputType } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { DateTimePickerButton } from '@/components/DateTimePickerButton';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import type { ClubRecord, SeasonRosterInput } from '@/data/organizations';
import {
  generateTeamAbbreviation,
  isValidClubContactEmail,
  isValidUsPhoneNumber,
  normalizeClubContactEmail,
  normalizeUsPhoneNumber,
  seasonNameForStartDate,
} from '@/data/organizations';
import { useColors } from '@/hooks/useColors';
import { selectableCardPalette } from '@/components/submenuChoicePalette';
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
  focus: 'all' | 'identity' | 'season' | 'club' | 'team';
  initialInput: SeasonRosterInput;
  clubs: ClubRecord[];
  onClose: () => void;
  onSave: (input: SeasonRosterInput, empty: boolean) => string | null;
}

const EMPTY_INPUT: SeasonRosterInput = {
  clubName: '',
  clubAbbreviation: '',
  clubAffiliation: '',
  clubContactName: '',
  clubContactPhone: '',
  clubContactEmail: '',
  teamName: '',
  teamAbbreviation: '',
  seasonName: '',
  startDate: '',
  endDate: '',
  rosterLabel: '',
};

type ClubPhoneSegments = { area: string; exchange: string; lastFour: string };

function clubPhoneSegmentsFromValue(value: string | undefined): ClubPhoneSegments {
  const source = value ?? '';
  let digits = source.replace(/\D/g, '');
  const hasCountryPrefix = /^\s*\+?1(?:\s|\(|-)/.test(source) || (digits.length === 11 && digits.startsWith('1'));
  if (hasCountryPrefix && digits.startsWith('1')) digits = digits.slice(1);
  return {
    area: digits.slice(0, 3),
    exchange: digits.slice(3, 6),
    lastFour: digits.slice(6, 10),
  };
}

function joinClubPhoneSegments(segments: ClubPhoneSegments): string {
  return `${segments.area}${segments.exchange}${segments.lastFour}`;
}

export function SeasonRosterModal({
  visible,
  editing,
  focus,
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
  const [clubPhoneSegments, setClubPhoneSegments] = useState<ClubPhoneSegments>({
    area: '',
    exchange: '',
    lastFour: '',
  });
  const areaCodeInputRef = useRef<NativeTextInputType | null>(null);
  const exchangeInputRef = useRef<NativeTextInputType | null>(null);
  const lastFourInputRef = useRef<NativeTextInputType | null>(null);

  useEffect(() => {
    if (visible) {
      const phoneSegments = clubPhoneSegmentsFromValue(initialInput.clubContactPhone);
      setClubPhoneSegments(phoneSegments);
      setForm({
        ...initialInput,
        clubContactPhone: joinClubPhoneSegments(phoneSegments),
        clubContactEmail: normalizeClubContactEmail(initialInput.clubContactEmail),
      });
      setTeamCodeEdited((focus === 'team' || focus === 'identity') && !!initialInput.teamAbbreviation);
      setStartDateDraft(formatIsoDate(initialInput.startDate, dateFormat));
      setEndDateDraft(formatIsoDate(initialInput.endDate, dateFormat));
      setEmptyRoster(false);
      setIssue(null);
      setShowSavedClubs(false);
      setClubSearch('');
    }
  }, [visible, focus]);

  const setField = (key: keyof SeasonRosterInput, value: string) => {
    setForm((current) => ({ ...current, [key]: value }));
    setIssue(null);
  };
  const setClubPhonePart = (part: keyof ClubPhoneSegments, value: string) => {
    const maxLength = part === 'lastFour' ? 4 : 3;
    const next = {
      ...clubPhoneSegments,
      [part]: value.replace(/\D/g, '').slice(0, maxLength),
    };
    setClubPhoneSegments(next);
    setField('clubContactPhone', joinClubPhoneSegments(next));
    if (part === 'area' && next.area.length === 3) exchangeInputRef.current?.focus();
    if (part === 'exchange' && next.exchange.length === 3) lastFourInputRef.current?.focus();
  };
  const handleClubPhoneBackspace = (part: keyof ClubPhoneSegments, value: string, key: string) => {
    if (key !== 'Backspace' || value) return;
    if (part === 'lastFour') exchangeInputRef.current?.focus();
    if (part === 'exchange') areaCodeInputRef.current?.focus();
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
    const contactPhone = form.clubContactPhone?.trim() ?? '';
    const contactEmail = form.clubContactEmail?.trim() ?? '';
    const hasClubFields = focus === 'all' || focus === 'identity' || focus === 'club';
    if (hasClubFields && contactPhone && !isValidUsPhoneNumber(contactPhone)) {
      setIssue('Enter a 10-digit U.S. phone number.');
      return;
    }
    if (hasClubFields && contactEmail && !isValidClubContactEmail(contactEmail)) {
      setIssue('Enter a valid club contact email address.');
      return;
    }
    let startDate = form.startDate;
    let endDate = form.endDate;
    let seasonName = form.seasonName;
    if (showSeasonFields) {
      startDate = startDateDraft.trim() ? parseDisplayDate(startDateDraft, dateFormat) ?? '' : '';
      endDate = endDateDraft.trim() ? parseDisplayDate(endDateDraft, dateFormat) ?? '' : '';
      if ((startDateDraft.trim() && !startDate) || (endDateDraft.trim() && !endDate)) {
        setIssue(`Enter dates as ${dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'}.`);
        return;
      }
      const calculatedSeasonName = seasonNameForStartDate(startDate);
      if (!calculatedSeasonName) {
        setIssue('Choose a valid season start date.');
        return;
      }
      seasonName = calculatedSeasonName;
    }
    const error = onSave({
      ...form,
      clubContactPhone: normalizeUsPhoneNumber(contactPhone),
      clubContactEmail: normalizeClubContactEmail(contactEmail),
      seasonName,
      startDate,
      endDate,
    }, emptyRoster);
    if (error) {
      setIssue(error);
      return;
    }
    onClose();
  };
  const matchingClubs = clubs
    .filter((club) => `${club.name} ${club.abbreviation}`.toLocaleLowerCase().includes(clubSearch.trim().toLocaleLowerCase()))
    .sort((first, second) => first.name.localeCompare(second.name));
  const seasonPreview = seasonNameForStartDate(parseDisplayDate(startDateDraft, dateFormat) ?? '');
  const showClubFields = focus === 'all' || focus === 'identity' || focus === 'club';
  const showTeamFields = focus === 'all' || focus === 'identity' || focus === 'team';
  const showSeasonFields = focus === 'all' || focus === 'season';
  const selectClub = (club: ClubRecord) => {
    const phoneSegments = clubPhoneSegmentsFromValue(club.contactPhone);
    setClubPhoneSegments(phoneSegments);
    setForm((current) => ({
      ...current,
      clubName: club.name,
      clubAbbreviation: club.abbreviation,
      clubAffiliation: club.affiliation ?? '',
      clubContactName: club.contactName ?? '',
      clubContactPhone: joinClubPhoneSegments(phoneSegments),
      clubContactEmail: normalizeClubContactEmail(club.contactEmail),
    }));
    setShowSavedClubs(false);
    setClubSearch('');
    setIssue(null);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>
                {focus === 'club'
                  ? 'CLUB'
                  : focus === 'team'
                    ? 'TEAM'
                    : focus === 'identity'
                      ? 'CLUB · TEAM'
                      : focus === 'season'
                        ? 'SEASON'
                        : 'CLUB · TEAM · SEASON'}
              </Text>
              <Text style={[styles.title, { color: colors.foreground }]} testID="season-roster-title">
                {!editing
                  ? focus === 'season' ? 'Add season' : 'Add team'
                  : focus === 'club'
                    ? 'Edit club'
                    : focus === 'team'
                      ? 'Edit team'
                      : focus === 'identity'
                        ? 'Edit club & team'
                        : 'Edit season'}
              </Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Close team setup" onPress={onClose} style={styles.close} testID="season-roster-close">
              <Feather name="x" size={22} color={colors.foreground} />
            </Pressable>
          </View>
          <KeyboardAwareScrollViewCompat
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            <Text
              style={[styles.intro, { color: colors.mutedForeground }]}
              testID={!editing && focus === 'season' ? 'season-roster-add-season-intro' : undefined}
            >
              {!editing
                ? focus === 'season'
                  ? `Create another season roster for ${form.teamName || 'this team'}. Previous rosters and their match history stay separate.`
                  : 'Enter your team, club, and season. Match stats in the season date range will count toward that season.'
                : focus === 'club'
                  ? 'Update the club identity and optional contact details. Team links stay the same.'
                  : focus === 'team'
                    ? 'Update this team’s name and short code. Its season rosters and match history stay the same.'
                    : focus === 'identity'
                      ? 'Change the club or team name and short label. Season dates and the saved roster stay the same.'
                      : 'Update the season dates. Club and team identity stay the same.'}
            </Text>
            {showClubFields || showTeamFields ? (
              <>
              {showClubFields ? (
            <View style={styles.fieldRow}>
              <View style={styles.fieldColumn}>
                <View style={styles.labelRow}>
                  <Text style={[styles.label, { color: colors.foreground }]}>Club</Text>
                  {clubs.length > 0 && (!editing || focus === 'all') ? (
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
              ) : null}
              {focus === 'club' ? (
                <View style={styles.clubProfileFields} testID="season-roster-club-profile">
                  <View style={styles.fieldColumn}>
                    <Text style={[styles.label, { color: colors.foreground }]}>Affiliation</Text>
                    <TextInput
                      value={form.clubAffiliation ?? ''}
                      onChangeText={(value) => setField('clubAffiliation', value)}
                      placeholder="League or governing organization"
                      placeholderTextColor={colors.mutedForeground}
                      maxLength={80}
                      style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="season-roster-club-affiliation"
                    />
                  </View>
                  <View style={styles.fieldColumn}>
                    <Text style={[styles.label, { color: colors.foreground }]}>Contact name</Text>
                    <TextInput
                      value={form.clubContactName ?? ''}
                      onChangeText={(value) => setField('clubContactName', value)}
                      placeholder="Optional"
                      placeholderTextColor={colors.mutedForeground}
                      maxLength={60}
                      style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                      testID="season-roster-club-contact-name"
                    />
                  </View>
                  <View style={styles.fieldRow}>
                    <View style={styles.fieldColumn}>
                      <Text style={[styles.label, { color: colors.foreground }]}>Phone</Text>
                      <View
                        accessibilityLabel="Club contact phone, U.S. format. Enter the ten phone digits; country code and punctuation are fixed."
                        style={[styles.phoneInputShell, { backgroundColor: colors.card, borderColor: colors.border }]}
                        testID="season-roster-club-contact-phone"
                      >
                        <Text style={[styles.phoneLiteral, { color: colors.foreground }]}>1 (</Text>
                        <TextInput
                          ref={areaCodeInputRef}
                          value={clubPhoneSegments.area}
                          onChangeText={(value) => setClubPhonePart('area', value)}
                          onKeyPress={({ nativeEvent }) => handleClubPhoneBackspace('area', clubPhoneSegments.area, nativeEvent.key)}
                          keyboardType="number-pad"
                          placeholder="###"
                          placeholderTextColor={colors.mutedForeground}
                          maxLength={3}
                          accessibilityLabel="Club phone area code"
                          style={[styles.phoneDigitsInput, styles.phoneAreaInput, { color: colors.foreground }]}
                          testID="season-roster-club-contact-phone-area"
                        />
                        <Text style={[styles.phoneLiteral, { color: colors.foreground }]}>{') '}</Text>
                        <TextInput
                          ref={exchangeInputRef}
                          value={clubPhoneSegments.exchange}
                          onChangeText={(value) => setClubPhonePart('exchange', value)}
                          onKeyPress={({ nativeEvent }) => handleClubPhoneBackspace('exchange', clubPhoneSegments.exchange, nativeEvent.key)}
                          keyboardType="number-pad"
                          placeholder="###"
                          placeholderTextColor={colors.mutedForeground}
                          maxLength={3}
                          accessibilityLabel="Club phone exchange"
                          style={[styles.phoneDigitsInput, styles.phoneExchangeInput, { color: colors.foreground }]}
                          testID="season-roster-club-contact-phone-exchange"
                        />
                        <Text style={[styles.phoneLiteral, { color: colors.foreground }]}>-</Text>
                        <TextInput
                          ref={lastFourInputRef}
                          value={clubPhoneSegments.lastFour}
                          onChangeText={(value) => setClubPhonePart('lastFour', value)}
                          onKeyPress={({ nativeEvent }) => handleClubPhoneBackspace('lastFour', clubPhoneSegments.lastFour, nativeEvent.key)}
                          keyboardType="number-pad"
                          placeholder="####"
                          placeholderTextColor={colors.mutedForeground}
                          maxLength={4}
                          accessibilityLabel="Club phone last four digits"
                          style={[styles.phoneDigitsInput, styles.phoneLastFourInput, { color: colors.foreground }]}
                          testID="season-roster-club-contact-phone-last-four"
                        />
                      </View>
                    </View>
                    <View style={styles.fieldColumn}>
                      <Text style={[styles.label, { color: colors.foreground }]}>Email</Text>
                      <TextInput
                        value={form.clubContactEmail ?? ''}
                        onChangeText={(value) => setField('clubContactEmail', value)}
                        placeholder="name@example.com"
                        placeholderTextColor={colors.mutedForeground}
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoCorrect={false}
                        maxLength={254}
                        style={[styles.input, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
                        testID="season-roster-club-contact-email"
                      />
                    </View>
                  </View>
                </View>
              ) : null}
              {showTeamFields ? (
                <>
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
                </>
              ) : null}
              </>
            ) : null}
            {showSeasonFields ? (
              <>
            <View style={styles.fieldColumn}>
              <Text style={[styles.label, { color: colors.foreground }]}>Season</Text>
              <View
                accessibilityLabel={`Season name ${seasonPreview ?? 'set by start date'}`}
                style={[styles.seasonPreview, { backgroundColor: colors.card, borderColor: colors.border }]}
                testID="season-roster-season"
              >
                <Text style={[styles.seasonPreviewText, { color: seasonPreview ? colors.foreground : colors.mutedForeground }]}>
                  {seasonPreview ?? 'Choose a start date'}
                </Text>
              </View>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                Set automatically from the start date.
              </Text>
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
                  <DateTimePickerButton
                    value={pickerDate(startDateDraft, dateFormat)}
                    mode="date"
                    label="Choose season start date"
                    onSelect={(selected) => setStartDateDraft(formatIsoDate(localDateToIso(selected), dateFormat))}
                    testID="season-roster-start-date-picker"
                  />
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
                  <DateTimePickerButton
                    value={pickerDate(endDateDraft, dateFormat)}
                    mode="date"
                    label="Choose season end date"
                    onSelect={(selected) => setEndDateDraft(formatIsoDate(localDateToIso(selected), dateFormat))}
                    testID="season-roster-end-date-picker"
                  />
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
              </>
            ) : null}
            {!editing ? (
              <View style={[styles.copyChoice, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                <Text style={[styles.label, { color: colors.foreground }]}>Starting roster</Text>
                <View style={styles.choiceRow}>
                  {[false, true].map((empty) => {
                    const selected = emptyRoster === empty;
                    const palette = selectableCardPalette(colors, selected);
                    return (
                      <Pressable
                        key={String(empty)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setEmptyRoster(empty)}
                        style={[styles.choiceButton, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                        testID={`season-roster-start-${empty ? 'empty' : 'copy'}`}
                      >
                        <Text style={[styles.choiceText, { color: palette.textColor }]}>
                          {empty ? 'Start empty' : 'Copy current'}
                        </Text>
                      </Pressable>
                    );
                  })}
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
                {editing ? 'Save changes' : focus === 'season' ? 'Add season' : 'Add team'}
              </Text>
            </Pressable>
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
    backgroundColor: MODAL_SCRIM_COLOR,
  },
  sheet: { width: '100%', maxWidth: 520, maxHeight: '90%', borderRadius: 24, borderWidth: 1, paddingTop: 17, paddingHorizontal: 18, paddingBottom: 22 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  headerCopy: { gap: 3 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.1 },
  title: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  content: { gap: 12, paddingTop: 12, paddingBottom: 20 },
  intro: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  fieldRow: { flexDirection: 'row', gap: 9 },
  fieldColumn: { flex: 1, gap: 5 },
  clubProfileFields: { gap: 7, paddingTop: 2 },
  phoneInputShell: { minHeight: 42, borderWidth: 1, borderRadius: 11, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center' },
  phoneLiteral: { fontSize: TEXT_SIZE.body },
  phoneDigitsInput: { minHeight: 34, height: 34, paddingHorizontal: 0, paddingVertical: 0, borderWidth: 0, backgroundColor: 'transparent', textAlign: 'center', fontSize: TEXT_SIZE.body },
  phoneAreaInput: { width: 33 },
  phoneExchangeInput: { width: 34 },
  phoneLastFourInput: { width: 43 },
  pickerInputRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pickerTextInput: { flex: 1, minWidth: 0 },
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
  seasonPreview: { minHeight: 42, borderWidth: 1, borderRadius: 11, paddingHorizontal: 11, justifyContent: 'center' },
  seasonPreviewText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  copyChoice: { borderWidth: 1, borderRadius: 13, padding: 11, gap: 8 },
  choiceRow: { flexDirection: 'row', gap: 8 },
  choiceButton: { flex: 1, minHeight: 39, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10, paddingHorizontal: 8 },
  choiceText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  issue: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  saveButton: { minHeight: 47, borderRadius: 13, alignItems: 'center', justifyContent: 'center', padding: 12, marginTop: 2 },
  saveText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
