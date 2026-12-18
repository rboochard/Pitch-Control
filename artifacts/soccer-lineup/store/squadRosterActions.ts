import {
  withPositionEligibility,
  FORMATIONS,
  getCustomFormations,
  normalizeCustomFormations,
  registerCustomFormations,
  type Formation,
  type Player,
} from '@/data/squad';
import { normalizeLineup, type SavedLineup } from '@/data/lineups';
import { DEFAULT_TACTICS, normalizeTactics, type TacticalSettings } from '@/data/tactics';
import { legacyBackFootSetting, normalizeFootFitPreferences, type FootFitPreferences } from '@/data/footFitPreferences';
import { normalizeKit, type KitColors } from '@/data/kit';
import { DEFAULT_PHASES, normalizePhases, type PhaseSettings } from '@/data/phases';
import { remapFormationAssignments } from '@/data/formationLayout';
import { normalizeLineupDisplay, type LineupDisplay } from '@/data/lineupDisplay';
import { normalizeRosterDisplay, type RosterDisplay } from '@/data/rosterDisplay';
import {
  getGoogleMapsAddress,
  makeOrganizationId,
  normalizeGoogleMapsUrl,
  normalizeTeamAbbreviation,
  normalizeTeamWarmupPlan,
  type OpponentInput,
  type OpponentRecord,
  type TeamWarmupPlan,
} from '@/data/organizations';
import type { SquadData, SquadSnapshot } from '@/store/squadContextModel';

export type RosterActionContext = {
  beginEdit: () => void;
  setData: (update: (previous: SquadData) => SquadData) => void;
  updateSquad: (update: (previous: SquadData) => SquadData) => void;
  saveActiveTeamSnapshot: (next: SquadData, previous?: SquadData) => SquadData;
  snapshotOf: (source: SquadSnapshot) => SquadSnapshot;
  data: SquadData;
};

export const clearPlayerFromAssignments = (
    assignments: Record<string, string | null>,
    playerId: string,
  ) =>
    Object.fromEntries(
      Object.entries(assignments).map(([slotId, id]) => [
        slotId,
        id === playerId ? null : id,
      ]),
    );

