import { createContext } from 'react';
import {
  EMPTY_RATINGS,
  withPositionEligibility,
  normalizePrimaryPosition,
  normalizeCustomFormations,
  RATING_ATTRIBUTES,
  type AttributeKey,
  type Formation,
  type Player,
  type PositionCode,
  type PlayerRatings,
} from '@/data/squad';
import {
  normalizeLineup,
  normalizeSavedLineups,
  type LineupState,
  type SavedLineup,
} from '@/data/lineups';
import { DEFAULT_TACTICS, type TacticalSettings } from '@/data/tactics';
import {
  DEFAULT_WEIGHT_PROFILE,
  normalizeTacticalWeightProfile,
  TACTICAL_AGE_GROUPS,
  type TacticalWeightProfile,
  type TacticalAgeGroup,
} from '@/data/weightProfiles';
import type { FootFitPreferences } from '@/data/footFitPreferences';
import { DEFAULT_KIT, normalizeKit, type KitColors } from '@/data/kit';
import { DEFAULT_PHASES, type PhaseSettings } from '@/data/phases';
import { DEFAULT_LINEUP_DISPLAY, type LineupDisplay } from '@/data/lineupDisplay';
import { DEFAULT_ROSTER_DISPLAY, type RosterDisplay } from '@/data/rosterDisplay';
import {
  getNextGameNumber,
  normalizeActiveMatchId,
  normalizeGameDayMatches,
  type AssistType,
  type CardRecipientType,
  type ClockPauseReason,
  type GameDayMatch,
  type GoalType,
  type MatchAction,
  type MatchGoal,
  type MatchStarter,
  type MatchStatus,
  type MatchSubstitution,
  type NewMatchAction,
  type OpponentMatchEvent,
  type PlannedMatchLineupEdit,
  type PlannedMatchSubstitution,
  type SaveStance,
  type TackleType,
} from '@/data/gameday';
import { normalizePracticeSessions, type PracticeSession } from '@/data/practices';
import type { MatchLineupEdit, MatchLineupPlan } from '@/data/matchLineups';
import type { ColorThemeId } from '@/constants/colors';
import type { TeamSnapshotData } from '@/data/teamSnapshot';
import type {
  ClubRecord,
  OpponentInput,
  OpponentRecord,
  SeasonRecord,
  SeasonRosterInput,
  TeamRecord,
  TeamWarmupPlan,
} from '@/data/organizations';
import {
  DEFAULT_APP_BUTTON_SPACING,
  DEFAULT_APP_BUTTON_OUTLINE,
  DEFAULT_APP_BUTTON_SHAPE,
  DEFAULT_APP_BUTTON_TEXTURE,
  DEFAULT_APP_TEXT_SIZE,
  DEFAULT_INTERFACE_SCALE,
  DEFAULT_TAB_BAR_SPACING,
  type AppButtonOutline,
  type AppButtonShape,
  type AppButtonSpacing,
  type AppButtonTexture,
  type AppTextSize,
  type InterfaceScale,
  type TabBarSpacing,
} from '@/constants/uiPreferences';
import type { AppDateFormat } from '@/data/dateFormat';
import type { ClubRestartRules, RestartRuleMap } from '@/data/restartRules';
import type {
  OurScoreSide,
  ScoreboardLabelMode,
  ScoreboardLayout,
  ScoreboardQuickStat,
} from '@/data/scoreboardDisplay';
import type { EventPlayerView } from '@/data/eventPlayerView';
import type { OtherEventsHeaderMode } from '@/data/otherEventsHeader';
import type { WearableSyncIssue } from '@/data/wearableSync';
import { DEFAULT_WEARABLE_LAYOUT, type WearableLayout } from '@/data/wearableLayout';

