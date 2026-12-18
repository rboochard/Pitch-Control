import {
  getCustomFormations,
  normalizeCustomFormations,
  registerCustomFormations,
} from '@/data/squad';
import {
  DEFAULT_WEIGHT_PROFILE,
  normalizeTacticalWeightProfile,
} from '@/data/weightProfiles';
import { normalizeLineupDisplay } from '@/data/lineupDisplay';
import { normalizeRosterDisplay } from '@/data/rosterDisplay';
import {
  normalizeAppButtonOutline,
  normalizeAppButtonShape,
  normalizeAppButtonSpacing,
  normalizeAppButtonTexture,
  normalizeAppTextSize,
  normalizeInterfaceScale,
  normalizeTabBarSpacing,
} from '@/constants/uiPreferences';
import { normalizeColorTheme } from '@/constants/colors';
import { normalizeDateFormat } from '@/data/dateFormat';
import { normalizeClubRestartRules } from '@/data/restartRules';
import { normalizeOpponents, normalizeOrganizationData } from '@/data/organizations';
import {
  normalizeOurScoreSide,
  normalizeScoreboardLabelMode,
  normalizeScoreboardLayout,
  normalizeScoreboardQuickStats,
  normalizeScoreboardShowPeriod,
} from '@/data/scoreboardDisplay';
import { normalizeEventPlayerView } from '@/data/eventPlayerView';
import { normalizeOtherEventsHeaderMode } from '@/data/otherEventsHeader';
import { normalizeWearableLayout } from '@/data/wearableLayout';
import {
  INITIAL_DATA,
  normalizeSavedTeam,
  normalizeSnapshot,
  type SavedTeam,
  type SquadData,
} from '@/store/squadContextModel';

export type BackupRestoreResult =
  | { data: SquadData; darkMode: boolean }
  | { error: string };

/**
 * Validates a full backup and builds the restored app data. On failure, any
 * custom formations temporarily registered during validation are restored.
 */
export function prepareBackupRestore(backup: unknown): BackupRestoreResult {
  if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
    return { error: 'The backup file is not valid.' };
  }
  const envelope = backup as Record<string, unknown>;
  if (
    envelope.format !== 'pitch-control-backup' ||
    envelope.version !== 1 ||
    !envelope.data ||
    typeof envelope.data !== 'object' ||
    Array.isArray(envelope.data)
  ) {
    return { error: 'This is not a supported Pitch Control backup.' };
  }
  const saved = envelope.data as Record<string, unknown>;
  if (!Array.isArray(saved.savedTeams) || !Array.isArray(saved.players)) {
    return { error: 'The backup is missing its roster data.' };
  }
  const previousCustomFormations = getCustomFormations();
  const customFormations = normalizeCustomFormations(saved.customFormations);
  registerCustomFormations(customFormations);
  const failRestore = (message: string): BackupRestoreResult => {
    registerCustomFormations(previousCustomFormations);
    return { error: message };
  };
  const upgradePalette = saved.kitPaletteVersion !== 1;
  let fallbackProfile = DEFAULT_WEIGHT_PROFILE;
  if (saved.modelProfile !== undefined) {
    try {
      fallbackProfile = normalizeTacticalWeightProfile(saved.modelProfile);
    } catch {
      return failRestore('The backup contains an invalid scoring profile.');
    }
  }
  const normalizedRosters = saved.savedTeams
    .map((team) => normalizeSavedTeam(team, upgradePalette, fallbackProfile))
    .filter((team): team is SavedTeam => team !== null);
  if (normalizedRosters.length !== saved.savedTeams.length) {
    return failRestore('Some rosters in this backup are incomplete or invalid. No data was changed.');
  }
  const seenIds = new Set<string>();
  if (normalizedRosters.some((team) => {
    if (seenIds.has(team.id)) return true;
    seenIds.add(team.id);
    return false;
  })) {
    return failRestore('This backup contains duplicate roster IDs.');
  }
  const organization = normalizeOrganizationData(
    { clubs: saved.clubs, teams: saved.teams, seasons: saved.seasons },
    normalizedRosters.map((roster) => ({
      id: roster.id,
      name: roster.name,
      clubId: roster.clubId,
      teamId: roster.teamId,
      seasonId: roster.seasonId,
    })),
  );
  const references = new Map(organization.rosterReferences.map((item) => [item.id, item]));
  const savedTeams = normalizedRosters.map((roster) => {
    const reference = references.get(roster.id);
    return reference
      ? { ...roster, clubId: reference.clubId, teamId: reference.teamId, seasonId: reference.seasonId }
      : roster;
  });
  const activeTeamId = typeof saved.activeTeamId === 'string' &&
    savedTeams.some((team) => team.id === saved.activeTeamId)
    ? saved.activeTeamId
    : null;
  const activeTeam = savedTeams.find((team) => team.id === activeTeamId);
  const snapshot = normalizeSnapshot(activeTeam ?? saved, upgradePalette, fallbackProfile);
  if (!snapshot) return failRestore('The backup does not include a valid current roster.');

  const darkMode = typeof saved.darkMode === 'boolean' ? saved.darkMode : INITIAL_DATA.darkMode;
  return {
    darkMode,
    data: {
      ...snapshot,
      savedTeams,
      customFormations,
      activeTeamId,
      clubs: organization.clubs,
      teams: organization.teams,
      seasons: organization.seasons,
      opponents: normalizeOpponents(saved.opponents),
      darkMode,
      colorTheme: normalizeColorTheme(saved.colorTheme),
      appearanceVersion: 1,
      kitPaletteVersion: 1,
      lineupDisplay: normalizeLineupDisplay(saved.lineupDisplay),
      rosterDisplay: normalizeRosterDisplay(saved.rosterDisplay),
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
    },
  };
}
