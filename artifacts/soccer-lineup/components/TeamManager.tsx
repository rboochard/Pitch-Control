import React, { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Alert, Platform, View, useWindowDimensions } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { nestedSubmenuTogglePalette } from '@/components/submenuChoicePalette';
import { AGE_WEIGHT_PROFILE_OPTIONS } from '@/data/ageWeightProfiles';
import { useSquad } from '@/store/SquadContext';
import { SeasonRosterModal } from './SeasonRosterModal';
import { TeamOverviewSummary } from './TeamOverviewSummary';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { EmptyStateCard } from './EmptyStateCard';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import {
  compactVenueAddress,
  formatSeasonRosterPath,
  getTeamVenueAddress,
  type SeasonRosterInput,
  type TeamRecord,
} from '@/data/organizations';
import { formatIsoDate } from '@/data/dateFormat';
import { getFieldKitOptions } from '@/data/kit';
import { PortraitMenuArea } from '@/components/PortraitMenuRow';
import { EXTRA_WIDE_LAYOUT_MIN_WIDTH, isWideWorkspace } from '@/constants/responsive';
import { TeamEntityDetails } from './teams/TeamEntityDetails';
import { TeamHelpModal } from './teams/TeamHelpModal';
import { TeamOverviewContent } from './teams/TeamOverviewContent';
import { TeamSettingsMode } from './teams/TeamSettingsMode';
import { styles } from './teams/teamManagerStyles';
import { TEAM_HELP, type TeamDetailSection, type TeamEntityMenu, type TeamSettingsSection } from './teams/teamManagerModel';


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
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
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
    setTeamWarmupPlan,
  } = useSquad();
  const [agePickerOpen, setAgePickerOpen] = useState(false);
  const [editingRosterId, setEditingRosterId] = useState<string | null>(null);
  const [editingIdentityTarget, setEditingIdentityTarget] = useState<{ clubId: string; teamId: string } | null>(null);
  const [identityEditFocus, setIdentityEditFocus] = useState<'club' | 'team' | 'identity'>('identity');
  const [openEntityMenu, setOpenEntityMenu] = useState<TeamEntityMenu | null>(null);
  const [lastSelectedEntityMenu, setLastSelectedEntityMenu] = useState<TeamEntityMenu | null>(null);
  const [activeMenu, setActiveMenu] = useState<'team' | 'settings' | null>(null);
  const [expandedManagementPicker, setExpandedManagementPicker] = useState<'team' | 'season' | null>(null);
  const [openSettingsSections, setOpenSettingsSections] = useState<Set<TeamSettingsSection>>(() => new Set());
  const [openTeamDetailSections, setOpenTeamDetailSections] = useState<Set<TeamDetailSection>>(() => new Set());
  const [help, setHelp] = useState<keyof typeof TEAM_HELP | null>(null);
  const toggleEntityMenu = (menu: TeamEntityMenu) => {
    const next = openEntityMenu === menu ? null : menu;
    setOpenEntityMenu(next);
    if (next) setLastSelectedEntityMenu(next);
    if (next !== 'team') setOpenTeamDetailSections(new Set());
  };
  useEffect(() => {
    if (routeParams.openSetup === 'warmups') {
      setOpenEntityMenu('team');
      setLastSelectedEntityMenu('team');
      setOpenSettingsSections((current) => new Set([...current, 'warmups']));
      router.setParams({ openSetup: undefined });
      return;
    }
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
  const wideTeamLayout = mode === 'overview' && !!activeRoster && isWideWorkspace(windowWidth, windowHeight);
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
      router.replace({ pathname: '/team/roster', params: { addPlayer: '1' } });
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
    <View style={styles.manager} testID="teams-manager">
      <View
        style={[styles.managerContent, wideTeamLayout && styles.managerContentWide]}
        testID="teams-adaptive-layout"
      >
      <ProgressiveControlPane
        enabled={wideTeamLayout}
        expanded={openEntityMenu !== null}
        style={[styles.controlRail, wideTeamLayout && styles.controlRailWide]}
        testID="teams-control-rail"
      >
      {activeRoster ? (
        <>
        {wideTeamLayout ? (
          <ProgressiveMenuRail
            items={[
              { id: 'club', label: 'Club', icon: APP_ICON_REGISTRY.teamPage.clubAndSeason, testID: 'teams-menu-club' },
              { id: 'team', label: 'Team', icon: APP_ICON_REGISTRY.teamPage.identity, testID: 'teams-menu-team' },
              { id: 'season', label: 'Season', icon: APP_ICON_REGISTRY.teamPage.season, testID: 'teams-menu-season' },
            ]}
            activeId={openEntityMenu}
            selectedId={lastSelectedEntityMenu}
            onSelect={(id) => id ? toggleEntityMenu(id as 'club' | 'team' | 'season') : setOpenEntityMenu(null)}
            testID="teams-detail-menus"
            panelTestID="teams-control-options"
          />
        ) : null}
        <PortraitMenuArea
          wide={wideTeamLayout}
          items={[
            { id: 'club', label: 'Club', icon: APP_ICON_REGISTRY.teamPage.clubAndSeason, testID: 'teams-menu-club' },
            { id: 'team', label: 'Team', icon: APP_ICON_REGISTRY.teamPage.identity, testID: 'teams-menu-team' },
            { id: 'season', label: 'Season', icon: APP_ICON_REGISTRY.teamPage.season, testID: 'teams-menu-season' },
          ]}
          activeId={openEntityMenu}
          onSelect={(id) => id ? toggleEntityMenu(id as 'club' | 'team' | 'season') : setOpenEntityMenu(null)}
          testID="teams-detail-menus"
        >
        {openEntityMenu ? (
        <TeamEntityDetails
          openEntityMenu={openEntityMenu}
          activeClub={activeClub}
          activeSquad={activeSquad}
          activeSeason={activeSeason}
          activeRoster={activeRoster}
          hasCoachDetails={hasCoachDetails}
          teamSeasonCount={teamSeasonCount}
          activeSeasonRange={activeSeasonRange}
          rosterMatches={rosterMatches}
          completedMatchCount={completedMatchCount}
          scheduledMatchCount={scheduledMatchCount}
          inProgressMatchCount={inProgressMatchCount}
          colors={colors}
          compactCardStyle={compactCardStyle}
          onEditClub={editClub}
          onEditTeam={editTeam}
          onEditSeason={editSeason}
          onAddSeason={addSeason}
        />
        ) : null}
        {activeRoster && openEntityMenu === 'team' ? (
          <TeamOverviewContent
            colors={colors}
            kit={kit}
            teamKitOptions={teamKitOptions}
            activeSquad={activeSquad}
            openSettingsSections={openSettingsSections}
            openTeamDetailSections={openTeamDetailSections}
            toggleSettingsSection={toggleSettingsSection}
            toggleTeamDetailSection={toggleTeamDetailSection}
            settingsSectionHeader={settingsSectionHeader}
            selectedAgeGroupLabel={selectedAgeGroupLabel}
            ageGroup={ageGroup}
            setAgeGroup={setAgeGroup}
            agePickerOpen={agePickerOpen}
            setAgePickerOpen={setAgePickerOpen}
            agePickerPalette={agePickerPalette}
            selectedAgeProfile={selectedAgeProfile}
            setTeamHalfLengthMinutes={setTeamHalfLengthMinutes}
            setTeamRatingsEnabled={setTeamRatingsEnabled}
            setTeamFootFitPreferences={setTeamFootFitPreferences}
            setTeamWarmupPlan={setTeamWarmupPlan}
            onHelp={(key) => setHelp(key)}
          />
        ) : null}
        </PortraitMenuArea>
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
      </ProgressiveControlPane>
      <View
        style={[styles.summaryPanel, wideTeamLayout && styles.summaryPanelWide]}
        testID="teams-overview-panel"
      >
      {activeRoster ? (
        <TeamOverviewSummary
          teamName={activeSquad?.name ?? 'Team not set'}
          players={activeRoster.players}
          matches={rosterMatches}
          disableWideGrid={wideTeamLayout && windowWidth < EXTRA_WIDE_LAYOUT_MIN_WIDTH}
          onOpenDetails={() => {
            setOpenEntityMenu('team');
            setOpenTeamDetailSections(new Set());
          }}
        />
      ) : null}
      </View>
      </View>
      <TeamSettingsMode
        mode={mode}
        activeRoster={activeRoster}
        venueAddressSummary={venueAddressSummary}
        colors={colors}
        kit={kit}
        teamKitOptions={teamKitOptions}
        activeSquad={activeSquad}
        openSettingsSections={openSettingsSections}
        toggleSettingsSection={toggleSettingsSection}
        settingsSectionHeader={settingsSectionHeader}
        selectedAgeGroupLabel={selectedAgeGroupLabel}
        ageGroup={ageGroup}
        setAgeGroup={setAgeGroup}
        agePickerOpen={agePickerOpen}
        setAgePickerOpen={setAgePickerOpen}
        agePickerPalette={agePickerPalette}
        selectedAgeProfile={selectedAgeProfile}
        setTeamHalfLengthMinutes={setTeamHalfLengthMinutes}
        setTeamRatingsEnabled={setTeamRatingsEnabled}
        setTeamFootFitPreferences={setTeamFootFitPreferences}
        setTeamWarmupPlan={setTeamWarmupPlan}
        onHelp={(key) => setHelp(key)}
      />
      <TeamHelpModal
        visible={help !== null}
        helpContent={helpContent}
        helpText={helpText}
        colors={colors}
        onClose={() => setHelp(null)}
      />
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
