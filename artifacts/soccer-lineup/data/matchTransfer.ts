import {
  isValidDateValue,
  normalizeOpponents,
  type OpponentRecord,
} from './organizations';
import { getNextGameNumber, normalizeGameDayMatches, type GameDayMatch } from './gameday';
import {
  getCustomFormations,
  normalizeCustomFormations,
  registerCustomFormations,
  type Formation,
  type Player,
} from './squad';
import {
  TRANSFER_FORMATS,
  TRANSFER_VERSION,
  parseEnvelope,
  type GamesTransferFile,
} from './transferFormat';

export function createGamesTransferFile(
  roster: GamesTransferFile['roster'],
  matches: GameDayMatch[],
  nextGameNumber?: number,
  opponents: OpponentRecord[] = [],
  customFormations: Formation[] = getCustomFormations(),
  organization?: GamesTransferFile['organization'],
): string {
  const normalizedMatches = normalizeGameDayMatches(matches);
  const usedOpponentIds = new Set(normalizedMatches.flatMap((match) => match.opponentId ? [match.opponentId] : []));
  return JSON.stringify({
    format: TRANSFER_FORMATS.games,
    version: TRANSFER_VERSION,
    exportedAt: new Date().toISOString(),
    ...(organization ? { organization } : {}),
    roster,
    matches: normalizedMatches,
    opponents: normalizeOpponents(opponents).filter((opponent) => usedOpponentIds.has(opponent.id)),
    customFormations: normalizeCustomFormations(customFormations),
    nextGameNumber: getNextGameNumber(normalizedMatches, nextGameNumber),
  }, null, 2);
}

export function parseGamesTransferFile(json: string): GamesTransferFile {
  const record = parseEnvelope(json, TRANSFER_FORMATS.games);
  if (!Array.isArray(record.matches)) {
    throw new Error('The match file is missing its match list.');
  }
  if (!record.matches.length) {
    throw new Error('This match file contains no matches.');
  }
  const rawMatches = record.matches as unknown[];
  if (rawMatches.length > 5000) {
    throw new Error('This match archive contains too many matches (maximum 5,000).');
  }
  const missingDetails = rawMatches.some((match) => {
    if (!match || typeof match !== 'object' || Array.isArray(match)) return true;
    const item = match as Record<string, unknown>;
    return (
      typeof item.id !== 'string' ||
      !item.id.trim() ||
      typeof item.date !== 'string' ||
      !isValidDateValue(item.date)
    );
  });
  if (missingDetails) {
    throw new Error('Every imported match needs an ID and a valid date so its events can be attached to a season.');
  }
  const customFormations = normalizeCustomFormations(record.customFormations);
  const matches = (() => {
    const previous = getCustomFormations();
    try {
      registerCustomFormations([...previous, ...customFormations]);
      return normalizeGameDayMatches(rawMatches);
    } finally {
      registerCustomFormations(previous);
    }
  })();
  const nextGameNumber = getNextGameNumber(matches, record.nextGameNumber);
  const lostEvents = rawMatches.some((match, index) => {
    const item = match as Record<string, unknown>;
    const normalized = matches[index];
    if (!normalized) return true;
    const preservedCollections: [string, unknown[]][] = [
      ['goals', normalized.goals],
      ['actions', normalized.actions],
      ['opponentEvents', normalized.opponentEvents],
      ['startingLineup', normalized.startingLineup],
      ['lineupPlans', normalized.lineupPlans ?? []],
      ['lineupChanges', normalized.lineupChanges ?? []],
      ['substitutions', normalized.substitutions],
      ['substitutionPlans', normalized.substitutionPlans ?? []],
      ['lineupEditPlans', normalized.lineupEditPlans ?? []],
      ['absentPlayerIds', normalized.absentPlayerIds],
      ['captainPlayerIds', normalized.captainPlayerIds],
    ];
    return preservedCollections.some(([key, normalizedItems]) => {
      const rawItems = Array.isArray(item[key]) ? item[key] as unknown[] : [];
      return rawItems.length !== normalizedItems.length;
    });
  });
  if (matches.length !== rawMatches.length || lostEvents) {
    throw new Error('The file contains duplicate or invalid match data. No matches were imported.');
  }
  const roster = record.roster && typeof record.roster === 'object'
    ? record.roster as GamesTransferFile['roster']
    : { id: null, name: 'Imported games', season: '', players: [] };
  const rosterPlayers = Array.isArray(roster.players)
    ? roster.players
        .filter((player) =>
          player && typeof player.id === 'string' && typeof player.identityId === 'string',
        )
        .map((player) => ({
          id: player.id,
          identityId: player.identityId,
          firstName: typeof player.firstName === 'string' ? player.firstName : '',
          lastName: typeof player.lastName === 'string' ? player.lastName : '',
          nickname: typeof player.nickname === 'string' ? player.nickname : '',
          jerseyNumber: typeof player.jerseyNumber === 'string' ? player.jerseyNumber : '',
        }))
    : [];
  let organization: GamesTransferFile['organization'];
  if (record.organization !== undefined) {
    const rawOrganization = record.organization as Record<string, unknown> | null;
    const rawClub = rawOrganization?.club as Record<string, unknown> | null;
    const rawTeam = rawOrganization?.team as Record<string, unknown> | null;
    const rawSeason = rawOrganization?.season as Record<string, unknown> | null;
    const clubId = typeof rawClub?.id === 'string' ? rawClub.id.trim() : '';
    const teamId = typeof rawTeam?.id === 'string' ? rawTeam.id.trim() : '';
    const seasonId = typeof rawSeason?.id === 'string' ? rawSeason.id.trim() : '';
    const clubName = typeof rawClub?.name === 'string' ? rawClub.name.trim() : '';
    const teamName = typeof rawTeam?.name === 'string' ? rawTeam.name.trim() : '';
    const seasonName = typeof rawSeason?.name === 'string' ? rawSeason.name.trim() : '';
    const startDate = typeof rawSeason?.startDate === 'string' ? rawSeason.startDate : '';
    const endDate = typeof rawSeason?.endDate === 'string' ? rawSeason.endDate : '';
    if (
      !rawOrganization ||
      !rawClub ||
      !rawTeam ||
      !rawSeason ||
      !clubId ||
      !teamId ||
      !seasonId ||
      !clubName ||
      !teamName ||
      !seasonName ||
      rawTeam.clubId !== clubId ||
      !isValidDateValue(startDate) ||
      !isValidDateValue(endDate) ||
      startDate > endDate
    ) {
      throw new Error('The match file contains incomplete club, team, or season details.');
    }
    organization = {
      club: {
        id: clubId,
        name: clubName,
        abbreviation: typeof rawClub.abbreviation === 'string' ? rawClub.abbreviation : '',
      },
      team: {
        id: teamId,
        name: teamName,
        abbreviation: typeof rawTeam.abbreviation === 'string' ? rawTeam.abbreviation : '',
        clubId,
      },
      season: { id: seasonId, name: seasonName, startDate, endDate },
    };
  }
  return {
    format: TRANSFER_FORMATS.games,
    version: TRANSFER_VERSION,
    exportedAt: typeof record.exportedAt === 'string' ? record.exportedAt : '',
    ...(organization ? { organization } : {}),
    roster: { ...roster, players: rosterPlayers },
    matches,
    opponents: normalizeOpponents(record.opponents),
    customFormations,
    nextGameNumber,
  };
}