export interface SquadSnapshot extends LineupState {
  tactics: TacticalSettings;
  phases: PhaseSettings;
  kit: KitColors;
  ageGroup: TacticalAgeGroup | null;
  modelProfile: TacticalWeightProfile;
  players: Player[];
  savedLineups: SavedLineup[];
  activeLineupId: string | null;
  matches: GameDayMatch[];
  practiceSessions: PracticeSession[];
  nextGameNumber: number;
  activeMatchId: string | null;
}
export interface SavedTeam extends SquadSnapshot {
  id: string;
  name: string;
  clubId: string;
  teamId: string;
  seasonId: string;
  updatedAt: string;
}
export interface SquadData extends SquadSnapshot {
  savedTeams: SavedTeam[];
  customFormations: Formation[];
  activeTeamId: string | null;
  opponents: OpponentRecord[];
  clubs: ClubRecord[];
  teams: TeamRecord[];
  seasons: SeasonRecord[];
  darkMode: boolean;
  colorTheme: ColorThemeId;
  ageGroup: TacticalAgeGroup | null;
  appearanceVersion: number;
  kitPaletteVersion: number;
  lineupDisplay: LineupDisplay;
  rosterDisplay: RosterDisplay;
  modelProfile: TacticalWeightProfile;
  textSize: AppTextSize;
  buttonSpacing: AppButtonSpacing;
  buttonShape: AppButtonShape;
  buttonTexture: AppButtonTexture;
  buttonOutline: AppButtonOutline;
  interfaceScale: InterfaceScale;
  tabBarSpacing: TabBarSpacing;
  dateFormat: AppDateFormat;
  scoreboardLabelMode: ScoreboardLabelMode;
  ourScoreSide: OurScoreSide;
  scoreboardLayout: ScoreboardLayout;
  scoreboardShowPeriod: boolean;
  scoreboardQuickStats: ScoreboardQuickStat[];
  showMinuteSubstitutionPlanning: boolean;
  showEventTrackingHeader: boolean;
  centerEventTeamLabels: boolean;
  otherEventsHeaderMode: OtherEventsHeaderMode;
  eventPlayerView: EventPlayerView;
  wearableLayout: WearableLayout;
  clubRestartRules: ClubRestartRules;
}
export interface SquadContextValue extends SquadData {
  ready: boolean;
  storageError: string | null;
  wearableSyncPaused: boolean;
  wearableSyncSettingsReady: boolean;
  setWearableSyncPaused: (paused: boolean) => void;
  wearableSyncIssues: WearableSyncIssue[];
  wearableSyncReviewRequired: boolean;
  wearableSyncReviewItems: WearableSyncIssue[];
  approveWearableSyncReview: (eventIds: string[]) => void;
  discardWearableSyncReview: (eventIds: string[]) => Promise<number>;
  formation: Formation;
  displayKit: Pick<KitColors, 'outfield' | 'keeper'>;
  addPlayer: (player: Player) => void;
  addPlayers: (players: Player[]) => void;
  updatePlayer: (player: Player) => void;
  deletePlayer: (playerId: string) => void;
  replaceRoster: (players: Player[]) => void;
  setFormation: (formationId: string) => void;
  applyLineupDraft: (draft: {
    formationId: string;
    assignments: Record<string, string | null>;
    tactics: TacticalSettings;
    phases: PhaseSettings;
  }) => void;
  saveCustomFormation: (formation: Formation) => string | null;
  setTactics: (tactics: TacticalSettings) => void;
  setPhases: (phases: PhaseSettings) => void;
  setKit: (kit: KitColors) => void;
  setLineupDisplay: (display: LineupDisplay) => void;
  setRosterDisplay: (display: RosterDisplay) => void;
  assignPlayer: (slotId: string, playerId: string | null) => void;
  setAssignments: (assignments: Record<string, string | null>) => void;
  setKeeperAtTop: (keeperAtTop: boolean) => void;
  setDarkMode: (darkMode: boolean) => void;
  setColorTheme: (colorTheme: ColorThemeId) => void;
  setTextSize: (textSize: AppTextSize) => void;
  setButtonSpacing: (spacing: AppButtonSpacing) => void;
  setButtonShape: (shape: AppButtonShape) => void;
  setButtonTexture: (texture: AppButtonTexture) => void;
  setButtonOutline: (outline: AppButtonOutline) => void;
  setInterfaceScale: (scale: InterfaceScale) => void;
  setTabBarSpacing: (spacing: TabBarSpacing) => void;
  setDateFormat: (format: AppDateFormat) => void;
  setScoreboardLabelMode: (mode: ScoreboardLabelMode) => void;
  setOurScoreSide: (side: OurScoreSide) => void;
  setScoreboardLayout: (layout: ScoreboardLayout) => void;
  setScoreboardShowPeriod: (show: boolean) => void;
  setScoreboardQuickStats: (stats: ScoreboardQuickStat[]) => void;
  setShowMinuteSubstitutionPlanning: (show: boolean) => void;
  setShowEventTrackingHeader: (show: boolean) => void;
  setCenterEventTeamLabels: (center: boolean) => void;
  setOtherEventsHeaderMode: (mode: OtherEventsHeaderMode) => void;
  setEventPlayerView: (view: EventPlayerView) => void;
  setWearableLayout: (layout: WearableLayout) => void;
  saveClubRestartRules: (clubId: string, ageGroups: TacticalAgeGroup[], rules: RestartRuleMap) => void;
  setAgeGroup: (ageGroup: TacticalAgeGroup | null) => void;
  setModelProfile: (profile: TacticalWeightProfile) => void;
  saveSeasonRoster: (input: SeasonRosterInput, empty?: boolean, rosterId?: string) => string | null;
  updateClubTeamIdentity: (
    clubId: string,
    teamId: string,
    input: Pick<SeasonRosterInput, 'clubName' | 'clubAbbreviation' | 'teamName' | 'teamAbbreviation'>
      & Partial<Pick<SeasonRosterInput,
        'clubAffiliation' | 'clubContactName' | 'clubContactPhone' | 'clubContactEmail'
        | 'teamCoachName' | 'teamCoachPhone' | 'teamCoachEmail'>>,
  ) => string | null;
  setTeamRatingsEnabled: (teamId: string, enabled: boolean) => void;
  setTeamFootFitPreferences: (teamId: string, preferences: FootFitPreferences) => void;
  setTeamHalfLengthMinutes: (teamId: string, minutes: number | null) => void;
  setTeamWarmupPlan: (teamId: string, warmupPlan: TeamWarmupPlan) => void;
  setTeamHomeVenue: (teamId: string, address: string, mapsUrl: string) => string | null;
  saveOpponent: (input: OpponentInput) => { opponent: OpponentRecord | null; error: string | null };
  loadTeam: (teamId: string) => void;
  deleteTeam: (teamId: string) => void;
  saveLineup: (name: string, lineupId?: string) => string | null;
  loadLineup: (lineupId: string) => void;
  deleteLineup: (lineupId: string) => void;
  transferPlayer: (
    playerId: string,
    targetTeamId: string,
    mode: 'copy' | 'move',
  ) => string | null;
  importMatches: (
    matches: GameDayMatch[],
    nextGameNumber?: number,
    opponents?: OpponentRecord[],
    customFormations?: Formation[],
    targetRosterId?: string,
  ) => { added: number; skipped: number; error?: string };
  importSeasonArchive: (archive: unknown, replaceExisting?: boolean) => {
    added: number;
    skipped: number;
    practicesAdded: number;
    error?: string;
  };
  importLineupArchive: (
    rosterId: string,
    savedLineups: unknown,
    customFormations: unknown,
  ) => {
    addedLineups: number;
    skippedLineups: number;
    addedFormations: number;
    skippedFormations: number;
    error?: string;
  };
  restoreBackup: (backup: unknown) => string | null;
  linkPlayerIdentities: (keepIdentityId: string, mergeIdentityId: string) => void;
  createMatch: () => string;
  selectMatch: (matchId: string) => void;
  updateMatch: (
    matchId: string,
    patch: Partial<Pick<GameDayMatch, 'opponentId' | 'opponentName' | 'opponentAbbreviation' | 'date' | 'time' | 'location' | 'locationMapsUrl' | 'opponentFormationId' | 'teamSide' | 'kitChoice' | 'periodFormat' | 'opponentRoster' | 'absentPlayerIds' | 'lineupFormationId' | 'starterAssignments' | 'actions' | 'opponentEvents'>>,
  ) => void;
  setMatchElapsedSeconds: (matchId: string, elapsedSeconds: number) => void;
  setMatchClockTimeAndPeriod: (matchId: string, elapsedSeconds: number, status: MatchStatus) => void;
  setMatchStatus: (matchId: string, status: MatchStatus, halfLengthMinutes?: number) => void;
  startMatch: (matchId: string) => string | null;
  addMatchLineupPlan: (matchId: string, lineupId: string, timing: MatchLineupPlan['timing'], minute: number) => string | null;
  removeMatchLineupPlan: (matchId: string, planId: string) => void;
  applyMatchLineupPlan: (matchId: string, planId: string) => string | null;
  addMatchSubstitutionPlan: (matchId: string, playerOffId: string, playerOnId: string, minute: number) => string | null;
  queueMatchSubstitutions: (matchId: string, changes: { playerOffId: string; playerOnId: string }[]) => string | null;
  queueMatchLineupEditBatch: (matchId: string, edits: MatchLineupEdit[]) => string | null;
  removeMatchLineupEditBatch: (matchId: string, batchId: string, editId?: string) => void;
  applyMatchLineupEditBatch: (matchId: string, batchId: string, editId?: string) => string | null;
  removeMatchSubstitutionPlan: (matchId: string, planId: string) => void;
  applyMatchSubstitutionPlan: (matchId: string, planId: string) => string | null;
  stopMatchClock: (matchId: string, reason: ClockPauseReason) => void;
  resumeMatchClock: (matchId: string) => void;
  recordSubstitution: (matchId: string, playerOffId: string, playerOnId: string) => string | null;
  recordSubstitutions: (matchId: string, changes: { playerOffId: string; playerOnId: string }[], recordedAtMillis?: number, externalId?: string) => string | null;
  recordMatchLineupEdits: (matchId: string, edits: MatchLineupEdit[]) => string | null;
  applySavedLineupToMatch: (matchId: string, lineupId: string) => string | null;
  recordOpponentEvent: (
    matchId: string,
    type: OpponentMatchEvent['type'],
    recordedAt?: string,
    minute?: number,
    details?: Partial<Pick<OpponentMatchEvent, 'playerName' | 'infractionType' | 'card' | 'cardRecipientType' | 'saveType' | 'saveStances' | 'tackleType' | 'fouledPlayerName' | 'restartType' | 'restartTakerName' | 'restartTakerNumber' | 'notes' | 'onTarget'>>,
    externalId?: string,
    allowClosedMatch?: boolean,
  ) => string | null;
  updateOpponentShotTarget: (matchId: string, eventId: string, onTarget: boolean) => void;
  deleteOpponentEvent: (matchId: string, eventId: string) => void;
  deleteMatch: (matchId: string) => void;
  addGoal: (matchId: string, scorerPlayerId: string, assisterPlayerId: string | null, type: GoalType, notes?: string, recordedAt?: string, assistType?: AssistType | null, externalId?: string) => string | null;
  deleteGoal: (matchId: string, goalId: string) => void;
  addMatchAction: (matchId: string, input: NewMatchAction, recordedAt?: string, externalId?: string) => string | null;
  deleteMatchAction: (matchId: string, actionId: string) => void;
  createPracticeSession: (date?: string) => string | null;
  createPracticeSessions: (dates: string[], time: string | null) => string[];
  mergePracticeSessionsIntoRoster: (rosterId: string, sessions: unknown) => { added: number; skipped: number };
  updatePracticeSession: (
    sessionId: string,
    patch: Partial<Pick<PracticeSession, 'date' | 'time' | 'title' | 'notes' | 'attendance' | 'drills' | 'observations'>>,
  ) => void;
  deletePracticeSession: (sessionId: string) => void;
}

