import { Appearance, Platform } from 'react-native';
import {
  getCustomFormations,
  normalizeCustomFormations,
  registerCustomFormations,
  type Formation,
  type Player,
} from '@/data/squad';
import { pruneSavedLineups } from '@/data/lineups';
import { DEFAULT_TACTICS } from '@/data/tactics';
import { DEFAULT_FOOT_FIT_PREFERENCES } from '@/data/footFitPreferences';
import { DEFAULT_KIT } from '@/data/kit';
import { DEFAULT_PHASES } from '@/data/phases';
import { getNextGameNumber, normalizeGameDayMatches, type GameDayMatch } from '@/data/gameday';
import { mergePracticeSessions as mergePracticeSessionRecords } from '@/data/practices';
import {
  isValidDateValue,
  mergeOpponentDirectory,
  makeOrganizationId,
  normalizeClubContactEmail,
  normalizeOpponents,
  normalizeOrganizationData,
  normalizeTeamWarmupPlan,
  normalizeUsPhoneNumber,
  normalizeTeamAbbreviation,
  seasonNameForStartDate,
  type ClubRecord,
  type OpponentRecord,
  type SeasonRecord,
  type SeasonRosterInput,
  type TeamRecord,
} from '@/data/organizations';
import {
  INITIAL_DATA,
  mergeCustomFormationRecords,
  normalizeSavedTeam,
  type SavedTeam,
  type SquadData,
  type SquadSnapshot,
} from '@/store/squadContextModel';
import { prepareBackupRestore } from '@/store/squadBackupRestore';
import { clearPlayerFromAssignments } from '@/store/squadRosterActions';

export type TeamActionContext = {
  beginEdit: () => void;
  setData: (update: SquadData | ((previous: SquadData) => SquadData)) => void;
  updateSquad: (update: (previous: SquadData) => SquadData) => void;
  saveActiveTeamSnapshot: (next: SquadData, previous?: SquadData) => SquadData;
  snapshotOf: (source: SquadSnapshot) => SquadSnapshot;
  data: SquadData;
};

