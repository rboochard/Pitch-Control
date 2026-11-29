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
  View,
} from 'react-native';
import { Redirect } from 'expo-router';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { useColors } from '@/hooks/useColors';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { formatSeasonRosterPath, type OpponentRecord } from '@/data/organizations';
import { exportRosterCsv, parseRosterCsv } from '@/data/rosterCsv';
import {
  createBackupTransferFile,
  createGamesTransferFile,
  createPlayerStatsCsv,
  createSeasonsTransferFile,
  buildBackupRestorePreview,
  mapImportedMatchPlayers,
  parseBackupTransferFile,
  parseGamesTransferFile,
  parseSeasonsTransferFile,
} from '@/data/dataTransfer';
import type { Player } from '@/data/squad';
import type { GameDayMatch } from '@/data/gameday';
import type { BackupRestorePreview, BackupTransferFile } from '@/data/dataTransfer';
import demoClubArchive from '../test-data/pitch-control-club-demo.json';

type Notice = { kind: 'success' | 'error'; text: string };

async function pickTextFile(types: string[]) {
  const result = await DocumentPicker.getDocumentAsync({
    type: types,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  const text = Platform.OS === 'web' && asset.file
    ? await asset.file.text()
    : await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' });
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
  description,
  icon,
  children,
}: {
  title: string;
  description: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  children: React.ReactNode;
}) {
  const colors = useColors();
  const helpId = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return (
    <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.sectionHeading}>
        <View style={[styles.sectionIcon, { backgroundColor: colors.secondary }]}>
          <Feather name={icon} size={17} color={colors.primary} />
        </View>
        <View style={styles.sectionCopy}>
          <View style={styles.sectionTitleRow}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{titleCaseHeader(title)}</Text>
            <HelpTooltip title={title} message={description} testID={`transfer-section-help-${helpId}`} />
          </View>
        </View>
      </View>
      <View style={styles.actions}>{children}</View>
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
    showEventTrackingHeader,
    centerEventTeamLabels,
    otherEventsHeaderMode,
    eventPlayerView,
    wearableLayout,
    clubRestartRules,
    addPlayers,
    replaceRoster,
    importMatches,
    importSeasonArchive,
    restoreBackup,
    mergePracticeSessionsIntoRoster,
  } = useSquad();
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
    opponents: OpponentRecord[];
    customFormations: typeof customFormations;
    nextGameNumber: number;
    source: string;
    purpose: 'games' | 'stats';
    outsideSeason: number;
    unmatchedPlayers: number;
  } | null>(null);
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
      const file = await pickTextFile(['text/csv', 'text/comma-separated-values', 'application/vnd.ms-excel']);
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

  const chooseGamesFile = async (purpose: 'games' | 'stats') => {
    if (!activeTeamId) {
      setNotice({ kind: 'error', text: 'Select a saved season roster before importing matches or stats.' });
      return;
    }
    setBusy(`${purpose}-import`);
    setNotice(null);
    try {
      const file = await pickTextFile(['application/json', 'text/json', 'application/octet-stream']);
      if (file) {
        const parsed = parseGamesTransferFile(file.text);
        const mapped = mapImportedMatchPlayers(parsed.matches, parsed.roster.players, players);
        const outsideSeason = activeSeason
          ? mapped.matches.filter((match) => match.date < activeSeason.startDate || match.date > activeSeason.endDate).length
          : mapped.matches.length;
        setPendingMatches({
          matches: mapped.matches,
          opponents: parsed.opponents,
          customFormations: parsed.customFormations,
          nextGameNumber: parsed.nextGameNumber,
          source: parsed.roster.name || file.name,
          purpose,
          outsideSeason,
          unmatchedPlayers: mapped.unmatchedPlayerIds.length,
        });
      }
    } catch (error) {
      setNotice({ kind: 'error', text: error instanceof Error ? error.message : 'Could not read that match file.' });
    } finally {
      setBusy(null);
    }
  };

  const applyMatchesImport = () => {
    if (!pendingMatches) return;
    const result = importMatches(
      pendingMatches.matches,
      pendingMatches.nextGameNumber,
      pendingMatches.opponents,
      pendingMatches.customFormations,
    );
    if (result.error) {
      setNotice({ kind: 'error', text: result.error });
    } else {
      setNotice({
        kind: 'success',
        text: `${result.added} ${result.added === 1 ? 'match' : 'matches'} added to ${rosterName}; ${result.skipped} duplicate or invalid ${result.skipped === 1 ? 'match was' : 'matches were'} skipped. Player stats recalculate from the imported events.`,
      });
    }
    setPendingMatches(null);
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
    showEventTrackingHeader,
    centerEventTeamLabels,
    otherEventsHeaderMode,
    eventPlayerView,
    wearableLayout,
    clubRestartRules,
  });

  const exportBackup = () => runExport(
    'backup-export',
    `pitch-control-backup-${new Date().toISOString().slice(0, 10)}.json`,
    createBackupTransferFile(makeBackupData()),
    'application/json',
    'public.json',
    'Full device backup exported.',
  );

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
          ? `Selected roster: ${rosterLabel}`
          : 'The current roster is not linked to a saved season. Select a saved season roster before importing matches or stats.'}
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
          title="Roster CSV"
          description="Spreadsheet-friendly player lists. Import can add to or replace the current roster."
          icon="users"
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

        <TransferSection
          title="Matches & stats"
          description={matches.length
            ? 'Match files include the saved match details, lineup history, and all recorded events with their details, timestamps, and notes. Imports add matches to the selected saved season roster.'
            : 'No match history is saved in this roster yet. Match files include event details and recalculate stats when imported.'}
          icon={APP_ICON_REGISTRY.matchPage.dataTransfer}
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
            disabled={!!busy || !activeTeamId}
            testID="import-games-json"
            onPress={() => chooseGamesFile('games')}
          />
        </TransferSection>

        <TransferSection
          title="Player stats report"
          description="Export all tracked player totals by roster and season, plus season totals. This CSV is a report, not a backup; import Match JSON or restore a full backup to transfer event history."
          icon="bar-chart-2"
        >
          <TransferButton
            label="Export stats CSV"
            icon="download"
            busy={busy === 'stats-export'}
            disabled={!!busy || !savedTeams.length}
            testID="export-player-stats-csv"
            onPress={exportStats}
          />
          <TransferButton
            label="Import match stats"
            icon="upload"
            busy={busy === 'stats-import'}
            disabled={!!busy || !activeTeamId}
            testID="import-match-stats"
            onPress={() => chooseGamesFile('stats')}
          />
        </TransferSection>

        <TransferSection
          title="Season rosters"
          description="Transfer clubs, teams, dated seasons, full rosters, lineups, tactics, matches, practices, attendance, drills, and skill progress. Imports add new records and merge missing practices into matching roster IDs."
          icon="folder"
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

        <TransferSection
          title="Full device backup"
          description="Includes saved rosters, seasons, matches, events, lineups, and app settings. Sync and approve watch events first; pending events still on the watch are not included. Restoring or loading the demo replaces all local data."
          icon="archive"
        >
          <TransferButton
            label="Export full backup"
            icon="download"
            busy={busy === 'backup-export'}
            disabled={!!busy}
            testID="export-full-backup"
            onPress={exportBackup}
          />
          <TransferButton
            label="Restore backup"
            icon="upload"
            busy={busy === 'backup-import'}
            disabled={!!busy}
            destructive
            testID="import-full-backup"
            onPress={importBackup}
          />
          <TransferButton
            label="Back up & load demo"
            icon="alert-triangle"
            busy={busy === 'backup-demo'}
            disabled={!!busy}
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
        onRequestClose={() => setPendingMatches(null)}
      >
        <View style={[styles.modalScrim, { backgroundColor: MODAL_SCRIM_COLOR }]}>
          <View style={[styles.importDialog, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.dialogTitle, { color: colors.foreground }]}>
              {pendingMatches?.purpose === 'stats' ? 'Import match stats' : 'Import matches'}
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              {pendingMatches?.matches.length ?? 0} match(es) from {pendingMatches?.source ?? 'file'} will be added to {rosterName}. Duplicate match IDs will be skipped; no current matches will be replaced.
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              Player totals will be rebuilt from the imported event history and match dates.
            </Text>
            {pendingMatches?.outsideSeason ? (
              <Text style={[styles.description, { color: colors.destructive }]}>
                {pendingMatches.outsideSeason} match(es) fall outside this season’s date range and will not count in its stats.
              </Text>
            ) : null}
            {pendingMatches?.unmatchedPlayers ? (
              <Text style={[styles.description, { color: colors.mutedForeground }]}>
                {pendingMatches.unmatchedPlayers} event participant(s) do not match players in this roster. Their names and events stay in the match file, but their totals remain separate. Import the matching season roster file for the original player links.
              </Text>
            ) : null}
            <TransferButton
              label={pendingMatches?.purpose === 'stats' ? 'Import match and stats' : 'Add matches'}
              icon="check"
              modalAction
              disabled={false}
              onPress={applyMatchesImport}
              testID="confirm-import-matches"
            />
            <Pressable
              accessibilityRole="button"
              onPress={() => setPendingMatches(null)}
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

const styles = StyleSheet.create({
  panelContent: { gap: 6 },
  contextLine: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  section: { borderWidth: 1, borderRadius: 16, padding: 14, gap: 6 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sectionIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  sectionCopy: { flex: 1, minWidth: 0 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  description: { fontSize: TEXT_SIZE.small, lineHeight: 19 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionButton: { minHeight: 44, flexGrow: 1, flexBasis: '44%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 9, paddingVertical: 6, borderWidth: 1, borderRadius: 10 },
  modalActionButton: { width: '100%', flexGrow: 0, flexBasis: 'auto', alignSelf: 'stretch' },
  buttonText: { minWidth: 0, flexShrink: 1, fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold, lineHeight: 16, textAlign: 'center' },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, borderWidth: 1, borderRadius: 12 },
  noticeText: { flex: 1, fontSize: TEXT_SIZE.small, lineHeight: 19, fontWeight: TEXT_WEIGHT.semibold },
  modalScrim: { flex: 1, padding: 20, alignItems: 'center', justifyContent: 'center' },
  importDialog: { width: '100%', maxWidth: 440, borderWidth: 1, borderRadius: 18, padding: 16, gap: 11 },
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
  cancelButton: { minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, borderWidth: 1, borderRadius: 10 },
});
