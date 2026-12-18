import { useState, type Dispatch, type SetStateAction } from 'react';
import {
  mapImportedMatchPlayers,
  parseGamesTransferFile,
  type GamesTransferFile,
} from '@/data/dataTransfer';
import type { ClubRecord, OpponentRecord, SeasonRecord, TeamRecord } from '@/data/organizations';
import type { GameDayMatch } from '@/data/gameday';
import type { Formation } from '@/data/squad';
import type { SavedTeam, SquadContextValue } from '@/store/squadContextModel';
import { pickTextFile, type TransferNotice } from './transferFileIO';

type PendingMatchImport = {
  matches: GameDayMatch[];
  roster: GamesTransferFile['roster'];
  organization?: GamesTransferFile['organization'];
  opponents: OpponentRecord[];
  customFormations: Formation[];
  nextGameNumber: number;
  source: string;
  targetClubId: string | null;
  targetTeamId: string | null;
  targetSeasonId: string | null;
};

type MatchImportInput = {
  savedTeams: SavedTeam[];
  clubs: ClubRecord[];
  teams: TeamRecord[];
  seasons: SeasonRecord[];
  activeTeam: SavedTeam | undefined;
  importMatches: SquadContextValue['importMatches'];
  setBusy: Dispatch<SetStateAction<string | null>>;
  setNotice: Dispatch<SetStateAction<TransferNotice | null>>;
};

export function useMatchImportState({
  savedTeams,
  clubs,
  teams,
  seasons,
  activeTeam,
  importMatches,
  setBusy,
  setNotice,
}: MatchImportInput) {
  const [pendingMatches, setPendingMatches] = useState<PendingMatchImport | null>(null);
  const [openImportDropdown, setOpenImportDropdown] = useState<'club' | 'team' | 'season' | null>(null);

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
    PendingMatchImport,
    'targetClubId' | 'targetTeamId' | 'targetSeasonId'
  >>) => {
    setPendingMatches((current) => current ? { ...current, ...patch } : current);
    setOpenImportDropdown(null);
  };
  const sortedImportRosters = (rosters: SavedTeam[]) => [...rosters].sort((first, second) => {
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

  return {
    pendingMatches,
    setPendingMatches,
    openImportDropdown,
    setOpenImportDropdown,
    pendingTargetRoster,
    pendingTargetClub,
    pendingTargetTeam,
    pendingTargetSeason,
    importClubOptions,
    importTeamOptions,
    importSeasonOptions,
    mappedPendingMatches,
    pendingOutsideSeason,
    pendingSourceOrganization,
    pendingSourcePath,
    sourceTargetMismatch,
    selectImportClub,
    selectImportTeam,
    selectImportSeason,
    chooseGamesFile,
    applyMatchesImport,
  };
}