export function mapImportedMatchPlayers(
  matches: GameDayMatch[],
  sourcePlayers: Pick<Player, 'id' | 'identityId'>[],
  targetPlayers: Pick<Player, 'id' | 'identityId'>[],
): { matches: GameDayMatch[]; unmatchedPlayerIds: string[] } {
  const targetByIdentity = new Map<string, string>();
  const targetIds = new Set(targetPlayers.map((player) => player.id));
  for (const player of targetPlayers) {
    if (player.identityId && !targetByIdentity.has(player.identityId)) {
      targetByIdentity.set(player.identityId, player.id);
    }
  }
  const sourceToTarget = new Map<string, string>();
  for (const player of sourcePlayers) {
    const targetId = targetIds.has(player.id)
      ? player.id
      : player.identityId
        ? targetByIdentity.get(player.identityId)
        : undefined;
    if (targetId) sourceToTarget.set(player.id, targetId);
  }
  const referencedIds = new Set<string>();
  for (const match of matches) {
    for (const id of match.absentPlayerIds ?? []) {
      if (id) referencedIds.add(id);
    }
    for (const id of match.captainPlayerIds ?? []) {
      if (id) referencedIds.add(id);
    }
    for (const player of match.startingLineup ?? []) {
      if (player.playerId) referencedIds.add(player.playerId);
    }
    for (const plan of match.lineupPlans ?? []) {
      for (const player of plan.players) {
        if (player.playerId) referencedIds.add(player.playerId);
      }
    }
    for (const change of match.lineupChanges ?? []) {
      for (const player of change.players) {
        if (player.playerId) referencedIds.add(player.playerId);
      }
    }
    for (const plan of match.substitutionPlans ?? []) {
      if (plan.playerOffId) referencedIds.add(plan.playerOffId);
      if (plan.playerOnId) referencedIds.add(plan.playerOnId);
    }
    for (const substitution of match.substitutions ?? []) {
      if (substitution.playerOffId) referencedIds.add(substitution.playerOffId);
      if (substitution.playerOnId) referencedIds.add(substitution.playerOnId);
    }
    for (const goal of match.goals) {
      if (goal.scorerPlayerId) referencedIds.add(goal.scorerPlayerId);
      if (goal.assisterPlayerId) referencedIds.add(goal.assisterPlayerId);
    }
    for (const event of match.opponentEvents ?? []) {
      if (event.goalkeeperPlayerId) referencedIds.add(event.goalkeeperPlayerId);
    }
    for (const action of match.actions) {
      if (action.goalkeeperPlayerId) referencedIds.add(action.goalkeeperPlayerId);
      if (action.type === 'good-pass') {
        if (action.fromPlayerId) referencedIds.add(action.fromPlayerId);
        if (action.toPlayerId) referencedIds.add(action.toPlayerId);
      } else if (action.playerId) {
        referencedIds.add(action.playerId);
      }
    }
  }
  const unmatchedPlayerIds = [...referencedIds].filter(
    (id) => !targetIds.has(id) && !sourceToTarget.has(id),
  );
  const mapId = (id: string | null) => (id ? sourceToTarget.get(id) ?? id : null);
  const mapLineupSnapshot = <T extends { players: { playerId: string }[] }>(snapshot: T): T => ({
    ...snapshot,
    players: snapshot.players.map((player) => ({
      ...player,
      playerId: mapId(player.playerId) ?? player.playerId,
    })),
  });
  return {
    unmatchedPlayerIds,
    matches: matches.map((match) => ({
      ...match,
      absentPlayerIds: (match.absentPlayerIds ?? []).map((id) => mapId(id) ?? id),
      captainPlayerIds: (match.captainPlayerIds ?? []).map((id) => mapId(id) ?? id),
      startingLineup: (match.startingLineup ?? []).map((player) => ({
        ...player,
        playerId: mapId(player.playerId) ?? player.playerId,
      })),
      ...(match.lineupPlans
        ? { lineupPlans: match.lineupPlans.map(mapLineupSnapshot) }
        : {}),
      ...(match.lineupChanges
        ? { lineupChanges: match.lineupChanges.map(mapLineupSnapshot) }
        : {}),
      substitutions: (match.substitutions ?? []).map((substitution) => ({
        ...substitution,
        playerOffId: mapId(substitution.playerOffId) ?? substitution.playerOffId,
        playerOnId: mapId(substitution.playerOnId) ?? substitution.playerOnId,
      })),
      substitutionPlans: (match.substitutionPlans ?? []).map((plan) => ({
        ...plan,
        playerOffId: mapId(plan.playerOffId) ?? plan.playerOffId,
        playerOnId: mapId(plan.playerOnId) ?? plan.playerOnId,
      })),
      lineupEditPlans: (match.lineupEditPlans ?? []).map((batch) => ({
        ...batch,
        edits: batch.edits.map((edit) => edit.kind === 'substitution'
          ? {
              ...edit,
              playerOffId: mapId(edit.playerOffId) ?? edit.playerOffId,
              playerOnId: mapId(edit.playerOnId) ?? edit.playerOnId,
            }
          : {
              ...edit,
              playerAId: mapId(edit.playerAId) ?? edit.playerAId,
              playerBId: mapId(edit.playerBId) ?? edit.playerBId,
            }),
      })),
      goals: match.goals.map((goal) => ({
        ...goal,
        scorerPlayerId: mapId(goal.scorerPlayerId),
        assisterPlayerId: mapId(goal.assisterPlayerId),
      })),
      actions: match.actions.map((action) => ({
        ...action,
        ...(action.goalkeeperPlayerId !== undefined
          ? { goalkeeperPlayerId: mapId(action.goalkeeperPlayerId) }
          : {}),
        ...(action.type === 'good-pass'
          ? {
              fromPlayerId: mapId(action.fromPlayerId),
              toPlayerId: mapId(action.toPlayerId),
            }
          : { playerId: mapId(action.playerId) }),
      })),
      opponentEvents: match.opponentEvents.map((event) => ({
        ...event,
        ...(event.turnoverLostPlayerId !== undefined
          ? { turnoverLostPlayerId: mapId(event.turnoverLostPlayerId) }
          : {}),
        ...(event.goalkeeperPlayerId !== undefined
          ? { goalkeeperPlayerId: mapId(event.goalkeeperPlayerId) }
          : {}),
      })),
    })),
  };
}
