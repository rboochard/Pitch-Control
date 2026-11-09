import React, { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Modal, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { useColors } from '@/hooks/useColors';
import { selectableCardPalette, submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette, insetSurfacePalette } from '@/components/surfacePalette';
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
import { formatIsoDate } from '@/data/dateFormat';
import { getDefaultHalfLengthMinutes } from '@/data/gameday';
import type { FootFitPreference, FootFitRole, FootFitPreferences, FieldSide } from '@/data/footFitPreferences';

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
    title: 'Position fit preferences',
    text: 'Choose whether each wide role favors a player’s same-side foot, opposite foot, or neither. This changes fit rankings and auto-fill only; it does not change a player’s listed positions or field location.',
  },
  kit: {
    title: 'Team jersey colors',
    text: 'Set this team’s field-kit colors and its separate goalkeeper color. Custom colors are saved with the team and included in backups.',
  },
} as const;

const FOOT_FIT_GROUPS: { id: FootFitRole; label: string }[] = [
  { id: 'backs', label: 'Fullbacks & Wing-backs' },
  { id: 'wideMidfielders', label: 'Wide Midfielders' },
  { id: 'wingers', label: 'Wingers' },
];
const FOOT_FIT_SIDES: { id: FieldSide; label: string }[] = [
  { id: 'left', label: 'Left' },
  { id: 'right', label: 'Right' },
];
const FOOT_FIT_OPTIONS: { id: FootFitPreference; label: string; accessibilityLabel: string }[] = [
  { id: 'same-side', label: 'Same-side', accessibilityLabel: 'Same-side foot' },
  { id: 'opposite-side', label: 'Opposite', accessibilityLabel: 'Opposite-side foot' },
  { id: 'neutral', label: 'No pref.', accessibilityLabel: 'No foot preference' },
];