export const INITIAL_DATA: SquadData = {
  players: [],
  formationId: '4-3-3',
  tactics: { ...DEFAULT_TACTICS },
  phases: { ...DEFAULT_PHASES },
  kit: { ...DEFAULT_KIT },
  ageGroup: null,
  assignments: {},
  keeperAtTop: false,
  savedTeams: [],
  customFormations: [],
  activeTeamId: null,
  opponents: [],
  clubs: [],
  teams: [],
  seasons: [],
  savedLineups: [],
  activeLineupId: null,
  matches: [],
  practiceSessions: [],
  nextGameNumber: 1,
  activeMatchId: null,
  darkMode: true,
  colorTheme: 'field',
  appearanceVersion: 1,
  kitPaletteVersion: 1,
  lineupDisplay: { ...DEFAULT_LINEUP_DISPLAY },
  rosterDisplay: DEFAULT_ROSTER_DISPLAY,
  modelProfile: DEFAULT_WEIGHT_PROFILE,
  textSize: DEFAULT_APP_TEXT_SIZE,
  buttonSpacing: DEFAULT_APP_BUTTON_SPACING,
  buttonShape: DEFAULT_APP_BUTTON_SHAPE,
  buttonTexture: DEFAULT_APP_BUTTON_TEXTURE,
  buttonOutline: DEFAULT_APP_BUTTON_OUTLINE,
  interfaceScale: DEFAULT_INTERFACE_SCALE,
  tabBarSpacing: DEFAULT_TAB_BAR_SPACING,
  dateFormat: 'MDY',
  scoreboardLabelMode: 'home-away',
  ourScoreSide: 'right',
  scoreboardLayout: 'scores-up',
  scoreboardShowPeriod: false,
  scoreboardQuickStats: [],
  showMinuteSubstitutionPlanning: false,
  showEventTrackingHeader: true,
  centerEventTeamLabels: true,
  otherEventsHeaderMode: 'left',
  eventPlayerView: 'formation',
  wearableLayout: DEFAULT_WEARABLE_LAYOUT,
  clubRestartRules: {},
};

