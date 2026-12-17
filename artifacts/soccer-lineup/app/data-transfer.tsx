import { Feather } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  View,
  useWindowDimensions,
} from 'react-native';
import { Redirect } from 'expo-router';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { InsetDivider } from '@/components/InsetDivider';
import { useColors } from '@/hooks/useColors';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useSquadSelection } from '@/store/SquadContext';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { formatSeasonRosterPath, type OpponentRecord } from '@/data/organizations';
import { recordBackupCompleted } from '@/data/backupReminderStore';
import { exportRosterCsv, parseRosterCsv } from '@/data/rosterCsv';
import {
  createBackupTransferFile,
  createRedactedBackupTransferFile,
  createGamesTransferFile,
  createLineupsTransferFile,
  createPracticeTransferFile,
  createPlayerStatsCsv,
  createSeasonsTransferFile,
  buildBackupRestorePreview,
  mapImportedMatchPlayers,
  parseBackupTransferFile,
  parseGamesTransferFile,
  parseLineupsTransferFile,
  parsePracticeTransferFile,
  parseSeasonsTransferFile,
} from '@/data/dataTransfer';
import type { Player } from '@/data/squad';
import type { GameDayMatch } from '@/data/gameday';
import type {
  BackupRestorePreview,
  BackupTransferFile,
  GamesTransferFile,
  LineupsTransferFile,
  PracticeTransferFile,
} from '@/data/dataTransfer';
import demoClubArchive from '../test-data/pitch-control-club-demo.json';

type Notice = { kind: 'success' | 'error'; text: string };

const MAX_JSON_IMPORT_BYTES = 25 * 1024 * 1024;
const MAX_CSV_IMPORT_BYTES = 5 * 1024 * 1024;