export function createTeamActions({
  beginEdit,
  setData,
  updateSquad,
  saveActiveTeamSnapshot,
  snapshotOf,
  data,
}: TeamActionContext) {
  const saveSeasonRoster = (
    input: SeasonRosterInput,
    empty = false,
    rosterId?: string,
  ): string | null => {
    const clubName = input.clubName.trim();
    const teamName = input.teamName.trim();
    const seasonName = seasonNameForStartDate(input.startDate) ?? '';
    const teamAbbreviation = input.teamAbbreviation.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const rosterLabel = input.rosterLabel.trim() || `${teamName} · ${seasonName}`;
    if (!clubName || !teamName) {
      return 'Enter a club and team name.';
    }
    if (clubName.length > 48 || teamName.length > 48 || rosterLabel.length > 48) {
      return 'Club, team, and roster labels must be 48 characters or fewer.';
    }
    if (!isValidDateValue(input.startDate) || !isValidDateValue(input.endDate) || input.startDate > input.endDate) {
      return 'Enter a valid start and end date, with the start date on or before the end date.';
    }
    if (empty && !rosterId && !data.activeTeamId && data.players.length) {
      return 'Save the current roster first, or clear it before creating an empty season roster.';
    }
    const editingRoster = rosterId ? data.savedTeams.find((roster) => roster.id === rosterId) : null;
    if (rosterId && !editingRoster) return 'Could not find that season roster.';

    const clubByName = data.clubs.find((club) => club.name.toLowerCase() === clubName.toLowerCase());
    const clubId = clubByName?.id ?? makeOrganizationId('club');
    const teamByName = data.teams.find(
      (team) => team.clubId === clubId && team.name.toLowerCase() === teamName.toLowerCase(),
    );
    const teamId = teamByName?.id ?? makeOrganizationId('team');
    const teamCodeToSave = rosterId ? teamAbbreviation : teamByName?.abbreviation ?? teamAbbreviation;
    if (teamCodeToSave.length < 3 || teamCodeToSave.length > 4) {
      return 'Enter a team code with 3 or 4 letters or numbers.';
    }
    const editingSeason = editingRoster
      ? data.seasons.find((season) => season.id === editingRoster.seasonId)
      : null;
    if (!editingSeason && rosterId) {
      return 'Could not find the season for that roster.';
    }
    const seasonByDates = data.seasons.find(
      (season) => season.startDate === input.startDate && season.endDate === input.endDate,
    );
    const editingSeasonIsShared = !!editingSeason && data.savedTeams.some(
      (roster) => roster.id !== rosterId && roster.seasonId === editingSeason.id,
    );
    const seasonId = seasonByDates?.id
      ?? (editingSeason && !editingSeasonIsShared ? editingSeason.id : makeOrganizationId('season'));
    const duplicate = data.savedTeams.find(
      (roster) => roster.id !== rosterId && roster.teamId === teamId && roster.seasonId === seasonId,
    );
    if (duplicate) return 'That team already has a roster for this season.';

    const id = rosterId ?? `roster_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    const updatedAt = new Date().toISOString();
    beginEdit();
    setData((previous) => {
      const currentClub = previous.clubs.find((club) => club.id === clubId);
      const club: ClubRecord = {
        id: clubId,
        name: clubName,
        abbreviation: input.clubAbbreviation.trim().slice(0, 12),
        affiliation: (input.clubAffiliation ?? currentClub?.affiliation ?? '').trim().slice(0, 80),
        contactName: (input.clubContactName ?? currentClub?.contactName ?? '').trim().slice(0, 60),
        contactPhone: normalizeUsPhoneNumber(input.clubContactPhone ?? currentClub?.contactPhone ?? ''),
        contactEmail: normalizeClubContactEmail(input.clubContactEmail ?? currentClub?.contactEmail ?? ''),
      };
      const clubs = currentClub
        ? previous.clubs.map((item) => item.id === clubId ? club : item)
        : [...previous.clubs, club];

      const currentTeam = previous.teams.find((team) => team.id === teamId);
      const team: TeamRecord = {
        id: teamId,
        clubId,
        name: teamName,
        abbreviation: normalizeTeamAbbreviation(teamCodeToSave, teamName),
        includeRatings: currentTeam?.includeRatings ?? true,
        preferOppositeFootForBacks: currentTeam?.preferOppositeFootForBacks ?? false,
        footFitPreferences: currentTeam?.footFitPreferences ?? DEFAULT_FOOT_FIT_PREFERENCES,
        homeVenueAddress: currentTeam?.homeVenueAddress ?? '',
        homeVenueMapsUrl: currentTeam?.homeVenueMapsUrl ?? '',
        coachName: (input.teamCoachName ?? currentTeam?.coachName ?? '').trim().slice(0, 60),
        coachPhone: normalizeUsPhoneNumber(input.teamCoachPhone ?? currentTeam?.coachPhone ?? ''),
        coachEmail: normalizeClubContactEmail(input.teamCoachEmail ?? currentTeam?.coachEmail ?? ''),
        halfLengthMinutes: currentTeam?.halfLengthMinutes ?? null,
        warmupPlan: normalizeTeamWarmupPlan(currentTeam?.warmupPlan),
      };
      const teams = currentTeam
        ? previous.teams.map((item) => item.id === teamId ? team : item)
        : [...previous.teams, team];

      const currentSeason = previous.seasons.find((season) => season.id === seasonId);
      const season: SeasonRecord = {
        id: seasonId,
        name: seasonName,
        startDate: input.startDate,
        endDate: input.endDate,
      };
      const seasons = currentSeason
        ? previous.seasons.map((item) => item.id === seasonId ? season : item)
        : [...previous.seasons, season];

      const currentRoster = previous.savedTeams.find((roster) => roster.id === id);
      const roster: SavedTeam = currentRoster
        ? {
            ...currentRoster,
            name: rosterLabel,
            clubId,
            teamId,
            seasonId,
            updatedAt,
          }
        : {
            ...(empty
              ? {
                  players: [], formationId: '4-3-3', tactics: { ...DEFAULT_TACTICS }, assignments: {}, keeperAtTop: false,
                  phases: { ...DEFAULT_PHASES }, kit: { ...DEFAULT_KIT },
                  ageGroup: previous.ageGroup, modelProfile: previous.modelProfile,
                  savedLineups: [], activeLineupId: null, matches: [], practiceSessions: [], nextGameNumber: 1, activeMatchId: null,
                }
              : { ...snapshotOf(previous), matches: [], practiceSessions: [], nextGameNumber: 1, activeMatchId: null }),
            id,
            name: rosterLabel,
            clubId,
            teamId,
            seasonId,
            updatedAt,
          };
      const savedTeams = currentRoster
        ? previous.savedTeams.map((item) => item.id === id ? roster : item)
        : [...previous.savedTeams, roster];
      if (currentRoster) {
        const updated = {
          ...previous,
          clubs,
          teams,
          seasons,
          savedTeams,
        };
        return saveActiveTeamSnapshot({
          ...updated,
          ...(previous.activeTeamId === id ? snapshotOf(roster) : {}),
        }, previous);
      }
      return {
        ...previous,
        ...snapshotOf(roster),
        clubs,
        teams,
        seasons,
        savedTeams,
        activeTeamId: id,
      };
    });
    return null;
  };
  const updateClubTeamIdentity = (
    clubId: string,
    teamId: string,
    input: Pick<SeasonRosterInput, 'clubName' | 'clubAbbreviation' | 'teamName' | 'teamAbbreviation'>
      & Partial<Pick<SeasonRosterInput,
        'clubAffiliation' | 'clubContactName' | 'clubContactPhone' | 'clubContactEmail'
        | 'teamCoachName' | 'teamCoachPhone' | 'teamCoachEmail'>>,
  ): string | null => {
    const clubName = input.clubName.trim();
    const teamName = input.teamName.trim();
    const clubAbbreviation = input.clubAbbreviation.trim().slice(0, 12);
    const teamAbbreviation = normalizeTeamAbbreviation(input.teamAbbreviation, teamName);
    const currentClub = data.clubs.find((club) => club.id === clubId);
    const currentTeam = data.teams.find((team) => team.id === teamId && team.clubId === clubId);
    if (!currentClub || !currentTeam) return 'Could not find this club and team.';
    if (!clubName || !teamName) return 'Enter a club and team name.';
    if (clubName.length > 48 || teamName.length > 48) {
      return 'Club and team names must be 48 characters or fewer.';
    }
    if (data.clubs.some((club) => club.id !== clubId && club.name.toLocaleLowerCase() === clubName.toLocaleLowerCase())) {
      return 'A club with that name already exists.';
    }
    if (data.teams.some((team) =>
      team.id !== teamId &&
      team.clubId === clubId &&
      team.name.toLocaleLowerCase() === teamName.toLocaleLowerCase())) {
      return 'A team with that name already exists in this club.';
    }
    if (teamAbbreviation.length < 3 || teamAbbreviation.length > 4) {
      return 'Enter a team code with 3 or 4 letters or numbers.';
    }
    beginEdit();
    setData((previous) => ({
      ...previous,
      clubs: previous.clubs.map((club) => club.id === clubId
        ? {
            ...club,
            name: clubName,
            abbreviation: clubAbbreviation,
            affiliation: (input.clubAffiliation ?? club.affiliation ?? '').trim().slice(0, 80),
            contactName: (input.clubContactName ?? club.contactName ?? '').trim().slice(0, 60),
            contactPhone: normalizeUsPhoneNumber(input.clubContactPhone ?? club.contactPhone ?? ''),
            contactEmail: normalizeClubContactEmail(input.clubContactEmail ?? club.contactEmail ?? ''),
          }
        : club),
      teams: previous.teams.map((team) => team.id === teamId
        ? {
            ...team,
            name: teamName,
            abbreviation: teamAbbreviation,
            coachName: (input.teamCoachName ?? team.coachName ?? '').trim().slice(0, 60),
            coachPhone: normalizeUsPhoneNumber(input.teamCoachPhone ?? team.coachPhone ?? ''),
            coachEmail: normalizeClubContactEmail(input.teamCoachEmail ?? team.coachEmail ?? ''),
          }
        : team),
    }));
    return null;
  };
  const loadTeam = (teamId: string) => {
    const team = data.savedTeams.find((candidate) => candidate.id === teamId);
    if (!team) return;
    beginEdit();
    setData((previous) => {
      const latestTeam = previous.savedTeams.find((candidate) => candidate.id === teamId);
      if (!latestTeam) return previous;
      return {
        ...previous,
        ...snapshotOf(latestTeam),
        activeTeamId: teamId,
      };
    });
  };
  const deleteTeam = (teamId: string) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      savedTeams: previous.savedTeams.filter((team) => team.id !== teamId),
      activeTeamId: previous.activeTeamId === teamId ? null : previous.activeTeamId,
    }));
  };
  const importMatches = (
    incomingMatches: GameDayMatch[],
    incomingNextGameNumber?: number,
    incomingOpponents: OpponentRecord[] = [],
    incomingCustomFormations: Formation[] = [],
    targetRosterId?: string,
  ) => {
    const destinationRosterId = targetRosterId ?? data.activeTeamId;
    const destinationRoster = data.savedTeams.find((team) => team.id === destinationRosterId);
    if (!destinationRoster) {
      return { added: 0, skipped: 0, error: 'Choose an existing saved season roster before importing match data.' };
    }
    const mergedCustomFormations = mergeCustomFormationRecords(
      getCustomFormations(),
      normalizeCustomFormations(incomingCustomFormations),
    );
    const normalized = (() => {
      const previousCustomFormations = getCustomFormations();
      try {
        registerCustomFormations(mergedCustomFormations);
        return normalizeGameDayMatches(incomingMatches);
      } finally {
        registerCustomFormations(previousCustomFormations);
      }
    })();
    if (!normalized.length) {
      return { added: 0, skipped: incomingMatches.length, error: 'The file did not contain any valid matches.' };
    }
    const incomingOpponentRecords = normalizeOpponents(incomingOpponents);
    const destinationMatches = data.activeTeamId === destinationRosterId
      ? data.matches
      : destinationRoster.matches;
    const mergedOpponentData = mergeOpponentDirectory(data.opponents, incomingOpponentRecords);
    const existingIds = new Set(destinationMatches.map((match) => match.id));
    const additions = normalized.filter((match) => !existingIds.has(match.id));
    const skipped = incomingMatches.length - additions.length;
    if (
      additions.length ||
      JSON.stringify(mergedOpponentData.opponents) !== JSON.stringify(data.opponents) ||
      JSON.stringify(mergedCustomFormations) !== JSON.stringify(data.customFormations)
    ) {
      registerCustomFormations(mergedCustomFormations);
      const mergeIntoRoster = (
        existingMatches: GameDayMatch[],
        rosterNextGameNumber: number,
        rosterActiveMatchId: string | null,
        opponentIdMap: Map<string, string>,
      ) => {
        const latestIds = new Set(existingMatches.map((match) => match.id));
        const usedNumbers = new Set(existingMatches.map((match) => match.gameNumber));
        let nextNumber = Math.max(
          getNextGameNumber(existingMatches, rosterNextGameNumber),
          typeof incomingNextGameNumber === 'number' &&
          Number.isSafeInteger(incomingNextGameNumber) &&
          incomingNextGameNumber > 0
            ? incomingNextGameNumber
            : 1,
        );
        const newMatches = additions
          .filter((match) => !latestIds.has(match.id))
          .map((match) => {
            let gameNumber = match.gameNumber;
            if (usedNumbers.has(gameNumber)) {
              while (usedNumbers.has(nextNumber)) nextNumber += 1;
              gameNumber = nextNumber;
            }
            usedNumbers.add(gameNumber);
            nextNumber = Math.max(nextNumber, gameNumber + 1);
            return {
              ...match,
              gameNumber,
              opponentId: match.opponentId ? opponentIdMap.get(match.opponentId) ?? match.opponentId : null,
            };
          });
        const matches = [...newMatches, ...existingMatches];
        return {
          matches,
          nextGameNumber: getNextGameNumber(matches, nextNumber),
          activeMatchId: rosterActiveMatchId ?? newMatches[0]?.id ?? null,
        };
      };

      if (data.activeTeamId === destinationRosterId) {
        updateSquad((previous) => {
          const opponents = mergeOpponentDirectory(previous.opponents, incomingOpponentRecords);
          const merged = mergeIntoRoster(
            previous.matches,
            previous.nextGameNumber,
            previous.activeMatchId,
            opponents.idMap,
          );
          return {
            ...previous,
            customFormations: mergedCustomFormations,
            matches: merged.matches,
            opponents: opponents.opponents,
            nextGameNumber: merged.nextGameNumber,
            activeMatchId: merged.activeMatchId,
          };
        });
      } else {
        beginEdit();
        setData((previous) => {
          const roster = previous.savedTeams.find((team) => team.id === destinationRosterId);
          if (!roster) return previous;
          const opponents = mergeOpponentDirectory(previous.opponents, incomingOpponentRecords);
          const merged = mergeIntoRoster(
            roster.matches,
            roster.nextGameNumber,
            roster.activeMatchId,
            opponents.idMap,
          );
          return {
            ...previous,
            customFormations: mergedCustomFormations,
            opponents: opponents.opponents,
            savedTeams: previous.savedTeams.map((team) =>
              team.id === destinationRosterId
                ? {
                    ...team,
                    matches: merged.matches,
                    nextGameNumber: merged.nextGameNumber,
                    activeMatchId: merged.activeMatchId,
                    updatedAt: new Date().toISOString(),
                  }
                : team,
            ),
          };
        });
      }
    }
    return { added: additions.length, skipped };
  };
  const importSeasonArchive = (archive: unknown, replaceExisting = false) => {
    const sourceData = replaceExisting ? INITIAL_DATA : data;
    if (!archive || typeof archive !== 'object' || Array.isArray(archive)) {
      return { added: 0, skipped: 0, practicesAdded: 0, error: 'The season file is not valid.' };
    }
    const record = archive as Record<string, unknown>;
    if (
      record.format !== 'pitch-control-seasons' ||
      record.version !== 1 ||
      !Array.isArray(record.rosters) ||
      record.rosters.length === 0
    ) {
      return { added: 0, skipped: 0, practicesAdded: 0, error: 'This is not a supported season archive.' };
    }
    const mergedCustomFormations = mergeCustomFormationRecords(
      replaceExisting ? [] : getCustomFormations(),
      normalizeCustomFormations(record.customFormations),
    );
    const normalizedRosters = (() => {
      const previousCustomFormations = getCustomFormations();
      try {
        registerCustomFormations(mergedCustomFormations);
        return record.rosters
          .map((roster) => normalizeSavedTeam(roster))
          .filter((roster): roster is SavedTeam => roster !== null);
      } finally {
        registerCustomFormations(previousCustomFormations);
      }
    })();
    if (!normalizedRosters.length || normalizedRosters.length !== record.rosters.length) {
      return { added: 0, skipped: 0, practicesAdded: 0, error: 'Some season rosters in this file are incomplete or invalid.' };
    }
    const rosterIds = new Set<string>();
    if (normalizedRosters.some((roster) => {
      if (rosterIds.has(roster.id)) return true;
      rosterIds.add(roster.id);
      return false;
    })) {
      return { added: 0, skipped: 0, practicesAdded: 0, error: 'This season file contains duplicate roster IDs.' };
    }

    const importedClubs = Array.isArray(record.clubs) ? record.clubs : [];
    const importedTeams = Array.isArray(record.teams) ? record.teams : [];
    const importedSeasons = Array.isArray(record.seasons) ? record.seasons : [];
    const incomingOpponents = normalizeOpponents(record.opponents);
    const mergedOpponentData = mergeOpponentDirectory(sourceData.opponents, incomingOpponents);
    const opponentIdMap = mergedOpponentData.idMap;
    const linkedRosters = normalizedRosters.map((roster) => ({
      ...roster,
      matches: roster.matches.map((match) => ({
        ...match,
        opponentId: match.opponentId
          ? opponentIdMap.get(match.opponentId) ?? match.opponentId
          : null,
      })),
    }));
    const idsOf = (items: unknown[]) => {
      const ids = new Set<string>();
      for (const item of items) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
        const id = (item as Record<string, unknown>).id;
        if (typeof id !== 'string' || !id || ids.has(id)) return null;
        ids.add(id);
      }
      return ids;
    };
    const clubIds = idsOf(importedClubs);
    const teamIds = idsOf(importedTeams);
    const seasonIds = idsOf(importedSeasons);
    if (!clubIds || !teamIds || !seasonIds) {
      return { added: 0, skipped: 0, practicesAdded: 0, error: 'The season archive contains incomplete or duplicate organization records.' };
    }
    const teamRecords = new Map(
      importedTeams.map((team) => [(team as Record<string, unknown>).id as string, team as Record<string, unknown>]),
    );
    const invalidSeason = importedSeasons.some((season) => {
      const item = season as Record<string, unknown>;
      return (
        typeof item.name !== 'string' ||
        typeof item.startDate !== 'string' ||
        !isValidDateValue(item.startDate) ||
        typeof item.endDate !== 'string' ||
        !isValidDateValue(item.endDate) ||
        String(item.startDate) > String(item.endDate)
      );
    });
    const invalidRosterLink = normalizedRosters.some((roster) => {
      const team = teamRecords.get(roster.teamId);
      return (
        !clubIds.has(roster.clubId) ||
        !teamIds.has(roster.teamId) ||
        !seasonIds.has(roster.seasonId) ||
        !team ||
        team.clubId !== roster.clubId
      );
    });
    if (invalidSeason || invalidRosterLink) {
      return { added: 0, skipped: 0, practicesAdded: 0, error: 'Some season rosters are not linked to valid clubs, teams, and date ranges.' };
    }
    const hasConflict = (
      existing: { id: string }[],
      incoming: unknown[],
      fields: string[],
    ) => incoming.some((candidate) => {
      if (!candidate || typeof candidate !== 'object') return true;
      const next = candidate as Record<string, unknown>;
      if (typeof next.id !== 'string') return true;
      const previous = existing.find((item) => item.id === next.id) as unknown as Record<string, unknown> | undefined;
      return !!previous && fields.some((field) => previous[field] !== next[field]);
    });
    if (
      hasConflict(sourceData.clubs, importedClubs, ['name', 'abbreviation']) ||
      hasConflict(sourceData.teams, importedTeams, ['clubId', 'name', 'abbreviation']) ||
      hasConflict(sourceData.seasons, importedSeasons, ['name', 'startDate', 'endDate'])
    ) {
      return {
        added: 0,
        skipped: 0,
        practicesAdded: 0,
        error: 'This archive has conflicting club, team, or season IDs. No data was changed.',
      };
    }
    const additions = linkedRosters.filter(
      (roster) => !sourceData.savedTeams.some((existing) => existing.id === roster.id),
    );
    const skipped = normalizedRosters.length - additions.length;
    const existingRosters = linkedRosters.filter((roster) =>
      sourceData.savedTeams.some((existing) => existing.id === roster.id),
    );
    const practicesAddedToExisting = existingRosters.reduce((total, incoming) => {
      const existing = sourceData.savedTeams.find((team) => team.id === incoming.id);
      const existingSessions = sourceData.activeTeamId === incoming.id
        ? sourceData.practiceSessions
        : existing?.practiceSessions ?? [];
      return total + mergePracticeSessionRecords(existingSessions, incoming.practiceSessions).added;
    }, 0);
    const practicesAddedToNew = additions.reduce(
      (total, roster) => total + roster.practiceSessions.length,
      0,
    );
    const practicesAdded = practicesAddedToExisting + practicesAddedToNew;
    if (
      !additions.length &&
      practicesAdded === 0 &&
      JSON.stringify(mergedCustomFormations) === JSON.stringify(sourceData.customFormations) &&
      JSON.stringify(mergedOpponentData.opponents) === JSON.stringify(sourceData.opponents)
    ) return { added: 0, skipped, practicesAdded };

    beginEdit();
    registerCustomFormations(mergedCustomFormations);
    const importedRostersById = new Map(
      linkedRosters.map((roster): [string, SavedTeam] => [roster.id, roster]),
    );
    setData((previous) => {
      const base = replaceExisting ? INITIAL_DATA : previous;
      const savedTeams = [...base.savedTeams, ...additions].map((team) => {
        const incoming = importedRostersById.get(team.id);
        if (!incoming || additions.some((addition) => addition.id === team.id)) return team;
        const existingSessions = base.activeTeamId === team.id
          ? base.practiceSessions
          : team.practiceSessions;
        return {
          ...team,
          practiceSessions: mergePracticeSessionRecords(
            existingSessions,
            incoming.practiceSessions,
          ).sessions,
          updatedAt: new Date().toISOString(),
        };
      });
      const activeIncoming = base.activeTeamId
        ? importedRostersById.get(base.activeTeamId)
        : undefined;
      const practiceSessions = activeIncoming
        ? mergePracticeSessionRecords(
            base.practiceSessions,
            activeIncoming.practiceSessions,
          ).sessions
        : base.practiceSessions;
      const uniqueById = <T extends { id: string }>(existing: T[], incoming: unknown[]) => {
        const values = [...existing];
        const ids = new Set(existing.map((item) => item.id));
        for (const value of incoming) {
          if (!value || typeof value !== 'object') continue;
          const item = value as T;
          if (typeof item.id === 'string' && !ids.has(item.id)) {
            values.push(item);
            ids.add(item.id);
          }
        }
        return values;
      };
      const organization = normalizeOrganizationData(
        {
          clubs: uniqueById(base.clubs, importedClubs),
          teams: uniqueById(base.teams, importedTeams),
          seasons: uniqueById(base.seasons, importedSeasons),
        },
        savedTeams.map((roster) => ({
          id: roster.id,
          name: roster.name,
          clubId: roster.clubId,
          teamId: roster.teamId,
          seasonId: roster.seasonId,
        })),
      );
      const references = new Map(organization.rosterReferences.map((item) => [item.id, item]));
      const linkedRosters = savedTeams.map((roster) => {
        const reference = references.get(roster.id);
        return reference
          ? { ...roster, clubId: reference.clubId, teamId: reference.teamId, seasonId: reference.seasonId }
          : roster;
      });
      const featuredDemoRoster = replaceExisting
        ? linkedRosters.find((roster) => roster.id === 'pc-demo-roster-northstar-u12-blue-fall-2026')
        : undefined;
      return saveActiveTeamSnapshot({
        ...base,
        ...(featuredDemoRoster ? snapshotOf(featuredDemoRoster) : {}),
        practiceSessions: featuredDemoRoster?.practiceSessions ?? practiceSessions,
        activeTeamId: featuredDemoRoster?.id ?? base.activeTeamId,
        customFormations: mergedCustomFormations,
        savedTeams: linkedRosters,
        opponents: mergeOpponentDirectory(base.opponents, incomingOpponents).opponents,
        clubs: organization.clubs,
        teams: organization.teams,
        seasons: organization.seasons,
      }, previous);
    });
    if (replaceExisting && Platform.OS !== 'web') {
      Appearance.setColorScheme(INITIAL_DATA.darkMode ? 'dark' : 'light');
    }
    return { added: additions.length, skipped, practicesAdded };
  };
  const restoreBackup = (backup: unknown) => {
    const result = prepareBackupRestore(backup);
    if ('error' in result) return result.error;
    beginEdit();
    setData(result.data);
    if (Platform.OS !== 'web') {
      Appearance.setColorScheme(result.darkMode ? 'dark' : 'light');
    }
    return null;
  };
  const transferPlayer = (
    playerId: string,
    targetTeamId: string,
    mode: 'copy' | 'move',
  ): string | null => {
    const sourcePlayer = data.players.find((player) => player.id === playerId);
    const targetTeam = data.savedTeams.find((team) => team.id === targetTeamId);
    if (!sourcePlayer || !targetTeam) return 'Could not find the player or destination team.';
    if (data.activeTeamId === targetTeamId) return 'This is already the open team.';
    if (targetTeam.players.some((player) => player.id === playerId)) {
      return `${targetTeam.name} already has this player.`;
    }
    const jersey = sourcePlayer.jerseyNumber.trim();
    if (
      jersey &&
      targetTeam.players.some((player) => player.jerseyNumber.trim() === jersey)
    ) {
      return `${targetTeam.name} already uses jersey number ${jersey}.`;
    }
    beginEdit();
    setData((previous) => {
      const currentPlayer = previous.players.find((player) => player.id === playerId);
      const currentTarget = previous.savedTeams.find((team) => team.id === targetTeamId);
      if (
        !currentPlayer ||
        !currentTarget ||
        previous.activeTeamId === targetTeamId ||
        currentTarget.players.some((player) => player.id === playerId)
      ) {
        return previous;
      }
      const destinationSnapshot: SquadSnapshot = {
        ...snapshotOf(currentTarget),
        players: [...currentTarget.players, currentPlayer],
      };
      const sourceSnapshot: SquadSnapshot =
        mode === 'move'
          ? {
              ...snapshotOf(previous),
              players: previous.players.filter((player) => player.id !== playerId),
              assignments: clearPlayerFromAssignments(previous.assignments, playerId),
              savedLineups: pruneSavedLineups(
                previous.savedLineups, previous.players.filter((player) => player.id !== playerId),
              ),
            }
          : snapshotOf(previous);
      return {
        ...previous,
        ...(mode === 'move'
           ? sourceSnapshot
          : {}),
        savedTeams: previous.savedTeams.map((team) => {
          if (team.id === targetTeamId) {
            return {
              ...team,
              ...destinationSnapshot,
              updatedAt: new Date().toISOString(),
            };
          }
          if (team.id === previous.activeTeamId) {
            return {
              ...team,
              ...sourceSnapshot,
              updatedAt: new Date().toISOString(),
            };
          }
          return team;
        }),
      };
    });
    return null;
  };
  const linkPlayerIdentities = (keepIdentityId: string, mergeIdentityId: string) => {
    if (!keepIdentityId || !mergeIdentityId || keepIdentityId === mergeIdentityId) return;
    beginEdit();
    setData((previous) => {
      const link = (player: Player) =>
        player.identityId === mergeIdentityId
          ? { ...player, identityId: keepIdentityId }
          : player;
      return saveActiveTeamSnapshot({
        ...previous,
        players: previous.players.map(link),
        savedTeams: previous.savedTeams.map((roster) => ({
          ...roster,
          players: roster.players.map(link),
        })),
      }, previous);
    });
  };
  return {
    saveSeasonRoster,
    updateClubTeamIdentity,
    loadTeam,
    deleteTeam,
    importMatches,
    importSeasonArchive,
    restoreBackup,
    transferPlayer,
    linkPlayerIdentities,
  };
}
