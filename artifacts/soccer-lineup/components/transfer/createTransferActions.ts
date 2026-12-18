import type { Dispatch, SetStateAction } from 'react';
import demoClubArchive from '../../test-data/pitch-control-club-demo.json';
import {
  createGamesTransferFile,
  createLineupsTransferFile,
  createPracticeTransferFile,
  createSeasonsTransferFile,
  parseLineupsTransferFile,
  parsePracticeTransferFile,
  parseSeasonsTransferFile,
} from '@/data/dataTransfer';
import type { ClubRecord, OpponentRecord, SeasonRecord, TeamRecord } from '@/data/organizations';
import type { GameDayMatch } from '@/data/gameday';
import type { Formation, Player } from '@/data/squad';
import type { SavedLineup } from '@/data/lineups';
import type { PracticeSession } from '@/data/practices';
import type { SavedTeam, SquadContextValue } from '@/store/squadContextModel';
import { exportRosterCsv, parseRosterCsv } from '@/data/rosterCsv';
import { confirmAction, pickTextFile, MAX_CSV_IMPORT_BYTES, type TransferNotice } from './transferFileIO';

type TransferActionInput = {
  activeTeam: SavedTeam | undefined;
  activeTeamId: string | null;
  activeSeason: SeasonRecord | undefined;
  savedTeams: SavedTeam[];
  clubs: ClubRecord[];
  teams: TeamRecord[];
  seasons: SeasonRecord[];
  players: Player[];
  matches: GameDayMatch[];
  nextGameNumber: number;
  opponents: OpponentRecord[];
  customFormations: Formation[];
  practiceSessions: PracticeSession[];
  savedLineups: SavedLineup[];
  rosterLabel: string;
  rosterName: string;
  statsCsv: string;
  importSeasonArchive: SquadContextValue['importSeasonArchive'];
  importLineupArchive: SquadContextValue['importLineupArchive'];
  mergePracticeSessionsIntoRoster: SquadContextValue['mergePracticeSessionsIntoRoster'];
  runExport: (
    key: string,
    filename: string,
    contents: string,
    mime: string,
    uti: string,
    label: string,
  ) => Promise<void>;
  setBusy: Dispatch<SetStateAction<string | null>>;
  setNotice: Dispatch<SetStateAction<TransferNotice | null>>;
  setPendingPlayers: Dispatch<SetStateAction<Player[] | null>>;
  setRosterImportIssue: Dispatch<SetStateAction<string | null>>;
};

export function createTransferActions({
  activeTeam,
  activeTeamId,
  activeSeason,
  savedTeams,
  clubs,
  teams,
  seasons,
  players,
  matches,
  nextGameNumber,
  opponents,
  customFormations,
  practiceSessions,
  savedLineups,
  rosterLabel,
  rosterName,
  statsCsv,
  importSeasonArchive,
  importLineupArchive,
  mergePracticeSessionsIntoRoster,
  runExport,
  setBusy,
  setNotice,
  setPendingPlayers,
  setRosterImportIssue,
}: TransferActionInput) {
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
      const archive = parseLineupsTransferFile(file.text);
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
      const archive = parsePracticeTransferFile(file.text);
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

  return {
    exportRoster,
    importRoster,
    exportGames,
    exportSeasons,
    importSeasons,
    loadDemoSeason,
    downloadDemoClub,
    exportStats,
    exportPractices,
    exportLineups,
    importLineups,
    importPractices,
  };
}
