import { Platform, Appearance } from 'react-native';
import { registerCustomFormations } from '@/data/squad';
import { DEFAULT_TACTICS } from '@/data/tactics';
import { DEFAULT_WEIGHT_PROFILE, normalizeTacticalWeightProfile } from '@/data/weightProfiles';
import { footFitPreferencesForLegacyBackSetting } from '@/data/footFitPreferences';
import { DEFAULT_KIT } from '@/data/kit';
import { DEFAULT_PHASES } from '@/data/phases';
import { normalizeColorTheme } from '@/constants/colors';
import { normalizeOpponents, normalizeOrganizationData, type TeamRecord } from '@/data/organizations';
import { normalizeAppButtonOutline, normalizeAppButtonShape, normalizeAppButtonSpacing, normalizeAppButtonTexture, normalizeAppTextSize, normalizeInterfaceScale, normalizeTabBarSpacing } from '@/constants/uiPreferences';
import { normalizeDateFormat } from '@/data/dateFormat';
import { normalizeClubRestartRules } from '@/data/restartRules';
import { normalizeOurScoreSide, normalizeScoreboardLayout, normalizeScoreboardLabelMode, normalizeScoreboardQuickStats, normalizeScoreboardShowPeriod } from '@/data/scoreboardDisplay';
import { normalizeEventPlayerView } from '@/data/eventPlayerView';
import { normalizeOtherEventsHeaderMode } from '@/data/otherEventsHeader';
import { normalizeWearableLayout } from '@/data/wearableLayout';
import { normalizeLineupDisplay } from '@/data/lineupDisplay';
import { normalizeRosterDisplay } from '@/data/rosterDisplay';
import { INITIAL_DATA, normalizeSavedTeam, normalizeSnapshot, type SavedTeam, type SquadData } from '@/store/squadContextModel';

