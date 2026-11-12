import React, { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Modal, Platform, StyleSheet, Switch, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { useColors } from '@/hooks/useColors';
import { nestedSubmenuChoicePalette, nestedSubmenuTogglePalette, selectableCardPalette, submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette, insetSurfacePalette } from '@/components/surfacePalette';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { AGE_WEIGHT_PROFILE_OPTIONS } from '@/data/ageWeightProfiles';
import { TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { KitColors } from './KitColors';
import { SeasonRosterModal } from './SeasonRosterModal';
import { TeamVenueSettings } from './TeamVenueSettings';
import { EmptyStateCard } from './EmptyStateCard';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { formatSeasonRosterPath, type SeasonRosterInput, type TeamRecord } from '@/data/organizations';
import { formatIsoDate } from '@/data/dateFormat';
import { getDefaultHalfLengthMinutes } from '@/data/gameday';
import type { FootFitPreference, FootFitRole, FootFitPreferences, FieldSide } from '@/data/footFitPreferences';
import { TOP_MENU_CONTROL_MIN_HEIGHT, TOP_MENU_CONTROL_RADIUS, TopMenuRow } from '@/components/TopMenuRow';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';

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
  rosterModalMode: 'create' | 'add-season' | 'edit-season' | 'edit-identity' | null;
  setRosterModalMode: (mode: 'create' | 'add-season' | 'edit-season' | 'edit-identity' | null) => void;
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
  const [agePickerOpen, setAgePickerOpen] = useState(false);
  const [editingRosterId, setEditingRosterId] = useState<string | null>(null);
  const [editingIdentityTarget, setEditingIdentityTarget] = useState<{ clubId: string; teamId: string } | null>(null);
  const [identityEditFocus, setIdentityEditFocus] = useState<'club' | 'team' | 'identity'>('identity');
  const [activeMenu, setActiveMenu] = useState<'season' | 'club' | 'settings' | null>(null);
  const [help, setHelp] = useState<keyof typeof TEAM_HELP | null>(null);
  useEffect(() => {
    if (routeParams.openSetup !== 'season' && routeParams.openSetup !== 'team') return;
    setActiveMenu('season');
    if (routeParams.openSetup === 'team') setRosterModalMode('create');
    router.setParams({ openSetup: undefined });
  }, [routeParams.openSetup, router, setRosterModalMode]);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeClub = clubs.find((club) => club.id === activeRoster?.clubId);
  const activeSquad = teams.find((team) => team.id === activeRoster?.teamId);
  const activeSeason = seasons.find((season) => season.id === activeRoster?.seasonId);
  const makeRosterFormInput = (rosterId: string | null): SeasonRosterInput => {
    const roster = savedTeams.find((item) => item.id === rosterId);
    const club = clubs.find((item) => item.id === roster?.clubId);
    const squad = teams.find((item) => item.id === roster?.teamId);
    const season = seasons.find((item) => item.id === roster?.seasonId);
    return {
      clubName: club?.name ?? '',
      clubAbbreviation: club?.abbreviation ?? '',
      teamName: squad?.name ?? '',
      teamAbbreviation: squad?.abbreviation ?? '',
      seasonName: season?.name === 'Dates not set' ? '' : season?.name ?? '',
      startDate: season?.startDate ?? '',
      endDate: season?.endDate ?? '',
      rosterLabel: roster?.name ?? '',
    };
  };
  const makeIdentityFormInput = (clubId: string, teamId: string): SeasonRosterInput => {
    const club = clubs.find((item) => item.id === clubId);
    const squad = teams.find((item) => item.id === teamId && item.clubId === clubId);
    return {
      clubName: club?.name ?? '',
      clubAbbreviation: club?.abbreviation ?? '',
      teamName: squad?.name ?? '',
      teamAbbreviation: squad?.abbreviation ?? '',
      seasonName: '',
      startDate: '',
      endDate: '',
      rosterLabel: '',
    };
  };
  const rosterFormInput = makeRosterFormInput(activeTeamId);
  const editingRosterFormInput = makeRosterFormInput(editingRosterId ?? activeTeamId);
  const editingIdentityFormInput = editingIdentityTarget
    ? makeIdentityFormInput(editingIdentityTarget.clubId, editingIdentityTarget.teamId)
    : rosterFormInput;
  const createRosterFormInput: SeasonRosterInput = {
    ...rosterFormInput,
    teamName: '',
    teamAbbreviation: '',
    seasonName: '',
    startDate: '',
    endDate: '',
    rosterLabel: '',
  };
  const addSeasonFormInput: SeasonRosterInput = {
    ...rosterFormInput,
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
      if (!editingIdentityTarget) return 'Could not find this club and team.';
      const error = updateClubTeamIdentity(editingIdentityTarget.clubId, editingIdentityTarget.teamId, input);
      if (!error) {
        setActiveMenu('club');
        setEditingIdentityTarget(null);
        continueAddingPlayer();
      }
      return error;
    }
    const targetRosterId = editingRosterId ?? activeTeamId;
    const error = saveSeasonRoster(input, empty, rosterModalMode === 'edit-season' ? targetRosterId ?? undefined : undefined);
    if (!error) {
      setActiveMenu('season');
      setEditingRosterId(null);
      continueAddingPlayer();
    }
    return error;
  };
  const selectTeam = (id: string) => {
    loadTeam(id);
    setActiveMenu('season');
    continueAddingPlayer();
  };
  const editSeason = (rosterId: string) => {
    setEditingRosterId(rosterId);
    setRosterModalMode('edit-season');
  };
  const addSeason = () => {
    if (!activeRoster) return;
    setEditingRosterId(null);
    setRosterModalMode('add-season');
  };
  const editClub = () => {
    if (!activeClub || !activeSquad) return;
    setIdentityEditFocus('club');
    setEditingIdentityTarget({ clubId: activeClub.id, teamId: activeSquad.id });
    setRosterModalMode('edit-identity');
  };
  const editTeam = (team: TeamRecord) => {
    setIdentityEditFocus('team');
    setEditingIdentityTarget({ clubId: team.clubId, teamId: team.id });
    setRosterModalMode('edit-identity');
  };
  const rosterHeading = (rosterId: string) => {
    const roster = savedTeams.find((item) => item.id === rosterId);
    if (!roster) return 'Season roster';
    return formatSeasonRosterPath(roster, clubs, teams, seasons);
  };
  const helpContent = help ? TEAM_HELP[help] : null;
  const selectedAgeProfile = AGE_WEIGHT_PROFILE_OPTIONS.find((option) => option.id === ageGroup);
  const selectedAgeGroupLabel = selectedAgeProfile?.label ?? 'Default';
  const agePickerPalette = nestedSubmenuTogglePalette(colors, agePickerOpen);
  const helpText = help === 'age' && selectedAgeProfile
    ? `${selectedAgeProfile.description} This profile applies only to this season roster.`
    : helpContent?.text;
  const teamSeasonRosters = activeRoster
    ? savedTeams
        .filter((roster) => roster.teamId === activeRoster.teamId)
        .sort((first, second) => {
          const firstDate = seasons.find((season) => season.id === first.seasonId)?.startDate ?? '';
          const secondDate = seasons.find((season) => season.id === second.seasonId)?.startDate ?? '';
          return secondDate.localeCompare(firstDate);
        })
    : [];
  const clubTeams = activeClub
    ? teams
        .filter((team) => team.clubId === activeClub.id)
        .sort((first, second) => first.name.localeCompare(second.name))
    : [];
  const teamsMenus = [
    { id: 'season', label: 'Season', detail: activeSeason?.name ?? 'Rosters & dates', icon: 'calendar' as const, disabled: false },
    { id: 'club', label: 'Club', detail: activeClub?.abbreviation || activeClub?.name || 'Club identity', icon: 'shield' as const, disabled: !activeRoster },
    { id: 'settings', label: 'Settings', detail: activeSquad ? 'Kits & match rules' : 'Team controls', icon: 'sliders' as const, disabled: !activeRoster },
  ] as const;
  const rosterMatches = activeRoster?.matches ?? [];
  const completedMatchCount = rosterMatches.filter((match) => match.status === 'ended').length;
  const scheduledMatchCount = rosterMatches.filter((match) => match.status === 'scheduled').length;
  const inProgressMatchCount = rosterMatches.length - completedMatchCount - scheduledMatchCount;
  const activeSeasonRange = activeSeason
    ? [
        activeSeason.startDate ? formatIsoDate(activeSeason.startDate, dateFormat) : 'Start date not set',
        activeSeason.endDate ? formatIsoDate(activeSeason.endDate, dateFormat) : 'End date not set',
      ].join(' – ')
    : 'Season dates not set';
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
  const chooseSeasonRoster = (id: string) => {
    if (!activeTeamId && players.length > 0) {
      confirm(
        'Switch season rosters?',
        'Your current unsaved roster will be replaced. Save it as a team first if you want to keep it.',
        () => selectTeam(id),
      );
      return;
    }
    selectTeam(id);
  };
  return (
    <View style={styles.manager}>
      <TopMenuRow testID="teams-menu-row">
        {teamsMenus.map((menu) => {
          const selected = activeMenu === menu.id;
          const palette = submenuTogglePalette(colors, selected);
          return (
            <Pressable
              key={menu.id}
              accessibilityRole="button"
              accessibilityLabel={
                menu.id === 'season' ? 'Season rosters'
                  : menu.id === 'club' ? 'Club identity and teams'
                    : 'Team settings'
              }
              accessibilityState={{ expanded: selected, disabled: menu.disabled }}
              aria-expanded={selected}
              disabled={menu.disabled}
              onPress={() => setActiveMenu((current) => (
                current === menu.id
                  ? null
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
                  <Feather name={menu.icon} size={15} color={palette.iconColor} />
                  <View style={styles.menuCopy}>
                    <Text numberOfLines={1} style={[styles.menuButtonText, { color: palette.textColor }]}>
                      {menu.label}
                    </Text>
                    <Text numberOfLines={1} style={[styles.menuButtonDetail, { color: colors.mutedForeground }]}>
                      {menu.detail}
                    </Text>
                  </View>
                </View>
                <Feather
                  name={selected ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={palette.chevronColor}
                  style={styles.menuChevron}
                />
              </View>
            </Pressable>
          );
        })}
      </TopMenuRow>
      {activeMenu === 'season' ? (
        <ExpandedMenuContent testID="team-season-section">
          <View style={styles.teamMenuContent}>
            <View style={styles.seasonSectionHeader}>
            <View style={styles.seasonSectionTitleRow}>
              <Text style={[styles.title, { color: colors.foreground }]}>Season rosters</Text>
              {activeRoster ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={addSeason}
                  style={[styles.addSeasonButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                  testID="team-add-season"
                >
                  <Feather name="plus" size={14} color={colors.primaryForeground} />
                  <Text style={[styles.addSeasonText, { color: colors.primaryForeground }]}>Add season</Text>
                </Pressable>
              ) : null}
            </View>
            <Text style={[styles.hint, { color: colors.mutedForeground }]}>
              {activeRoster
                ? 'Each season keeps its own roster and match history.'
                : 'Choose a team above to see its seasons. Use Add team to create a new team.'}
            </Text>
            </View>
            {activeRoster ? (
            <View style={styles.seasonList}>
              {teamSeasonRosters.map((roster) => {
                const season = seasons.find((item) => item.id === roster.seasonId);
                const selected = roster.id === activeTeamId;
                const palette = selectableCardPalette(colors, selected);
                const range = season
                  ? `${season.startDate ? formatIsoDate(season.startDate, dateFormat) : 'Start not set'} · ${season.endDate ? formatIsoDate(season.endDate, dateFormat) : 'End not set'}`
                  : 'Season dates are not set';
                return (
                  <View
                    key={roster.id}
                    style={[
                      styles.seasonOption,
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]}
                  >
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => chooseSeasonRoster(roster.id)}
                      style={styles.seasonOptionSelect}
                      testID={`team-season-option-${roster.id}`}
                    >
                      <View style={styles.copy}>
                        <Text numberOfLines={1} style={[styles.title, { color: colors.foreground }]}>
                          {season?.name ?? 'Season dates not set'}
                        </Text>
                        <Text numberOfLines={1} style={[styles.hint, { color: colors.mutedForeground }]}>
                          {range} · {roster.players.length} players
                        </Text>
                      </View>
                      {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${season?.name ?? 'season'}`}
                      onPress={() => editSeason(roster.id)}
                      style={styles.icon}
                      testID={`team-season-edit-${roster.id}`}
                    >
                      <Feather name="edit-2" size={15} color={colors.primary} />
                    </Pressable>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete ${roster.name}`}
                      onPress={() => confirm(
                        'Delete season roster?',
                        `${rosterHeading(roster.id)} and its matches will be removed. Other rosters will not be changed.`,
                        () => deleteTeam(roster.id),
                      )}
                      style={styles.icon}
                      testID={`team-season-delete-${roster.id}`}
                    >
                      <Feather name="trash-2" size={15} color={colors.destructive} />
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : (
            <EmptyStateCard
              icon="calendar"
              title="No team selected"
              message="Select a team above to view its season rosters."
              variant="embedded"
              testID="team-season-empty"
            />
            )}
          </View>
        </ExpandedMenuContent>
      ) : null}
      {activeMenu === null ? (
        <View
          style={[styles.teamOverview, insetSurfacePalette(colors)]}
          testID="team-overview"
          accessibilityLabel={activeRoster ? 'Selected team overview' : 'No team selected'}
        >
          {activeRoster ? (
            <>
              <View style={styles.overviewHeading}>
                <View style={styles.overviewTitleCopy}>
                  <Text style={[styles.overviewEyebrow, { color: colors.mutedForeground }]}>
                    {activeClub?.name ?? 'Club not set'}
                  </Text>
                  <Text numberOfLines={1} style={[styles.overviewTeamName, { color: colors.foreground }]} testID="team-overview-team">
                    {activeSquad?.name ?? 'Team not set'}
                  </Text>
                  <View style={styles.overviewSeasonLine}>
                    <Feather name="calendar" size={13} color={colors.primary} />
                    <Text numberOfLines={1} style={[styles.overviewSeason, { color: colors.mutedForeground }]} testID="team-overview-season">
                      {activeSeason?.name ?? 'Season dates not set'} · {activeSeasonRange}
                    </Text>
                  </View>
                </View>
                <View style={[styles.overviewTeamMark, { backgroundColor: colors.primarySoft }]}>
                  <Feather name="shield" size={19} color={colors.primary} />
                </View>
              </View>
              <View style={[styles.overviewDivider, { backgroundColor: colors.border }]} />
              <View style={styles.overviewStats}>
                <View style={styles.overviewStat} testID="team-overview-roster">
                  <View style={styles.overviewStatLabel}>
                    <Feather name="users" size={13} color={colors.mutedForeground} />
                    <Text style={[styles.overviewStatCaption, { color: colors.mutedForeground }]}>Roster</Text>
                  </View>
                  <Text style={[styles.overviewStatValue, { color: colors.foreground }]} testID="team-overview-roster-count">
                    {activeRoster.players.length}
                  </Text>
                  <Text style={[styles.overviewStatFootnote, { color: colors.mutedForeground }]}>
                    {teamSeasonRosters.length} {teamSeasonRosters.length === 1 ? 'season' : 'seasons'}
                  </Text>
                </View>
                <View style={[styles.overviewStatDivider, { backgroundColor: colors.border }]} />
                <View style={styles.overviewStat} testID="team-overview-matches">
                  <View style={styles.overviewStatLabel}>
                    <Feather name="activity" size={13} color={colors.mutedForeground} />
                    <Text style={[styles.overviewStatCaption, { color: colors.mutedForeground }]}>Matches</Text>
                  </View>
                  <Text style={[styles.overviewStatValue, { color: colors.foreground }]} testID="team-overview-match-count">
                    {rosterMatches.length}
                  </Text>
                  <Text numberOfLines={1} style={[styles.overviewStatFootnote, { color: colors.mutedForeground }]} testID="team-overview-match-summary">
                    {completedMatchCount} played · {scheduledMatchCount} scheduled{inProgressMatchCount ? ` · ${inProgressMatchCount} in progress` : ''}
                  </Text>
                </View>
              </View>
            </>
          ) : (
            <View style={styles.overviewEmpty}>
              <View style={[styles.overviewTeamMark, { backgroundColor: colors.primarySoft }]}>
                <Feather name="shield" size={19} color={colors.primary} />
              </View>
              <View style={styles.overviewTitleCopy}>
                <Text style={[styles.overviewTeamName, { color: colors.foreground }]} testID="team-overview-empty-title">
                  No team selected
                </Text>
                <Text style={[styles.overviewEmptyMessage, { color: colors.mutedForeground }]}>
                  Add a team to start a season roster. Your selected team’s roster and match context will appear here.
                </Text>
              </View>
            </View>
          )}
        </View>
      ) : null}
      {activeMenu === 'club' && activeRoster ? (
        <ExpandedMenuContent testID="team-club-section">
          <View style={styles.teamMenuContent}>
            <View
            style={[styles.clubIdentityPanel, insetSurfacePalette(colors)]}
            testID="team-club-identity"
          >
            <View style={styles.clubIdentityCopy}>
              <Text style={[styles.clubEyebrow, { color: colors.mutedForeground }]}>CLUB</Text>
              <Text style={[styles.clubName, { color: colors.foreground }]} numberOfLines={1}>
                {activeClub?.name ?? 'Club not set'}
              </Text>
              <Text style={[styles.clubCode, { color: colors.mutedForeground }]}>
                {activeClub?.abbreviation || 'No club code'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Edit ${activeClub?.name ?? 'club'}`}
              onPress={editClub}
              style={styles.icon}
              testID="team-club-edit"
            >
              <Feather name="edit-2" size={16} color={colors.primary} />
            </Pressable>
            </View>
            <View style={styles.clubTeamsSection}>
            <View style={styles.clubTeamsHeading}>
              <Text style={[styles.clubTeamsTitle, { color: colors.foreground }]}>Teams in this club</Text>
              <Text style={[styles.hint, styles.clubTeamsCount, { color: colors.mutedForeground }]}>
                {clubTeams.length}
              </Text>
            </View>
            {clubTeams.length ? (
              <View style={styles.clubTeamList}>
                {clubTeams.map((team) => {
                  const teamRosters = savedTeams.filter((roster) => roster.teamId === team.id);
                  const isActive = team.id === activeSquad?.id;
                  const palette = selectableCardPalette(colors, isActive);
                  const rosterCountLabel = `${teamRosters.length} season ${teamRosters.length === 1 ? 'roster' : 'rosters'}`;
                  return (
                    <View
                      key={team.id}
                      style={[
                        styles.clubTeamRow,
                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                      ]}
                      testID={`team-club-team-${team.id}`}
                    >
                      <View style={styles.clubTeamCopy} testID={`team-club-copy-${team.id}`}>
                        <Text style={[styles.clubTeamName, { color: colors.foreground }]} numberOfLines={1}>
                          {team.name}
                        </Text>
                        <Text style={[styles.clubTeamMeta, { color: colors.mutedForeground }]} numberOfLines={1}>
                          {team.abbreviation} · {rosterCountLabel}
                        </Text>
                      </View>
                      <View
                        style={styles.clubTeamCheckSlot}
                        accessible={isActive}
                        accessibilityLabel={isActive ? 'Selected team' : undefined}
                        testID={isActive ? `team-club-selected-${team.id}` : undefined}
                      >
                        {isActive ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${team.name}`}
                        onPress={() => editTeam(team)}
                        style={styles.icon}
                        testID={`team-edit-team-${team.id}`}
                      >
                        <Feather name="edit-2" size={15} color={colors.primary} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            ) : (
              <EmptyStateCard
                icon="users"
                title="No teams yet"
                message="Add a team to this club from the Add team action."
                variant="embedded"
                testID="team-club-empty"
              />
            )}
            </View>
          </View>
        </ExpandedMenuContent>
      ) : null}
      {activeMenu === 'settings' && activeRoster ? (
        <ExpandedMenuContent testID="team-settings">
          <View style={styles.teamSettingsContent}>
        <View style={[compactCardStyle(styles.ageCard), contentCardPalette(colors)]} testID="team-kits-setting">
          <KitColors onHelp={() => setHelp('kit')} />
        </View>
        {activeSquad ? <TeamVenueSettings key={activeSquad.id} team={activeSquad} /> : null}
        <View style={[compactCardStyle(styles.ageCard), contentCardPalette(colors)]} testID="team-age-profile">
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
                backgroundColor: agePickerPalette.backgroundColor,
                borderColor: agePickerPalette.borderColor,
              },
            ]}
            testID="age-group-picker-toggle"
          >
            <Text style={[styles.agePickerButtonText, { color: colors.foreground }]}>
              {selectedAgeGroupLabel}
            </Text>
            <Feather name={agePickerOpen ? 'chevron-up' : 'chevron-down'} size={17} color={agePickerPalette.chevronColor} />
          </Pressable>
          {agePickerOpen ? (
            <View style={[styles.agePickerOptions, { backgroundColor: colors.background, borderColor: colors.border }]}>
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
                    backgroundColor: nestedSubmenuChoicePalette(colors, ageGroup === null).backgroundColor,
                    borderColor: nestedSubmenuChoicePalette(colors, ageGroup === null).borderColor,
                  },
                ]}
                testID="age-group-default"
              >
                <Text style={[styles.agePickerOptionText, { color: nestedSubmenuChoicePalette(colors, ageGroup === null).textColor }]}>
                  Default
                </Text>
                {ageGroup === null ? <Feather name="check" size={16} color={colors.primaryForeground} /> : null}
              </Pressable>
              {AGE_WEIGHT_PROFILE_OPTIONS.map((option) => {
                const selected = ageGroup === option.id;
                const palette = nestedSubmenuChoicePalette(colors, selected);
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
            style={[compactCardStyle(styles.ageCard), contentCardPalette(colors)]}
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
                style={[styles.periodLengthInput, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]}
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
        {activeSquad ? <View style={[compactCardStyle(styles.ageCard), contentCardPalette(colors)]} testID="team-rating-setting">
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
        {activeSquad ? <View style={[compactCardStyle(styles.ageCard), contentCardPalette(colors)]} testID="team-position-fit-preferences">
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
                      const palette = nestedSubmenuChoicePalette(colors, selected);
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
          </View>
        </ExpandedMenuContent>
      ) : null}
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
        editing={rosterModalMode === 'edit-season' || rosterModalMode === 'edit-identity'}
        focus={rosterModalMode === 'edit-identity'
          ? identityEditFocus
          : rosterModalMode === 'edit-season' || rosterModalMode === 'add-season'
            ? 'season'
            : 'all'}
        initialInput={rosterModalMode === 'create'
          ? createRosterFormInput
          : rosterModalMode === 'add-season'
            ? addSeasonFormInput
            : rosterModalMode === 'edit-season'
            ? editingRosterFormInput
            : editingIdentityFormInput}
        clubs={clubs}
        onClose={() => {
          setRosterModalMode(null);
          setEditingRosterId(null);
          setEditingIdentityTarget(null);
        }}
        onSave={saveRoster}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  manager: { gap: 8 },
  teamMenuContent: { width: '100%', gap: 10 },
  teamSettingsContent: { width: '100%', gap: 8 },
  menuButton: { flex: 1, minWidth: 0, minHeight: TOP_MENU_CONTROL_MIN_HEIGHT, borderWidth: 1, borderRadius: TOP_MENU_CONTROL_RADIUS, paddingHorizontal: 6, flexDirection: 'row', alignItems: 'center' },
  menuButtonContent: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingRight: 13 },
  menuLabelGroup: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  menuCopy: { minWidth: 0, alignItems: 'flex-start', gap: 0 },
  menuButtonText: { fontSize: TEXT_ROLE_SIZE.controlLabel, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  menuButtonDetail: { fontSize: TEXT_SIZE.caption, lineHeight: 12, fontWeight: TEXT_WEIGHT.medium },
  menuChevron: { position: 'absolute', right: 0 },
  menuButtonDisabled: { opacity: 0.45 },
  teamOverview: { width: '100%', borderRadius: 13, padding: 13, gap: 11 },
  overviewHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  overviewTitleCopy: { flex: 1, minWidth: 0, gap: 3 },
  overviewEyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, letterSpacing: 0.55 },
  overviewTeamName: { fontSize: 17, fontWeight: TEXT_WEIGHT.bold },
  overviewSeasonLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  overviewSeason: { flexShrink: 1, fontSize: TEXT_SIZE.caption },
  overviewTeamMark: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  overviewDivider: { height: 1 },
  overviewStats: { flexDirection: 'row', alignItems: 'stretch', gap: 12 },
  overviewStat: { flex: 1, minWidth: 0, gap: 2 },
  overviewStatLabel: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  overviewStatCaption: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  overviewStatValue: { fontSize: 21, lineHeight: 25, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  overviewStatFootnote: { fontSize: 11, lineHeight: 15 },
  overviewStatDivider: { width: 1 },
  overviewEmpty: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  overviewEmptyMessage: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  copy: { flex: 1 },
  title: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  hint: { fontSize: TEXT_SIZE.small, lineHeight: 17, marginTop: 3 },
  sectionSummary: { gap: 2 },
  seasonSectionHeader: { gap: 3 },
  seasonSectionTitleRow: { minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  addSeasonButton: { minHeight: 36, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  addSeasonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  seasonList: { gap: 7 },
  seasonOption: { minHeight: 58, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 3, paddingLeft: 11, paddingRight: 3 },
  seasonOptionSelect: { flex: 1, minWidth: 0, minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  clubIdentityPanel: { minHeight: 82, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 11, paddingVertical: 9, borderRadius: 12 },
  clubIdentityCopy: { flex: 1, minWidth: 0, gap: 2 },
  clubEyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  clubName: { fontSize: 16, fontWeight: TEXT_WEIGHT.bold },
  clubCode: { fontSize: TEXT_SIZE.small },
  clubTeamsSection: { gap: 7 },
  clubTeamsHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  clubTeamsTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  clubTeamsCount: { marginTop: 0 },
  clubTeamList: { gap: 7 },
  clubTeamRow: { minHeight: 58, borderWidth: 1, borderRadius: 12, paddingLeft: 11, paddingRight: 3, flexDirection: 'row', alignItems: 'center', gap: 3 },
  clubTeamCopy: { flex: 1, minWidth: 0, gap: 3 },
  clubTeamName: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  clubTeamMeta: { fontSize: TEXT_SIZE.small },
  clubTeamCheckSlot: { width: 20, height: 40, alignItems: 'center', justifyContent: 'center' },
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
  icon: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: MODAL_SCRIM_COLOR },
  helpCard: { width: '100%', maxWidth: 440, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22 },
});