async function pickTextFile(types: string[], maxBytes = MAX_JSON_IMPORT_BYTES) {
  const result = await DocumentPicker.getDocumentAsync({
    type: types,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  let fileSize = asset.size ?? asset.file?.size ?? null;
  if (fileSize === null && Platform.OS !== 'web') {
    const info = await FileSystem.getInfoAsync(asset.uri);
    fileSize = info.exists && 'size' in info ? info.size ?? null : null;
  }
  if (fileSize === null || !Number.isFinite(fileSize)) {
    throw new Error('The file size could not be verified, so it was not imported.');
  }
  if (fileSize > maxBytes) {
    throw new Error(`This file is too large (maximum ${Math.floor(maxBytes / (1024 * 1024))} MB).`);
  }
  const text = Platform.OS === 'web' && asset.file
    ? await asset.file.text()
    : await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' });
  if (text.length > maxBytes) {
    throw new Error(`This file is too large (maximum ${Math.floor(maxBytes / (1024 * 1024))} MB).`);
  }
  return { text, name: asset.name };
}

async function saveTextFile(filename: string, contents: string, mimeType: string, uti: string) {
  if (Platform.OS === 'web') {
    const blob = new Blob([contents], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const directory = FileSystem.cacheDirectory;
  if (!directory) throw new Error('This device does not have a writable file location.');
  const uri = `${directory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, contents, { encoding: 'utf8' });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is unavailable on this device.');
  }
  await Sharing.shareAsync(uri, { mimeType, UTI: uti, dialogTitle: `Export ${filename}` });
}

function confirmAction(
  title: string,
  message: string,
  destructive = false,
  confirmLabel?: string,
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel ?? (destructive ? 'Replace data' : 'Continue'), style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

function TransferSection({
  title,
  summary,
  description,
  testID,
  children,
}: {
  title: string;
  summary: string;
  description: string;
  testID: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  const { width: screenWidth } = useWindowDimensions();
  const [actionWidth, setActionWidth] = useState(0);
  const isWide = screenWidth >= 800;
  const actions = React.Children.toArray(children);
  const maxColumns = Math.min(4, actions.length);
  const minimumColumns = actions.length > 1 ? 2 : 1;
  const columnCount = actionWidth > 0
    ? Math.min(maxColumns, Math.max(minimumColumns, Math.floor((actionWidth + 7) / 131)))
    : Math.min(2, actions.length);
  const actionCellBasis = (columnCount > 1 ? `${100 / columnCount - 2}%` : '100%') as `${number}%`;
  const helpId = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (
    <View style={styles.transferSection} testID={testID}>
      <View style={isWide ? styles.transferSectionRow : styles.transferSectionStacked}>
        <View
          style={[styles.transferSectionLabel, isWide && styles.transferSectionLabelWide]}
          testID={`${testID}-label`}
        >
          <View style={styles.transferSectionTitleRow}>
            <Text style={[styles.transferSectionTitle, { color: colors.foreground }]}>{title}</Text>
            <HelpTooltip title={title} message={description} testID={`transfer-section-help-${helpId}`} />
          </View>
          {summary ? (
            <Text style={[styles.transferSectionSummary, { color: colors.mutedForeground }]}>{summary}</Text>
          ) : null}
        </View>
        <View
          style={styles.transferSectionContent}
          onLayout={(event) => {
            const nextWidth = event.nativeEvent.layout.width;
            if (Math.abs(nextWidth - actionWidth) > 1) setActionWidth(nextWidth);
          }}
          testID={`${testID}-content`}
        >
          {actions.map((action, index) => (
            <View
              key={`${testID}-action-${index}`}
              style={[
                styles.transferActionCell,
                { flexBasis: actionCellBasis },
              ]}
            >
              {action}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

export default function DataTransferScreen({ embedded = false }: { embedded?: boolean }) {
  const colors = useColors();
  const {
    players,
    formationId,
    tactics,
    phases,
    kit,
    ageGroup,
    modelProfile,
    assignments,
    keeperAtTop,
    savedLineups,
    activeLineupId,
    matches,
    practiceSessions,
    customFormations,
    opponents,
    nextGameNumber,
    activeMatchId,
    savedTeams,
    activeTeamId,
    clubs,
    teams,
    seasons,
    darkMode,
    colorTheme,
    appearanceVersion,
    kitPaletteVersion,
    lineupDisplay,
    rosterDisplay,
    textSize,
    buttonSpacing,
    buttonShape,
    buttonTexture,
    buttonOutline,
    interfaceScale,
    tabBarSpacing,
    dateFormat,
    scoreboardLabelMode,
    ourScoreSide,
    scoreboardLayout,
    scoreboardShowPeriod,
    scoreboardQuickStats,
    showMinuteSubstitutionPlanning,
    showEventTrackingHeader,
    centerEventTeamLabels,
    otherEventsHeaderMode,
    eventPlayerView,
    wearableLayout,
    wearableSyncPaused,
    wearableSyncSettingsReady,
    setWearableSyncPaused,
    clubRestartRules,
    addPlayers,
    replaceRoster,
    importMatches,
    importLineupArchive,
    importSeasonArchive,
    restoreBackup,
    mergePracticeSessionsIntoRoster,
  } = useSquadSelection([
    'players',
    'formationId',
    'tactics',
    'phases',
    'kit',
    'ageGroup',
    'modelProfile',
    'assignments',
    'keeperAtTop',
    'savedLineups',
    'activeLineupId',
    'matches',
    'practiceSessions',
    'customFormations',
    'opponents',
    'nextGameNumber',
    'activeMatchId',
    'savedTeams',
    'activeTeamId',
    'clubs',
    'teams',
    'seasons',
    'darkMode',
    'colorTheme',
    'appearanceVersion',
    'kitPaletteVersion',
    'lineupDisplay',
    'rosterDisplay',
    'textSize',
    'buttonSpacing',
    'buttonShape',
    'buttonTexture',
    'buttonOutline',
    'interfaceScale',
    'tabBarSpacing',
    'dateFormat',
    'scoreboardLabelMode',
    'ourScoreSide',
    'scoreboardLayout',
    'scoreboardShowPeriod',
    'scoreboardQuickStats',
    'showMinuteSubstitutionPlanning',
    'showEventTrackingHeader',
    'centerEventTeamLabels',
    'otherEventsHeaderMode',
    'eventPlayerView',
    'wearableLayout',
    'wearableSyncPaused',
    'wearableSyncSettingsReady',
    'setWearableSyncPaused',
    'clubRestartRules',
    'addPlayers',
    'replaceRoster',
    'importMatches',
    'importLineupArchive',
    'importSeasonArchive',
    'restoreBackup',
    'mergePracticeSessionsIntoRoster',
  ] as const);
  const activeTeam = savedTeams.find((team) => team.id === activeTeamId);
  const activeSeason = seasons.find((season) => season.id === activeTeam?.seasonId);
  const rosterLabel = activeTeam
    ? formatSeasonRosterPath(activeTeam, clubs, teams, seasons)
    : 'Current roster (not linked to a saved season)';
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pendingPlayers, setPendingPlayers] = useState<Player[] | null>(null);
  const [rosterImportIssue, setRosterImportIssue] = useState<string | null>(null);
  const [pendingMatches, setPendingMatches] = useState<{
    matches: GameDayMatch[];
    roster: GamesTransferFile['roster'];
    organization?: GamesTransferFile['organization'];
    opponents: OpponentRecord[];
    customFormations: typeof customFormations;
    nextGameNumber: number;
    source: string;
    targetClubId: string | null;
    targetTeamId: string | null;
    targetSeasonId: string | null;
  } | null>(null);
  const [openImportDropdown, setOpenImportDropdown] = useState<'club' | 'team' | 'season' | null>(null);
  const [pendingBackup, setPendingBackup] = useState<{
    backup: BackupTransferFile;
    filename: string;
    preview: BackupRestorePreview;
  } | null>(null);

  const statsCsv = useMemo(
    () => createPlayerStatsCsv(seasons, savedTeams, clubs, teams),
    [seasons, savedTeams, clubs, teams],
  );
  const rosterName = activeTeam?.name ?? 'Current roster';
  const pendingTargetRoster = pendingMatches
    ? savedTeams.find((roster) =>
        roster.clubId === pendingMatches.targetClubId &&
        roster.teamId === pendingMatches.targetTeamId &&
        roster.seasonId === pendingMatches.targetSeasonId,
      ) ?? null
    : null;
  const pendingTargetClub = clubs.find((club) => club.id === pendingMatches?.targetClubId);
  const pendingTargetTeam = teams.find((team) => team.id === pendingMatches?.targetTeamId);
  const pendingTargetSeason = seasons.find((season) => season.id === pendingMatches?.targetSeasonId);
  const importClubOptions = clubs
    .filter((club) => savedTeams.some((roster) => roster.clubId === club.id))
    .sort((first, second) => first.name.localeCompare(second.name));
  const importTeamOptions = pendingMatches
    ? teams
        .filter((team) =>
          team.clubId === pendingMatches.targetClubId &&
          savedTeams.some((roster) => roster.teamId === team.id),
        )
        .sort((first, second) => first.name.localeCompare(second.name))
    : [];
  const pendingSeasonIds = new Set(
    savedTeams
      .filter((roster) => roster.teamId === pendingMatches?.targetTeamId)
      .map((roster) => roster.seasonId),
  );
  const importSeasonOptions = seasons
    .filter((season) => pendingSeasonIds.has(season.id))
    .sort((first, second) => second.startDate.localeCompare(first.startDate));
  const mappedPendingMatches = pendingMatches && pendingTargetRoster
    ? mapImportedMatchPlayers(pendingMatches.matches, pendingMatches.roster.players, pendingTargetRoster.players)
    : null;
  const pendingOutsideSeason = mappedPendingMatches && pendingTargetSeason
    ? mappedPendingMatches.matches.filter((match) =>
        match.date < pendingTargetSeason.startDate || match.date > pendingTargetSeason.endDate,
      ).length
    : 0;
  const pendingSourceOrganization = pendingMatches?.organization;
  const pendingSourcePath = pendingSourceOrganization
    ? [
        pendingSourceOrganization.club.abbreviation || pendingSourceOrganization.club.name,
        pendingSourceOrganization.team.abbreviation || pendingSourceOrganization.team.name,
        pendingSourceOrganization.season.name,
      ].join(' › ')
    : pendingMatches?.roster.name || pendingMatches?.source || 'Unknown source roster';
  const sourceTargetMismatch = !!(
    pendingSourceOrganization &&
    pendingTargetRoster &&
    (
      pendingSourceOrganization.club.id !== pendingTargetRoster.clubId ||
      pendingSourceOrganization.team.id !== pendingTargetRoster.teamId ||
      pendingSourceOrganization.season.id !== pendingTargetRoster.seasonId
    )
  );

  const updatePendingTarget = (patch: Partial<Pick<
    NonNullable<typeof pendingMatches>,
    'targetClubId' | 'targetTeamId' | 'targetSeasonId'
  >>) => {
    setPendingMatches((current) => current ? { ...current, ...patch } : current);
    setOpenImportDropdown(null);
  };
  const sortedImportRosters = (rosters: typeof savedTeams) => [...rosters].sort((first, second) => {
    const firstDate = seasons.find((season) => season.id === first.seasonId)?.startDate ?? '';
    const secondDate = seasons.find((season) => season.id === second.seasonId)?.startDate ?? '';
    return secondDate.localeCompare(firstDate) || first.name.localeCompare(second.name);
  });
  const selectImportClub = (clubId: string) => {
    const rosters = sortedImportRosters(savedTeams.filter((roster) => roster.clubId === clubId));
    const nextRoster = rosters.find((roster) => roster.teamId === pendingMatches?.targetTeamId) ?? rosters[0];
    updatePendingTarget({
      targetClubId: clubId,
      targetTeamId: nextRoster?.teamId ?? null,
      targetSeasonId: nextRoster?.seasonId ?? null,
    });
  };
  const selectImportTeam = (teamId: string) => {
    const rosters = sortedImportRosters(savedTeams.filter((roster) =>
      roster.clubId === pendingMatches?.targetClubId && roster.teamId === teamId,
    ));
    const nextRoster = rosters.find((roster) => roster.seasonId === pendingMatches?.targetSeasonId) ?? rosters[0];
    updatePendingTarget({
      targetTeamId: teamId,
      targetSeasonId: nextRoster?.seasonId ?? null,
    });
  };
  const selectImportSeason = (seasonId: string) => {
    updatePendingTarget({ targetSeasonId: seasonId });
  };

  const runExport = async (key: string, filename: string, contents: string, mime: string, uti: string, label: string) => {
    setBusy(key);
    setNotice(null);
    try {
      await saveTextFile(filename, contents, mime, uti);
      setNotice({ kind: 'success', text: label });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not export this file.' });
    } finally {
      setBusy(null);
    }
  };

  const exportRoster = () => runExport(
    'roster-export',
    `team-roster-${new Date().toISOString().slice(0, 10)}.csv`,
    exportRosterCsv(players),
    'text/csv',
    'public.comma-separated-values-text',
    `${players.length} ${players.length === 1 ? 'player' : 'players'} exported as CSV.`,
  );

  const importRoster = async () => {
    setBusy('roster-import');
    setNotice(null);
    try {
      const file = await pickTextFile(
        ['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel'],
        MAX_CSV_IMPORT_BYTES,
      );
      if (file) {
        setRosterImportIssue(null);
        setPendingPlayers(parseRosterCsv(file.text));
      }
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not read that CSV file.' });
    } finally {
      setBusy(null);
    }
  };

  const exportGames = () => {
    const sourceClub = clubs.find((club) => club.id === activeTeam?.clubId);
    const sourceTeam = teams.find((team) => team.id === activeTeam?.teamId);
    const contents = createGamesTransferFile(
      {
        id: activeTeamId,
        name: rosterLabel,
        season: activeSeason?.name ?? '',
        players: players.map(({ id, identityId, firstName, lastName, nickname, jerseyNumber }) => ({
          id,
          identityId,
          firstName,
          lastName,
          nickname,
          jerseyNumber,
        })),
      },
      matches,
      nextGameNumber,
      opponents,
      customFormations,
      sourceClub && sourceTeam && activeSeason
        ? {
            club: {
              id: sourceClub.id,
              name: sourceClub.name,
              abbreviation: sourceClub.abbreviation,
            },
            team: {
              id: sourceTeam.id,
              name: sourceTeam.name,
              abbreviation: sourceTeam.abbreviation,
              clubId: sourceTeam.clubId,
            },
            season: {
              id: activeSeason.id,
              name: activeSeason.name,
              startDate: activeSeason.startDate,
              endDate: activeSeason.endDate,
            },
          }
        : undefined,
    );
    return runExport(
      'matches-export',
      `${rosterName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-matches.json`,
      contents,
      'application/json',
      'public.json',
      `${matches.length} ${matches.length === 1 ? 'match' : 'matches'} exported with their event details.`,
    );
  };

  const chooseGamesFile = async () => {
    if (!savedTeams.length) {
      setNotice({ kind: 'error', text: 'Add or import a saved season roster before importing matches.' });
      return;
    }
    setBusy('games-import');
    setNotice(null);
    try {
      const file = await pickTextFile(['application/json', 'text/json', 'application/octet-stream']);
      if (file) {
        const parsed = parseGamesTransferFile(file.text);
        setPendingMatches({
          matches: parsed.matches,
          roster: parsed.roster,
          organization: parsed.organization,
          opponents: parsed.opponents,
          customFormations: parsed.customFormations,
          nextGameNumber: parsed.nextGameNumber,
          source: file.name || parsed.roster.name,
          targetClubId: activeTeam?.clubId ?? null,
          targetTeamId: activeTeam?.teamId ?? null,
          targetSeasonId: activeTeam?.seasonId ?? null,
        });
        setOpenImportDropdown(null);
      }
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not read that match file.' });
    } finally {
      setBusy(null);
    }
  };

  const applyMatchesImport = () => {
    if (!pendingMatches || !pendingTargetRoster || !mappedPendingMatches) return;
    const result = importMatches(
      mappedPendingMatches.matches,
      pendingMatches.nextGameNumber,
      pendingMatches.opponents,
      pendingMatches.customFormations,
      pendingTargetRoster.id,
    );
    if (result.error) {
      setNotice({ kind: 'error', text: result.error });
    } else {
      setNotice({
        kind: 'success',
        text: `${result.added} ${result.added === 1 ? 'match' : 'matches'} added to ${pendingTargetRoster.name}; ${result.skipped} duplicate or invalid ${result.skipped === 1 ? 'match was' : 'matches were'} skipped. Player stats recalculate from the imported events.`,
      });
    }
    setPendingMatches(null);
    setOpenImportDropdown(null);
  };

  const exportSeasons = () => {
    if (!savedTeams.length) {
      setNotice({ kind: 'error', text: 'There are no saved season rosters to export yet.' });
      return;
    }
    const contents = createSeasonsTransferFile({
      clubs, teams, seasons, rosters: savedTeams, opponents, customFormations,
    });
    return runExport(
      'seasons-export',
      `pitch-control-seasons-${new Date().toISOString().slice(0, 10)}.json`,
      contents,
      'application/json',
      'public.json',
      `${savedTeams.length} saved ${savedTeams.length === 1 ? 'season roster' : 'season rosters'} exported, including their matches, practices, and stats events.`,
    );
  };

  const importSeasons = async () => {
    setBusy('seasons-import');
    setNotice(null);
    try {
      const file = await pickTextFile(['application/json', 'text/json', 'application/octet-stream']);
      if (!file) return;
      const archive = parseSeasonsTransferFile(file.text);
      const filePracticeCount = archive.rosters.reduce<number>((total, roster) => {
        if (!roster || typeof roster !== 'object' || Array.isArray(roster)) return total;
        const sessions = (roster as { practiceSessions?: unknown }).practiceSessions;
        return total + (Array.isArray(sessions) ? sessions.length : 0);
      }, 0);
      const confirmed = await confirmAction(
        'Add season rosters?',
        `This will add up to ${archive.rosters.length} season roster(s), including their saved lineups, matches, and practices. Missing practice sessions are added to matching roster IDs; existing data is not replaced. This file contains ${filePracticeCount} practice session(s).`,
      );
      if (!confirmed) return;
      const result = importSeasonArchive(archive);
      setNotice(result.error
        ? { kind: 'error', text: result.error }
        : {
            kind: 'success',
            text: filePracticeCount === 0
              ? `${result.added} season roster(s) added; ${result.skipped} existing roster(s) skipped. This file contains no practices. If it is the club demo, download a fresh copy from the updated app.`
              : `${result.added} season roster(s) added; ${result.skipped} existing roster(s) skipped; ${result.practicesAdded} new practice(s) added. Select the imported team and season in Practices.`,
          });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not import these seasons.' });
    } finally {
      setBusy(null);
    }
  };

  const loadDemoSeason = async () => {
    setBusy('demo-club');
    setNotice(null);
    try {
      const confirmed = await confirmAction(
        'Add club demo?',
        'This adds two fictional clubs, seven teams, and 19 season rosters. Northstar U12 Blue includes a full player roster, saved lineup, sample matches, and practices with attendance, drills, and skill progress. Existing data is not replaced; missing demo practices are added to the sample roster.',
      );
      if (!confirmed) return;
      const demoPracticeRoster = demoClubArchive.rosters.find(
        (roster) => roster.id === 'pc-demo-roster-northstar-u12-blue-fall-2026',
      );
      const demoRosterAlreadyExists = savedTeams.some(
        (team) => team.id === 'pc-demo-roster-northstar-u12-blue-fall-2026',
      );
      const result = importSeasonArchive(demoClubArchive);
      const practiceResult = !result.error && demoRosterAlreadyExists && demoPracticeRoster
        ? mergePracticeSessionsIntoRoster(demoPracticeRoster.id, demoPracticeRoster.practiceSessions)
        : { added: 0, skipped: 0 };
      setNotice(result.error
        ? { kind: 'error', text: result.error }
        : {
            kind: 'success',
            text: `${result.added} demo season roster(s) added; ${result.skipped} existing roster(s) skipped. ${practiceResult.added} sample practice(s) added to Northstar U12 Blue. Select that team’s Fall 2026 season to explore attendance, drills, and skill progress.`,
          });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not add the club demo.' });
    } finally {
      setBusy(null);
    }
  };

  const downloadDemoClub = () => runExport(
    'demo-club-export',
    'pitch-control-club-demo.json',
    JSON.stringify(demoClubArchive, null, 2),
    'application/json',
    'public.json',
    `Club demo downloaded with ${demoClubArchive.rosters.reduce(
      (total, roster) => total + (Array.isArray(roster.practiceSessions) ? roster.practiceSessions.length : 0),
      0,
    )} practice sessions. Import it with Import seasons JSON.`,
  );

  const exportStats = () => runExport(
    'stats-export',
    `pitch-control-player-stats-${new Date().toISOString().slice(0, 10)}.csv`,
    statsCsv,
    'text/csv',
    'public.comma-separated-values-text',
    'Player stats report exported as CSV. Use Match JSON or a full backup to transfer event history.',
  );

  const exportPractices = () => {
    if (!activeTeam) {
      setNotice({ kind: 'error', text: 'Select a saved season roster before exporting practices.' });
      return;
    }
    const filenameRoster = activeTeam.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'team';
    return runExport(
      'practices-export',
      `${filenameRoster}-practices-${new Date().toISOString().slice(0, 10)}.json`,
      createPracticeTransferFile({ id: activeTeam.id, name: activeTeam.name }, practiceSessions),
      'application/json',
      'public.json',
      `${practiceSessions.length} practice ${practiceSessions.length === 1 ? 'session' : 'sessions'} exported with attendance, drills, notes, and skill progress.`,
    );
  };

  const exportLineups = () => {
    if (!activeTeam) {
      setNotice({ kind: 'error', text: 'Select a saved season roster before exporting lineups.' });
      return;
    }
    if (!savedLineups.length && !customFormations.length) {
      setNotice({ kind: 'error', text: 'There are no saved lineups or custom formations to export.' });
      return;
    }
    const filenameRoster = activeTeam.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'team';
    return runExport(
      'lineups-export',
      `${filenameRoster}-lineups-${new Date().toISOString().slice(0, 10)}.json`,
      createLineupsTransferFile(
        { id: activeTeam.id, name: activeTeam.name },
        savedLineups,
        customFormations,
      ),
      'application/json',
      'public.json',
      `${savedLineups.length} saved lineup(s) and ${customFormations.length} custom formation(s) exported.`,
    );
  };

  const importLineups = async () => {
    if (!activeTeam) {
      setNotice({ kind: 'error', text: 'Select a saved season roster before importing lineups.' });
      return;
    }
    setBusy('lineups-import');
    setNotice(null);
    try {
      const file = await pickTextFile(['application/json', 'text/json', 'application/octet-stream']);
      if (!file) return;
      const archive: LineupsTransferFile = parseLineupsTransferFile(file.text);
      if (archive.roster.id !== activeTeam.id) {
        setNotice({
          kind: 'error',
          text: `These lineups belong to “${archive.roster.name}”. Select that same saved roster to preserve player assignments; use Season JSON to transfer the full roster.`,
        });
        return;
      }
      const confirmed = await confirmAction(
        'Add saved lineups?',
        `Add ${archive.savedLineups.length} lineup(s) and ${archive.customFormations.length} custom formation(s) to ${activeTeam.name}? Existing IDs are skipped; nothing will be replaced.`,
      );
      if (!confirmed) return;
      const result = importLineupArchive(activeTeam.id, archive.savedLineups, archive.customFormations);
      if (result.error) {
        setNotice({ kind: 'error', text: result.error });
        return;
      }
      setNotice({
        kind: 'success',
        text: `${result.addedLineups} lineup(s) and ${result.addedFormations} custom formation(s) added; ${result.skippedLineups} duplicate lineup(s) and ${result.skippedFormations} duplicate formation(s) skipped.`,
      });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not import these lineups.' });
    } finally {
      setBusy(null);
    }
  };

  const importPractices = async () => {
    if (!activeTeam) {
      setNotice({ kind: 'error', text: 'Select a saved season roster before importing practices.' });
      return;
    }
    setBusy('practices-import');
    setNotice(null);
    try {
      const file = await pickTextFile(['application/json', 'text/json', 'application/octet-stream']);
      if (!file) return;
      const archive: PracticeTransferFile = parsePracticeTransferFile(file.text);
      if (archive.roster.id !== activeTeam.id) {
        setNotice({
          kind: 'error',
          text: `These practices belong to “${archive.roster.name}”. Select that same saved roster to import them; use Season JSON to transfer practices to a different roster.`,
        });
        return;
      }
      const confirmed = await confirmAction(
        'Add practice sessions?',
        `Add ${archive.sessions.length} session(s) to ${activeTeam.name}? Existing sessions with the same IDs are skipped; nothing will be replaced.`,
      );
      if (!confirmed) return;
      const result = mergePracticeSessionsIntoRoster(activeTeam.id, archive.sessions);
      setNotice({
        kind: 'success',
        text: `${result.added} practice session(s) added; ${result.skipped} duplicate session(s) skipped.`,
      });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not import these practices.' });
    } finally {
      setBusy(null);
    }
  };

  const makeBackupData = () => ({
    players,
    formationId,
    tactics,
    phases,
    kit,
    ageGroup,
    modelProfile,
    assignments,
    keeperAtTop,
    savedLineups,
    customFormations,
    activeLineupId,
    matches,
    practiceSessions,
    opponents,
    nextGameNumber,
    activeMatchId,
    savedTeams,
    activeTeamId,
    clubs,
    teams,
    seasons,
    darkMode,
    colorTheme,
    appearanceVersion,
    kitPaletteVersion,
    lineupDisplay,
    rosterDisplay,
    textSize,
    buttonSpacing,
    buttonShape,
    buttonTexture,
    buttonOutline,
    interfaceScale,
    tabBarSpacing,
    dateFormat,
    scoreboardLabelMode,
    ourScoreSide,
    scoreboardLayout,
    scoreboardShowPeriod,
    scoreboardQuickStats,
    showMinuteSubstitutionPlanning,
    showEventTrackingHeader,
    centerEventTeamLabels,
    otherEventsHeaderMode,
    eventPlayerView,
    wearableLayout,
    wearableSyncPaused,
    clubRestartRules,
  });

  const exportBackup = async () => {
    setBusy('backup-export');
    setNotice(null);
    try {
      await saveTextFile(
        `pitch-control-backup-${new Date().toISOString().slice(0, 10)}.json`,
        createBackupTransferFile(makeBackupData()),
        'application/json',
        'public.json',
      );
      if (Platform.OS === 'android') {
        const saved = await confirmAction(
          'Did you save the backup?',
          'Tap Yes only if you saved the backup file somewhere you can find it. The backup reminder clears after you confirm.',
          false,
          'I saved it',
        );
        if (!saved) {
          setNotice({ kind: 'success', text: 'Backup export finished. The reminder stays until you save a full backup.' });
          return;
        }
      }
      await recordBackupCompleted();
      setNotice({ kind: 'success', text: 'Full device backup exported. It includes player and coach contact details; store the file securely.' });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not export this file.' });
    } finally {
      setBusy(null);
    }
  };

  const exportRedactedBackup = () => runExport(
    'backup-redacted-export',
    `pitch-control-redacted-backup-${new Date().toISOString().slice(0, 10)}.json`,
    createRedactedBackupTransferFile(makeBackupData()),
    'application/json',
    'public.json',
    'Redacted backup exported. Player and coach names and contact details were removed.',
  );

  const saveBackupToFolder = async () => {
    setBusy('backup-folder');
    setNotice(null);
    let createdFileUri: string | null = null;
    try {
      const storage = FileSystem.StorageAccessFramework;
      const permission = await storage.requestDirectoryPermissionsAsync();
      if (!permission.granted) {
        setNotice({ kind: 'success', text: 'Folder save canceled. No backup was written.' });
        return;
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const fileName = `pitch-control-backup-${stamp}`;
      createdFileUri = await storage.createFileAsync(permission.directoryUri, fileName, 'application/json');
      await storage.writeAsStringAsync(
        createdFileUri,
        createBackupTransferFile(makeBackupData()),
        { encoding: 'utf8' },
      );
      await recordBackupCompleted();
      setNotice({ kind: 'success', text: `Full backup saved as ${fileName}.json in the selected folder.` });
    } catch {
      if (createdFileUri) {
        await FileSystem.StorageAccessFramework.deleteAsync(createdFileUri, { idempotent: true }).catch(() => undefined);
      }
      setNotice({
        kind: 'error',
        text: 'Could not save to that folder. The storage provider may not support folder writes; use Export full backup to open the share sheet.',
      });
    } finally {
      setBusy(null);
    }
  };

  const backupAndLoadDemo = async () => {
    setBusy('backup-demo');
    setNotice(null);
    const backupFilename = `pitch-control-backup-before-demo-${new Date().toISOString().slice(0, 10)}.json`;
    try {
      const readyToBackUp = await confirmAction(
        'Back up and load the demo?',
        'First save a full backup of this device. After the backup is shared, Pitch Control will ask you to confirm before replacing all local data with the demo.',
      );
      if (!readyToBackUp) return;

      await saveTextFile(
        backupFilename,
        createBackupTransferFile(makeBackupData()),
        'application/json',
        'public.json',
      );
      const backupSaved = await confirmAction(
        'Did you save the backup?',
        `Continue only if you saved ${backupFilename} somewhere you can find it. This replaces all local rosters, match and practice history, lineup data, and settings. Pending events still on your watch are not included.`,
        true,
        'I saved it — replace',
      );
      if (!backupSaved) {
        setNotice({ kind: 'success', text: 'Demo load canceled. Your existing data was not changed.' });
        return;
      }
      await recordBackupCompleted();

      const result = importSeasonArchive(demoClubArchive, true);
      setNotice(result.error
        ? { kind: 'error', text: result.error }
        : {
            kind: 'success',
            text: `Demo loaded: ${result.added} season rosters and ${result.practicesAdded} practices. Northstar U12 Blue · Fall 2026 is selected.`,
          });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not back up and load the demo.' });
    } finally {
      setBusy(null);
    }
  };

  const importBackup = async () => {
    setBusy('backup-import');
    setNotice(null);
    try {
      const file = await pickTextFile(['application/json', 'text/json', 'application/octet-stream']);
      if (!file) return;
      const backup = parseBackupTransferFile(file.text);
      setPendingBackup({
        backup,
        filename: file.name,
        preview: buildBackupRestorePreview(makeBackupData(), backup.data),
      });
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not restore this backup.' });
    } finally {
      setBusy(null);
    }
  };

  const applyBackupRestore = async () => {
    if (!pendingBackup) return;
    setBusy('backup-confirm');
    const backupTeams = Array.isArray(pendingBackup.backup.data.savedTeams)
      ? pendingBackup.backup.data.savedTeams.length
      : 0;
    const confirmed = await confirmAction(
      'Replace all Pitch Control data?',
      `Restore ${backupTeams} saved season roster(s) from this backup. This replaces all local rosters, matches, lineups, and settings.`,
      true,
    );
    if (!confirmed) {
      setBusy(null);
      return;
    }

    setBusy('backup-import');
    try {
      const error = restoreBackup(pendingBackup.backup);
      if (!error && typeof pendingBackup.backup.data.wearableSyncPaused === 'boolean') {
        setWearableSyncPaused(pendingBackup.backup.data.wearableSyncPaused);
      }
      setNotice(error
        ? { kind: 'error', text: error }
        : { kind: 'success', text: `Backup restored from ${pendingBackup.filename}.` });
      setPendingBackup(null);
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not restore this backup.' });
    } finally {
      setBusy(null);
    }
  };

  const addImportedPlayers = () => {
    if (!pendingPlayers) return;
    const existingIds = new Set(players.map((player) => player.id));
    const additions = pendingPlayers.filter((player) => !existingIds.has(player.id));
    const jerseyNumbers = new Set(players.map((player) => player.jerseyNumber.trim()).filter(Boolean));
    const conflict = additions.find((player) => player.jerseyNumber && jerseyNumbers.has(player.jerseyNumber));
    if (conflict) {
      setRosterImportIssue(`Jersey number ${conflict.jerseyNumber} is already in this roster. Choose “Replace roster” or edit the CSV.`);
      return;
    }
    addPlayers(additions);
    setNotice({
      kind: 'success',
      text: additions.length
        ? `Added ${additions.length} player(s) to the roster.`
        : 'All imported player IDs are already in this roster.',
    });
    setPendingPlayers(null);
  };

  const replaceImportedRoster = () => {
    if (!pendingPlayers) return;
    replaceRoster(pendingPlayers);
    setNotice({ kind: 'success', text: `Roster replaced with ${pendingPlayers.length} imported player(s).` });
    setPendingPlayers(null);
  };

  if (!embedded) {
    return <Redirect href={{ pathname: '/settings', params: { expand: 'data' } }} />;
  }

  return (
    <View style={styles.panelContent}>
      <Text style={[styles.contextLine, { color: colors.mutedForeground }]}>
        {activeTeam
          ? `Current roster: ${rosterLabel} · Match imports can target any saved roster.`
          : 'No roster is active. Choose an existing destination in the Match import form.'}
      </Text>
        {notice ? (
          <View style={[
            styles.notice,
            {
              backgroundColor: notice.kind === 'error' ? colors.warningSurface : colors.secondary,
              borderColor: notice.kind === 'error' ? colors.destructive : colors.border,
            },
          ]}>
            <Feather
              name={notice.kind === 'error' ? 'alert-circle' : 'check-circle'}
              size={17}
              color={notice.kind === 'error' ? colors.destructive : colors.primary}
            />
            <Text style={[styles.noticeText, { color: colors.foreground }]}>{notice.text}</Text>
          </View>
        ) : null}

        <TransferSection
          title="Watch Event Import"
          summary={wearableSyncPaused ? 'Paused' : 'Automatic'}
          description="When paused, events remain safely queued on the watch and are not imported to the phone. Match, score, and lineup updates can still be sent to the watch. Resume automatic import to process queued events."
          testID="transfer-section-watch-import"
        >
          <View style={styles.watchSyncRow} testID="watch-sync-settings">
            <Text style={[styles.watchSyncLabel, { color: colors.foreground }]}>
              Pause Automatic Event Import
            </Text>
            <Switch
              accessibilityLabel="Pause automatic watch event import"
              accessibilityHint="Queued watch events are kept and can be imported after resuming."
              accessibilityState={{ checked: wearableSyncPaused, disabled: !wearableSyncSettingsReady }}
              testID="pause-watch-event-import-toggle"
              value={wearableSyncPaused}
              onValueChange={setWearableSyncPaused}
              disabled={!wearableSyncSettingsReady}
              trackColor={{ false: colors.border, true: colors.primary }}
              thumbColor={colors.foreground}
            />
          </View>
        </TransferSection>

        <InsetDivider style={styles.transferDivider} testID="transfer-section-divider-watch-roster" />
        <TransferSection
          title="Roster CSV"
          summary="CSV · Import and export"
          description="Spreadsheet-friendly player lists. Import can add to or replace the current roster."
          testID="transfer-section-roster-csv"
        >
          <TransferButton
            label="Export CSV"
            icon="download"
            busy={busy === 'roster-export'}
            disabled={!!busy}
            testID="export-roster-csv"
            onPress={exportRoster}
          />
          <TransferButton
            label="Import CSV"
            icon="upload"
            busy={busy === 'roster-import'}
            disabled={!!busy}
            testID="import-roster-csv"
            onPress={importRoster}
          />
        </TransferSection>

        <InsetDivider style={styles.transferDivider} testID="transfer-section-divider-roster-matches" />
        <TransferSection
          title="Matches & stats"
          summary="JSON · Match history"
          description="Match files include event details and their source Club, Team, and Season. Choose an existing destination roster before importing."
          testID="transfer-section-matches-stats"
        >
          <TransferButton
            label="Export matches JSON"
            icon="download"
            busy={busy === 'games-export'}
            disabled={!!busy || !matches.length}
            testID="export-games-json"
            onPress={exportGames}
          />
          <TransferButton
            label="Import matches + stats"
            icon="upload"
            busy={busy === 'games-import'}
            disabled={!!busy || !savedTeams.length}
            testID="import-games-json"
            onPress={chooseGamesFile}
          />
        </TransferSection>

        <InsetDivider style={styles.transferDivider} testID="transfer-section-divider-matches-stats" />
        <TransferSection
          title="Practice sessions"
          summary="JSON · Practices and progress"
          description="Export practices, attendance, drills, notes, and skill progress for the selected saved roster. Imports add missing sessions to that same roster and skip duplicates."
          testID="transfer-section-practices"
        >
          <TransferButton
            label="Export practices JSON"
            icon="download"
            busy={busy === 'practices-export'}
            disabled={!!busy || !activeTeam || practiceSessions.length === 0}
            testID="export-practices-json"
            onPress={exportPractices}
          />
          <TransferButton
            label="Import practices JSON"
            icon="upload"
            busy={busy === 'practices-import'}
            disabled={!!busy || !activeTeam}
            testID="import-practices-json"
            onPress={importPractices}
          />
        </TransferSection>

        <InsetDivider style={styles.transferDivider} testID="transfer-section-divider-practices-lineups" />
        <TransferSection
          title="Saved lineups & formations"
          summary="JSON · Reusable lineup plans"
          description="Export saved lineups and custom formation definitions for the selected roster. Imports add new IDs only, require that same roster, and skip duplicates to protect player assignments."
          testID="transfer-section-lineups"
        >
          <TransferButton
            label="Export lineups JSON"
            icon="download"
            busy={busy === 'lineups-export'}
            disabled={!!busy || !activeTeam || (!savedLineups.length && !customFormations.length)}
            testID="export-lineups-json"
            onPress={exportLineups}
          />
          <TransferButton
            label="Import lineups JSON"
            icon="upload"
            busy={busy === 'lineups-import'}
            disabled={!!busy || !activeTeam}
            testID="import-lineups-json"
            onPress={importLineups}
          />
        </TransferSection>

        <InsetDivider style={styles.transferDivider} testID="transfer-section-divider-lineups-stats" />
        <TransferSection
          title="Player stats report"
          summary="CSV · Totals"
          description="Export all tracked player totals by roster and season, plus season totals. This CSV is a report, not a backup; import Match JSON or restore a full backup to transfer event history."
          testID="transfer-section-player-stats"
        >
          <TransferButton
            label="Export stats CSV"
            icon="download"
            busy={busy === 'stats-export'}
            disabled={!!busy || !savedTeams.length}
            testID="export-player-stats-csv"
            onPress={exportStats}
          />
        </TransferSection>

        <InsetDivider style={styles.transferDivider} testID="transfer-section-divider-stats-seasons" />
        <TransferSection
          title="Season rosters"
          summary="Clubs · teams · rosters"
          description="Transfer clubs, teams, dated seasons, full rosters, lineups, tactics, matches, practices, attendance, drills, and skill progress. Imports add new records and merge missing practices into matching roster IDs."
          testID="transfer-section-season-rosters"
        >
          <TransferButton
            label="Export seasons JSON"
            icon="download"
            busy={busy === 'seasons-export'}
            disabled={!!busy || !savedTeams.length}
            testID="export-seasons-json"
            onPress={exportSeasons}
          />
          <TransferButton
            label="Import seasons JSON"
            icon="upload"
            busy={busy === 'seasons-import'}
            disabled={!!busy}
            testID="import-seasons-json"
            onPress={importSeasons}
          />
          <TransferButton
            label="Download club demo JSON"
            icon="download"
            busy={busy === 'demo-club-export'}
            disabled={!!busy}
            testID="download-club-demo-json"
            onPress={downloadDemoClub}
          />
          {__DEV__ && (
            <TransferButton
              label="Load Club Demo"
              icon="database"
              busy={busy === 'demo-club'}
              disabled={!!busy}
              testID="load-demo-club"
              onPress={loadDemoSeason}
            />
          )}
        </TransferSection>

        <InsetDivider style={styles.transferDivider} testID="transfer-section-divider-seasons-backup" />
        <TransferSection
          title="Full device backup"
          summary="Full app data"
          description="Includes saved rosters, seasons, matches, practices, lineups, and app settings, including player names and coach contact details. Native mobile storage is encrypted at rest; browser preview storage is browser-managed and is not app-encrypted. Keep full backups private. The redacted copy removes structured names, contacts, descriptions, and notes, so it is less useful for restoring."
          testID="transfer-section-full-device-backup"
        >
          {Platform.OS === 'android' ? (
            <TransferButton
              label="Save backup to folder"
              icon="folder"
              busy={busy === 'backup-folder'}
              disabled={!!busy || !wearableSyncSettingsReady}
              testID="save-full-backup-to-folder"
              onPress={saveBackupToFolder}
            />
          ) : null}
          <TransferButton
            label="Export full backup"
            icon="download"
            busy={busy === 'backup-export'}
            disabled={!!busy || !wearableSyncSettingsReady}
            testID="export-full-backup"
            onPress={exportBackup}
          />
          <TransferButton
            label="Export redacted copy"
            icon="shield"
            busy={busy === 'backup-redacted-export'}
            disabled={!!busy || !wearableSyncSettingsReady}
            testID="export-redacted-backup"
            onPress={exportRedactedBackup}
          />
          <TransferButton
            label="Restore backup"
            icon="upload"
            busy={busy === 'backup-import'}
            disabled={!!busy || !wearableSyncSettingsReady}
            destructive
            testID="import-full-backup"
            onPress={importBackup}
          />
          <TransferButton
            label="Back up & load demo"
            icon="alert-triangle"
            busy={busy === 'backup-demo'}
            disabled={!!busy || !wearableSyncSettingsReady}
            destructive
            testID="backup-and-load-demo"
            onPress={backupAndLoadDemo}
          />
        </TransferSection>
      <Modal
        visible={pendingPlayers !== null}
        transparent
        animationType="fade"
        onRequestClose={() => { setPendingPlayers(null); setRosterImportIssue(null); }}
      >
        <View style={[styles.modalScrim, { backgroundColor: MODAL_SCRIM_COLOR }]}>
          <View style={[styles.importDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.dialogTitle, { color: colors.foreground }]}>Import roster CSV</Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              {pendingPlayers?.length ?? 0} players found. Choose whether to add them or replace the current roster.
            </Text>
            {rosterImportIssue ? (
              <Text style={[styles.noticeText, { color: colors.destructive }]}>{rosterImportIssue}</Text>
            ) : null}
            <TransferButton
              label="Add players"
              icon="user-plus"
              modalAction
              disabled={!pendingPlayers?.length}
              onPress={addImportedPlayers}
              testID="add-imported-players"
            />
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              Replace removes current roster players not included in this file.
            </Text>
            <TransferButton
              label="Replace roster"
              icon="refresh-cw"
              destructive
              modalAction
              disabled={!pendingPlayers?.length}
              onPress={replaceImportedRoster}
              testID="replace-imported-roster"
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => { setPendingPlayers(null); setRosterImportIssue(null); }}
              style={[styles.cancelButton, { borderColor: colors.border }]}
            >
              <Text style={[styles.buttonText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={pendingMatches !== null}
        transparent
        animationType="fade"
        onRequestClose={() => { setPendingMatches(null); setOpenImportDropdown(null); }}
      >
        <View style={[styles.modalScrim, { backgroundColor: MODAL_SCRIM_COLOR }]}>
          <View style={[styles.importDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.dialogTitle, { color: colors.foreground }]}>
              Import matches
            </Text>
            <ScrollView
              style={styles.matchImportScroll}
              contentContainerStyle={styles.matchImportContent}
              nestedScrollEnabled
            >
              <View style={[styles.importSourceCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                <Text style={[styles.importFieldLabel, { color: colors.mutedForeground }]}>From this file</Text>
                <Text style={[styles.importSourcePath, { color: colors.foreground }]}>{pendingSourcePath}</Text>
                {!pendingSourceOrganization ? (
                  <Text style={[styles.description, { color: colors.mutedForeground }]}>
                    This older file does not include separate Club, Team, and Season details.
                  </Text>
                ) : null}
              </View>
              <Text style={[styles.importSectionLabel, { color: colors.foreground }]}>Import into</Text>
              <ImportDropdown
                label="Club"
                value={pendingTargetClub?.name ?? null}
                selectedId={pendingMatches?.targetClubId}
                options={importClubOptions.map((club) => ({ id: club.id, label: club.name }))}
                open={openImportDropdown === 'club'}
                onToggle={() => setOpenImportDropdown((current) => current === 'club' ? null : 'club')}
                onSelect={selectImportClub}
                testID="import-target-club"
              />
              <ImportDropdown
                label="Team"
                value={pendingTargetTeam?.name ?? null}
                selectedId={pendingMatches?.targetTeamId}
                options={importTeamOptions.map((team) => ({ id: team.id, label: team.name }))}
                open={openImportDropdown === 'team'}
                onToggle={() => setOpenImportDropdown((current) => current === 'team' ? null : 'team')}
                onSelect={selectImportTeam}
                testID="import-target-team"
              />
              <ImportDropdown
                label="Season"
                value={pendingTargetSeason?.name ?? null}
                selectedId={pendingMatches?.targetSeasonId}
                options={importSeasonOptions.map((season) => ({ id: season.id, label: season.name }))}
                open={openImportDropdown === 'season'}
                onToggle={() => setOpenImportDropdown((current) => current === 'season' ? null : 'season')}
                onSelect={selectImportSeason}
                testID="import-target-season"
              />
              <Text style={[styles.description, { color: colors.mutedForeground }]}>
                {pendingMatches?.matches.length ?? 0} match(es) from {pendingMatches?.source ?? 'file'} will be added to {pendingTargetRoster ? formatSeasonRosterPath(pendingTargetRoster, clubs, teams, seasons) : 'the selected roster'}.
                Duplicate match IDs are skipped; existing matches are not replaced.
              </Text>
              <Text style={[styles.description, { color: colors.mutedForeground }]}>
                Player totals are rebuilt from the imported event history and match dates.
              </Text>
              {sourceTargetMismatch ? (
                <Text style={[styles.description, { color: colors.destructive }]}>
                  This destination differs from the source Club, Team, or Season. Matches and any matched player stats will belong to the destination you selected.
                </Text>
              ) : null}
              {pendingOutsideSeason ? (
                <Text style={[styles.description, { color: colors.destructive }]}>
                  {pendingOutsideSeason} match(es) fall outside this season’s date range and will not count in its stats.
                </Text>
              ) : null}
              {mappedPendingMatches?.unmatchedPlayerIds.length ? (
                <Text style={[styles.description, { color: colors.mutedForeground }]}>
                  {mappedPendingMatches.unmatchedPlayerIds.length} event participant(s) do not match players in this roster. Their names and events stay in the match file, but their totals remain separate.
                </Text>
              ) : null}
            </ScrollView>
            <TransferButton
              label="Add matches"
              icon="check"
              modalAction
              disabled={!pendingTargetRoster || !mappedPendingMatches}
              onPress={applyMatchesImport}
              testID="confirm-import-matches"
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => { setPendingMatches(null); setOpenImportDropdown(null); }}
              style={[styles.cancelButton, { borderColor: colors.border }]}
            >
              <Text style={[styles.buttonText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={pendingBackup !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingBackup(null)}
      >
        <View style={[styles.modalScrim, { backgroundColor: MODAL_SCRIM_COLOR }]}>
          <View style={[styles.importDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.dialogTitle, { color: colors.foreground }]}>Review Backup Restore</Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              {pendingBackup?.filename} will replace all data on this device. Matching IDs are updated; backup-only records are added; local-only records are removed.
            </Text>
            <Text style={[styles.previewSummary, { color: colors.foreground }]}>
              {pendingBackup?.preview.replaced ?? 0} changed · {pendingBackup?.preview.added ?? 0} added · {pendingBackup?.preview.removed ?? 0} removed · {pendingBackup?.preview.unchanged ?? 0} unchanged
            </Text>
            <ScrollView style={styles.previewScroll} contentContainerStyle={styles.previewContent}>
              {pendingBackup?.preview.sections.map((section) => (
                <View key={section.label} style={[styles.previewSection, { borderColor: colors.border, backgroundColor: colors.background }]}>
                  <Text style={[styles.previewSectionTitle, { color: colors.foreground }]}>{section.label}</Text>
                  <Text style={[styles.previewCounts, { color: colors.mutedForeground }]}>
                    {section.replaced.length} changed · {section.added.length} added · {section.removed.length} removed · {section.unchanged} unchanged
                  </Text>
                  {section.replaced.map((item) => (
                    <View key={`replace-${item.key}`} style={[styles.previewItem, { borderColor: colors.border }]}>
                      <Text style={[styles.previewStatus, { color: colors.primary }]}>Will replace</Text>
                      <Text style={[styles.previewItemText, { color: colors.foreground }]}>
                        {item.before} → {item.after}
                      </Text>
                      <Text style={[styles.previewCounts, { color: colors.mutedForeground }]}>
                        ID {item.id} · Changed: {item.changedFields?.map(titleCaseHeader).join(', ')}
                      </Text>
                    </View>
                  ))}
                  {section.added.map((item) => (
                    <View key={`add-${item.key}`} style={[styles.previewItem, { borderColor: colors.border }]}>
                      <Text style={[styles.previewStatus, { color: colors.primary }]}>Will add</Text>
                      <Text style={[styles.previewItemText, { color: colors.foreground }]}>{item.after}</Text>
                      <Text style={[styles.previewCounts, { color: colors.mutedForeground }]}>ID {item.id}</Text>
                    </View>
                  ))}
                  {section.removed.map((item) => (
                    <View key={`remove-${item.key}`} style={[styles.previewItem, { borderColor: colors.border }]}>
                      <Text style={[styles.previewStatus, { color: colors.destructive }]}>Will remove</Text>
                      <Text style={[styles.previewItemText, { color: colors.foreground }]}>{item.before}</Text>
                      <Text style={[styles.previewCounts, { color: colors.mutedForeground }]}>ID {item.id}</Text>
                    </View>
                  ))}
                </View>
              ))}
              {!pendingBackup?.preview.sections.length ? (
                <Text style={[styles.description, { color: colors.mutedForeground }]}>No records were found to compare.</Text>
              ) : null}
            </ScrollView>
            <TransferButton
              label={busy === 'backup-import' ? 'Restoring…' : 'Continue to replace data'}
              icon="alert-triangle"
              destructive
              modalAction
              busy={busy === 'backup-import'}
              disabled={!!busy}
              onPress={applyBackupRestore}
              testID="confirm-backup-restore-review"
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setPendingBackup(null)}
              style={[styles.cancelButton, { borderColor: colors.border }]}
            >
              <Text style={[styles.buttonText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function TransferButton({
  label,
  icon,
  busy,
  disabled,
  destructive,
  modalAction,
  onPress,
  testID,
}: {
  label: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  busy?: boolean;
  disabled?: boolean;
  destructive?: boolean;
  modalAction?: boolean;
  onPress: () => void;
  testID?: string;
}) {
  const colors = useColors();
  const isUnavailable = !!disabled && !busy;
  const color = destructive
    ? colors.destructive
    : isUnavailable
      ? colors.mutedForeground
      : colors.foreground;
  const iconColor = destructive
    ? colors.destructive
    : isUnavailable
      ? colors.mutedForeground
      : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled || busy}
      style={[
        styles.actionButton,
        modalAction ? styles.modalActionButton : null,
        {
          backgroundColor: destructive ? colors.warningSurface : colors.secondary,
          borderColor: destructive ? colors.destructive : colors.border,
        },
      ]}
      testID={testID}
    >
      {busy ? <ActivityIndicator size="small" color={colors.primary} /> : <Feather name={icon} size={15} color={iconColor} />}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

function ImportDropdown({
  label,
  value,
  selectedId,
  options,
  open,
  onToggle,
  onSelect,
  testID,
}: {
  label: string;
  value: string | null;
  selectedId: string | null | undefined;
  options: { id: string; label: string }[];
  open: boolean;
  onToggle: () => void;
  onSelect: (id: string) => void;
  testID: string;
}) {
  const colors = useColors();
  const disabled = options.length === 0;
  return (
    <View style={styles.importDropdown}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? (disabled ? 'Unavailable' : 'Choose')}`}
        accessibilityState={{ expanded: open, disabled }}
        disabled={disabled}
        onPress={onToggle}
        style={[styles.importDropdownTrigger, { backgroundColor: colors.secondary, borderColor: colors.border }]}
        testID={`${testID}-trigger`}
      >
        <View style={styles.importDropdownCopy}>
          <Text style={[styles.importDropdownLabel, { color: colors.mutedForeground }]}>{label}</Text>
          <Text style={[styles.importDropdownValue, { color: value ? colors.foreground : colors.mutedForeground }]}>
            {value ?? (disabled ? 'Unavailable' : 'Choose')}
          </Text>
        </View>
        <Feather name={open ? 'chevron-up' : 'chevron-down'} size={17} color={colors.mutedForeground} />
      </Pressable>
      {open ? (
        <ScrollView
          style={[styles.importDropdownOptions, { backgroundColor: colors.background, borderColor: colors.border }]}
          nestedScrollEnabled
        >
          {options.map((option) => {
            const selected = option.id === selectedId;
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => onSelect(option.id)}
                style={[
                  styles.importDropdownOption,
                  {
                    backgroundColor: selected ? colors.primarySoft : 'transparent',
                    borderColor: colors.border,
                  },
                ]}
                testID={`${testID}-option-${option.id}`}
              >
                <Text style={[styles.importDropdownOptionText, { color: colors.foreground }]}>{option.label}</Text>
                {selected ? <Feather name="check" size={16} color={colors.primary} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  panelContent: { gap: 6 },
  contextLine: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  transferSection: { width: '100%' },
  transferSectionRow: { width: '100%', minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  transferSectionStacked: { width: '100%', gap: 7 },
  transferSectionLabel: { minWidth: 0, gap: 2 },
  transferSectionLabelWide: { width: 172, flexShrink: 0 },
  transferSectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  transferSectionTitle: { minWidth: 0, flexShrink: 1, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, lineHeight: 18 },
  transferSectionSummary: { fontSize: TEXT_SIZE.caption, lineHeight: 15 },
  transferSectionContent: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 7 },
  transferActionCell: { flexGrow: 1, flexShrink: 1, minWidth: 0 },
  transferDivider: { width: '100%', alignSelf: 'stretch', marginVertical: 3 },
  description: { fontSize: TEXT_SIZE.small, lineHeight: 19 },
  watchSyncRow: { width: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  watchSyncLabel: { flex: 1, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  actionButton: { width: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8, paddingVertical: 6, borderWidth: 1, borderRadius: 10 },
  modalActionButton: { width: '100%', flexGrow: 0, flexBasis: 'auto', alignSelf: 'stretch' },
  buttonText: { minWidth: 0, flexShrink: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold, lineHeight: 16, textAlign: 'center' },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, borderWidth: 1, borderRadius: 12 },
  noticeText: { flex: 1, fontSize: TEXT_SIZE.small, lineHeight: 19, fontWeight: TEXT_WEIGHT.semibold },
  modalScrim: { flex: 1, padding: 20, alignItems: 'center', justifyContent: 'center' },
  importDialog: { width: '100%', maxWidth: 440, maxHeight: '92%', borderWidth: 1, borderRadius: 18, padding: 16, gap: 11 },
  dialogTitle: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  previewSummary: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  previewScroll: { maxHeight: 430 },
  previewContent: { gap: 8, paddingBottom: 2 },
  previewSection: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 7 },
  previewSectionTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  previewCounts: { fontSize: TEXT_SIZE.small, lineHeight: 17 },
  previewItem: { borderTopWidth: 1, paddingTop: 7, gap: 2 },
  previewStatus: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  previewItemText: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold, lineHeight: 20 },
  matchImportScroll: { maxHeight: 470 },
  matchImportContent: { gap: 10, paddingBottom: 3 },
  importSourceCard: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 4 },
  importFieldLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  importSourcePath: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, lineHeight: 20 },
  importSectionLabel: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  importDropdown: { gap: 5 },
  importDropdownTrigger: { minHeight: 52, borderWidth: 1, borderRadius: 11, paddingVertical: 7, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  importDropdownCopy: { flex: 1, minWidth: 0, gap: 2 },
  importDropdownLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  importDropdownValue: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  importDropdownOptions: { maxHeight: 150, borderWidth: 1, borderRadius: 10, padding: 4 },
  importDropdownOption: { minHeight: 42, borderBottomWidth: 1, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  importDropdownOptionText: { flex: 1, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.medium },
  cancelButton: { minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderRadius: 10 },
});
