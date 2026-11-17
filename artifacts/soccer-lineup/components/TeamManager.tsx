import React, { useEffect, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Modal, Platform, StyleSheet, Switch, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { useColors } from '@/hooks/useColors';
import { nestedSubmenuChoicePalette, nestedSubmenuTogglePalette, selectableCardPalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { formatUsPhoneNumber } from '@/data/organizations';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { AGE_WEIGHT_PROFILE_OPTIONS } from '@/data/ageWeightProfiles';
import { TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { Jersey, KitColors } from './KitColors';
import { SeasonRosterModal } from './SeasonRosterModal';
import { TeamVenueSettings } from './TeamVenueSettings';
import { EmptyStateCard } from './EmptyStateCard';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import {
  compactVenueAddress,
  formatSeasonRosterPath,
  getTeamVenueAddress,
  type SeasonRosterInput,
  type TeamRecord,
} from '@/data/organizations';
import { formatIsoDate } from '@/data/dateFormat';
import { getDefaultHalfLengthMinutes } from '@/data/gameday';
import { getFieldKitOptions } from '@/data/kit';
import type { FootFitPreference, FootFitRole, FootFitPreferences, FieldSide } from '@/data/footFitPreferences';
import { TOP_MENU_CONTROL_MIN_HEIGHT, TOP_MENU_CONTROL_RADIUS, TopMenuRow } from '@/components/TopMenuRow';
import { SCREEN_STACK_GAP } from '@/components/ScreenHeader';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { InsetDivider } from '@/components/InsetDivider';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';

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
type TeamSettingsSection = 'kits' | 'venue' | 'match' | 'players';
type TeamDetailSection = 'kits' | 'venue';
type TeamEntityMenu = 'club' | 'team' | 'season';

export function TeamManager({
  rosterModalMode,
  setRosterModalMode,
  mode = 'overview',
}: {
  rosterModalMode: 'create' | 'add-season' | 'edit-season' | 'edit-identity' | null;
  setRosterModalMode: (mode: 'create' | 'add-season' | 'edit-season' | 'edit-identity' | null) => void;
  mode?: 'overview' | 'settings';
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
    kit,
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
  const [activeEntityMenu, setActiveEntityMenu] = useState<TeamEntityMenu | null>(null);
  const [activeMenu, setActiveMenu] = useState<'team' | 'settings' | null>(null);
  const [expandedManagementPicker, setExpandedManagementPicker] = useState<'team' | 'season' | null>(null);
  const [teamSettingsExpanded, setTeamSettingsExpanded] = useState(false);
  const [openSettingsSections, setOpenSettingsSections] = useState<Set<TeamSettingsSection>>(() => new Set());
  const [openTeamDetailSections, setOpenTeamDetailSections] = useState<Set<TeamDetailSection>>(() => new Set());
  const [help, setHelp] = useState<keyof typeof TEAM_HELP | null>(null);
  useEffect(() => {
    if (routeParams.openSetup !== 'season' && routeParams.openSetup !== 'team') return;
    if (routeParams.openSetup === 'team') setRosterModalMode('create');
    if (routeParams.openSetup === 'season' && activeTeamId) {
      setEditingRosterId(null);
      setRosterModalMode('add-season');
    }
    router.setParams({ openSetup: undefined });
  }, [routeParams.openSetup, router, setRosterModalMode, activeTeamId]);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeClub = clubs.find((club) => club.id === activeRoster?.clubId);
  const activeSquad = teams.find((team) => team.id === activeRoster?.teamId);
  const activeSeason = seasons.find((season) => season.id === activeRoster?.seasonId);
  const teamKitOptions = getFieldKitOptions(kit);
  const venueAddressSummary = activeSquad
    ? compactVenueAddress(getTeamVenueAddress(activeSquad.homeVenueAddress, activeSquad.homeVenueMapsUrl)) ||
      (activeSquad.homeVenueMapsUrl ? 'Maps location saved' : 'Set home field')
    : 'Set home field';
  const hasCoachDetails = Boolean(activeSquad?.coachName || activeSquad?.coachPhone || activeSquad?.coachEmail);
  const makeRosterFormInput = (rosterId: string | null): SeasonRosterInput => {
    const roster = savedTeams.find((item) => item.id === rosterId);
    const club = clubs.find((item) => item.id === roster?.clubId);
    const squad = teams.find((item) => item.id === roster?.teamId);
    const season = seasons.find((item) => item.id === roster?.seasonId);
    return {
      clubName: club?.name ?? '',
      clubAbbreviation: club?.abbreviation ?? '',
      clubAffiliation: club?.affiliation ?? '',
      clubContactName: club?.contactName ?? '',
      clubContactPhone: club?.contactPhone ?? '',
      clubContactEmail: club?.contactEmail ?? '',
      teamName: squad?.name ?? '',
      teamAbbreviation: squad?.abbreviation ?? '',
      teamCoachName: squad?.coachName ?? '',
      teamCoachPhone: squad?.coachPhone ?? '',
      teamCoachEmail: squad?.coachEmail ?? '',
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
      clubAffiliation: club?.affiliation ?? '',
      clubContactName: club?.contactName ?? '',
      clubContactPhone: club?.contactPhone ?? '',
      clubContactEmail: club?.contactEmail ?? '',
      teamName: squad?.name ?? '',
      teamAbbreviation: squad?.abbreviation ?? '',
      teamCoachName: squad?.coachName ?? '',
      teamCoachPhone: squad?.coachPhone ?? '',
      teamCoachEmail: squad?.coachEmail ?? '',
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
    teamCoachName: '',
    teamCoachPhone: '',
    teamCoachEmail: '',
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
        setActiveMenu(null);
        setEditingIdentityTarget(null);
        continueAddingPlayer();
      }
      return error;
    }
    const targetRosterId = editingRosterId ?? activeTeamId;
    const error = saveSeasonRoster(input, empty, rosterModalMode === 'edit-season' ? targetRosterId ?? undefined : undefined);
    if (!error) {
      setActiveMenu(null);
      setEditingRosterId(null);
      continueAddingPlayer();
    }
    return error;
  };
  const selectTeam = (id: string) => {
    loadTeam(id);
    setExpandedManagementPicker(null);
    setActiveMenu(null);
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
  const toggleSettingsSection = (section: TeamSettingsSection) => {
    setOpenSettingsSections((current) => {
      const next = new Set(current);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  };
  const toggleTeamDetailSection = (section: TeamDetailSection) => {
    setOpenTeamDetailSections((current) => {
      const next = new Set(current);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  };
  const settingsSectionHeader = (
    section: TeamSettingsSection,
    title: string,
    summary: string,
  ) => (
    <RosterDisclosureHeader
      title={title}
      summary={summary}
      expanded={openSettingsSections.has(section)}
      onPress={() => toggleSettingsSection(section)}
      testID={`team-settings-section-${section}`}
    />
  );
  const agePickerPalette = nestedSubmenuTogglePalette(colors, agePickerOpen);
  const helpText = help === 'age' && selectedAgeProfile
    ? `${selectedAgeProfile.description} This profile applies only to this season roster.`
    : helpContent?.text;
  const teamSeasonCount = activeSquad
    ? savedTeams.filter((roster) => roster.teamId === activeSquad.id).length
    : 0;
  const teamSeasonRosters = activeRoster
    ? savedTeams
        .filter((roster) => roster.teamId === activeRoster.teamId)
        .sort((first, second) => {
          if (first.id === activeTeamId) return -1;
          if (second.id === activeTeamId) return 1;
          const firstDate = seasons.find((season) => season.id === first.seasonId)?.startDate ?? '';
          const secondDate = seasons.find((season) => season.id === second.seasonId)?.startDate ?? '';
          return secondDate.localeCompare(firstDate);
        })
    : [];
  const activeSeasonRangeLabel = activeSeason
    ? `${activeSeason.startDate ? formatIsoDate(activeSeason.startDate, dateFormat) : 'Start not set'} · ${activeSeason.endDate ? formatIsoDate(activeSeason.endDate, dateFormat) : 'End not set'}`
    : 'Season dates are not set';
  const clubTeams = activeClub
    ? teams
        .filter((team) => team.clubId === activeClub.id)
        .sort((first, second) => {
          if (first.id === activeSquad?.id) return -1;
          if (second.id === activeSquad?.id) return 1;
          return first.name.localeCompare(second.name);
        })
    : [];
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
  const toggleManagementPicker = (picker: 'team' | 'season') => {
    setExpandedManagementPicker((current) => current === picker ? null : picker);
  };
  return (
    <View style={styles.manager}>
      {activeRoster ? (
        <>
        <TopMenuRow testID="teams-detail-menus">
          {([
            { id: 'club', label: 'Club', icon: APP_ICON_REGISTRY.teamPage.clubAndSeason },
            { id: 'team', label: 'Team', icon: APP_ICON_REGISTRY.teamPage.identity },
            { id: 'season', label: 'Season', icon: APP_ICON_REGISTRY.teamPage.season },
          ] as const).map((menu) => {
            const expanded = activeEntityMenu === menu.id;
            const palette = submenuTogglePalette(colors, expanded);
            return (
              <Pressable
                key={menu.id}
                accessibilityRole="button"
                accessibilityLabel={menu.label}
                accessibilityState={{ expanded }}
                aria-expanded={expanded}
                onPress={() => setActiveEntityMenu((current) => current === menu.id ? null : menu.id)}
                style={[
                  compactCardStyle(styles.menuButton),
                  {
                    backgroundColor: palette.backgroundColor,
                    borderColor: palette.borderColor,
                  },
                ]}
                testID={`teams-menu-${menu.id}`}
              >
                <View style={styles.menuButtonContent}>
                  <View style={styles.menuButtonTitleSlot}>
                    <View style={styles.menuLabelGroup}>
                      <Feather name={menu.icon} size={15} color={palette.iconColor} />
                      <Text numberOfLines={1} style={[styles.menuButtonText, { color: palette.textColor }]}>
                        {menu.label}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.menuChevron}>
                    <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={palette.chevronColor} />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </TopMenuRow>
        {activeEntityMenu === null ? (
          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-overview"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]}>Team overview</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open Team details"
                onPress={() => setActiveEntityMenu('team')}
                style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="team-overview-open-details"
              >
                <Feather name="arrow-right" size={13} color={colors.primary} />
                <Text style={[styles.entityActionText, { color: colors.primary }]}>Details</Text>
              </Pressable>
            </View>
            <Text numberOfLines={1} style={[styles.entityName, { color: colors.foreground }]} testID="team-overview-team">
              {activeSquad?.name ?? 'Team not set'}
            </Text>
            <View style={styles.overviewSeasonLine}>
              <Feather name={APP_ICON_REGISTRY.teamPage.season} size={13} color={colors.primary} />
              <Text numberOfLines={1} style={[styles.overviewSeason, { color: colors.mutedForeground }]} testID="team-overview-season">
                {[activeClub?.abbreviation || activeClub?.name, activeSeason?.name].filter(Boolean).join(' · ') || 'Club and season not set'}
              </Text>
            </View>
            <View style={styles.overviewStats}>
              <View style={styles.overviewStat} testID="team-overview-roster">
                <View style={styles.overviewStatLabel}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.roster} size={13} color={colors.mutedForeground} />
                  <Text style={[styles.overviewStatCaption, { color: colors.mutedForeground }]}>Roster</Text>
                </View>
                <Text style={[styles.overviewStatValue, { color: colors.foreground }]} testID="team-overview-roster-count">
                  {activeRoster.players.length}
                </Text>
                <Text style={[styles.overviewStatFootnote, { color: colors.mutedForeground }]}>
                  {teamSeasonCount} {teamSeasonCount === 1 ? 'season' : 'seasons'}
                </Text>
              </View>
              <View style={[styles.overviewStatDivider, { backgroundColor: colors.border }]} />
              <View style={styles.overviewStat} testID="team-overview-matches">
                <View style={styles.overviewStatLabel}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.matches} size={13} color={colors.mutedForeground} />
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
          </View>
        ) : null}
        <View style={styles.selectedDetails} testID="team-selected-details">
          {activeEntityMenu === 'club' ? (
          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-club-section"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]} testID="team-club-heading">
                Club
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Edit ${activeClub?.name ?? 'club'}`}
                onPress={editClub}
                style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="team-club-edit"
              >
                <Feather name="edit-2" size={13} color={colors.primary} />
                <Text style={[styles.entityActionText, { color: colors.primary }]}>Edit</Text>
              </Pressable>
            </View>
            <Text numberOfLines={1} style={[styles.entityName, { color: colors.foreground }]} testID="team-club-name">
              {activeClub?.name ?? 'Club not set'}
            </Text>
            {activeClub?.abbreviation ? (
              <Text style={[styles.entityMeta, { color: colors.mutedForeground }]} testID="team-club-code">
                {activeClub.abbreviation}
              </Text>
            ) : null}
            <View style={styles.clubProfileDetails} testID="team-club-profile-details">
              {activeClub?.affiliation ? (
                <View accessibilityLabel={`Club affiliation: ${activeClub.affiliation}`} style={styles.clubProfileLine} testID="team-club-affiliation-row">
                  <Feather name="award" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>{activeClub.affiliation}</Text>
                </View>
              ) : null}
              {activeClub?.contactName ? (
                <View accessibilityLabel={`Club contact name: ${activeClub.contactName}`} style={styles.clubProfileLine} testID="team-club-contact-name-row">
                  <Feather name="user" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>{activeClub.contactName}</Text>
                </View>
              ) : null}
              {activeClub?.contactPhone ? (
                <View accessibilityLabel={`Club contact phone: ${formatUsPhoneNumber(activeClub.contactPhone)}`} style={styles.clubProfileLine} testID="team-club-contact-phone-row">
                  <Feather name="phone" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>{formatUsPhoneNumber(activeClub.contactPhone)}</Text>
                </View>
              ) : null}
              {activeClub?.contactEmail ? (
                <View accessibilityLabel={`Club contact email: ${activeClub.contactEmail}`} style={styles.clubProfileLine} testID="team-club-contact-email-row">
                  <Feather name="mail" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>{activeClub.contactEmail}</Text>
                </View>
              ) : null}
              {!activeClub?.affiliation && !activeClub?.contactName && !activeClub?.contactPhone && !activeClub?.contactEmail ? (
                <Text style={[styles.entityEmptyMeta, { color: colors.mutedForeground }]}>Affiliation and contact details not added</Text>
              ) : null}
            </View>
          </View>
          ) : null}

          {activeEntityMenu === 'team' ? (
          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-identity-section"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]}>Team</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={hasCoachDetails ? 'Edit coach contact' : 'Edit team details'}
                onPress={() => activeSquad && editTeam(activeSquad)}
                style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="team-overview-coach-edit"
              >
                <Feather name="edit-2" size={13} color={colors.primary} />
                <Text style={[styles.entityActionText, { color: colors.primary }]}>Edit</Text>
              </Pressable>
            </View>
            <Text numberOfLines={1} style={[styles.entityName, { color: colors.foreground }]} testID="team-overview-team">
              {activeSquad?.name ?? 'Team not set'}
            </Text>
            {activeSquad?.abbreviation ? (
              <Text style={[styles.entityMeta, { color: colors.mutedForeground }]} testID="team-team-code">
                {activeSquad.abbreviation}
              </Text>
            ) : null}
            <View style={styles.teamCoachDetails} testID="team-overview-coach-details">
              {!hasCoachDetails ? (
                <Text style={[styles.teamCoachText, { color: colors.mutedForeground }]}>Coach contact not added</Text>
              ) : null}
              {activeSquad?.coachName ? (
                <View style={styles.teamCoachLine} testID="team-overview-coach-name">
                  <Feather name="user" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>{activeSquad.coachName}</Text>
                </View>
              ) : null}
              {activeSquad?.coachPhone ? (
                <View style={styles.teamCoachLine} testID="team-overview-coach-phone">
                  <Feather name="phone" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>{formatUsPhoneNumber(activeSquad.coachPhone)}</Text>
                </View>
              ) : null}
              {activeSquad?.coachEmail ? (
                <View style={styles.teamCoachLine} testID="team-overview-coach-email">
                  <Feather name="mail" size={13} color={colors.mutedForeground} />
                  <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>{activeSquad.coachEmail}</Text>
                </View>
              ) : null}
            </View>
          </View>
          ) : null}

          {activeEntityMenu === 'season' ? (
          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-season-details"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]}>Season</Text>
              <View style={styles.seasonActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${activeSeason?.name ?? 'season'}`}
                  onPress={() => activeRoster && editSeason(activeRoster.id)}
                  style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="team-season-edit-active"
                >
                  <Feather name="edit-2" size={13} color={colors.primary} />
                  <Text style={[styles.entityActionText, { color: colors.primary }]}>Edit</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Add season"
                  onPress={addSeason}
                  style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="team-add-season"
                >
                  <Feather name="plus" size={13} color={colors.primary} />
                  <Text style={[styles.entityActionText, { color: colors.primary }]}>Add season</Text>
                </Pressable>
              </View>
            </View>
            <Text numberOfLines={1} style={[styles.entityName, { color: colors.foreground }]} testID="team-overview-season">
              {activeSeason?.name ?? 'Season dates not set'}
            </Text>
            <View style={styles.overviewSeasonLine}>
              <Feather name={APP_ICON_REGISTRY.teamPage.season} size={13} color={colors.primary} />
              <Text numberOfLines={1} style={[styles.overviewSeason, { color: colors.mutedForeground }]} testID="team-season-range">
                {activeSeasonRange}
              </Text>
            </View>
            <View style={styles.overviewStats}>
              <View style={styles.overviewStat} testID="team-overview-roster">
                <View style={styles.overviewStatLabel}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.roster} size={13} color={colors.mutedForeground} />
                  <Text style={[styles.overviewStatCaption, { color: colors.mutedForeground }]}>Roster</Text>
                </View>
                <Text style={[styles.overviewStatValue, { color: colors.foreground }]} testID="team-overview-roster-count">
                  {activeRoster.players.length}
                </Text>
                <Text style={[styles.overviewStatFootnote, { color: colors.mutedForeground }]}>
                  {teamSeasonCount} {teamSeasonCount === 1 ? 'season' : 'seasons'}
                </Text>
              </View>
              <View style={[styles.overviewStatDivider, { backgroundColor: colors.border }]} />
              <View style={styles.overviewStat} testID="team-overview-matches">
                <View style={styles.overviewStatLabel}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.matches} size={13} color={colors.mutedForeground} />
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
          </View>
          ) : null}
        </View>
        </>
      ) : (
        <EmptyStateCard
          icon={APP_ICON_REGISTRY.teamPage.identity}
          title="No team selected"
          message="Add or select a team above to see its club, team, and season details."
          variant="embedded"
          testID="team-overview-empty"
        />
      )}
      {activeRoster && activeEntityMenu === 'team' ? (
        <>
          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-kits-card"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]}>Team Kits</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${openTeamDetailSections.has('kits') ? 'Close' : 'Edit'} team kits`}
                accessibilityState={{ expanded: openTeamDetailSections.has('kits') }}
                aria-expanded={openTeamDetailSections.has('kits')}
                onPress={() => toggleTeamDetailSection('kits')}
                style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="team-kits-card-toggle"
              >
                <Feather
                  name={openTeamDetailSections.has('kits') ? 'check' : 'edit-2'}
                  size={13}
                  color={colors.primary}
                />
                <Text style={[styles.entityActionText, { color: colors.primary }]}>
                  {openTeamDetailSections.has('kits') ? 'Done' : 'Edit'}
                </Text>
              </Pressable>
            </View>
            {!openTeamDetailSections.has('kits') ? (
              <>
                <Text style={[styles.entityName, { color: colors.foreground }]}>
                  {kit.fieldKitCount ?? 3} field kits + goalkeeper
                </Text>
                <View style={styles.teamKitPreview} testID="team-kits-jersey-preview">
                  {teamKitOptions.slice(0, 3).map((option) => (
                    <Jersey key={option.id} color={option.color} number={option.abbreviation} size={22} />
                  ))}
                  {teamKitOptions.length > 3 ? (
                    <Text style={[styles.teamKitPreviewMore, { color: colors.mutedForeground }]}>
                      +{teamKitOptions.length - 3}
                    </Text>
                  ) : null}
                  <Jersey color={kit.keeper} number="GK" size={22} />
                </View>
              </>
            ) : (
              <View style={styles.settingsGroupContent}>
                <View style={styles.settingSection} testID="team-kits-setting">
                  <KitColors collapsible={false} showTitle={false} onHelp={() => setHelp('kit')} />
                </View>
              </View>
            )}
          </View>

          <View
            style={[compactCardStyle(styles.entityCard), contentCardPalette(colors)]}
            testID="team-venue-card"
          >
            <View style={styles.entityHeading}>
              <Text style={[styles.entityEyebrow, { color: colors.mutedForeground }]}>Team Venue</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${openTeamDetailSections.has('venue') ? 'Close' : 'Edit'} team venue`}
                accessibilityState={{ expanded: openTeamDetailSections.has('venue') }}
                aria-expanded={openTeamDetailSections.has('venue')}
                onPress={() => toggleTeamDetailSection('venue')}
                style={[compactCardStyle(styles.entityAction), { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="team-venue-card-toggle"
              >
                <Feather
                  name={openTeamDetailSections.has('venue') ? 'check' : 'edit-2'}
                  size={13}
                  color={colors.primary}
                />
                <Text style={[styles.entityActionText, { color: colors.primary }]}>
                  {openTeamDetailSections.has('venue') ? 'Done' : 'Edit'}
                </Text>
              </Pressable>
            </View>
            {!openTeamDetailSections.has('venue') ? (
              <View style={styles.overviewSeasonLine} testID="team-venue-summary">
                <Feather name="map-pin" size={13} color={colors.primary} />
                <Text numberOfLines={1} style={[styles.overviewSeason, { color: colors.mutedForeground }]}>
                  {venueAddressSummary}
                </Text>
              </View>
            ) : (
              <View style={styles.settingsGroupContent}>
                {activeSquad ? (
                  <TeamVenueSettings key={activeSquad.id} team={activeSquad} showHeader={false} />
                ) : null}
              </View>
            )}
          </View>
        </>
      ) : null}
      {activeRoster ? (
        <View style={styles.teamSettingsSection} testID="team-settings-container">
          <RosterDisclosureHeader
            title="Team Settings"
            summary="Match timing · Player evaluation"
            expanded={teamSettingsExpanded}
            onPress={() => setTeamSettingsExpanded((expanded) => !expanded)}
            testID="teams-open-settings"
          />
          {teamSettingsExpanded ? (
            <View style={styles.teamSettingsContent} testID="team-settings">
              <View style={styles.settingsGroup} testID="team-settings-group-match">
                {settingsSectionHeader(
                  'match',
                  'Match timing',
                  `${selectedAgeGroupLabel} · ${activeSquad?.halfLengthMinutes ?? getDefaultHalfLengthMinutes(ageGroup)} min halves`,
                )}
                {openSettingsSections.has('match') ? <View style={styles.settingsGroupContent}>
                  <View style={styles.settingSection} testID="team-age-profile">
                    <View style={styles.agePickerRow} testID="team-age-picker-row">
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
                    </View>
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
                                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                              ]}
                              testID={`age-group-${option.id}`}
                            >
                              <Text style={[styles.agePickerOptionText, { color: palette.textColor }]}>{option.label}</Text>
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
                      style={styles.settingSection}
                      testID="team-period-length"
                    >
                      <View style={styles.periodLengthControlRow} testID="team-period-length-row">
                        <View style={styles.settingTitleRow}>
                          <Text style={[styles.title, { color: colors.foreground }]} testID="team-period-length-label">Half length</Text>
                          <HelpTooltip
                            title="Match period length"
                            message="Age group supplies the starting value. Change this team setting to match your competition rules. For quarters, each quarter is half the selected half length."
                            testID="team-period-length-help"
                          />
                        </View>
                        <View style={styles.periodLengthRow}>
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
                          <Text style={[styles.hint, { color: colors.mutedForeground, marginTop: 0 }]} testID="team-period-length-unit">min</Text>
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
                        <Text style={[styles.ageDefaultInline, { color: colors.mutedForeground }]} testID="team-period-length-age-default">
                          Age default: {getDefaultHalfLengthMinutes(ageGroup)} min
                        </Text>
                      </View>
                    </View>
                  ) : null}
                </View> : null}
              </View>
              <InsetDivider testID="team-settings-divider-players" />
              <View style={styles.settingsGroup} testID="team-settings-group-players">
                {settingsSectionHeader(
                  'players',
                  'Player evaluation',
                  `Ratings ${activeSquad?.includeRatings ? 'on' : 'off'} · Foot preferences`,
                )}
                {openSettingsSections.has('players') ? <View style={styles.settingsGroupContent}>
                  {activeSquad ? <View style={styles.settingSection} testID="team-rating-setting">
                    <View style={styles.row}>
                      <View style={[styles.copy, styles.settingTitleRow]}>
                        <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Player Ratings')}</Text>
                        <HelpTooltip
                          title="Player ratings"
                          message="Turning ratings off disables rating entry, roster scores, player-fit suggestions, formation rankings, and rating-based auto-fill for this team."
                          testID="team-ratings-help"
                        />
                      </View>
                      <Switch
                        value={activeSquad.includeRatings}
                        onValueChange={(enabled) => setTeamRatingsEnabled(activeSquad.id, enabled)}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor={colors.primaryForeground}
                        accessibilityLabel="Include player ratings for this team"
                        testID="team-include-ratings"
                      />
                    </View>
                  </View> : null}
                  {activeSquad ? <InsetDivider testID="team-player-fit-divider" /> : null}
                  {activeSquad ? <View style={styles.settingSection} testID="team-position-fit-preferences">
                    <View style={styles.settingTitleRow}>
                      <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Foot Preferences')}</Text>
                      <HelpTooltip
                        title="Position fit preferences"
                        message={TEAM_HELP.autoFill.text}
                        testID="team-auto-fill-help"
                      />
                    </View>
                    {FOOT_FIT_GROUPS.map((group, groupIndex) => (
                      <React.Fragment key={group.id}>
                        {groupIndex > 0 ? <InsetDivider testID={`team-foot-fit-divider-${group.id}`} /> : null}
                        <View style={styles.footFitGroup} testID={`team-foot-fit-${group.id}`}>
                          <Text style={[styles.footFitGroupTitle, { color: colors.foreground }]}>{group.label}</Text>
                          {FOOT_FIT_SIDES.map((side) => (
                            <View key={side.id} style={styles.footFitRow}>
                              <Text style={[styles.footFitSide, { color: colors.mutedForeground }]}>{side.label}</Text>
                              <View style={styles.footFitOptions}>
                                {FOOT_FIT_OPTIONS.map((option) => {
                                  const selected = (activeSquad.footFitPreferences?.[group.id]?.[side.id] ?? 'neutral') === option.id;
                                  const palette = nestedSubmenuChoicePalette(colors, selected);
                                  return (
                                    <Pressable
                                      key={option.id}
                                      accessibilityRole="button"
                                      accessibilityLabel={`${group.label}, ${side.label}: ${option.accessibilityLabel}`}
                                      accessibilityState={{ selected }}
                                      onPress={() => {
                                        const currentPreferences: FootFitPreferences = activeSquad.footFitPreferences ?? {
                                          backs: { left: 'neutral', right: 'neutral' },
                                          wideMidfielders: { left: 'neutral', right: 'neutral' },
                                          wingers: { left: 'neutral', right: 'neutral' },
                                        };
                                        const preferences: FootFitPreferences = {
                                          ...currentPreferences,
                                          [group.id]: {
                                            ...currentPreferences[group.id],
                                            [side.id]: option.id,
                                          },
                                        };
                                        setTeamFootFitPreferences(activeSquad.id, preferences);
                                      }}
                                      style={[
                                        styles.footFitOption,
                                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                      ]}
                                      testID={`team-foot-fit-${group.id}-${side.id}-${option.id}`}
                                    >
                                      <Text style={[styles.footFitOptionText, { color: palette.textColor }]}>{option.label}</Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                            </View>
                          ))}
                        </View>
                      </React.Fragment>
                    ))}
                  </View> : null}
                </View> : null}
              </View>
            </View>
          ) : null}
        </View>
      ) : null}
      {false && activeMenu === 'team' ? (
        <ExpandedMenuContent insetContent testID="team-management-section">
          <View style={styles.teamManagementSections}>
          <View style={styles.teamMenuContent} testID="team-club-section">
          {activeRoster ? (
          <>
            <View
            style={[compactCardStyle(styles.clubIdentityCard), contentCardPalette(colors)]}
            testID="team-club-identity"
          >
              <View style={styles.clubIdentityPanel}>
                <View style={styles.clubIdentityCopy}>
                  <Text testID="team-club-heading" style={[styles.clubEyebrow, { color: colors.mutedForeground }]}>
                    Club
                  </Text>
                  <Text numberOfLines={1} style={[styles.clubName, { color: colors.foreground }]} testID="team-club-name">
                  {activeClub?.name ?? 'Club not set'}
                    {activeClub?.abbreviation ? ` · ${activeClub?.abbreviation}` : null}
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
            {(activeClub?.affiliation || activeClub?.contactName || activeClub?.contactPhone || activeClub?.contactEmail) ? (
              <View
                style={styles.clubProfileDetails}
                testID="team-club-profile-details"
              >
                {activeClub?.affiliation ? (
                  <View
                    accessibilityLabel={`Club affiliation: ${activeClub?.affiliation}`}
                    style={styles.clubProfileLine}
                    testID="team-club-affiliation-row"
                  >
                    <Feather name="award" size={13} color={colors.mutedForeground} />
                    <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>
                      {activeClub?.affiliation}
                    </Text>
                  </View>
                ) : null}
                {activeClub?.contactName ? (
                  <View
                    accessibilityLabel={`Club contact name: ${activeClub?.contactName}`}
                    style={styles.clubProfileLine}
                    testID="team-club-contact-name-row"
                  >
                    <Feather name="user" size={13} color={colors.mutedForeground} />
                    <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>
                      {activeClub?.contactName}
                    </Text>
                  </View>
                ) : null}
                {activeClub?.contactPhone ? (
                  <View
                    accessibilityLabel={`Club contact phone: ${formatUsPhoneNumber(activeClub?.contactPhone ?? '')}`}
                    style={styles.clubProfileLine}
                    testID="team-club-contact-phone-row"
                  >
                    <Feather name="phone" size={13} color={colors.mutedForeground} />
                    <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>
                      {formatUsPhoneNumber(activeClub?.contactPhone ?? '')}
                    </Text>
                  </View>
                ) : null}
                {activeClub?.contactEmail ? (
                  <View
                    accessibilityLabel={`Club contact email: ${activeClub?.contactEmail}`}
                    style={styles.clubProfileLine}
                    testID="team-club-contact-email-row"
                  >
                    <Feather name="mail" size={13} color={colors.mutedForeground} />
                    <Text numberOfLines={1} style={[styles.clubProfileText, { color: colors.mutedForeground }]}>
                      {activeClub?.contactEmail}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            </View>
            <InsetDivider testID="team-club-teams-divider" />
            <View style={styles.clubTeamsSection} testID="team-club-team-picker-group">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Team: ${activeSquad?.name ?? 'Not selected'}. ${clubTeams.length} teams in this club`}
              accessibilityState={{ expanded: expandedManagementPicker === 'team' }}
              aria-expanded={expandedManagementPicker === 'team'}
              onPress={() => toggleManagementPicker('team')}
              style={[
                styles.managementPickerButton,
                {
                  backgroundColor: nestedSubmenuTogglePalette(colors, expandedManagementPicker === 'team').backgroundColor,
                  borderColor: nestedSubmenuTogglePalette(colors, expandedManagementPicker === 'team').borderColor,
                },
              ]}
              testID="team-club-team-picker"
            >
              <View style={styles.managementPickerCopy}>
                <Text style={[styles.managementPickerEyebrow, { color: colors.mutedForeground }]}>Team</Text>
                <Text numberOfLines={1} style={[styles.managementPickerValue, { color: colors.foreground }]}>
                  {activeSquad?.name ?? 'No team selected'}
                </Text>
                <Text numberOfLines={1} style={[styles.managementPickerMeta, { color: colors.mutedForeground }]}>
                  {activeSquad?.abbreviation ? `${activeSquad?.abbreviation} · ` : ''}{clubTeams.length} {clubTeams.length === 1 ? 'team' : 'teams'} in this club
                </Text>
              </View>
              <Feather
                name={expandedManagementPicker === 'team' ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.mutedForeground}
              />
            </Pressable>
            {expandedManagementPicker === 'team' && clubTeams.length ? (
              <View style={styles.clubTeamList} testID="team-club-team-options">
                {clubTeams.map((team) => {
                  const teamRosters = savedTeams.filter((roster) => roster.teamId === team.id);
                  const isActive = team.id === activeSquad?.id;
                  const palette = selectableCardPalette(colors, isActive);
                  const rosterCountLabel = `${teamRosters.length} season ${teamRosters.length === 1 ? 'roster' : 'rosters'}`;
                  const latestRoster = [...teamRosters].sort((first, second) => {
                    const firstDate = seasons.find((season) => season.id === first.seasonId)?.startDate ?? '';
                    const secondDate = seasons.find((season) => season.id === second.seasonId)?.startDate ?? '';
                    return secondDate.localeCompare(firstDate);
                  })[0];
                  return (
                    <View
                      key={team.id}
                      style={[
                        styles.clubTeamRow,
                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                      ]}
                      testID={`team-club-team-${team.id}`}
                    >
                      <Pressable
                        accessibilityRole="button"
                        accessibilityState={{ selected: isActive, disabled: !latestRoster }}
                        accessibilityLabel={`${team.name}, ${rosterCountLabel}${isActive ? ', selected' : ''}`}
                        disabled={!latestRoster}
                        onPress={() => latestRoster && selectTeam(latestRoster.id)}
                        style={styles.clubTeamSelect}
                        testID={`team-club-team-select-${team.id}`}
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
                      </Pressable>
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
            ) : clubTeams.length === 0 ? (
              <EmptyStateCard
                icon={APP_ICON_REGISTRY.teamPage.identity}
                title="No teams yet"
                message="Add a team to this club from the Add team action."
                variant="embedded"
                testID="team-club-empty"
              />
            ) : null}
            </View>
          </>
          ) : (
            <EmptyStateCard
              icon={APP_ICON_REGISTRY.teamPage.identity}
              title="No team selected"
              message="Add or select a team to manage its club identity and teams."
              variant="embedded"
              testID="team-club-empty"
            />
          )}
          </View>
          <InsetDivider testID="team-management-section-divider" />
          <View style={styles.teamMenuContent} testID="team-season-section">
            {activeRoster ? (
              <>
                <View style={styles.seasonPickerRow} testID="team-season-picker-row">
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Season roster: ${activeSeason?.name ?? 'Season dates not set'}`}
                    accessibilityState={{ expanded: expandedManagementPicker === 'season' }}
                    aria-expanded={expandedManagementPicker === 'season'}
                    onPress={() => toggleManagementPicker('season')}
                    style={[
                      styles.managementPickerButton,
                      styles.seasonPickerButton,
                      {
                        backgroundColor: nestedSubmenuTogglePalette(colors, expandedManagementPicker === 'season').backgroundColor,
                        borderColor: nestedSubmenuTogglePalette(colors, expandedManagementPicker === 'season').borderColor,
                      },
                    ]}
                    testID="team-season-picker"
                  >
                    <View style={styles.managementPickerCopy}>
                      <Text style={[styles.managementPickerEyebrow, { color: colors.mutedForeground }]}>Selected season</Text>
                      <Text numberOfLines={1} style={[styles.managementPickerValue, { color: colors.foreground }]}>
                        {activeSeason?.name ?? 'Season dates not set'}
                      </Text>
                      <Text numberOfLines={1} style={[styles.managementPickerMeta, { color: colors.mutedForeground }]}>
                        {activeSeasonRangeLabel} · {activeRoster?.players.length ?? 0} {(activeRoster?.players.length ?? 0) === 1 ? 'player' : 'players'}
                      </Text>
                    </View>
                    <Feather
                      name={expandedManagementPicker === 'season' ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={colors.mutedForeground}
                    />
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={addSeason}
                    style={[styles.addSeasonButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                    testID="team-add-season"
                  >
                    <Feather name="plus" size={14} color={colors.primaryForeground} />
                    <Text style={[styles.addSeasonText, { color: colors.primaryForeground }]}>Add season</Text>
                  </Pressable>
                </View>
                {expandedManagementPicker === 'season' ? (
                  <View style={styles.seasonList} testID="team-season-options">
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
                ) : null}
              </>
            ) : (
              <EmptyStateCard
                icon={APP_ICON_REGISTRY.teamPage.identity}
                title="No team selected"
                message="Select a team above to view its season rosters."
                variant="embedded"
                testID="team-season-empty"
              />
            )}
          </View>
          </View>
        </ExpandedMenuContent>
      ) : null}
      {mode === 'settings' && activeRoster ? (
        <View style={styles.teamSettingsContent} testID="team-settings">
            <View style={styles.settingsGroup} testID="team-settings-group-kits">
              <RosterDisclosureHeader
                title="Team Kits"
                summary={`${kit.fieldKitCount ?? 3} field kits + GK`}
                expanded={openSettingsSections.has('kits')}
                onPress={() => toggleSettingsSection('kits')}
                testID="team-settings-section-kits"
                accessory={!openSettingsSections.has('kits') ? (
                  <View style={styles.teamKitPreview} testID="team-kits-jersey-preview">
                    {teamKitOptions.slice(0, 3).map((option) => (
                      <Jersey
                        key={option.id}
                        color={option.color}
                        number={option.abbreviation}
                        size={22}
                      />
                    ))}
                    {teamKitOptions.length > 3 ? (
                      <Text style={[styles.teamKitPreviewMore, { color: colors.mutedForeground }]}>
                        +{teamKitOptions.length - 3}
                      </Text>
                    ) : null}
                    <Jersey color={kit.keeper} number="GK" size={22} />
                  </View>
                ) : null}
              />
              {openSettingsSections.has('kits') ? (
                <View style={styles.settingsGroupContent}>
                  <View style={styles.settingSection} testID="team-kits-setting">
                    <KitColors collapsible={false} showTitle={false} onHelp={() => setHelp('kit')} />
                  </View>
                </View>
              ) : null}
            </View>
            <InsetDivider testID="team-settings-divider-venue" />
            <View style={styles.settingsGroup} testID="team-settings-group-venue">
              {settingsSectionHeader('venue', 'Team Venue', venueAddressSummary)}
              {openSettingsSections.has('venue') && activeSquad ? (
                <View style={styles.settingsGroupContent}>
                  <TeamVenueSettings key={activeSquad.id} team={activeSquad} showHeader={false} />
                </View>
              ) : null}
            </View>
            <InsetDivider testID="team-settings-divider-match" />
            <View style={styles.settingsGroup} testID="team-settings-group-match">
              {settingsSectionHeader(
                'match',
                'Match timing',
                `${selectedAgeGroupLabel} · ${activeSquad?.halfLengthMinutes ?? getDefaultHalfLengthMinutes(ageGroup)} min halves`,
              )}
              {openSettingsSections.has('match') ? <View style={styles.settingsGroupContent}>
        <View style={styles.settingSection} testID="team-age-profile">
          <View style={styles.agePickerRow} testID="team-age-picker-row">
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
          </View>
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
            style={styles.settingSection}
            testID="team-period-length"
          >
            <View style={styles.periodLengthControlRow} testID="team-period-length-row">
              <View style={styles.settingTitleRow}>
                <Text style={[styles.title, { color: colors.foreground }]} testID="team-period-length-label">
                  Half length
                </Text>
                <HelpTooltip
                  title="Match period length"
                  message="Age group supplies the starting value. Change this team setting to match your competition rules. For quarters, each quarter is half the selected half length."
                  testID="team-period-length-help"
                />
              </View>
              <View style={styles.periodLengthRow}>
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
                <Text style={[styles.hint, { color: colors.mutedForeground, marginTop: 0 }]} testID="team-period-length-unit">
                  min
                </Text>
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
              <Text style={[styles.ageDefaultInline, { color: colors.mutedForeground }]} testID="team-period-length-age-default">
                Age default: {getDefaultHalfLengthMinutes(ageGroup)} min
              </Text>
            </View>
          </View>
        ) : null}
              </View> : null}
            </View>
            <InsetDivider testID="team-settings-divider-players" />
            <View style={styles.settingsGroup} testID="team-settings-group-players">
              {settingsSectionHeader(
                'players',
                'Player evaluation',
                `Ratings ${activeSquad?.includeRatings ? 'on' : 'off'} · Foot preferences`,
              )}
              {openSettingsSections.has('players') ? <View style={styles.settingsGroupContent}>
        {activeSquad ? <View style={styles.settingSection} testID="team-rating-setting">
          <View style={styles.row}>
            <View style={[styles.copy, styles.settingTitleRow]}>
              <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Player Ratings')}</Text>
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
        {activeSquad ? <InsetDivider testID="team-player-fit-divider" /> : null}
        {activeSquad ? <View style={styles.settingSection} testID="team-position-fit-preferences">
          <View style={styles.settingTitleRow}>
            <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Foot Preferences')}</Text>
            <HelpTooltip
              title="Position fit preferences"
              message={TEAM_HELP.autoFill.text}
              testID="team-auto-fill-help"
            />
          </View>
          {FOOT_FIT_GROUPS.map((group, groupIndex) => (
            <React.Fragment key={group.id}>
              {groupIndex > 0 ? <InsetDivider testID={`team-foot-fit-divider-${group.id}`} /> : null}
              <View style={styles.footFitGroup} testID={`team-foot-fit-${group.id}`}>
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
            </React.Fragment>
          ))}
        </View> : null}
              </View> : null}
            </View>
        </View>
      ) : null}
      {mode === 'settings' && !activeRoster ? (
        <EmptyStateCard
          icon={APP_ICON_REGISTRY.teamPage.identity}
          title="No team selected"
          message="Select a team before changing team settings."
          variant="embedded"
          testID="team-settings-empty"
        />
      ) : null}
      {false ? <View
        style={[compactCardStyle(styles.teamOverview), contentCardPalette(colors)]}
        testID="team-overview"
        accessibilityLabel={activeRoster ? 'Selected team overview' : 'No team selected'}
      >
        {activeRoster ? (
          <>
            <View style={styles.overviewHeading}>
              <View style={styles.overviewTitleCopy}>
                <Text testID="team-overview-eyebrow" style={[styles.overviewEyebrow, { color: colors.mutedForeground }]}>
                  Team overview
                </Text>
                <Text numberOfLines={1} style={[styles.overviewTeamName, { color: colors.foreground }]} testID="team-overview-team">
                  {activeSquad?.name ?? 'Team not set'}
                </Text>
                <View style={styles.overviewSeasonLine}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.season} size={13} color={colors.primary} />
                  <Text numberOfLines={1} style={[styles.overviewSeason, { color: colors.mutedForeground }]} testID="team-overview-season">
                    {activeSeason?.name ?? 'Season dates not set'} · {activeSeasonRange}
                  </Text>
                </View>
              </View>
              <View style={[styles.overviewTeamMark, { backgroundColor: colors.primarySoft }]}>
                <Feather name={APP_ICON_REGISTRY.teamPage.identity} size={19} color={colors.primary} />
              </View>
            </View>
            <InsetDivider testID="team-overview-divider" />
            {activeSquad ? (
              <View style={styles.teamCoachSummary} testID="team-overview-coach-details">
                <View style={styles.teamCoachDetails}>
                  {!hasCoachDetails ? (
                    <Text style={[styles.teamCoachText, { color: colors.mutedForeground }]}>
                      Coach contact not added
                    </Text>
                  ) : null}
                {activeSquad?.coachName ? (
                  <View style={styles.teamCoachLine} testID="team-overview-coach-name">
                    <Feather name="user" size={13} color={colors.mutedForeground} />
                    <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>
                      {activeSquad?.coachName}
                    </Text>
                  </View>
                ) : null}
                {activeSquad?.coachPhone ? (
                  <View style={styles.teamCoachLine} testID="team-overview-coach-phone">
                    <Feather name="phone" size={13} color={colors.mutedForeground} />
                    <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>
                      {formatUsPhoneNumber(activeSquad?.coachPhone ?? '')}
                    </Text>
                  </View>
                ) : null}
                {activeSquad?.coachEmail ? (
                  <View style={styles.teamCoachLine} testID="team-overview-coach-email">
                    <Feather name="mail" size={13} color={colors.mutedForeground} />
                    <Text numberOfLines={1} style={[styles.teamCoachText, { color: colors.mutedForeground }]}>
                      {activeSquad?.coachEmail}
                    </Text>
                  </View>
                ) : null}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={hasCoachDetails ? 'Edit coach contact' : 'Add coach contact'}
                  onPress={() => activeSquad && editTeam(activeSquad)}
                  style={[styles.teamCoachAction, { borderColor: colors.border }]}
                  testID="team-overview-coach-edit"
                >
                  <Feather name={hasCoachDetails ? 'edit-2' : 'plus'} size={13} color={colors.primary} />
                  <Text style={[styles.teamCoachActionText, { color: colors.primary }]}>
                    {hasCoachDetails ? 'Edit' : 'Add coach'}
                  </Text>
                </Pressable>
              </View>
            ) : null}
            <View style={styles.overviewStats}>
              <View style={styles.overviewStat} testID="team-overview-roster">
                <View style={styles.overviewStatLabel}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.roster} size={13} color={colors.mutedForeground} />
                  <Text style={[styles.overviewStatCaption, { color: colors.mutedForeground }]}>Roster</Text>
                </View>
                <Text style={[styles.overviewStatValue, { color: colors.foreground }]} testID="team-overview-roster-count">
                  {activeRoster?.players.length ?? 0}
                </Text>
                <Text style={[styles.overviewStatFootnote, { color: colors.mutedForeground }]}>
                  {teamSeasonRosters.length} {teamSeasonRosters.length === 1 ? 'season' : 'seasons'}
                </Text>
              </View>
              <View style={[styles.overviewStatDivider, { backgroundColor: colors.border }]} />
              <View style={styles.overviewStat} testID="team-overview-matches">
                <View style={styles.overviewStatLabel}>
                  <Feather name={APP_ICON_REGISTRY.teamPage.matches} size={13} color={colors.mutedForeground} />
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
              <Feather name={APP_ICON_REGISTRY.teamPage.identity} size={19} color={colors.primary} />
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
  manager: { gap: SCREEN_STACK_GAP },
  selectedDetails: { width: '100%', gap: 8 },
  entityCard: { width: '100%', borderWidth: 1, borderRadius: 16, padding: 12, gap: 5 },
  entityHeading: { minHeight: 30, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  entityEyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, letterSpacing: 0.6, textTransform: 'uppercase' },
  entityName: { fontSize: 17, lineHeight: 21, fontWeight: TEXT_WEIGHT.bold },
  entityMeta: { fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  entityEmptyMeta: { fontSize: TEXT_SIZE.caption, lineHeight: 17 },
  entityAction: { minHeight: 32, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 },
  entityActionText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  teamSettingsSection: { width: '100%', gap: 8 },
  seasonActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  teamMenuContent: { width: '100%', gap: 7 },
  teamManagementSections: { width: '100%', gap: 6 },
  teamSettingsContent: { width: '100%', gap: 7 },
  settingsGroup: { width: '100%', gap: 6 },
  settingsGroupContent: { width: '100%', gap: 8 },
  settingSection: { width: '100%', gap: 8 },
  teamKitPreview: { flexDirection: 'row', alignItems: 'center', gap: 1, flexShrink: 1 },
  teamKitPreviewMore: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, marginHorizontal: 2 },
  menuButton: { flex: 1, minWidth: 0, minHeight: TOP_MENU_CONTROL_MIN_HEIGHT, borderWidth: 1, borderRadius: TOP_MENU_CONTROL_RADIUS, paddingHorizontal: 8, paddingVertical: 4, justifyContent: 'center' },
  menuButtonContent: { width: '100%', flex: 1, flexDirection: 'row', alignItems: 'center' },
  menuButtonTitleSlot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  menuLabelGroup: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  menuButtonText: { fontSize: TEXT_ROLE_SIZE.controlLabel, lineHeight: 16, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  menuChevron: { width: 16, alignItems: 'flex-end', justifyContent: 'center' },
  menuButtonDisabled: { opacity: 0.45 },
  teamOverview: { width: '100%', borderWidth: 1, borderRadius: 16, padding: 13, gap: 11 },
  overviewHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  overviewTitleCopy: { flex: 1, minWidth: 0, gap: 3 },
  overviewEyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, letterSpacing: 0.55 },
  overviewTeamName: { fontSize: 17, fontWeight: TEXT_WEIGHT.bold },
  overviewSeasonLine: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 1 },
  overviewSeason: { flexShrink: 1, fontSize: TEXT_SIZE.caption },
  overviewTeamMark: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  teamCoachSummary: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  teamCoachDetails: { flex: 1, minWidth: 0, gap: 4 },
  teamCoachLine: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  teamCoachText: { fontSize: TEXT_SIZE.caption, flexShrink: 1 },
  teamCoachAction: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9 },
  teamCoachActionText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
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
  seasonPickerRow: { width: '100%', flexDirection: 'row', alignItems: 'stretch', gap: 6 },
  seasonPickerButton: { flex: 1 },
  addSeasonButton: { minHeight: 60, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  addSeasonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  seasonList: { gap: 5 },
  managementPickerButton: { minHeight: 60, borderWidth: 1, borderRadius: 12, paddingLeft: 11, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  managementPickerCopy: { flex: 1, minWidth: 0, gap: 1 },
  managementPickerEyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  managementPickerValue: { fontSize: TEXT_SIZE.body, lineHeight: 19, fontWeight: TEXT_WEIGHT.bold },
  managementPickerMeta: { fontSize: TEXT_SIZE.caption, lineHeight: 15 },
  seasonOption: { minHeight: 48, borderWidth: 1, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 3, paddingLeft: 11, paddingRight: 3 },
  seasonOptionSelect: { flex: 1, minWidth: 0, height: 48, flexShrink: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  clubIdentityCard: { width: '100%', borderWidth: 1, borderRadius: 16, padding: 13, gap: 8 },
  clubIdentityPanel: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8 },
  clubIdentityCopy: { flex: 1, minWidth: 0, gap: 2 },
  clubEyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, letterSpacing: 0.55 },
  clubName: { fontSize: 17, fontWeight: TEXT_WEIGHT.bold },
  clubProfileDetails: { flexDirection: 'column', alignItems: 'stretch', gap: 4, paddingLeft: 1 },
  clubProfileLine: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 5 },
  clubProfileText: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.caption, lineHeight: 16 },
  clubTeamsSection: { gap: 7 },
  clubTeamList: { gap: 5 },
  clubTeamRow: { minHeight: 48, borderWidth: 1, borderRadius: 12, paddingLeft: 11, paddingRight: 3, flexDirection: 'row', alignItems: 'center', gap: 3 },
  clubTeamSelect: { flex: 1, minWidth: 0, minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  clubTeamCopy: { flex: 1, minWidth: 0, gap: 3 },
  clubTeamName: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  clubTeamMeta: { fontSize: TEXT_SIZE.small },
  clubTeamCheckSlot: { width: 20, height: 40, alignItems: 'center', justifyContent: 'center' },
  settingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  helpButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  agePickerButton: { flex: 1, minHeight: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  agePickerRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  agePickerButtonText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.medium },
  agePickerOptions: { borderWidth: 1, borderRadius: 10, padding: 6, gap: 5 },
  agePickerOption: { minHeight: 38, borderWidth: 1, borderRadius: 8, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  agePickerOptionText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.medium },
  footFitGroup: { gap: 6, paddingTop: 8, marginTop: 2 },
  footFitGroupTitle: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, marginBottom: 1 },
  footFitRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  footFitSide: { width: 40, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  footFitOptions: { flex: 1, flexDirection: 'row', gap: 6 },
  footFitOption: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, borderWidth: 1, borderRadius: 9 },
  footFitOptionText: { fontSize: 11, fontWeight: TEXT_WEIGHT.medium },
  periodLengthControlRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 10 },
  periodLengthRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  ageDefaultInline: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.small, lineHeight: 16, textAlign: 'right' },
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
