import React, { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Modal, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { useColors } from '@/hooks/useColors';
import { selectableCardPalette, submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { formationDisplayName } from '@/data/squad';
import { AGE_WEIGHT_PROFILE_OPTIONS } from '@/data/ageWeightProfiles';
import { TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { KitColors } from './KitColors';
import { SeasonRosterModal } from './SeasonRosterModal';
import { TeamVenueSettings } from './TeamVenueSettings';
import { EmptyStateCard } from './EmptyStateCard';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { formatSeasonRosterPath, type SeasonRosterInput } from '@/data/organizations';
import { getDefaultHalfLengthMinutes } from '@/data/gameday';

const TEAM_HELP = {
  rosters: {
    title: 'Teams and season rosters',
    text: 'Each season roster keeps its own players, lineups, tactics, and match history. Changes save automatically.',
  },
  age: {
    title: 'Age Group',
    text: 'Choose the age profile used for position fit and formation suggestions. It applies only to this season roster.',
  },
  ratings: {
    title: 'Player ratings',
    text: 'Turning ratings off disables rating entry, roster scores, player-fit suggestions, formation rankings, and rating-based auto-fill for this team.',
  },
  autoFill: {
    title: 'Auto-fill preferences',
    text: 'This team setting adjusts how auto-fill and position-fit recommendations rank players for fullback and wing-back roles. A player’s primary, preferred, and coach-approved positions remain on their profile.',
  },
  kit: {
    title: 'Team jersey colors',
    text: 'Set this team’s field-kit colors and its separate goalkeeper color. Custom colors are saved with the team and included in backups.',
  },
} as const;

export function TeamManager({
  rosterModalMode,
  setRosterModalMode,
}: {
  rosterModalMode: 'create' | 'edit' | null;
  setRosterModalMode: (mode: 'create' | 'edit' | null) => void;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ openSetup?: string; next?: string }>();
  const {
    players,
    savedTeams,
    activeTeamId,
    clubs,
    teams,
    seasons,
    ageGroup,
    setAgeGroup,
    saveSeasonRoster,
    loadTeam,
    deleteTeam,
    setTeamRatingsEnabled,
    setTeamOppositeFootPreference,
    setTeamHalfLengthMinutes,
  } = useSquad();
  const [expanded, setExpanded] = useState(true);
  const [agePickerOpen, setAgePickerOpen] = useState(false);
  const [help, setHelp] = useState<keyof typeof TEAM_HELP | null>(null);
  useEffect(() => {
    if (routeParams.openSetup !== 'season' && routeParams.openSetup !== 'team') return;
    setExpanded(true);
    if (routeParams.openSetup === 'team') setRosterModalMode('create');
    router.setParams({ openSetup: undefined });
  }, [routeParams.openSetup, router, setRosterModalMode]);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeClub = clubs.find((club) => club.id === activeRoster?.clubId);
  const activeSquad = teams.find((team) => team.id === activeRoster?.teamId);
  const activeSeason = seasons.find((season) => season.id === activeRoster?.seasonId);
  const rosterFormInput: SeasonRosterInput = {
    clubName: activeClub?.name ?? '',
    clubAbbreviation: activeClub?.abbreviation ?? '',
    teamName: activeSquad?.name ?? '',
    teamAbbreviation: activeSquad?.abbreviation ?? '',
    seasonName: activeSeason?.name === 'Dates not set' ? '' : activeSeason?.name ?? '',
    startDate: activeSeason?.startDate ?? '',
    endDate: activeSeason?.endDate ?? '',
    rosterLabel: activeRoster?.name ?? '',
  };
  const createRosterFormInput: SeasonRosterInput = {
    ...rosterFormInput,
    teamName: '',
    teamAbbreviation: '',
    seasonName: '',
    startDate: '',
    endDate: '',
    rosterLabel: '',
  };
  const continueAddingPlayer = () => {
    if (routeParams.next === 'add-player') {
      router.replace({ pathname: '/roster', params: { addPlayer: '1' } });
    }
  };
  const saveRoster = (input: SeasonRosterInput, empty: boolean) => {
    const error = saveSeasonRoster(input, empty, rosterModalMode === 'edit' ? activeTeamId ?? undefined : undefined);
    if (!error) continueAddingPlayer();
    return error;
  };
  const selectTeam = (id: string) => {
    loadTeam(id);
    continueAddingPlayer();
  };
  const rosterHeading = (rosterId: string) => {
    const roster = savedTeams.find((item) => item.id === rosterId);
    if (!roster) return 'Season roster';
    return formatSeasonRosterPath(roster, clubs, teams, seasons);
  };
  const helpContent = help ? TEAM_HELP[help] : null;
  const selectedAgeProfile = AGE_WEIGHT_PROFILE_OPTIONS.find((option) => option.id === ageGroup);
  const selectedAgeGroupLabel = selectedAgeProfile?.label ?? 'Default';
  const helpText = help === 'age' && selectedAgeProfile
    ? `${selectedAgeProfile.description} This profile applies only to this season roster.`
    : helpContent?.text;
  const confirm = (title: string, message: string, action: () => void) => {
    if (Platform.OS === 'web') {
      if (window.confirm(`${title}\n${message}`)) action();
    } else {
      Alert.alert(title, message, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: action },
      ]);
    }
  };
  return (
    <View style={styles.manager}>
      <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
        <View style={styles.managerHeader}>
          <Pressable accessibilityRole="button" onPress={() => setExpanded(!expanded)}
            accessibilityState={{ expanded }} aria-expanded={expanded}
            style={[
              styles.managerToggle,
              {
                backgroundColor: submenuTogglePalette(colors, expanded).backgroundColor,
                borderColor: submenuTogglePalette(colors, expanded).borderColor,
                borderWidth: 1,
                borderRadius: 10,
              },
            ]}
            testID="team-manager-toggle">
            <Feather name="folder" size={18} color={submenuTogglePalette(colors, expanded).iconColor} />
            <View style={styles.copy}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Your teams')}</Text>
                <HelpTooltip title="Teams and season rosters"
                  message="Each season roster keeps its own players, lineups, tactics, and match history. Changes save automatically."
                  testID="team-rosters-help" />
              </View>
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                {activeRoster
                  ? `${savedTeams.length} season ${savedTeams.length === 1 ? 'roster' : 'rosters'} · Saves automatically`
                  : `${savedTeams.length} ${savedTeams.length === 1 ? 'roster' : 'rosters'}`}
              </Text>
            </View>
            <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={submenuTogglePalette(colors, expanded).chevronColor} />
          </Pressable>
        </View>
        {expanded ? (
          <View style={styles.details}>
            <View style={styles.actionRow}>
              {activeRoster ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setRosterModalMode('edit')}
                  style={[styles.editRoster, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="edit-season-roster"
                >
                  <Feather name="edit-2" size={16} color={colors.primary} />
                  <Text style={[styles.editRosterText, { color: colors.foreground }]}>Edit</Text>
                </Pressable>
              ) : null}
            </View>
            {savedTeams.length === 0 ? (
              <EmptyStateCard
                icon="users"
                title="No teams yet"
                message="Add a team to create its first season roster and manage players, lineups, and matches."
                variant="embedded"
                testID="empty-teams"
              />
            ) : (
              <ScrollView style={{ maxHeight: 230 }} keyboardShouldPersistTaps="handled">
                {savedTeams.map((roster) => {
                const selected = roster.id === activeTeamId;
                const palette = selectableCardPalette(colors, selected);
                return (
                  <View key={roster.id} style={[
                    compactCardStyle(styles.teamRow),
                    {
                      backgroundColor: palette.backgroundColor,
                      borderColor: palette.borderColor,
                    },
                  ]}>
                    <Pressable accessibilityRole="button" style={styles.copy} testID={`load-team-${roster.id}`}
                      onPress={() => {
                        if (!activeTeamId && players.length > 0) {
                          confirm('Switch season rosters?', 'Your current unsaved roster will be replaced. Save it as a team first if you want to keep it.', () => selectTeam(roster.id));
                        } else {
                          selectTeam(roster.id);
                        }
                      }}>
                      <Text style={[styles.title, { color: selected ? colors.primary : colors.foreground }]}>
                        {rosterHeading(roster.id)}{selected ? ' · Selected' : ''}
                      </Text>
                      <Text style={[styles.hint, { color: colors.mutedForeground }]}>
                        {roster.name} · {roster.players.length} players · {formationDisplayName(roster.formationId)} · {roster.ageGroup ?? 'Default'}
                      </Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${roster.name}`}
                      style={styles.icon} testID={`delete-team-${roster.id}`}
                      onPress={() => confirm('Delete season roster?', `${rosterHeading(roster.id)} and its matches will be removed. Other rosters will not be changed.`, () => deleteTeam(roster.id))}>
                      <Feather name="trash-2" size={16} color={colors.destructive} />
                    </Pressable>
                  </View>
                );
                })}
              </ScrollView>
            )}
          </View>
        ) : null}
      </View>
      {activeRoster ? <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]} testID="team-settings">
        <Text style={[styles.title, { color: colors.foreground, fontSize: TEXT_ROLE_SIZE.sectionHeading }]}>{titleCaseHeader('Team settings')}</Text>
        <View style={[compactCardStyle(styles.ageCard), { backgroundColor: colors.background, borderColor: colors.border }]} testID="team-kits-setting">
          <KitColors onHelp={() => setHelp('kit')} />
        </View>
        {activeSquad ? <TeamVenueSettings key={activeSquad.id} team={activeSquad} /> : null}
        <View style={[compactCardStyle(styles.ageCard), { backgroundColor: colors.background, borderColor: colors.border }]} testID="team-age-profile">
          <View style={styles.settingTitleRow}>
            <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Age Group')}</Text>
            <HelpTooltip
              title="Age group"
              message={`${selectedAgeProfile?.description ?? 'Use the default age profile.'} This profile applies only to this season roster.`}
              testID="team-age-help"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Age group: ${selectedAgeGroupLabel}`}
            accessibilityState={{ expanded: agePickerOpen }}
            aria-expanded={agePickerOpen}
            onPress={() => setAgePickerOpen((open) => !open)}
            style={[
              styles.agePickerButton,
              {
                backgroundColor: submenuTogglePalette(colors, agePickerOpen).backgroundColor,
                borderColor: submenuTogglePalette(colors, agePickerOpen).borderColor,
              },
            ]}
            testID="age-group-picker-toggle"
          >
            <Text style={[styles.agePickerButtonText, { color: colors.foreground }]}>
              {selectedAgeGroupLabel}
            </Text>
            <Feather name={agePickerOpen ? 'chevron-up' : 'chevron-down'} size={17} color={submenuTogglePalette(colors, agePickerOpen).chevronColor} />
          </Pressable>
          {agePickerOpen ? (
            <View style={[styles.agePickerOptions, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: ageGroup === null }}
                onPress={() => {
                  setAgeGroup(null);
                  setAgePickerOpen(false);
                }}
                style={[
                  styles.agePickerOption,
                  {
                    backgroundColor: submenuChoicePalette(colors, ageGroup === null).backgroundColor,
                    borderColor: submenuChoicePalette(colors, ageGroup === null).borderColor,
                  },
                ]}
                testID="age-group-default"
              >
                <Text style={[styles.agePickerOptionText, { color: submenuChoicePalette(colors, ageGroup === null).textColor }]}>
                  Default
                </Text>
                {ageGroup === null ? <Feather name="check" size={16} color={colors.primaryForeground} /> : null}
              </Pressable>
              {AGE_WEIGHT_PROFILE_OPTIONS.map((option) => {
                const selected = ageGroup === option.id;
                const palette = submenuChoicePalette(colors, selected);
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${option.label}: ${option.description}`}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      setAgeGroup(option.id);
                      setAgePickerOpen(false);
                    }}
                    style={[
                      styles.agePickerOption,
                      {
                        backgroundColor: palette.backgroundColor,
                        borderColor: palette.borderColor,
                      },
                    ]}
                    testID={`age-group-${option.id}`}
                  >
                    <Text style={[styles.agePickerOptionText, { color: palette.textColor }]}>
                      {option.label}
                    </Text>
                    {selected ? <Feather name="check" size={16} color={colors.primaryForeground} /> : null}
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
        {activeSquad ? (
          <View
            key={`${activeSquad.id}:${ageGroup ?? 'default'}:${activeSquad.halfLengthMinutes ?? 'age'}`}
            style={[compactCardStyle(styles.ageCard), { backgroundColor: colors.background, borderColor: colors.border }]}
            testID="team-period-length"
          >
            <View style={styles.settingTitleRow}>
              <Text style={[styles.title, { color: colors.foreground }]}>Match Period Length</Text>
              <HelpTooltip
                title="Match period length"
                message="Age group supplies the starting value. Change this team setting to match your competition rules. For quarters, each quarter is half the selected half length."
                testID="team-period-length-help"
              />
              <Text style={[styles.selectedSummary, { color: colors.primary }]}>
                {activeSquad.halfLengthMinutes == null ? `${ageGroup ?? 'Default age'} default` : 'Team setting'}
              </Text>
            </View>
            <View style={styles.periodLengthRow}>
              <Text style={[styles.body, { color: colors.foreground }]}>Minutes per half</Text>
              <TextInput
                accessibilityLabel="Minutes per half"
                defaultValue={String(activeSquad.halfLengthMinutes ?? getDefaultHalfLengthMinutes(ageGroup))}
                keyboardType="number-pad"
                maxLength={2}
                onEndEditing={(event) => {
                  const text = event.nativeEvent.text.trim();
                  if (!text) {
                    setTeamHalfLengthMinutes(activeSquad.id, null);
                    return;
                  }
                  const minutes = Number(text);
                  if (Number.isInteger(minutes) && minutes >= 5 && minutes <= 60) {
                    setTeamHalfLengthMinutes(activeSquad.id, minutes);
                  }
                }}
                selectTextOnFocus
                style={[styles.periodLengthInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
                testID="team-period-length-input"
              />
              <Text style={[styles.hint, { color: colors.mutedForeground }]}>min</Text>
              {activeSquad.halfLengthMinutes != null ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Use age group default"
                  onPress={() => setTeamHalfLengthMinutes(activeSquad.id, null)}
                  style={[styles.resetPeriodLength, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="team-period-length-reset"
                >
                  <Feather name="rotate-ccw" size={14} color={colors.primary} />
                </Pressable>
              ) : null}
            </View>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              Age default: {getDefaultHalfLengthMinutes(ageGroup)} minutes per half
            </Text>
          </View>
        ) : null}
        {activeSquad ? <View style={[compactCardStyle(styles.ageCard), { backgroundColor: colors.background, borderColor: colors.border }]} testID="team-rating-setting">
          <View style={styles.row}>
            <View style={[styles.copy, styles.settingTitleRow]}>
              <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Include player ratings')}</Text>
              <HelpTooltip
                title="Player ratings"
                message="Turning ratings off disables rating entry, roster scores, player-fit suggestions, formation rankings, and rating-based auto-fill for this team."
                testID="team-ratings-help"
              />
            </View>
            <Switch
              value={activeSquad?.includeRatings ?? true}
              onValueChange={(enabled) => activeSquad && setTeamRatingsEnabled(activeSquad.id, enabled)}
              disabled={!activeSquad}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.primaryForeground}
              accessibilityLabel="Include player ratings for this team"
              testID="team-include-ratings"
            />
          </View>
        </View> : null}
        {activeSquad ? <View style={[compactCardStyle(styles.ageCard), { backgroundColor: colors.background, borderColor: colors.border }]} testID="team-auto-fill-setting">
          <View style={styles.settingTitleRow}>
            <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Auto-Fill Preferences')}</Text>
            <HelpTooltip
              title="Auto-fill preferences"
              message="This team setting adjusts how auto-fill and position-fit recommendations rank players for fullback and wing-back roles. A player's primary, preferred, and coach-approved positions remain on their profile."
              testID="team-auto-fill-help"
            />
            <Text style={[styles.selectedSummary, { color: colors.primary }]}>
              {activeSquad.preferOppositeFootForBacks ? 'Opposite foot' : 'Same-side foot'}
            </Text>
          </View>
          <View style={styles.autoFillOptions}>
            {[
              { id: 'same-side', label: 'Same-side foot', selected: !activeSquad.preferOppositeFootForBacks },
              { id: 'opposite-foot', label: 'Opposite foot', selected: activeSquad.preferOppositeFootForBacks },
            ].map((option) => {
              const palette = submenuChoicePalette(colors, option.selected);
              return <Pressable key={option.id} accessibilityRole="button"
                accessibilityState={{ selected: option.selected }}
                aria-pressed={option.selected}
                onPress={() => setTeamOppositeFootPreference(activeSquad.id, option.id === 'opposite-foot')}
                style={[styles.autoFillOption, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                testID={`team-auto-fill-${option.id}`}>
                <Text style={[styles.autoFillOptionText, { color: palette.textColor, fontWeight: TEXT_WEIGHT.medium }]}>{option.label}</Text>
              </Pressable>;
            })}
          </View>
        </View> : null}
      </View> : null}
      <Modal visible={help !== null} transparent animationType="fade"
        onRequestClose={() => setHelp(null)}>
        <View style={styles.helpOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss help"
            onPress={() => setHelp(null)} style={StyleSheet.absoluteFill} testID="team-help-backdrop" />
          <View accessibilityViewIsModal
            style={[styles.helpCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.helpHeader}>
              <Text style={[styles.title, { color: colors.foreground }]}>{helpContent ? titleCaseHeader(helpContent.title) : ''}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close help"
                onPress={() => setHelp(null)} hitSlop={8} style={styles.helpClose}
                testID="team-help-close">
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <Text style={[styles.helpText, { color: colors.foreground }]}>{helpText}</Text>
          </View>
        </View>
      </Modal>
      <SeasonRosterModal
        visible={rosterModalMode !== null}
        editing={rosterModalMode === 'edit'}
        initialInput={rosterModalMode === 'edit' ? rosterFormInput : createRosterFormInput}
        clubs={clubs}
        onClose={() => setRosterModalMode(null)}
        onSave={saveRoster}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  manager: { gap: 14 },
  card: { borderWidth: 1, borderRadius: 15, padding: CARD_SPACING.standard.padding, gap: CARD_SPACING.standard.gap },
  managerHeader: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  managerToggle: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  details: { gap: 12 },
  ageCard: { borderWidth: 1, borderRadius: 12, padding: CARD_SPACING.inset.padding, gap: CARD_SPACING.inset.gap },
  settingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  selectedSummary: { marginLeft: 'auto', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  helpButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  agePickerButton: { minHeight: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  agePickerButtonText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.medium },
  agePickerOptions: { borderWidth: 1, borderRadius: 10, padding: 6, gap: 5 },
  agePickerOption: { minHeight: 38, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  agePickerOptionText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.medium },
  autoFillOptions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  autoFillOption: { flexGrow: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, borderWidth: 1, borderRadius: 10 },
  autoFillOptionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.medium },
  periodLengthRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  periodLengthInput: { width: 58, height: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8, textAlign: 'center', fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  resetPeriodLength: { width: 34, height: 34, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: TEXT_SIZE.body },
  actionRow: { flexDirection: 'row', gap: 8 },
  editRoster: { minWidth: 68, minHeight: 42, paddingHorizontal: 12, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  editRosterText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  teamRow: { minHeight: 58, borderWidth: 1, borderRadius: 10, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 8, marginBottom: 6 },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: MODAL_SCRIM_COLOR },
  helpCard: { width: '100%', maxWidth: 440, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22 },
});