export const WEARABLE_SYNC_REVIEW_KEY = '@pitch-control/wearable-sync-review-state-v3';
export const WEARABLE_PROCESSED_EVENTS_KEY = '@pitch-control/wearable-processed-events-v1';
export const WEARABLE_AUTO_IMPORT_PAUSED_KEY = '@pitch-control/wearable-auto-import-paused-v1';
export const SquadContext = createContext<SquadContextValue | null>(null);
export interface SquadSelectorStore {
  snapshot: SquadContextValue | null;
  listeners: Set<() => void>;
  subscribe: (listener: () => void) => () => void;
}
export const SquadSelectorStoreContext = createContext<SquadSelectorStore | null>(null);

export function squadSelectionsEqual<T>(left: T, right: T): boolean {
  if (Object.is(left, right)) return true;
  if (
    !left ||
    !right ||
    typeof left !== 'object' ||
    typeof right !== 'object' ||
    Array.isArray(left) ||
    Array.isArray(right) ||
    Object.getPrototypeOf(left) !== Object.prototype ||
    Object.getPrototypeOf(right) !== Object.prototype
  ) {
    return false;
  }
  const leftRecord = left as Record<string, unknown>;
  const rightRecord = right as Record<string, unknown>;
  const leftKeys = Object.keys(leftRecord);
  const rightKeys = Object.keys(rightRecord);
  return leftKeys.length === rightKeys.length &&
    leftKeys.every((key) => Object.prototype.hasOwnProperty.call(rightRecord, key) &&
      Object.is(leftRecord[key], rightRecord[key]));
}