export function TeamManager({
  rosterModalMode,
  setRosterModalMode,
}: {
  rosterModalMode: 'create' | 'edit-season' | 'edit-identity' | null;
  setRosterModalMode: (mode: 'create' | 'edit-season' | 'edit-identity' | null) => void;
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
    dateFormat,
    ageGroup,
    setAgeGroup,
    saveSeasonRoster,
    updateClubTeamIdentity,
    loadTeam,
    deleteTeam,
    setTeamRatingsEnabled,
    setTeamFootFitPreferences,
    setTeamHalfLengthMinutes,
  } = useSquad();
  const [teamPickerVisible, setTeamPickerVisible] = useState(false);
  const [agePickerOpen, setAgePickerOpen] = useState(false);
  const [activeMenu, setActiveMenu] = useState<'season' | 'club' | 'settings' | null>('season');
  const [help, setHelp] = useState<keyof typeof TEAM_HELP | null>(null);
  useEffect(() => {
    if (routeParams.openSetup !== 'season' && routeParams.openSetup !== 'team') return;
    setActiveMenu('season');
    if (routeParams.openSetup === 'season') setTeamPickerVisible(true);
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
    if (rosterModalMode === 'edit-identity') {
      if (!activeClub || !activeSquad) return 'Could not find this club and team.';
      const error = updateClubTeamIdentity(activeClub.id, activeSquad.id, input);
      if (!error) {
        setActiveMenu('club');
        continueAddingPlayer();
      }
      return error;
    }
    const error = saveSeasonRoster(input, empty, rosterModalMode === 'edit-season' ? activeTeamId ?? undefined : undefined);
    if (!error) {
      setActiveMenu('season');
      continueAddingPlayer();
    }
    return error;
  };
  const selectTeam = (id: string) => {
    loadTeam(id);
    setTeamPickerVisible(false);
    setActiveMenu('season');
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
  const seasonRange = activeSeason
    ? `${activeSeason.startDate ? formatIsoDate(activeSeason.startDate, dateFormat) : 'Start date not set'} · ${activeSeason.endDate ? formatIsoDate(activeSeason.endDate, dateFormat) : 'End date not set'}`
    : 'Season dates are not set.';
  const teamsMenus = [
    { id: 'season', label: 'Season', icon: 'calendar' as const, disabled: false },
    { id: 'club', label: 'Club', icon: 'shield' as const, disabled: !activeRoster },
    { id: 'settings', label: 'Settings', icon: 'sliders' as const, disabled: !activeRoster },
  ] as const;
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
      <View style={styles.menuRow} testID="teams-menu-row">
        {teamsMenus.map((menu) => {
          const selected = activeMenu === menu.id;
          const palette = submenuChoicePalette(colors, selected);
          return (
            <Pressable
              key={menu.id}
              accessibilityRole="button"
              accessibilityState={{ selected, disabled: menu.disabled }}
              aria-pressed={selected}
              disabled={menu.disabled}
              onPress={() => setActiveMenu((current) => (
                current === menu.id
                  ? menu.id === 'season' && !activeRoster ? 'season' : null
                  : menu.id
              ))}
              style={[
                styles.menuButton,
                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                menu.disabled ? styles.menuButtonDisabled : null,
              ]}
              testID={`teams-menu-${menu.id}`}
            >
              <View style={styles.menuButtonContent}>
                <View style={styles.menuLabelGroup}>
                  <Feather name={menu.icon} size={15} color={palette.textColor} />
                  <Text numberOfLines={1} style={[styles.menuButtonText, { color: palette.textColor }]}>
                    {menu.label}
                  </Text>
                </View>
                <Feather
                  name={selected ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={palette.textColor}
                  style={styles.menuChevron}
                />
              </View>
            </Pressable>
          );
        })}
      </View>
      <Modal visible={teamPickerVisible} transparent animationType="fade"
        onRequestClose={() => setTeamPickerVisible(false)}>
        <View style={styles.rosterPickerOverlay}>
          <Pressable accessibilityLabel="Close team roster picker"
            onPress={() => setTeamPickerVisible(false)} style={StyleSheet.absoluteFill} />
          <View accessibilityViewIsModal
            style={[styles.rosterPickerSheet, { backgroundColor: colors.background, borderColor: colors.border }]}
            testID="team-manager-sheet">
            <View style={styles.rosterPickerHeader}>
              <View style={styles.copy}>
                <Text style={[styles.sheetTitle, { color: colors.foreground }]}>Choose a season roster</Text>
                <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>
                  {savedTeams.length} {savedTeams.length === 1 ? 'roster' : 'rosters'} · Changes save automatically
                </Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Close team roster picker"
                onPress={() => setTeamPickerVisible(false)} hitSlop={8} style={styles.closeButton}
                testID="team-manager-close">
                <Feather name="x" size={20} color={colors.mutedForeground} />
              </Pressable>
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
              <ScrollView style={styles.rosterPickerOptions} keyboardShouldPersistTaps="handled">
                {savedTeams.map((roster) => {
                  const selected = roster.id === activeTeamId;
                  const palette = selectableCardPalette(colors, selected);
                  return (
                    <View key={roster.id} style={[
                      compactCardStyle(styles.teamRow),
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        style={styles.rosterOption}
                        testID={`load-team-${roster.id}`}
                        onPress={() => {
                          if (!activeTeamId && players.length > 0) {
                            confirm('Switch season rosters?', 'Your current unsaved roster will be replaced. Save it as a team first if you want to keep it.', () => selectTeam(roster.id));
                          } else {
                            selectTeam(roster.id);
                          }
                        }}
                      >
                        <View style={styles.copy}>
                          <Text style={[styles.title, { color: colors.foreground }]}>
                            {rosterHeading(roster.id)}
                          </Text>
                          <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>
                            {roster.name} · {roster.players.length} players · {formationDisplayName(roster.formationId)} · {roster.ageGroup ?? 'Default'}
                          </Text>
                        </View>
                        {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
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
            {activeRoster ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setTeamPickerVisible(false);
                   setRosterModalMode('edit-season');
                }}
                style={[styles.editRoster, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="edit-season-roster"
              >
                <Feather name="edit-2" size={16} color={colors.primary} />
                <Text style={[styles.editRosterText, { color: colors.foreground }]}>Edit season details</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      </Modal>
      {activeMenu === 'season' ? (
        <View style={[compactCardStyle(styles.card), contentCardPalette(colors)]} testID="team-season-section">
          <View style={styles.sectionSummary}>
            <Text style={[styles.title, { color: colors.foreground }]}>
              {activeSeason?.name ?? (activeRoster ? 'Season details not set' : 'No season roster selected')}
            </Text>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              {activeRoster
                ? `${rosterHeading(activeRoster.id)} · ${seasonRange}`
                : 'Use Add team above to create your first team and season.'}
            </Text>
          </View>
          {activeRoster ? (
            <View style={styles.actionRow}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setTeamPickerVisible(true)}
                style={[styles.sectionAction, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="team-season-choose"
              >
                <Feather name="list" size={15} color={colors.primary} />
                <Text style={[styles.sectionActionText, { color: colors.foreground }]}>Choose season</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setRosterModalMode('edit-season')}
                style={[styles.sectionAction, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                testID="team-season-edit"
              >
                <Feather name="edit-2" size={15} color={colors.primaryForeground} />
                <Text style={[styles.sectionActionText, { color: colors.primaryForeground }]}>Edit season</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      ) : null}
      {activeMenu === 'club' && activeRoster ? (
        <View style={[compactCardStyle(styles.card), contentCardPalette(colors)]} testID="team-club-section">
          <View style={styles.sectionSummary}>
            <Text style={[styles.title, { color: colors.foreground }]}>Club &amp; team identity</Text>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              Manage the names and short labels used across your club and teams.
            </Text>
          </View>
          <View style={styles.identityRow}>
            <View style={styles.identityItem}>
              <Text style={[styles.identityLabel, { color: colors.mutedForeground }]}>Club</Text>
              <Text style={[styles.identityValue, { color: colors.foreground }]}>{activeClub?.name ?? 'Not set'}</Text>
              {activeClub?.abbreviation ? (
                <Text style={[styles.identityCode, { color: colors.mutedForeground }]}>{activeClub.abbreviation}</Text>
              ) : null}
            </View>
            <View style={styles.identityItem}>
              <Text style={[styles.identityLabel, { color: colors.mutedForeground }]}>Team</Text>
              <Text style={[styles.identityValue, { color: colors.foreground }]}>{activeSquad?.name ?? 'Not set'}</Text>
              {activeSquad?.abbreviation ? (
                <Text style={[styles.identityCode, { color: colors.mutedForeground }]}>{activeSquad.abbreviation}</Text>
              ) : null}
            </View>
          </View>
          <View style={styles.actionRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setRosterModalMode('edit-identity')}
              style={[styles.sectionAction, { backgroundColor: colors.primary, borderColor: colors.primary }]}
              testID="team-club-edit"
            >
              <Feather name="edit-2" size={15} color={colors.primaryForeground} />
              <Text style={[styles.sectionActionText, { color: colors.primaryForeground }]}>Edit identity</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
      {activeMenu === 'settings' && activeRoster ? <View style={[compactCardStyle(styles.card), contentCardPalette(colors)]} testID="team-settings">
        <Text style={[styles.title, { color: colors.foreground, fontSize: TEXT_ROLE_SIZE.sectionHeading }]}>{titleCaseHeader('Team settings')}</Text>
        <View style={[compactCardStyle(styles.ageCard), insetSurfacePalette(colors)]} testID="team-kits-setting">
          <KitColors onHelp={() => setHelp('kit')} />
        </View>
        {activeSquad ? <TeamVenueSettings key={activeSquad.id} team={activeSquad} /> : null}
        <View style={[compactCardStyle(styles.ageCard), insetSurfacePalette(colors)]} testID="team-age-profile">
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
            style={[compactCardStyle(styles.ageCard), insetSurfacePalette(colors)]}
            testID="team-period-length"
          >
            <View style={styles.settingTitleRow}>
              <Text style={[styles.title, { color: colors.foreground }]}>Match Period Length</Text>
              <HelpTooltip
                title="Match period length"
                message="Age group supplies the starting value. Change this team setting to match your competition rules. For quarters, each quarter is half the selected half length."
                testID="team-period-length-help"
              />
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
        {activeSquad ? <View style={[compactCardStyle(styles.ageCard), insetSurfacePalette(colors)]} testID="team-rating-setting">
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
        {activeSquad ? <View style={[compactCardStyle(styles.ageCard), insetSurfacePalette(colors)]} testID="team-position-fit-preferences">
          <View style={styles.settingTitleRow}>
            <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Position Fit Preferences')}</Text>
            <HelpTooltip
              title="Position fit preferences"
              message={TEAM_HELP.autoFill.text}
              testID="team-auto-fill-help"
            />
          </View>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            Used for fit rankings and auto-fill. Player positions stay unchanged.
          </Text>
          {FOOT_FIT_GROUPS.map((group, groupIndex) => (
            <View
              key={group.id}
              style={[
                styles.footFitGroup,
                groupIndex > 0 ? { borderTopColor: colors.border, borderTopWidth: 1 } : null,
              ]}
              testID={`team-foot-fit-${group.id}`}
            >
              <Text style={[styles.footFitGroupTitle, { color: colors.foreground }]}>{group.label}</Text>
              {FOOT_FIT_SIDES.map((side) => (
                <View key={side.id} style={styles.footFitRow}>
                  <Text style={[styles.footFitSide, { color: colors.mutedForeground }]}>{side.label}</Text>
                  <View style={styles.footFitOptions}>
                    {FOOT_FIT_OPTIONS.map((option) => {
                      const selected = activeSquad.footFitPreferences[group.id][side.id] === option.id;
                      const palette = submenuChoicePalette(colors, selected);
                      return (
                        <Pressable
                          key={option.id}
                          accessibilityRole="button"
                          accessibilityLabel={`${group.label}, ${side.label}: ${option.accessibilityLabel}`}
                          accessibilityState={{ selected }}
                          aria-pressed={selected}
                          onPress={() => {
                            const next: FootFitPreferences = {
                              ...activeSquad.footFitPreferences,
                              [group.id]: {
                                ...activeSquad.footFitPreferences[group.id],
                                [side.id]: option.id,
                              },
                            };
                            setTeamFootFitPreferences(activeSquad.id, next);
                          }}
                          style={[
                            styles.footFitOption,
                            { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                          ]}
                          testID={`team-foot-fit-${group.id}-${side.id}-${option.id}`}
                        >
                          <Text style={[styles.footFitOptionText, { color: palette.textColor }]}>
                            {option.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          ))}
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
        editing={rosterModalMode !== 'create' && rosterModalMode !== null}
        focus={rosterModalMode === 'edit-identity' ? 'identity' : rosterModalMode === 'edit-season' ? 'season' : 'all'}
        initialInput={rosterModalMode !== 'create' && rosterModalMode !== null ? rosterFormInput : createRosterFormInput}
        clubs={clubs}
        onClose={() => setRosterModalMode(null)}
        onSave={saveRoster}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  manager: { gap: 8 },
  card: { borderWidth: 1, borderRadius: 15, padding: CARD_SPACING.standard.padding, gap: CARD_SPACING.standard.gap },
  menuRow: { flexDirection: 'row', alignItems: 'stretch', gap: 6 },
  menuButton: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderRadius: 11, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center' },
  menuButtonContent: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingRight: 13 },
  menuLabelGroup: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  menuButtonText: { fontSize: TEXT_ROLE_SIZE.controlLabel, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  menuChevron: { position: 'absolute', right: 0 },
  menuButtonDisabled: { opacity: 0.45 },
  rosterPickerOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, backgroundColor: MODAL_SCRIM_COLOR },
  rosterPickerSheet: { width: '100%', maxWidth: 480, maxHeight: '90%', borderWidth: 1, borderRadius: 22, paddingTop: 10, paddingHorizontal: 14, paddingBottom: 12, gap: 8 },
  rosterPickerHeader: { minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  rosterPickerOptions: { flexGrow: 0, maxHeight: 360, marginTop: 4 },
  rosterOption: { flex: 1, minWidth: 0, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 5 },
  sheetTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { flex: 1 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  sectionSummary: { gap: 2 },
  identityRow: { flexDirection: 'row', gap: 12 },
  identityItem: { flex: 1, minWidth: 0, gap: 2 },
  identityLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.4, textTransform: 'uppercase' },
  identityValue: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  identityCode: { fontSize: TEXT_SIZE.small },
  actionRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  sectionAction: { flex: 1, minWidth: 0, minHeight: 42, borderWidth: 1, borderRadius: 11, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  sectionActionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  ageCard: { borderWidth: 1, borderRadius: 12, padding: CARD_SPACING.inset.padding, gap: CARD_SPACING.inset.gap },
  settingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  helpButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  agePickerButton: { minHeight: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  agePickerButtonText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.medium },
  agePickerOptions: { borderWidth: 1, borderRadius: 10, padding: 6, gap: 5 },
  agePickerOption: { minHeight: 38, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  agePickerOptionText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.medium },
  footFitGroup: { gap: 5, paddingTop: 8, marginTop: 2 },
  footFitGroupTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, marginBottom: 1 },
  footFitRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  footFitSide: { width: 40, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  footFitOptions: { flex: 1, flexDirection: 'row', gap: 5 },
  footFitOption: { flex: 1, minHeight: 32, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1, borderRadius: 9 },
  footFitOptionText: { fontSize: 11, fontWeight: TEXT_WEIGHT.medium },
  periodLengthRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  periodLengthInput: { width: 58, height: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8, textAlign: 'center', fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  resetPeriodLength: { width: 34, height: 34, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  body: { fontSize: TEXT_SIZE.body },
  editRoster: { alignSelf: 'stretch', minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  editRosterText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  teamRow: { minHeight: 56, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 8, paddingRight: 4, paddingVertical: 2, marginBottom: 8 },
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: MODAL_SCRIM_COLOR },
  helpCard: { width: '100%', maxWidth: 440, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22 },
});