export function createRosterActions({
  beginEdit,
  setData,
  updateSquad,
  saveActiveTeamSnapshot,
  snapshotOf,
  data,
}: RosterActionContext) {
  const addPlayer = (player: Player) =>
    updateSquad((previous) => ({ ...previous, players: [...previous.players, withPositionEligibility(player)] }));
  const addPlayers = (players: Player[]) => {
    if (!players.length) return;
    updateSquad((previous) => ({
      ...previous,
      players: [...previous.players, ...players.map(withPositionEligibility)],
    }));
  };
  const updatePlayer = (player: Player) =>
    updateSquad((previous) => ({
      ...previous,
      players: previous.players.map((current) =>
        current.id === player.id ? withPositionEligibility(player) : current,
      ),
    }));
  const deletePlayer = (playerId: string) =>
    updateSquad((previous) => ({
      ...previous,
      players: previous.players.filter((player) => player.id !== playerId),
      assignments: clearPlayerFromAssignments(previous.assignments, playerId),
    }));
  const replaceRoster = (players: Player[]) =>
    updateSquad((previous) => {
      const importedIds = new Set(players.map((player) => player.id));
      return {
        ...previous,
        players: players.map(withPositionEligibility),
        assignments: Object.fromEntries(
          Object.entries(previous.assignments).map(([slotId, playerId]) => [
            slotId,
            playerId && importedIds.has(playerId) ? playerId : null,
          ]),
        ),
      };
    });
  const setFormation = (formationId: string) => {
    const next = FORMATIONS.find((item) => item.id === formationId);
    if (!next) return;
    updateSquad((previous) => {
      const previousFormation = [...FORMATIONS, ...getCustomFormations()]
        .find((item) => item.id === previous.formationId);
      return {
        ...previous,
        formationId,
        assignments: previousFormation
          ? remapFormationAssignments(previousFormation, next, previous.assignments)
          : Object.fromEntries(
              Object.entries(previous.assignments).filter(([id]) =>
                next.rows.some((row) => row.slots.some((slot) => slot.id === id)),
              ),
            ),
      };
    });
  };
  const applyLineupDraft = (draft: {
    formationId: string;
    assignments: Record<string, string | null>;
    tactics: TacticalSettings;
    phases: PhaseSettings;
  }) => {
    const nextFormation = [...FORMATIONS, ...getCustomFormations()]
      .find((item) => item.id === draft.formationId);
    if (!nextFormation) return;
    updateSquad((previous) => {
      const allowedSlots = new Set(nextFormation.rows.flatMap((row) => row.slots.map((slot) => slot.id)));
      const playerIds = new Set(previous.players.map((player) => player.id));
      const usedPlayerIds = new Set<string>();
      const nextAssignments: Record<string, string | null> = {};
      for (const [slotId, playerId] of Object.entries(draft.assignments)) {
        if (!allowedSlots.has(slotId)) continue;
        if (playerId === null) {
          nextAssignments[slotId] = null;
        } else if (typeof playerId === 'string' && playerIds.has(playerId) && !usedPlayerIds.has(playerId)) {
          nextAssignments[slotId] = playerId;
          usedPlayerIds.add(playerId);
        }
      }
      const nextTactics = normalizeTactics(draft.tactics);
      return {
        ...previous,
        formationId: nextFormation.id,
        assignments: nextAssignments,
        tactics: nextTactics,
        phases: normalizePhases(draft.phases, nextTactics),
      };
    });
  };
  const saveCustomFormation = (formation: Formation) => {
    const name = formation.name.trim();
    if (!name) return 'Enter a name for this formation.';
    if (getCustomFormations().some((item) => item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      return 'A custom formation with that name already exists.';
    }
    const candidate: Formation = {
      ...formation,
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      custom: true,
    };
    const nextCustomFormations = normalizeCustomFormations([...getCustomFormations(), candidate]);
    const saved = nextCustomFormations.find((item) => item.id === candidate.id);
    if (!saved) return 'This formation needs 11 positions, including one goalkeeper.';
    beginEdit();
    registerCustomFormations(nextCustomFormations);
    setData((previous) => saveActiveTeamSnapshot({
      ...previous,
      customFormations: nextCustomFormations,
    }, previous));
    setFormation(saved.id);
    return null;
  };
  const assignPlayer = (slotId: string, playerId: string | null) =>
    updateSquad((previous) => {
      const assignments = { ...previous.assignments };
      if (playerId) {
        for (const [assignedSlot, assignedId] of Object.entries(assignments)) {
          if (assignedId === playerId) assignments[assignedSlot] = null;
        }
      }
      assignments[slotId] = playerId;
      return { ...previous, assignments };
    });
  const setTactics = (tactics: TacticalSettings) =>
    updateSquad((previous) => ({ ...previous, tactics: { ...tactics }, phases: normalizePhases(previous.phases, tactics) }));
  const setPhases = (phases: PhaseSettings) =>
    updateSquad((previous) => {
      const tactics = { ...previous.tactics, highPressing: phases.defense === 'high-press' };
      return { ...previous, tactics, phases: normalizePhases(phases, tactics) };
    });
  const setKit = (kit: KitColors) =>
    updateSquad((previous) => ({ ...previous, kit: normalizeKit(kit) }));
  const setLineupDisplay = (display: LineupDisplay) => {
    beginEdit();
    setData((previous) => ({ ...previous, lineupDisplay: normalizeLineupDisplay(display) }));
  };
  const setRosterDisplay = (display: RosterDisplay) => {
    beginEdit();
    setData((previous) => ({ ...previous, rosterDisplay: normalizeRosterDisplay(display) }));
  };
  const setTeamRatingsEnabled = (teamId: string, enabled: boolean) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      teams: previous.teams.map((team) => team.id === teamId ? { ...team, includeRatings: enabled } : team),
    }));
  };
  const setTeamFootFitPreferences = (teamId: string, preferences: FootFitPreferences) => {
    beginEdit();
    const footFitPreferences = normalizeFootFitPreferences(preferences);
    setData((previous) => ({
      ...previous,
      teams: previous.teams.map((team) => team.id === teamId
        ? {
          ...team,
          footFitPreferences,
          preferOppositeFootForBacks: legacyBackFootSetting(footFitPreferences),
        }
        : team),
    }));
  };
  const setTeamHalfLengthMinutes = (teamId: string, minutes: number | null) => {
    if (minutes !== null && (!Number.isInteger(minutes) || minutes < 5 || minutes > 60)) return;
    beginEdit();
    setData((previous) => ({
      ...previous,
      teams: previous.teams.map((team) => team.id === teamId
        ? { ...team, halfLengthMinutes: minutes }
        : team),
    }));
  };
  const setTeamWarmupPlan = (teamId: string, warmupPlan: TeamWarmupPlan) => {
    beginEdit();
    const normalizedWarmupPlan = normalizeTeamWarmupPlan(warmupPlan);
    setData((previous) => ({
      ...previous,
      teams: previous.teams.map((team) => team.id === teamId
        ? { ...team, warmupPlan: normalizedWarmupPlan }
        : team),
    }));
  };
  const setTeamHomeVenue = (teamId: string, address: string, mapsUrl: string): string | null => {
    const normalizedMapsUrl = normalizeGoogleMapsUrl(mapsUrl);
    if (mapsUrl.trim() && !normalizedMapsUrl) {
      return 'Paste a valid HTTPS Google Maps link.';
    }
    const normalizedAddress = (address.trim() || getGoogleMapsAddress(normalizedMapsUrl)).slice(0, 160);
    beginEdit();
    setData((previous) => ({
      ...previous,
      teams: previous.teams.map((team) => team.id === teamId
        ? { ...team, homeVenueAddress: normalizedAddress, homeVenueMapsUrl: normalizedMapsUrl }
        : team),
    }));
    return null;
  };
  const saveOpponent = (input: OpponentInput) => {
    const name = input.name.trim().slice(0, 60);
    const abbreviation = normalizeTeamAbbreviation(input.abbreviation, name);
    const venueAddress = input.venueAddress.trim().slice(0, 160);
    const mapsUrl = normalizeGoogleMapsUrl(input.mapsUrl);
    if (!name) return { opponent: null, error: 'Enter an opponent name.' };
    if (input.name.trim().length > 60) return { opponent: null, error: 'Opponent names must be 60 characters or fewer.' };
    if (input.venueAddress.trim().length > 160) return { opponent: null, error: 'Venue addresses must be 160 characters or fewer.' };
    if (input.mapsUrl.trim() && !mapsUrl) return { opponent: null, error: 'Paste a valid HTTPS Google Maps link.' };
    const existingId = input.id?.trim();
    const id = existingId || makeOrganizationId('opponent');
    if (existingId && !data.opponents.some((item) => item.id === existingId)) {
      return { opponent: null, error: 'Could not find that saved opponent.' };
    }
    if (data.opponents.some((item) =>
      item.id !== id && item.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      return { opponent: null, error: 'An opponent with that name is already saved.' };
    }
    const opponent: OpponentRecord = { id, name, abbreviation, venueAddress, mapsUrl };
    beginEdit();
    setData((previous) => ({
      ...previous,
      opponents: existingId
        ? previous.opponents.map((item) => item.id === existingId ? opponent : item)
        : [...previous.opponents, opponent],
    }));
    return { opponent, error: null };
  };
  const setAssignments = (assignments: Record<string, string | null>) =>
    updateSquad((previous) => ({ ...previous, assignments }));
  const setKeeperAtTop = (keeperAtTop: boolean) =>
    updateSquad((previous) => ({ ...previous, keeperAtTop }));
  const saveLineup = (rawName: string, lineupId?: string): string | null => {
    const name = rawName.trim();
    if (!name) return 'Enter a lineup name first.';
    if (name.length > 36) return 'Lineup names can be at most 36 characters.';
    if (lineupId && !data.savedLineups.some((lineup) => lineup.id === lineupId)) {
      return 'This saved lineup could not be found.';
    }
    if (data.savedLineups.some((lineup) =>
      lineup.id !== lineupId && lineup.name.toLowerCase() === name.toLowerCase())) {
      return 'This team already has a lineup with that name.';
    }
    const id = lineupId ?? `lineup_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    updateSquad((previous) => {
      const lineup: SavedLineup = {
        ...normalizeLineup(previous, previous.players),
        id, name, updatedAt: new Date().toISOString(),
      };
      return {
        ...previous,
        activeLineupId: id,
        savedLineups: lineupId
          ? previous.savedLineups.map((saved) => saved.id === id ? lineup : saved)
          : [...previous.savedLineups, lineup],
      };
    });
    return null;
  };
  const loadLineup = (lineupId: string) => {
    updateSquad((previous) => {
      const lineup = previous.savedLineups.find((saved) => saved.id === lineupId);
      if (!lineup) return previous;
      const current = normalizeLineup(lineup, previous.players);
      return { ...previous, ...current, tactics: current.tactics ?? { ...DEFAULT_TACTICS }, phases: current.phases ?? { ...DEFAULT_PHASES }, activeLineupId: lineupId };
    });
  };
  const deleteLineup = (lineupId: string) => {
    updateSquad((previous) => ({
      ...previous,
      savedLineups: previous.savedLineups.filter((saved) => saved.id !== lineupId),
      activeLineupId: previous.activeLineupId === lineupId ? null : previous.activeLineupId,
    }));
  };
  return {
    addPlayer,
    addPlayers,
    updatePlayer,
    deletePlayer,
    replaceRoster,
    setFormation,
    applyLineupDraft,
    saveCustomFormation,
    assignPlayer,
    setTactics,
    setPhases,
    setKit,
    setLineupDisplay,
    setRosterDisplay,
    setTeamRatingsEnabled,
    setTeamFootFitPreferences,
    setTeamHalfLengthMinutes,
    setTeamWarmupPlan,
    setTeamHomeVenue,
    saveOpponent,
    setAssignments,
    setKeeperAtTop,
    saveLineup,
    loadLineup,
    deleteLineup,
  };
}