export function buildLoadedSquadData(saved: Record<string, unknown>): SquadData {
const customFormations = registerCustomFormations(saved.customFormations);
const upgradePalette = saved.kitPaletteVersion !== 1;
let legacyModelProfile = DEFAULT_WEIGHT_PROFILE;
if (saved.modelProfile !== undefined) {
  try {
    legacyModelProfile = normalizeTacticalWeightProfile(saved.modelProfile);
  } catch {
    // Preserve the built-in scoring model when an old profile is invalid.
  }
}
const normalizedTeams = Array.isArray(saved.savedTeams)
  ? saved.savedTeams
      .map((team) => normalizeSavedTeam(team, upgradePalette, legacyModelProfile))
      .filter((team): team is SavedTeam => team !== null)
  : [];
const seenTeamIds = new Set<string>();
const uniqueRosters = normalizedTeams.filter((team) => {
  if (seenTeamIds.has(team.id)) return false;
  seenTeamIds.add(team.id);
  return true;
});
const organization = normalizeOrganizationData(
  { clubs: saved.clubs, teams: saved.teams, seasons: saved.seasons },
  uniqueRosters.map((roster) => ({
    id: roster.id,
    name: roster.name,
    clubId: roster.clubId,
    teamId: roster.teamId,
    seasonId: roster.seasonId,
  })),
);
const legacyOppositeFootPrefs = new Map<string, boolean>();
if (Array.isArray(saved.savedTeams)) {
  for (const legacyRoster of saved.savedTeams) {
    if (!legacyRoster || typeof legacyRoster !== 'object') continue;
    const roster = legacyRoster as { teamId?: unknown; tactics?: { invertedFullbacks?: unknown } };
    if (typeof roster.teamId === 'string' && roster.tactics?.invertedFullbacks === true) {
      legacyOppositeFootPrefs.set(roster.teamId, true);
    }
  }
}
const teams = organization.teams.map((team) => {
  const importedTeam = Array.isArray(saved.teams)
    ? saved.teams.find((item) => item && typeof item === 'object' && (item as Partial<TeamRecord>).id === team.id) as Partial<TeamRecord> | undefined
    : undefined;
  if (importedTeam?.footFitPreferences && typeof importedTeam.footFitPreferences === 'object') {
    return team;
  }
  const legacyPreference = typeof importedTeam?.preferOppositeFootForBacks === 'boolean'
    ? importedTeam.preferOppositeFootForBacks
    : legacyOppositeFootPrefs.get(team.id) ?? false;
  const footFitPreferences = footFitPreferencesForLegacyBackSetting(legacyPreference);
  return {
    ...team,
    preferOppositeFootForBacks: legacyPreference,
    footFitPreferences,
  };
});
const rosterReferences = new Map(
  organization.rosterReferences.map((roster) => [roster.id, roster]),
);
const savedTeams = uniqueRosters.map((roster) => {
  const reference = rosterReferences.get(roster.id);
  return reference
    ? { ...roster, clubId: reference.clubId, teamId: reference.teamId, seasonId: reference.seasonId }
    : roster;
});
const activeTeamId =
  typeof saved.activeTeamId === 'string' &&
  savedTeams.some((team) => team.id === saved.activeTeamId)
    ? saved.activeTeamId
    : null;
const activeTeam = savedTeams.find((team) => team.id === activeTeamId);
const snapshot = normalizeSnapshot(activeTeam ?? saved, upgradePalette, legacyModelProfile) ?? {
  players: [],
  formationId: INITIAL_DATA.formationId,
  tactics: { ...DEFAULT_TACTICS },
  phases: { ...DEFAULT_PHASES },
  kit: { ...DEFAULT_KIT },
  ageGroup: null,
  modelProfile: DEFAULT_WEIGHT_PROFILE,
  assignments: {},
  keeperAtTop: INITIAL_DATA.keeperAtTop,
  savedLineups: [],
  activeLineupId: null,
  matches: [],
  practiceSessions: [],
  nextGameNumber: 1,
  activeMatchId: null,
};
// Apply the new dark default once to older installations.
// Subsequent explicit light/dark choices remain saved.
const darkMode = saved.appearanceVersion === 1 && typeof saved.darkMode === 'boolean'
  ? saved.darkMode
  : true;
if (Platform.OS !== 'web') Appearance.setColorScheme(darkMode ? 'dark' : 'light');
return {
  ...snapshot,
  savedTeams,
  customFormations,
  activeTeamId,
  clubs: organization.clubs,
  teams,
  seasons: organization.seasons,
  opponents: normalizeOpponents(saved.opponents),
  darkMode,
  colorTheme: normalizeColorTheme(saved.colorTheme),
  appearanceVersion: 1,
  ageGroup: snapshot.ageGroup,
  kitPaletteVersion: 1,
  lineupDisplay: normalizeLineupDisplay(saved.lineupDisplay),
  rosterDisplay: normalizeRosterDisplay(saved.rosterDisplay),
  modelProfile: snapshot.modelProfile,
  textSize: normalizeAppTextSize(saved.textSize),
  buttonSpacing: normalizeAppButtonSpacing(saved.buttonSpacing),
  buttonShape: normalizeAppButtonShape(saved.buttonShape, saved.buttonStyle),
  buttonTexture: normalizeAppButtonTexture(saved.buttonTexture, saved.buttonStyle),
  buttonOutline: normalizeAppButtonOutline(saved.buttonOutline, saved.buttonStyle),
  interfaceScale: normalizeInterfaceScale(saved.interfaceScale),
  tabBarSpacing: normalizeTabBarSpacing(saved.tabBarSpacing),
  dateFormat: normalizeDateFormat(saved.dateFormat),
  scoreboardLabelMode: normalizeScoreboardLabelMode(saved.scoreboardLabelMode),
  ourScoreSide: normalizeOurScoreSide(saved.ourScoreSide),
  scoreboardLayout: normalizeScoreboardLayout(saved.scoreboardLayout),
  scoreboardShowPeriod: typeof saved.scoreboardShowPeriod === 'boolean'
    ? normalizeScoreboardShowPeriod(saved.scoreboardShowPeriod)
    : saved.scoreboardLayout === 'standard',
  scoreboardQuickStats: normalizeScoreboardQuickStats(saved.scoreboardQuickStats),
  showMinuteSubstitutionPlanning: typeof saved.showMinuteSubstitutionPlanning === 'boolean'
    ? saved.showMinuteSubstitutionPlanning
    : false,
  showEventTrackingHeader: typeof saved.showEventTrackingHeader === 'boolean' ? saved.showEventTrackingHeader : true,
  centerEventTeamLabels: typeof saved.centerEventTeamLabels === 'boolean' ? saved.centerEventTeamLabels : true,
  otherEventsHeaderMode: normalizeOtherEventsHeaderMode(saved.otherEventsHeaderMode),
  eventPlayerView: normalizeEventPlayerView(saved.eventPlayerView),
  wearableLayout: normalizeWearableLayout(saved.wearableLayout),
  clubRestartRules: normalizeClubRestartRules(saved.clubRestartRules),
};
}