export function isPositionCode(value: unknown): value is PositionCode {
  return (
    typeof value === 'string' &&
    ['GK', 'LB', 'CB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'].includes(value)
  );
}

export function normalizeAgeGroup(value: unknown): TacticalAgeGroup | null {
  return TACTICAL_AGE_GROUPS.find((ageGroup) => ageGroup === value) ?? null;
}

export function normalizePlayer(value: unknown): Player | null {
  if (!value || typeof value !== 'object') return null;
  const player = value as Partial<Player>;
  if (
    typeof player.id !== 'string' ||
    typeof player.firstName !== 'string' ||
    typeof player.lastName !== 'string' ||
    typeof player.nickname !== 'string' ||
    typeof player.jerseyNumber !== 'string' ||
    typeof player.goalkeeper !== 'boolean' ||
    !Array.isArray(player.preferredPositions) ||
    !player.preferredPositions.every(isPositionCode) ||
    !Array.isArray(player.coachPositions) ||
    !player.coachPositions.every(isPositionCode) ||
    !player.ratings ||
    typeof player.ratings !== 'object'
  ) {
    return null;
  }

  const storedRatings = player.ratings as Partial<Record<AttributeKey, unknown>>;
  const ratings: PlayerRatings = { ...EMPTY_RATINGS };
  for (const { key } of Object.values(RATING_ATTRIBUTES).flat()) {
    const score = storedRatings[key];
    ratings[key] =
      typeof score === 'number' && Number.isInteger(score) && score >= 1 && score <= 99
        ? score
        : null;
  }
  return withPositionEligibility({
    id: player.id,
    identityId:
      typeof player.identityId === 'string' && player.identityId.trim()
        ? player.identityId.trim()
        : player.id,
    firstName: player.firstName,
    lastName: player.lastName,
    nickname: player.nickname,
    jerseyNumber: player.jerseyNumber,
    leftFoot: typeof player.leftFoot === 'boolean' ? player.leftFoot : false,
    rightFoot: typeof player.rightFoot === 'boolean' ? player.rightFoot : false,
    yearsExperience:
      typeof player.yearsExperience === 'number' &&
      Number.isInteger(player.yearsExperience) &&
      player.yearsExperience >= 0 &&
      player.yearsExperience <= 99
        ? player.yearsExperience
        : null,
    goalkeeper: player.goalkeeper,
    primaryPosition: normalizePrimaryPosition(player.primaryPosition),
    preferredPositions: [...player.preferredPositions],
    coachPositions: [...player.coachPositions],
    ratings,
  });
}

