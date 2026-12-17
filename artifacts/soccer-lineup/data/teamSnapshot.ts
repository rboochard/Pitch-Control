import type { GameDayMatch } from './gameday';
import type { SavedLineup } from './lineups';
import type { KitColors } from './kit';
import type { PhaseSettings } from './phases';
import { normalizePracticeSessions, type PracticeSession } from './practices';
import type { Player } from './squad';
import type { TacticalSettings } from './tactics';
import type { TacticalAgeGroup, TacticalWeightProfile } from './weightProfiles';

export interface TeamSnapshotData {
  players: Player[];
  formationId: string;
  tactics: TacticalSettings;
  phases: PhaseSettings;
  kit: KitColors;
  ageGroup: TacticalAgeGroup | null;
  modelProfile: TacticalWeightProfile;
  assignments: Record<string, string | null>;
  keeperAtTop: boolean;
  savedLineups: SavedLineup[];
  activeLineupId: string | null;
  matches: GameDayMatch[];
  practiceSessions: PracticeSession[];
  nextGameNumber: number;
  activeMatchId: string | null;
}

export type TeamSnapshotWithId = TeamSnapshotData & { id: string };

export type TeamSnapshotSource = TeamSnapshotData & {
  activeTeamId: string | null;
  savedTeams: readonly TeamSnapshotWithId[];
};

/** Copy one match, so the saved-team mirror never shares arrays with live data. */
export function copyMatchForSnapshot(match: GameDayMatch): GameDayMatch {
  return {
    ...match,
    opponentRoster: [...match.opponentRoster],
    absentPlayerIds: [...match.absentPlayerIds],
    startingLineup: match.startingLineup.map((player) => ({ ...player })),
    lineupPlans: match.lineupPlans?.map((plan) => ({
      ...plan,
      players: plan.players.map((player) => ({ ...player })),
    })),
    lineupChanges: match.lineupChanges?.map((change) => ({
      ...change,
      players: change.players.map((player) => ({ ...player })),
    })),
    substitutions: match.substitutions.map((substitution) => ({ ...substitution })),
    substitutionPlans: match.substitutionPlans?.map((plan) => ({ ...plan })),
    lineupEditPlans: match.lineupEditPlans?.map((plan) => ({
      ...plan,
      edits: plan.edits.map((edit) => ({ ...edit })),
    })),
    goals: match.goals.map((goal) => ({ ...goal })),
    actions: match.actions.map((action) => ({ ...action, saveStances: [...action.saveStances] })),
    opponentEvents: match.opponentEvents.map((event) => ({ ...event, saveStances: [...event.saveStances] })),
  };
}

const matchIndexes = new WeakMap<GameDayMatch[], Map<string, GameDayMatch>>();
const mirroredMatches = new WeakMap<GameDayMatch[], GameDayMatch[]>();

function matchIndex(matches: GameDayMatch[]) {
  let index = matchIndexes.get(matches);
  if (!index) {
    index = new Map(matches.map((match) => [match.id, match]));
    matchIndexes.set(matches, index);
  }
  return index;
}

/**
 * The saved-team copy of the active team. An unchanged live match keeps the
 * copy it already had. When the live match list did not change since the last
 * snapshot, the whole saved match list is reused without a scan.
 */
export function activeTeamSnapshot(previous: TeamSnapshotSource, next: TeamSnapshotSource): TeamSnapshotData {
  const previousTeam = next.activeTeamId
    ? previous.savedTeams.find((team) => team.id === next.activeTeamId)
    : undefined;
  let matches: GameDayMatch[];
  if (!previousTeam) {
    matches = next.matches.map(copyMatchForSnapshot);
  } else if (next.matches === previous.matches && mirroredMatches.get(next.matches) === previousTeam.matches) {
    matches = previousTeam.matches;
  } else {
    const previousLiveMatches = matchIndex(previous.matches);
    const previousSavedMatches = matchIndex(previousTeam.matches);
    matches = next.matches.map((match) => {
      if (previousLiveMatches.get(match.id) === match) {
        const saved = previousSavedMatches.get(match.id);
        if (saved) return saved;
      }
      return copyMatchForSnapshot(match);
    });
    mirroredMatches.set(next.matches, matches);
  }
  const practiceSessions = previousTeam && previous.practiceSessions === next.practiceSessions
    ? previousTeam.practiceSessions
    : normalizePracticeSessions(next.practiceSessions);
  return {
    players: next.players,
    formationId: next.formationId,
    tactics: previousTeam && previous.tactics === next.tactics ? previousTeam.tactics : { ...next.tactics },
    phases: previousTeam && previous.phases === next.phases ? previousTeam.phases : { ...next.phases },
    kit: previousTeam && previous.kit === next.kit ? previousTeam.kit : { ...next.kit },
    ageGroup: next.ageGroup,
    modelProfile: next.modelProfile,
    assignments: next.assignments,
    keeperAtTop: next.keeperAtTop,
    savedLineups: next.savedLineups,
    activeLineupId: next.activeLineupId,
    matches,
    practiceSessions,
    nextGameNumber: next.nextGameNumber,
    activeMatchId: next.activeMatchId,
  };
}
