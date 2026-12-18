import { FORMATIONS, type Player } from '@/data/squad';
import { createMatchEventId, createGameDayMatch, getMatchElapsedSeconds, getMatchOnField, getMatchStartingLineup, getNextGameNumber, isMatchClockPeriod, isMatchInProgress, normalizeMatchCaptainIds, normalizeActiveMatchId, pauseMatchClock as pauseGameClock, resumeMatchClock as resumeGameClock, startMatchClock, transitionMatchStatus, type GameDayMatch, type MatchAction, type NewMatchAction, type GoalType, type AssistType, type ClockPauseReason, type MatchGoal, type MatchStatus, type MatchStarter, type MatchSubstitution, type PlannedMatchSubstitution, type PlannedMatchLineupEdit, type OpponentMatchEvent } from '@/data/gameday';
import { getMatchLineupHistory, snapshotSavedLineup, validateMatchLineup, type MatchLineupChange, type MatchLineupEdit, type MatchLineupPlan } from '@/data/matchLineups';
import { normalizeTeamAbbreviation } from '@/data/organizations';
import type { SquadData } from '@/store/squadContextModel';

type MatchActionContext = {
  data: SquadData;
  updateSquad: (update: (previous: SquadData) => SquadData) => void;
};

export function createMatchActions({ data, updateSquad }: MatchActionContext) {
  const createMatch = (): string => {
    const activeLineup = data.savedLineups.find((lineup) => lineup.id === data.activeLineupId)
      ?? data.savedLineups[0];
    const lineupToUse = activeLineup ?? {
      id: '@draft',
      name: 'Current lineup',
      formationId: data.formationId,
      assignments: data.assignments,
      createdAt: new Date().toISOString(),
    };
    const roster = data.savedTeams.find((team) => team.id === data.activeTeamId);
    const activeTeam = data.teams.find((team) => team.id === roster?.teamId);
    const match = createGameDayMatch(
      new Date(),
      lineupToUse.formationId,
      Object.fromEntries(
        Object.entries(lineupToUse.assignments).filter((entry): entry is [string, string] => typeof entry[1] === 'string'),
      ),
    );
    match.location = activeTeam?.homeVenueAddress ?? '';
    match.locationMapsUrl = activeTeam?.homeVenueMapsUrl ?? '';
    const lineupSnapshot = snapshotSavedLineup(lineupToUse, data.players);
    const startingPlan = lineupSnapshot && !validateMatchLineup(lineupSnapshot, match, data.players)
      ? {
          ...lineupSnapshot,
          id: `plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
          timing: 'start' as const,
          minute: 0,
          appliedAt: null,
        }
      : null;
    updateSquad((previous) => {
      const gameNumber = getNextGameNumber(previous.matches, previous.nextGameNumber);
      return {
        ...previous,
        matches: [{
          ...match,
          gameNumber,
          lineupPlans: startingPlan ? [startingPlan] : [],
        }, ...previous.matches],
        nextGameNumber: gameNumber + 1,
        activeMatchId: match.id,
      };
    });
    return match.id;
  };
  const selectMatch = (matchId: string) =>
    updateSquad((previous) => previous.matches.some((match) => match.id === matchId)
      ? { ...previous, activeMatchId: matchId }
      : previous);
  const updateMatch = (
    matchId: string,
    patch: Partial<Pick<GameDayMatch, 'opponentId' | 'opponentName' | 'opponentAbbreviation' | 'date' | 'time' | 'location' | 'locationMapsUrl' | 'opponentFormationId' | 'teamSide' | 'kitChoice' | 'periodFormat' | 'opponentRoster' | 'absentPlayerIds' | 'captainPlayerIds' | 'lineupFormationId' | 'starterAssignments' | 'actions' | 'opponentEvents'>>,
  ) =>
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) => match.id === matchId
        ? {
            ...match,
            ...patch,
            opponentAbbreviation: patch.opponentAbbreviation !== undefined
              ? patch.opponentAbbreviation.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)
              : patch.opponentName !== undefined &&
                  (!match.opponentAbbreviation ||
                    match.opponentAbbreviation === normalizeTeamAbbreviation('', match.opponentName))
                ? normalizeTeamAbbreviation('', patch.opponentName)
                : match.opponentAbbreviation,
            periodFormat: match.status === 'scheduled' && patch.periodFormat
              ? patch.periodFormat
              : match.periodFormat,
            opponentRoster: patch.opponentRoster ? [...patch.opponentRoster] : match.opponentRoster,
            absentPlayerIds: patch.absentPlayerIds ? [...patch.absentPlayerIds] : match.absentPlayerIds,
            captainPlayerIds: patch.captainPlayerIds
              ? normalizeMatchCaptainIds(patch.captainPlayerIds)
              : match.captainPlayerIds,
            starterAssignments: patch.starterAssignments ? { ...patch.starterAssignments } : match.starterAssignments,
            actions: patch.actions ? patch.actions.map((action) => ({ ...action, saveStances: [...action.saveStances] })) : match.actions,
            opponentEvents: patch.opponentEvents ? patch.opponentEvents.map((event) => ({ ...event, saveStances: [...event.saveStances] })) : match.opponentEvents,
            lineupPlans: patch.starterAssignments
              ? (match.lineupPlans ?? []).filter((plan) => plan.timing !== 'start' || !!plan.appliedAt)
              : match.lineupPlans,
          }
        : match),
    }));
  const addMatchSubstitutionPlan = (
    matchId: string,
    playerOffId: string,
    playerOnId: string,
    minute: number,
  ): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    if (!match) return 'Could not find this match.';
    if (match.status === 'ended') return 'Substitutions cannot be planned for a finished match.';
    if (!Number.isInteger(minute) || minute < 0 || minute > 300) return 'Enter a match minute between 0 and 300.';
    if (!playerOffId || !playerOnId || playerOffId === playerOnId) return 'Choose two different players.';

    const absent = new Set(match.absentPlayerIds);
    const playerOff = data.players.find((player) => player.id === playerOffId);
    const playerOn = data.players.find((player) => player.id === playerOnId);
    if (!playerOff || !playerOn) return 'Choose players on this team roster.';
    if (absent.has(playerOffId) || absent.has(playerOnId)) return 'Unavailable players cannot be used in a substitution.';

    const startingPlan = match.lineupPlans?.find((plan) => plan.timing === 'start');
    const fieldPlayerIds = match.status === 'scheduled'
      ? startingPlan?.players.map((entry) => entry.playerId) ??
        (match.startingLineup.length
          ? match.startingLineup.map((entry) => entry.playerId)
          : Object.values(match.starterAssignments ?? {}).filter(Boolean))
      : getMatchOnField(match).map((entry) => entry.playerId);
    const onFieldIds = new Set(fieldPlayerIds);
    if (!onFieldIds.has(playerOffId)) return 'Choose a player who is in the starting lineup.';
    if (onFieldIds.has(playerOnId)) return 'Choose a player who is on the bench.';

    const playerName = (player: Player) =>
      player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player';
    const plan: PlannedMatchSubstitution = {
      id: `subplan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      playerOffId,
      playerOffName: playerName(playerOff),
      playerOnId,
      playerOnName: playerName(playerOn),
      minute,
      appliedAt: null,
    };
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? { ...item, substitutionPlans: [...(item.substitutionPlans ?? []), plan] }
        : item),
    }));
    return null;
  };
  const queueMatchSubstitutions = (
    matchId: string,
    changes: { playerOffId: string; playerOnId: string }[],
  ): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    if (!match) return 'Could not find this match.';
    if (!isMatchInProgress(match.status)) return 'Start the match before queueing a referee-call substitution.';
    if (!changes.length) return 'Choose at least one substitution.';

    const absent = new Set(match.absentPlayerIds);
    const onField = new Set(getMatchOnField(match).map((entry) => entry.playerId));
    const playerName = (player: Player) =>
      player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player';
    const queued: PlannedMatchSubstitution[] = [];

    for (const change of changes) {
      if (!change.playerOffId || !change.playerOnId || change.playerOffId === change.playerOnId) {
        return 'Choose two different players for each substitution.';
      }
      const playerOff = data.players.find((player) => player.id === change.playerOffId);
      const playerOn = data.players.find((player) => player.id === change.playerOnId);
      if (!playerOff || !playerOn) return 'Choose players on this team roster.';
      if (absent.has(change.playerOffId) || absent.has(change.playerOnId)) {
        return 'Unavailable players cannot be used in a substitution.';
      }
      if (!onField.has(change.playerOffId)) return `${playerName(playerOff)} is no longer on the field.`;
      if (onField.has(change.playerOnId)) return `${playerName(playerOn)} is already on the field.`;

      onField.delete(change.playerOffId);
      onField.add(change.playerOnId);
      queued.push({
        id: `subplan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
        playerOffId: change.playerOffId,
        playerOffName: playerName(playerOff),
        playerOnId: change.playerOnId,
        playerOnName: playerName(playerOn),
        minute: null,
        appliedAt: null,
      });
    }

    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? { ...item, substitutionPlans: [...(item.substitutionPlans ?? []), ...queued] }
        : item),
    }));
    return null;
  };
  const queueMatchLineupEditBatch = (matchId: string, edits: MatchLineupEdit[]): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    if (!match) return 'Could not find this match.';
    if (!isMatchInProgress(match.status)) return 'Start the match before queueing a referee-call lineup change.';
    if (!edits.length) return 'Add a substitution or position swap first.';

    const absent = new Set(match.absentPlayerIds);
    let currentLineup = getMatchOnField(match).map((entry) => ({ ...entry }));
    const playerName = (player: Player) =>
      player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player';
    const queuedEdits: PlannedMatchLineupEdit[] = [];

    for (const edit of edits) {
      if (edit.kind === 'substitution') {
        const playerOff = data.players.find((player) => player.id === edit.playerOffId);
        const playerOn = data.players.find((player) => player.id === edit.playerOnId);
        if (!playerOff || !playerOn) return 'Choose players on this team roster.';
        if (edit.playerOffId === edit.playerOnId) return 'Choose two different players.';
        if (absent.has(edit.playerOffId) || absent.has(edit.playerOnId)) {
          return 'Unavailable players cannot be used in a substitution.';
        }
        const outgoing = currentLineup.find((entry) => entry.playerId === edit.playerOffId);
        if (!outgoing) return `${playerName(playerOff)} is no longer on the field.`;
        if (currentLineup.some((entry) => entry.playerId === edit.playerOnId)) {
          return `${playerName(playerOn)} is already on the field.`;
        }
        currentLineup = currentLineup.map((entry) => entry.playerId === edit.playerOffId
          ? { ...entry, playerId: playerOn.id, playerName: playerName(playerOn) }
          : entry);
        queuedEdits.push({
          kind: 'substitution' as const,
          playerOffId: playerOff.id,
          playerOffName: playerName(playerOff),
          playerOnId: playerOn.id,
          playerOnName: playerName(playerOn),
        });
        continue;
      }

      const playerA = data.players.find((player) => player.id === edit.playerAId);
      const playerB = data.players.find((player) => player.id === edit.playerBId);
      if (!playerA || !playerB) return 'Choose players on this team roster.';
      if (edit.playerAId === edit.playerBId) return 'Choose two different players.';
      if (absent.has(edit.playerAId) || absent.has(edit.playerBId)) {
        return 'Unavailable players cannot be used in a position swap.';
      }
      const entryA = currentLineup.find((entry) => entry.playerId === edit.playerAId);
      const entryB = currentLineup.find((entry) => entry.playerId === edit.playerBId);
      if (!entryA || !entryB) return 'Both players must be on the field to swap positions.';
      currentLineup = currentLineup.map((entry) => entry.playerId === edit.playerAId
        ? { ...entry, slotId: entryB.slotId, positionCode: entryB.positionCode }
        : entry.playerId === edit.playerBId
          ? { ...entry, slotId: entryA.slotId, positionCode: entryA.positionCode }
          : entry);
      queuedEdits.push({
        kind: 'position-swap' as const,
        playerAId: playerA.id,
        playerAName: playerName(playerA),
        playerBId: playerB.id,
        playerBName: playerName(playerB),
      });
    }

   const batch = {
      id: `lineupedit_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      edits: queuedEdits.map((edit, index) => ({
        ...edit,
        id: `lineupedititem_${Date.now().toString(36)}_${index}_${Math.random().toString(36).slice(2, 8)}`,
        appliedAt: null,
      })),
      appliedAt: null,
    };
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? { ...item, lineupEditPlans: [...(item.lineupEditPlans ?? []), batch] }
        : item),
    }));
    return null;
  };
  const removeMatchSubstitutionPlan = (matchId: string, planId: string) => {
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? {
            ...item,
            substitutionPlans: (item.substitutionPlans ?? [])
              .filter((plan) => plan.id !== planId || !!plan.appliedAt),
          }
        : item),
    }));
  };
  const removeMatchLineupEditBatch = (matchId: string, batchId: string, editId?: string) => {
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? {
            ...item,
            lineupEditPlans: (item.lineupEditPlans ?? []).flatMap((batch) => {
              if (batch.id !== batchId || batch.appliedAt) return [batch];
              if (!editId) return [];
              const edits = batch.edits.filter((edit) => edit.id !== editId || !!edit.appliedAt);
              return edits.length ? [{ ...batch, edits }] : [];
            }),
          }
        : item),
    }));
  };
  const applyMatchSubstitutionPlan = (matchId: string, planId: string): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    const plan = match?.substitutionPlans?.find((item) => item.id === planId);
    if (!match || !plan) return 'Could not find this planned substitution.';
    if (plan.appliedAt) return 'This substitution was already applied.';
    if (!isMatchInProgress(match.status)) return 'Start the match before applying a planned substitution.';
    if (plan.minute !== null && getMatchElapsedSeconds(match) < plan.minute * 60) {
      return 'This substitution is not due yet.';
    }
    const error = recordSubstitution(matchId, plan.playerOffId, plan.playerOnId);
    if (error) return error;
    const appliedAt = new Date().toISOString();
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? {
            ...item,
            substitutionPlans: (item.substitutionPlans ?? []).map((entry) =>
              entry.id === planId ? { ...entry, appliedAt } : entry),
          }
        : item),
    }));
    return null;
  };
  const addMatchLineupPlan = (matchId: string, lineupId: string, timing: MatchLineupPlan['timing'], minute: number): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    const lineup = lineupId === '@draft' ? {
      id: '@draft', name: 'Current pitch', formationId: data.formationId, assignments: data.assignments,
      keeperAtTop: data.keeperAtTop, updatedAt: new Date().toISOString(),
    } : data.savedLineups.find((item) => item.id === lineupId);
    if (!match || !lineup) return 'Choose a saved lineup for this team.';
    if (match.status === 'ended' || (timing === 'start' && match.status !== 'scheduled')) return 'The starting lineup cannot be changed after kickoff.';
    if (!['start', 'minute', 'halftime'].includes(timing) || !Number.isInteger(minute) || minute < 0 || minute > 300) return 'Enter a match minute between 0 and 300.';
    const snapshot = snapshotSavedLineup(lineup, data.players);
    const error = validateMatchLineup(snapshot, match, data.players);
    if (error) return error;
    const plan: MatchLineupPlan = { ...snapshot, id: `plan_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      timing, minute: timing === 'minute' ? minute : 0, appliedAt: null };
    updateSquad((previous) => ({ ...previous, matches: previous.matches.map((item) => item.id === matchId
      ? {
          ...item,
          lineupPlans: [...(item.lineupPlans ?? []).filter((entry) => timing !== 'start' || entry.timing !== 'start'), plan],
          ...(timing === 'start' ? {
            lineupFormationId: snapshot.formationId,
            starterAssignments: Object.fromEntries(
              snapshot.players.map((entry) => [entry.slotId, entry.playerId]),
            ),
          } : {}),
        } : item) }));
    return null;
  };
  const removeMatchLineupPlan = (matchId: string, planId: string) => {
    updateSquad((previous) => ({ ...previous, matches: previous.matches.map((item) => item.id === matchId
      ? { ...item, lineupPlans: (item.lineupPlans ?? []).filter((entry) => entry.id !== planId || !!entry.appliedAt) } : item) }));
  };
  const applyMatchLineupPlan = (matchId: string, planId: string): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    const plan = match?.lineupPlans?.find((entry) => entry.id === planId);
    if (!match || !plan) return 'Could not find this lineup plan.';
    if (plan.appliedAt) return 'This lineup plan was already applied.';
    if (!isMatchInProgress(match.status) || plan.timing === 'start') return 'Start the match before applying a lineup change.';
    const error = validateMatchLineup(plan, match, data.players);
    if (error) return error;
    const now = new Date();
    const change = { name: plan.name, formationId: plan.formationId, players: plan.players.map((entry) => ({ ...entry })),
      id: `change_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      planId, elapsedSeconds: getMatchElapsedSeconds(match, now.getTime()), recordedAt: now.toISOString() };
    updateSquad((previous) => ({ ...previous, matches: previous.matches.map((item) => item.id === matchId &&
      item.lineupPlans?.some((entry) => entry.id === planId && !entry.appliedAt)
      ? { ...item, lineupChanges: [...(item.lineupChanges ?? []), change],
        lineupPlans: item.lineupPlans.map((entry) => entry.id === planId ? { ...entry, appliedAt: change.recordedAt } : entry) } : item) }));
    return null;
  };
  const applySavedLineupToMatch = (matchId: string, lineupId: string): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    const lineup = data.savedLineups.find((item) => item.id === lineupId);
    if (!match) return 'Could not find this match.';
    if (!lineup) return 'Choose a saved lineup for this team.';
    if (!isMatchInProgress(match.status)) return 'Start the match before applying a lineup.';
    const snapshot = snapshotSavedLineup(lineup, data.players);
    const validationError = validateMatchLineup(snapshot, match, data.players);
    if (validationError) return validationError;
    const now = new Date();
    const change: MatchLineupChange = {
      ...snapshot,
      id: `change_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      planId: '',
      elapsedSeconds: getMatchElapsedSeconds(match, now.getTime()),
      recordedAt: now.toISOString(),
    };
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? { ...item, lineupChanges: [...(item.lineupChanges ?? []), change] }
        : item),
    }));
    return null;
  };
  const startMatch = (matchId: string): string | null => {
    const selectedMatch = data.matches.find((item) => item.id === matchId);
    if (!selectedMatch || selectedMatch.status !== 'scheduled') return 'This match has already started.';
    const selectedStart = selectedMatch.lineupPlans?.find((entry) => entry.timing === 'start');
    const hasStarterAssignments = Object.values(selectedMatch.starterAssignments ?? {}).some(Boolean);
    if (!selectedStart && !hasStarterAssignments) {
      return 'Choose or apply a starting lineup before kickoff.';
    }
    if (selectedStart) {
      const error = validateMatchLineup(selectedStart, selectedMatch, data.players);
      if (error) return error;
    } else if (Object.values(selectedMatch.starterAssignments ?? {}).some((playerId) =>
      selectedMatch.absentPlayerIds.includes(playerId) ||
      !data.players.some((player) => player.id === playerId))) {
      return 'Replace unavailable or removed players before starting the match.';
    }
    const selectedFormation = FORMATIONS.find((item) =>
      item.id === (selectedMatch.lineupFormationId ?? selectedStart?.formationId ?? data.formationId),
    ) ?? FORMATIONS[0];
    const selectedSlots = selectedFormation.rows.flatMap((row) => row.slots);
    const selectedLineup = selectedStart?.players.length
      ? selectedStart.players
      : hasStarterAssignments
        ? getMatchStartingLineup(
          selectedSlots,
          selectedMatch.starterAssignments ?? {},
          data.players,
          selectedMatch.absentPlayerIds,
        )
        : getMatchStartingLineup(
          selectedSlots,
          selectedFormation.id === data.formationId ? data.assignments : {},
          data.players,
          selectedMatch.absentPlayerIds,
        );
    if (!selectedLineup.length) return 'Assign at least one available player before starting the match.';
    const availableMatchPlayerIds = new Set(
      data.players
        .filter((player) => !selectedMatch.absentPlayerIds.includes(player.id))
        .map((player) => player.id),
    );
    if ((selectedMatch.captainPlayerIds ?? []).some((playerId) => !availableMatchPlayerIds.has(playerId))) {
      return 'Choose captains from the available match roster or remove unavailable choices before kickoff.';
    }
    const now = new Date();
    const formation = FORMATIONS.find((item) => item.id === data.formationId) ?? FORMATIONS[0];
    const slots = formation.rows.flatMap((row) => row.slots);
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) => {
        if (match.id !== matchId || match.status !== 'scheduled') return match;
        const startPlan = match.lineupPlans?.find((entry) => entry.timing === 'start');
        const matchFormation = FORMATIONS.find((item) =>
          item.id === (match.lineupFormationId ?? startPlan?.formationId ?? previous.formationId),
        ) ?? formation;
        const matchSlots = matchFormation.rows.flatMap((row) => row.slots);
        const hasStarterAssignments = Object.values(match.starterAssignments ?? {}).some(Boolean);
        const startingLineup = startPlan?.players.length
          ? startPlan.players
          : hasStarterAssignments
            ? getMatchStartingLineup(
              matchSlots,
              match.starterAssignments ?? {},
              previous.players,
              match.absentPlayerIds,
            )
            : getMatchStartingLineup(
              matchSlots,
              matchFormation.id === previous.formationId ? previous.assignments : {},
              previous.players,
              match.absentPlayerIds,
            );
        return startMatchClock({ ...match, startingFormationId: match.lineupFormationId ?? startPlan?.formationId ?? formation.id,
          lineupPlans: (match.lineupPlans ?? []).map((plan) => plan.timing === 'start'
            ? { ...plan, appliedAt: now.toISOString() } : plan) }, startingLineup, now);
      }),
    }));
    return null;
  };
  const setMatchStatus = (matchId: string, status: MatchStatus, halfLengthMinutes?: number) => {
    const now = new Date();
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) =>
        match.id === matchId ? transitionMatchStatus(match, status, now, halfLengthMinutes) : match),
    }));
  };
  const stopMatchClock = (
    matchId: string,
    reason: ClockPauseReason,
    recordedAtMillis = Date.now(),
  ) => {
    const now = new Date(recordedAtMillis);
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) =>
        match.id === matchId ? pauseGameClock(match, reason, now) : match),
    }));
  };
  const setMatchElapsedSeconds = (matchId: string, elapsedSeconds: number) => {
    const safeElapsedSeconds = Number.isFinite(elapsedSeconds)
      ? Math.max(0, Math.min(24 * 60 * 60, Math.floor(elapsedSeconds)))
      : 0;
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) => {
        if (match.id !== matchId) return match;
        const wasRunning = !!match.clockStartedAt;
        return {
          ...match,
          elapsedSeconds: safeElapsedSeconds,
          clockStartedAt: null,
          clockPauseReason: wasRunning ? 'other' : match.clockPauseReason,
        };
      }),
    }));
  };
  const setMatchClockTimeAndPeriod = (matchId: string, elapsedSeconds: number, status: MatchStatus) => {
    const safeElapsedSeconds = Number.isFinite(elapsedSeconds)
      ? Math.max(0, Math.min(24 * 60 * 60, Math.floor(elapsedSeconds)))
      : 0;
    const now = new Date();
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) => {
        if (match.id !== matchId) return match;
        const wasRunning = !!match.clockStartedAt;
        const playing = isMatchClockPeriod(status);
        return {
          ...match,
          elapsedSeconds: safeElapsedSeconds,
          status,
          clockStartedAt: null,
          clockPauseReason: playing ? (wasRunning ? 'other' : match.clockPauseReason) : null,
        };
      }),
    }));
  };
  const resumeMatchClock = (matchId: string, recordedAtMillis = Date.now()) => {
    const now = new Date(recordedAtMillis);
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) =>
        match.id === matchId ? resumeGameClock(match, now) : match),
    }));
  };
  const recordSubstitutions = (
    matchId: string,
    changes: { playerOffId: string; playerOnId: string }[],
    recordedAtMillis = Date.now(),
    externalId?: string,
  ): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    if (!match) return 'Could not find this match.';
    if (!isMatchInProgress(match.status)) {
      return 'Substitutions can only be recorded during a match.';
    }
    if (!changes.length) return 'Add at least one substitution before saving.';
    let currentLineup = getMatchOnField(match).map((entry) => ({ ...entry }));
    const now = new Date(recordedAtMillis);
    if (!Number.isFinite(now.getTime())) return 'The substitution time is invalid.';
    const elapsedSeconds = getMatchElapsedSeconds(match, now.getTime());
    const substitutions: MatchSubstitution[] = [];
    for (const { playerOffId, playerOnId } of changes) {
      const off = data.players.find((item) => item.id === playerOffId);
      const on = data.players.find((item) => item.id === playerOnId);
      if (!off || !on) return 'Choose players from this roster.';
      if (playerOffId === playerOnId) return 'Choose two different players.';
      if (match.absentPlayerIds.includes(playerOnId)) return 'Unavailable players cannot enter the game.';
      const outgoing = currentLineup.find((entry) => entry.playerId === playerOffId);
      if (!outgoing) return `${off.nickname || off.firstName || off.lastName} is not on the field.`;
      if (currentLineup.some((entry) => entry.playerId === playerOnId)) {
        return `${on.nickname || on.firstName || on.lastName} is already on the field.`;
      }
      substitutions.push({
        id: externalId || createMatchEventId('sub', now.getTime()),
        playerOffId,
        playerOffName: off.nickname || off.firstName || off.lastName,
        playerOnId,
        playerOnName: on.nickname || on.firstName || on.lastName,
        slotId: outgoing.slotId,
        minute: Math.floor(elapsedSeconds / 60),
        recordedAt: now.toISOString(),
        elapsedSeconds,
      });
      currentLineup = currentLineup.map((entry) => entry.playerId === playerOffId
        ? { ...entry, playerId: playerOnId, playerName: on.nickname || on.firstName || on.lastName }
        : entry);
    }
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? { ...item, substitutions: [...item.substitutions, ...substitutions] }
        : item),
    }));
    return null;
  };
  const recordSubstitution = (matchId: string, playerOffId: string, playerOnId: string): string | null =>
    recordSubstitutions(matchId, [{ playerOffId, playerOnId }]);
  const recordMatchLineupEdits = (
    matchId: string,
    edits: MatchLineupEdit[],
    appliedBatchId?: string,
    appliedEditId?: string,
  ): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    if (!match) return 'Could not find this match.';
    if (!isMatchInProgress(match.status)) return 'Lineup changes can only be recorded during a match.';
    if (!edits.length) return 'Choose at least one lineup change before saving.';

    let currentLineup: MatchStarter[] = getMatchOnField(match).map((entry) => ({ ...entry }));
    const now = new Date();
    const elapsedSeconds = getMatchElapsedSeconds(match, now.getTime());
    const formationId = getMatchLineupHistory(match).at(-1)?.formationId ||
      match.startingFormationId || match.lineupFormationId || data.formationId;
    const substitutions: MatchSubstitution[] = [];
    const lineupChanges: MatchLineupChange[] = [];

    for (const [index, edit] of edits.entries()) {
      const recordedAt = new Date(now.getTime() + index).toISOString();
      if (edit.kind === 'position-swap') {
        const playerA = data.players.find((player) => player.id === edit.playerAId);
        const playerB = data.players.find((player) => player.id === edit.playerBId);
        if (!playerA || !playerB) return 'Choose players from this roster.';
        if (edit.playerAId === edit.playerBId) return 'Choose two different players.';
        const entryA = currentLineup.find((entry) => entry.playerId === edit.playerAId);
        const entryB = currentLineup.find((entry) => entry.playerId === edit.playerBId);
        if (!entryA || !entryB) return 'Both players must be on the field to swap positions.';
        currentLineup = currentLineup.map((entry) => entry.playerId === edit.playerAId
          ? { ...entry, slotId: entryB.slotId, positionCode: entryB.positionCode }
          : entry.playerId === edit.playerBId
            ? { ...entry, slotId: entryA.slotId, positionCode: entryA.positionCode }
            : entry);
        lineupChanges.push({
          id: `change_${now.getTime().toString(36)}_${index}_${Math.random().toString(36).slice(2, 7)}`,
          name: `${playerA.nickname || playerA.firstName || playerA.lastName} ↔ ${playerB.nickname || playerB.firstName || playerB.lastName}`,
          formationId,
          players: currentLineup.map((entry) => ({ ...entry })),
          planId: '',
          elapsedSeconds,
          recordedAt,
        });
        continue;
      }

      const off = data.players.find((player) => player.id === edit.playerOffId);
      const on = data.players.find((player) => player.id === edit.playerOnId);
      if (!off || !on) return 'Choose players from this roster.';
      if (edit.playerOffId === edit.playerOnId) return 'Choose two different players.';
      if (match.absentPlayerIds.includes(edit.playerOnId)) return 'Unavailable players cannot enter the game.';
      const outgoing = currentLineup.find((entry) => entry.playerId === edit.playerOffId);
      if (!outgoing) return `${off.nickname || off.firstName || off.lastName} is not on the field.`;
      if (currentLineup.some((entry) => entry.playerId === edit.playerOnId)) {
        return `${on.nickname || on.firstName || on.lastName} is already on the field.`;
      }
      substitutions.push({
        id: createMatchEventId('sub', now.getTime()),
        playerOffId: edit.playerOffId,
        playerOffName: off.nickname || off.firstName || off.lastName,
        playerOnId: edit.playerOnId,
        playerOnName: on.nickname || on.firstName || on.lastName,
        slotId: outgoing.slotId,
        minute: Math.floor(elapsedSeconds / 60),
        recordedAt,
        elapsedSeconds,
      });
      currentLineup = currentLineup.map((entry) => entry.playerId === edit.playerOffId
        ? { ...entry, playerId: edit.playerOnId, playerName: on.nickname || on.firstName || on.lastName }
        : entry);
    }

    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? {
          ...item,
          substitutions: [...item.substitutions, ...substitutions],
          lineupChanges: [...(item.lineupChanges ?? []), ...lineupChanges],
          ...(appliedBatchId
            ? {
                lineupEditPlans: (item.lineupEditPlans ?? []).map((batch) =>
                  batch.id !== appliedBatchId
                    ? batch
                    : (() => {
                        const edits = batch.edits.map((edit) =>
                          !appliedEditId || edit.id === appliedEditId
                            ? { ...edit, appliedAt: now.toISOString() }
                            : edit);
                        return {
                          ...batch,
                          edits,
                          appliedAt: edits.every((edit) => !!edit.appliedAt)
                            ? now.toISOString()
                            : batch.appliedAt,
                        };
                      })()),
              }
            : {}),
        }
        : item),
    }));
    return null;
  };
  const applyMatchLineupEditBatch = (matchId: string, batchId: string, editId?: string): string | null => {
    const match = data.matches.find((item) => item.id === matchId);
    const batch = match?.lineupEditPlans?.find((item) => item.id === batchId);
    if (!match || !batch) return 'Could not find this queued lineup change.';
    const edits = editId
      ? batch.edits.filter((edit) => edit.id === editId)
      : batch.edits.filter((edit) => !edit.appliedAt);
    if (!edits.length || edits.every((edit) => edit.appliedAt) || batch.appliedAt) {
      return 'This queued lineup change was already applied.';
    }
    if (!isMatchInProgress(match.status)) return 'Start the match before applying queued lineup changes.';
    if (edits.length > 1 && !editId) return 'Choose one lineup change to approve at a time.';
    return recordMatchLineupEdits(matchId, edits, batchId, editId ?? edits[0].id);
  };
  const recordOpponentEvent = (
    matchId: string,
    type: OpponentMatchEvent['type'],
    recordedAt = new Date().toISOString(),
    minute?: number,
    details: Partial<Pick<OpponentMatchEvent, 'playerName' | 'infractionType' | 'card' | 'cardRecipientType' | 'saveType' | 'saveStances' | 'tackleType' | 'turnoverLostPlayerId' | 'turnoverLostPlayerName' | 'fouledPlayerName' | 'restartType' | 'restartTakerName' | 'restartTakerNumber' | 'notes' | 'onTarget'>> = {},
    externalId?: string,
    allowClosedMatch = false,
  ) => {
    const match = data.matches.find((item) => item.id === matchId);
    if (!match || (!allowClosedMatch && !isMatchInProgress(match.status))) return null;
    const now = new Date(recordedAt);
    if (!Number.isFinite(now.getTime())) return null;
    const seconds = getMatchElapsedSeconds(match, now.getTime());
    const eventId = externalId || createMatchEventId('opp', now.getTime());
    const event: OpponentMatchEvent = {
      id: eventId,
      type,
      minute: minute ?? Math.floor(seconds / 60),
      recordedAt: now.toISOString(),
      onTarget: type === 'shot' && typeof details.onTarget === 'boolean' ? details.onTarget : null,
      playerName: details.playerName ?? null,
      infractionType: details.infractionType ?? null,
      card: details.card ?? null,
      cardRecipientType: details.cardRecipientType ?? null,
      saveType: details.saveType ?? null,
      saveStances: details.saveStances ?? [],
      tackleType: details.tackleType ?? null,
      turnoverLostPlayerId: details.turnoverLostPlayerId ?? null,
      turnoverLostPlayerName: details.turnoverLostPlayerName ?? null,
      fouledPlayerName: details.fouledPlayerName ?? null,
      restartType: details.restartType ?? null,
      restartTakerName: details.restartTakerName ?? null,
      restartTakerNumber: details.restartTakerNumber ?? null,
      notes: details.notes?.trim().slice(0, 240) ?? '',
    };
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((item) => item.id === matchId
        ? {
            ...(type === 'goal' ? pauseGameClock(item, 'goal', now) : item),
            opponentEvents: [...item.opponentEvents, event],
          }
        : item),
    }));
    return eventId;
  };
  const updateOpponentShotTarget = (matchId: string, eventId: string, onTarget: boolean) =>
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) => match.id === matchId
        ? {
            ...match,
            opponentEvents: match.opponentEvents.map((event) =>
              event.id === eventId && event.type === 'shot' ? { ...event, onTarget } : event),
          }
        : match),
    }));
  const deleteOpponentEvent = (matchId: string, eventId: string) =>
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) => match.id === matchId
        ? { ...match, opponentEvents: match.opponentEvents.filter((event) => event.id !== eventId) }
        : match),
    }));
  const deleteMatch = (matchId: string) =>
    updateSquad((previous) => {
      const matches = previous.matches.filter((match) => match.id !== matchId);
      return {
        ...previous,
        matches,
        activeMatchId: previous.activeMatchId === matchId
          ? normalizeActiveMatchId(matches, null)
          : previous.activeMatchId,
      };
    });
  const addGoal = (
    matchId: string,
    scorerPlayerId: string,
    assisterPlayerId: string | null,
    type: GoalType,
    notes = '',
    recordedAt = new Date().toISOString(),
    assistType: AssistType | null = null,
    externalId?: string,
  ): string | null => {
    const match = data.matches.find((candidate) => candidate.id === matchId);
    const scorer = data.players.find((player) => player.id === scorerPlayerId);
    const assister = assisterPlayerId
      ? data.players.find((player) => player.id === assisterPlayerId)
      : undefined;
    if (!match) return 'Select a game before logging a goal.';
    if (!scorer) return 'Choose a scorer from this team’s roster.';
    if (assisterPlayerId && !assister) return 'Choose an assister from this team’s roster.';
    if (assister && assister.id === scorer.id) return 'The scorer and assister must be different players.';
    const playerName = (player: Player) =>
      player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Unnamed player';
    const now = new Date(recordedAt);
    if (!Number.isFinite(now.getTime())) return 'The event time is invalid.';
    const goal: MatchGoal = {
      id: externalId || `goal_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      scorerPlayerId: scorer.id,
      scorerName: playerName(scorer),
      assisterPlayerId: assister?.id ?? null,
      assisterName: assister ? playerName(assister) : null,
      type,
      assistType: assister ? assistType : null,
      notes: notes.trim().slice(0, 240),
      recordedAt: now.toISOString(),
    };
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((candidate) => candidate.id === matchId
        ? {
            ...pauseGameClock(candidate, 'goal', now),
            goals: [...candidate.goals, goal],
          }
        : candidate),
    }));
    return null;
  };
  const deleteGoal = (matchId: string, goalId: string) =>
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) => match.id === matchId
        ? { ...match, goals: match.goals.filter((goal) => goal.id !== goalId) }
        : match),
    }));
  const addMatchAction = (
    matchId: string,
    input: NewMatchAction,
    recordedAt = new Date().toISOString(),
    externalId?: string,
  ): string | null => {
    const match = data.matches.find((candidate) => candidate.id === matchId);
    if (!match) return 'Select a game before logging an event.';
    const playerById = (playerId: string) => data.players.find((player) => player.id === playerId);
    const playerName = (player: Player) =>
      player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Unnamed player';
    const base = {
      id: externalId || `action_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
      type: input.type,
      playerId: null,
      playerName: null,
      fromPlayerId: null,
      fromPlayerName: null,
      toPlayerId: null,
      toPlayerName: null,
      onTarget: null,
      infractionType: null,
      card: null,
      cardRecipientType: null,
      saveType: null,
      saveStances: [],
      tackleType: null,
      fouledPlayerName: null,
      restartType: null,
      restartTakerName: null,
      restartTakerNumber: null,
      spectacular: false,
      diving: false,
      notes: input.notes?.trim().slice(0, 240) ?? '',
      recordedAt,
    };
    let action: MatchAction;
    if (input.type === 'good-pass') {
      const passer = playerById(input.fromPlayerId);
      const receiver = playerById(input.toPlayerId);
      if (!passer || !receiver) return 'Choose both players from this team’s roster.';
      if (passer.id === receiver.id) return 'The passer and receiver must be different players.';
      action = {
        ...base,
        type: input.type,
        fromPlayerId: passer.id,
        fromPlayerName: playerName(passer),
        toPlayerId: receiver.id,
        toPlayerName: playerName(receiver),
      };
    } else if (input.type === 'foul') {
      if (input.card && !input.cardRecipientType) return 'Choose who received the card.';
      const player = playerById(input.playerId);
      if (!player) return 'Choose a player from this team’s roster.';
      action = {
        ...base,
        type: 'foul',
        playerId: player.id,
        playerName: playerName(player),
        infractionType: input.infractionType,
        card: input.card,
        cardRecipientType: input.card ? input.cardRecipientType ?? null : null,
        fouledPlayerName: input.fouledPlayerName ?? null,
        restartType: input.restartType ?? null,
        restartTakerName: input.restartTakerName ?? null,
        restartTakerNumber: input.restartTakerNumber?.trim().slice(0, 8) || null,
      };
    } else if (input.type === 'good-save') {
      const player = playerById(input.playerId);
      if (!player) return 'Choose the goalkeeper from this team’s roster.';
      action = {
        ...base,
        type: 'good-save',
        playerId: player.id,
        playerName: playerName(player),
        saveType: input.saveType ?? null,
        saveStances: input.saveStances ?? [],
      };
    } else if (input.type === 'card') {
      if (!input.card) return 'Choose yellow or red.';
      const player = input.cardRecipientType === 'player'
        ? playerById(input.playerId ?? '')
        : undefined;
      if (input.cardRecipientType === 'player' && !player) return 'Choose a player from this team’s roster.';
      action = {
        ...base,
        type: 'card',
        playerId: player?.id ?? null,
        playerName: player ? playerName(player) : null,
        card: input.card,
        cardRecipientType: input.cardRecipientType,
      };
    } else {
      const player = playerById(input.playerId);
      if (!player) return 'Choose a player from this team’s roster.';
      action = {
        ...base,
        type: input.type,
        playerId: player.id,
        playerName: playerName(player),
        onTarget: input.type === 'shot' ? input.onTarget ?? null : null,
        tackleType: input.type === 'good-tackle' ? input.tackleType ?? null : null,
      };
    }
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((candidate) => candidate.id === matchId
        ? { ...candidate, actions: [...candidate.actions, action] }
        : candidate),
    }));
    return null;
  };
  const deleteMatchAction = (matchId: string, actionId: string) =>
    updateSquad((previous) => ({
      ...previous,
      matches: previous.matches.map((match) => match.id === matchId
        ? { ...match, actions: match.actions.filter((action) => action.id !== actionId) }
        : match),
    }));

  return {
    createMatch,
    selectMatch,
    updateMatch,
    addMatchSubstitutionPlan,
    queueMatchSubstitutions,
    queueMatchLineupEditBatch,
    removeMatchSubstitutionPlan,
    removeMatchLineupEditBatch,
    applyMatchSubstitutionPlan,
    addMatchLineupPlan,
    removeMatchLineupPlan,
    applyMatchLineupPlan,
    applySavedLineupToMatch,
    startMatch,
    setMatchStatus,
    stopMatchClock,
    setMatchElapsedSeconds,
    setMatchClockTimeAndPeriod,
    resumeMatchClock,
    recordSubstitutions,
    recordSubstitution,
    recordMatchLineupEdits,
    applyMatchLineupEditBatch,
    recordOpponentEvent,
    updateOpponentShotTarget,
    deleteOpponentEvent,
    deleteMatch,
    addGoal,
    deleteGoal,
    addMatchAction,
    deleteMatchAction,
  };
}