export function normalizeSnapshot(
  value: unknown,
  upgradePalette = false,
  fallbackProfile: TacticalWeightProfile = DEFAULT_WEIGHT_PROFILE,
): SquadSnapshot | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<SquadSnapshot>;
  let modelProfile = fallbackProfile;
  if (record.modelProfile !== undefined) {
    try {
      modelProfile = normalizeTacticalWeightProfile(record.modelProfile);
    } catch {
      modelProfile = fallbackProfile;
    }
  }
  const players = Array.isArray(record.players)
    ? record.players.map(normalizePlayer).filter((player): player is Player => player !== null)
    : [];
  const current = normalizeLineup(record, players);
  const savedLineups = normalizeSavedLineups(record.savedLineups, players, current);
  const activeLineupId = savedLineups.some((lineup) => lineup.id === record.activeLineupId)
    ? record.activeLineupId!
    : !Array.isArray(record.savedLineups) ? savedLineups[0]?.id ?? null : null;
  const matches = normalizeGameDayMatches(record.matches);
  const nextGameNumber = getNextGameNumber(matches, record.nextGameNumber);
  return {
    players,
    ...current,
    tactics: current.tactics ?? { ...DEFAULT_TACTICS },
    phases: current.phases ?? { ...DEFAULT_PHASES },
    kit: normalizeKit(record.kit, upgradePalette),
    ageGroup: modelProfile.ageGroup ?? normalizeAgeGroup(record.ageGroup),
    modelProfile,
    savedLineups,
    activeLineupId,
    matches,
    practiceSessions: normalizePracticeSessions(record.practiceSessions),
    nextGameNumber,
    activeMatchId: normalizeActiveMatchId(matches, record.activeMatchId),
  };
}

export function normalizeSavedTeam(
  value: unknown,
  upgradePalette = false,
  fallbackProfile: TacticalWeightProfile = DEFAULT_WEIGHT_PROFILE,
): SavedTeam | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Partial<SavedTeam>;
  const snapshot = normalizeSnapshot(record, upgradePalette, fallbackProfile);
  if (!snapshot || typeof record.id !== 'string' || !record.id || typeof record.name !== 'string') {
    return null;
  }
  const name = record.name.trim();
  if (!name) return null;
  return {
    ...snapshot,
    id: record.id,
    name,
    clubId: typeof record.clubId === 'string' ? record.clubId : '',
    teamId: typeof record.teamId === 'string' ? record.teamId : '',
    seasonId: typeof record.seasonId === 'string' ? record.seasonId : '',
    updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : '',
  };
}

export function mergeCustomFormationRecords(existing: Formation[], incoming: Formation[]): Formation[] {
  const byId = new Map(existing.map((formation) => [formation.id, formation]));
  for (const formation of incoming) {
    if (!byId.has(formation.id)) byId.set(formation.id, formation);
  }
  return normalizeCustomFormations([...byId.values()]);
}

export function sameSnapshotFields(team: SquadSnapshot, snapshot: TeamSnapshotData) {
  return team.players === snapshot.players &&
    team.formationId === snapshot.formationId &&
    team.tactics === snapshot.tactics &&
    team.phases === snapshot.phases &&
    team.kit === snapshot.kit &&
    team.ageGroup === snapshot.ageGroup &&
    team.modelProfile === snapshot.modelProfile &&
    team.assignments === snapshot.assignments &&
    team.keeperAtTop === snapshot.keeperAtTop &&
    team.savedLineups === snapshot.savedLineups &&
    team.activeLineupId === snapshot.activeLineupId &&
    team.matches === snapshot.matches &&
    team.practiceSessions === snapshot.practiceSessions &&
    team.nextGameNumber === snapshot.nextGameNumber &&
    team.activeMatchId === snapshot.activeMatchId;
}
