import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  loadLocalDataSnapshot,
  persistLocalDataSnapshot,
} from '@/data/localDataPersistence';
import {
  performanceNow,
  recordCoalescedPersistenceUpdate,
  recordStartupReady,
  recordWearablePoll,
} from '@/data/performanceDiagnostics';
import { AppState, Appearance, NativeEventEmitter, NativeModules, Platform } from 'react-native';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import {
  EMPTY_RATINGS,
  withPositionEligibility,
  normalizePrimaryPosition,
  FORMATIONS,
  getCustomFormations,
  normalizeCustomFormations,
  registerCustomFormations,
  RATING_ATTRIBUTES,
  type AttributeKey,
  type Formation,
  type Player,
  type PositionCode,
  type PlayerRatings,
} from '@/data/squad';
import {
  normalizeLineup, normalizeSavedLineups, pruneSavedLineups,
  type LineupState, type SavedLineup,
} from '@/data/lineups';
import { DEFAULT_TACTICS, normalizeTactics, type TacticalSettings } from '@/data/tactics';
import {
  DEFAULT_WEIGHT_PROFILE,
  normalizeTacticalWeightProfile,
  TACTICAL_AGE_GROUPS,
  type TacticalWeightProfile,
  type TacticalAgeGroup,
} from '@/data/weightProfiles';
import { getAgeWeightProfile } from '@/data/ageWeightProfiles';
import {
  DEFAULT_FOOT_FIT_PREFERENCES,
  footFitPreferencesForLegacyBackSetting,
  legacyBackFootSetting,
  normalizeFootFitPreferences,
  type FootFitPreferences,
} from '@/data/footFitPreferences';
import { DEFAULT_KIT, getKitForChoice, normalizeKit, type KitChoice, type KitColors } from '@/data/kit';
import { DEFAULT_PHASES, normalizePhases, type PhaseSettings } from '@/data/phases';
import { remapFormationAssignments } from '@/data/formationLayout';
import { DEFAULT_LINEUP_DISPLAY, normalizeLineupDisplay, type LineupDisplay } from '@/data/lineupDisplay';
import { DEFAULT_ROSTER_DISPLAY, normalizeRosterDisplay, type RosterDisplay } from '@/data/rosterDisplay';
import {
  createMatchEventId,
  createGameDayMatch,
  getMatchElapsedSeconds,
  getMatchOnField,
  getMatchStartingLineup,
  getNextGameNumber,
  isMatchClockPeriod,
  isMatchInProgress,
  normalizeMatchCaptainIds,
  normalizeActiveMatchId,
  normalizeGameDayMatches,
  pauseMatchClock as pauseGameClock,
  resumeMatchClock as resumeGameClock,
  startMatchClock,
  transitionMatchStatus,
  type GameDayMatch,
  type MatchAction,
  type NewMatchAction,
  type GoalType,
  type AssistType,
  type ClockPauseReason,
  type MatchGoal,
  type MatchStatus,
  type MatchStarter,
  type MatchSubstitution,
  type PlannedMatchSubstitution,
  type PlannedMatchLineupEdit,
  type OpponentMatchEvent,
  type CardRecipientType,
  type SaveStance,
  type TackleType,
} from '@/data/gameday';
import {
  createPracticeSession as makePracticeSession,
  mergePracticeSessions as mergePracticeSessionRecords,
  normalizePracticeSessions,
  type PracticeSession,
} from '@/data/practices';
import {
  getMatchLineupHistory,
  snapshotSavedLineup,
  validateMatchLineup,
  type MatchLineupChange,
  type MatchLineupEdit,
  type MatchLineupPlan,
} from '@/data/matchLineups';
import { normalizeColorTheme, type ColorThemeId } from '@/constants/colors';
import { activeTeamSnapshot, copyMatchForSnapshot, type TeamSnapshotData } from '@/data/teamSnapshot';
import {
  isValidDateValue,
  getGoogleMapsAddress,
  mergeOpponentDirectory,
  makeOrganizationId,
  normalizeGoogleMapsUrl,
  normalizeClubContactEmail,
  normalizeOpponents,
  normalizeOrganizationData,
  normalizeTeamWarmupPlan,
  normalizeUsPhoneNumber,
  normalizeTeamAbbreviation,
  seasonNameForStartDate,
  type ClubRecord,
  type OpponentInput,
  type OpponentRecord,
  type SeasonRecord,
  type SeasonRosterInput,
  type TeamRecord,
  type TeamWarmupPlan,
} from '@/data/organizations';
import {
  DEFAULT_APP_BUTTON_SPACING,
  DEFAULT_APP_BUTTON_OUTLINE,
  DEFAULT_APP_BUTTON_SHAPE,
  DEFAULT_APP_BUTTON_TEXTURE,
  DEFAULT_APP_TEXT_SIZE,
  DEFAULT_INTERFACE_SCALE,
  DEFAULT_TAB_BAR_SPACING,
  normalizeAppButtonOutline,
  normalizeAppButtonShape,
  normalizeAppButtonSpacing,
  normalizeAppButtonTexture,
  normalizeAppTextSize,
  normalizeInterfaceScale,
  normalizeTabBarSpacing,
  type AppButtonOutline,
  type AppButtonShape,
  type AppButtonSpacing,
  type AppButtonTexture,
  type AppTextSize,
  type InterfaceScale,
  type TabBarSpacing,
} from '@/constants/uiPreferences';
import { normalizeDateFormat, type AppDateFormat } from '@/data/dateFormat';
import { normalizeClubRestartRules, type ClubRestartRules, type RestartRuleMap } from '@/data/restartRules';
import {
  normalizeOurScoreSide,
  normalizeScoreboardLayout,
  normalizeScoreboardLabelMode,
  normalizeScoreboardQuickStats,
  normalizeScoreboardShowPeriod,
  type ScoreboardLayout,
  type OurScoreSide,
  type ScoreboardLabelMode,
  type ScoreboardQuickStat,
} from '@/data/scoreboardDisplay';
import { normalizeEventPlayerView, type EventPlayerView } from '@/data/eventPlayerView';
import { normalizeOtherEventsHeaderMode, type OtherEventsHeaderMode } from '@/data/otherEventsHeader';
import {
  applyWearableEventOnce,
  parseWearableInboxPayload,
  summarizeWearableEvent,
  type WearableEvent,
  type WearableSyncIssue,
} from '@/data/wearableSync';
import {
  DEFAULT_WEARABLE_LAYOUT,
  normalizeWearableLayout,
  type WearableLayout,
} from '@/data/wearableLayout';

interface SquadSnapshot extends LineupState {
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
interface SavedTeam extends SquadSnapshot {
  id: string;
  name: string;
  clubId: string;
  teamId: string;
  seasonId: string;
  updatedAt: string;
}
interface SquadData extends SquadSnapshot {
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
interface SquadContextValue extends SquadData {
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
const INITIAL_DATA: SquadData = {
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
const WEARABLE_SYNC_REVIEW_KEY = '@pitch-control/wearable-sync-review-state-v3';
const WEARABLE_PROCESSED_EVENTS_KEY = '@pitch-control/wearable-processed-events-v1';
const WEARABLE_AUTO_IMPORT_PAUSED_KEY = '@pitch-control/wearable-auto-import-paused-v1';
const SquadContext = createContext<SquadContextValue | null>(null);
interface SquadSelectorStore {
  snapshot: SquadContextValue | null;
  listeners: Set<() => void>;
  subscribe: (listener: () => void) => () => void;
}
const SquadSelectorStoreContext = createContext<SquadSelectorStore | null>(null);

function squadSelectionsEqual<T>(left: T, right: T): boolean {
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

function isPositionCode(value: unknown): value is PositionCode {
  return (
    typeof value === 'string' &&
    ['GK', 'LB', 'CB', 'RB', 'LWB', 'RWB', 'CDM', 'CM', 'CAM', 'LM', 'RM', 'LW', 'RW', 'ST', 'CF'].includes(value)
  );
}

function normalizeAgeGroup(value: unknown): TacticalAgeGroup | null {
  return TACTICAL_AGE_GROUPS.find((ageGroup) => ageGroup === value) ?? null;
}

function normalizePlayer(value: unknown): Player | null {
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

function normalizeSnapshot(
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

function normalizeSavedTeam(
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

function mergeCustomFormationRecords(existing: Formation[], incoming: Formation[]): Formation[] {
  const byId = new Map(existing.map((formation) => [formation.id, formation]));
  for (const formation of incoming) {
    if (!byId.has(formation.id)) byId.set(formation.id, formation);
  }
  return normalizeCustomFormations([...byId.values()]);
}

function sameSnapshotFields(team: SquadSnapshot, snapshot: TeamSnapshotData) {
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

export function SquadProvider({ children }: { children: ReactNode }) {
  const [data, setDataState] = useState<SquadData>(INITIAL_DATA);
  const dataRef = useRef(data);
  const persistenceQueueRef = useRef<Promise<void>>(Promise.resolve());
  const persistenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSnapshotRef = useRef<SquadData | null>(null);
  const startupStartedAtRef = useRef(performanceNow());
  const flushPendingSnapshotRef = useRef<() => void>(() => undefined);
  const selectorStoreRef = useRef<SquadSelectorStore | null>(null);
  if (!selectorStoreRef.current) {
    const listeners = new Set<() => void>();
    selectorStoreRef.current = {
      snapshot: null,
      listeners,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    };
  }
  const wearablePublishedContextRef = useRef('');
  const wearableContextPublishInFlightRef = useRef(false);
  const wearableContextPublishPendingRef = useRef(false);
  const wearablePublishContextRef = useRef<() => void>(() => undefined);
  const wearablePollInFlightRef = useRef(false);
  const wearablePollRequestedRef = useRef(false);
  const wearablePollRef = useRef<() => void>(() => undefined);
  const wearablePendingPollRef = useRef(true);
  const wearableLastContextRef = useRef('');
  const wearableProcessingIdsRef = useRef(new Set<string>());
  const wearableProcessedEventIdsRef = useRef(new Set<string>());
  const wearableReviewBacklogIdsRef = useRef(new Set<string>());
  const wearableReviewApprovedIdsRef = useRef(new Set<string>());
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [wearableSyncIssues, setWearableSyncIssues] = useState<WearableSyncIssue[]>([]);
  const [wearableSyncReviewReady, setWearableSyncReviewReady] = useState(false);
  const [wearableSyncReviewAccepted, setWearableSyncReviewAccepted] = useState(false);
  const [wearableSyncPaused, setWearableSyncPausedState] = useState(false);
  const [wearableSyncSettingsReady, setWearableSyncSettingsReady] = useState(false);
  const [wearableSyncReviewRequired, setWearableSyncReviewRequired] = useState(false);
  const [wearableSyncReviewItems, setWearableSyncReviewItems] = useState<WearableSyncIssue[]>([]);
  const storageBlocked = useRef(false);

  useEffect(() => {
    if (ready) recordStartupReady(performanceNow() - startupStartedAtRef.current);
  }, [ready]);

  useEffect(() => {
    let active = true;
    void Promise.all([
      AsyncStorage.getItem(WEARABLE_SYNC_REVIEW_KEY),
      AsyncStorage.getItem(WEARABLE_PROCESSED_EVENTS_KEY),
      AsyncStorage.getItem(WEARABLE_AUTO_IMPORT_PAUSED_KEY),
    ])
      .then(([reviewValue, processedValue, pausedValue]) => {
        if (!active) return;
        if (reviewValue) {
          const savedReview: unknown = JSON.parse(reviewValue);
          if (savedReview && typeof savedReview === 'object') {
            const review = savedReview as {
              accepted?: unknown;
              backlogIds?: unknown;
              approvedIds?: unknown;
            };
            wearableReviewBacklogIdsRef.current = new Set(
              Array.isArray(review.backlogIds)
                ? review.backlogIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
                : [],
            );
            wearableReviewApprovedIdsRef.current = new Set(
              Array.isArray(review.approvedIds)
                ? review.approvedIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
                : [],
            );
            setWearableSyncReviewAccepted(review.accepted === true);
          }
        }
        if (processedValue) {
          const ids: unknown = JSON.parse(processedValue);
          if (Array.isArray(ids)) {
            wearableProcessedEventIdsRef.current = new Set(
              ids.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(-5000),
            );
          }
        }
        setWearableSyncPausedState(pausedValue === 'true');
        setWearableSyncSettingsReady(true);
        setWearableSyncReviewReady(true);
      })
      .catch(() => {
        if (!active) return;
        setWearableSyncReviewAccepted(false);
        setWearableSyncPausedState(false);
        setWearableSyncSettingsReady(true);
        setWearableSyncReviewReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const setWearableSyncPaused = (paused: boolean) => {
    setWearableSyncPausedState(paused);
    void AsyncStorage.setItem(WEARABLE_AUTO_IMPORT_PAUSED_KEY, String(paused)).catch(() => {
      // Keep the setting for this session; it will default to active after a storage failure.
    });
  };

  const approveWearableSyncReview = (eventIds: string[]) => {
    const currentImportableIds = new Set(
      wearableSyncReviewItems
        .filter((item) => item.canImport && item.eventId)
        .map((item) => item.eventId as string),
    );
    const backlogIds = new Set(wearableReviewBacklogIdsRef.current);
    wearableSyncReviewItems.forEach((item) => {
      if (item.canImport && item.eventId) backlogIds.add(item.eventId);
    });
    const approvedIds = new Set(wearableReviewApprovedIdsRef.current);
    eventIds.forEach((eventId) => {
      if (currentImportableIds.has(eventId)) approvedIds.add(eventId);
    });
    wearableReviewBacklogIdsRef.current = backlogIds;
    wearableReviewApprovedIdsRef.current = approvedIds;
    const skippedItems = wearableSyncReviewItems.filter((item) =>
      item.canImport && item.eventId && !approvedIds.has(item.eventId),
    );
    setWearableSyncReviewAccepted(true);
    setWearableSyncReviewRequired(skippedItems.length > 0);
    setWearableSyncReviewItems(skippedItems);
    wearablePollRef.current();
    void AsyncStorage.setItem(WEARABLE_SYNC_REVIEW_KEY, JSON.stringify({
      accepted: true,
      backlogIds: [...backlogIds],
      approvedIds: [...approvedIds],
    })).catch(() => {
      // Keep the explicit approval for this session; review will be requested again after a restart.
    });
  };
  const discardWearableSyncReview = async (eventIds: string[]) => {
    const bridge = Platform.OS === 'android'
      ? NativeModules.PitchControlWearBridge as {
          acknowledgeEvent?: (eventId: string) => Promise<number>;
        } | undefined
      : undefined;
    if (!bridge?.acknowledgeEvent) {
      throw new Error('Watch queue controls are unavailable on this device.');
    }

    const reviewableIds = new Set(
      wearableSyncReviewItems
        .filter((item) => item.eventId)
        .map((item) => item.eventId as string),
    );
    const uniqueIds = [...new Set(eventIds)].filter((eventId) => reviewableIds.has(eventId));
    if (uniqueIds.length === 0) return 0;

    const discardedIds: string[] = [];
    const failures: string[] = [];
    for (const eventId of uniqueIds) {
      try {
        const deletedCount = await bridge.acknowledgeEvent(eventId);
        if (deletedCount === 0) {
          throw new Error('No matching queued event was found on the watch.');
        }
        discardedIds.push(eventId);
      } catch (error) {
        failures.push(error instanceof Error && error.message.trim()
          ? error.message
          : 'The watch event could not be removed.');
      }
    }

    if (discardedIds.length > 0) {
      const discarded = new Set(discardedIds);
      const backlogIds = new Set(wearableReviewBacklogIdsRef.current);
      const approvedIds = new Set(wearableReviewApprovedIdsRef.current);
      discardedIds.forEach((eventId) => {
        backlogIds.delete(eventId);
        approvedIds.delete(eventId);
      });
      wearableReviewBacklogIdsRef.current = backlogIds;
      wearableReviewApprovedIdsRef.current = approvedIds;
      const remaining = wearableSyncReviewItems.filter((item) =>
        !item.eventId || !discarded.has(item.eventId),
      );
      setWearableSyncReviewItems(remaining);
      setWearableSyncReviewRequired(remaining.length > 0);
      void AsyncStorage.setItem(WEARABLE_SYNC_REVIEW_KEY, JSON.stringify({
        accepted: wearableSyncReviewAccepted,
        backlogIds: [...backlogIds],
        approvedIds: [...approvedIds],
      })).catch(() => {
        // Watch-side deletion is complete; a stale review state is harmless and will be reconciled on the next poll.
      });
    }

    wearablePollRef.current();
    if (failures.length > 0) {
      throw new Error(
        `${discardedIds.length} removed; ${failures.length} could not be removed. ${failures[0]}`,
      );
    }
    return discardedIds.length;
  };

  const setData = (update: SquadData | ((previous: SquadData) => SquadData)) => {
    const nextData = typeof update === 'function'
      ? update(dataRef.current)
      : update;
    dataRef.current = nextData;
    setDataState(nextData);
  };
  const persistDataSnapshot = (snapshot: SquadData): Promise<void> => {
    const write = persistenceQueueRef.current
      .catch(() => undefined)
      .then(async () => {
        await persistLocalDataSnapshot(snapshot as unknown as Record<string, unknown>);
      });
    persistenceQueueRef.current = write.then(
      () => undefined,
      () => undefined,
    );
    return write;
  };
  const flushPendingSnapshot = () => {
    if (persistenceTimerRef.current) {
      clearTimeout(persistenceTimerRef.current);
      persistenceTimerRef.current = null;
    }
    const snapshot = pendingSnapshotRef.current;
    if (!snapshot || !ready || storageBlocked.current) return;
    pendingSnapshotRef.current = null;
    try {
      void persistDataSnapshot(snapshot)
        .then(() => {
          if (dataRef.current === snapshot) setStorageError(null);
        })
        .catch(() => {
          if (dataRef.current === snapshot) {
            setStorageError('Changes could not be saved to this device.');
          }
        });
    } catch {
      if (dataRef.current === snapshot) {
        setStorageError('Changes could not be saved to this device.');
      }
    }
  };
  flushPendingSnapshotRef.current = flushPendingSnapshot;

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flushPendingSnapshotRef.current();
    });
    return () => {
      subscription.remove();
      flushPendingSnapshotRef.current();
    };
  }, []);

  useEffect(() => {
    let active = true;
    loadLocalDataSnapshot()
      .then(async (loaded) => {
        if (!active) return;
        if (!loaded) {
          if (Platform.OS !== 'web') Appearance.setColorScheme('dark');
          return;
        }
        const saved = loaded;
        const customFormations = registerCustomFormations(saved.customFormations);
        const upgradePalette = saved.kitPaletteVersion !== 1;
        let legacyModelProfile = DEFAULT_WEIGHT_PROFILE;
        if (saved.modelProfile !== undefined) {
          try {
            legacyModelProfile = normalizeTacticalWeightProfile(saved.modelProfile);
          } catch {
            // Preserve the built-in scoring model when an old profile is invalid.
          }
        }
        const normalizedTeams = Array.isArray(saved.savedTeams)
          ? saved.savedTeams
              .map((team) => normalizeSavedTeam(team, upgradePalette, legacyModelProfile))
              .filter((team): team is SavedTeam => team !== null)
          : [];
        const seenTeamIds = new Set<string>();
        const uniqueRosters = normalizedTeams.filter((team) => {
          if (seenTeamIds.has(team.id)) return false;
          seenTeamIds.add(team.id);
          return true;
        });
        const organization = normalizeOrganizationData(
          { clubs: saved.clubs, teams: saved.teams, seasons: saved.seasons },
          uniqueRosters.map((roster) => ({
            id: roster.id,
            name: roster.name,
            clubId: roster.clubId,
            teamId: roster.teamId,
            seasonId: roster.seasonId,
          })),
        );
        const legacyOppositeFootPrefs = new Map<string, boolean>();
        if (Array.isArray(saved.savedTeams)) {
          for (const legacyRoster of saved.savedTeams) {
            if (!legacyRoster || typeof legacyRoster !== 'object') continue;
            const roster = legacyRoster as { teamId?: unknown; tactics?: { invertedFullbacks?: unknown } };
            if (typeof roster.teamId === 'string' && roster.tactics?.invertedFullbacks === true) {
              legacyOppositeFootPrefs.set(roster.teamId, true);
            }
          }
        }
        const teams = organization.teams.map((team) => {
          const importedTeam = Array.isArray(saved.teams)
            ? saved.teams.find((item) => item && typeof item === 'object' && (item as Partial<TeamRecord>).id === team.id) as Partial<TeamRecord> | undefined
            : undefined;
          if (importedTeam?.footFitPreferences && typeof importedTeam.footFitPreferences === 'object') {
            return team;
          }
          const legacyPreference = typeof importedTeam?.preferOppositeFootForBacks === 'boolean'
            ? importedTeam.preferOppositeFootForBacks
            : legacyOppositeFootPrefs.get(team.id) ?? false;
          const footFitPreferences = footFitPreferencesForLegacyBackSetting(legacyPreference);
          return {
            ...team,
            preferOppositeFootForBacks: legacyPreference,
            footFitPreferences,
          };
        });
        const rosterReferences = new Map(
          organization.rosterReferences.map((roster) => [roster.id, roster]),
        );
        const savedTeams = uniqueRosters.map((roster) => {
          const reference = rosterReferences.get(roster.id);
          return reference
            ? { ...roster, clubId: reference.clubId, teamId: reference.teamId, seasonId: reference.seasonId }
            : roster;
        });
        const activeTeamId =
          typeof saved.activeTeamId === 'string' &&
          savedTeams.some((team) => team.id === saved.activeTeamId)
            ? saved.activeTeamId
            : null;
        const activeTeam = savedTeams.find((team) => team.id === activeTeamId);
        const snapshot = normalizeSnapshot(activeTeam ?? saved, upgradePalette, legacyModelProfile) ?? {
          players: [],
          formationId: INITIAL_DATA.formationId,
          tactics: { ...DEFAULT_TACTICS },
          phases: { ...DEFAULT_PHASES },
          kit: { ...DEFAULT_KIT },
          ageGroup: null,
          modelProfile: DEFAULT_WEIGHT_PROFILE,
          assignments: {},
          keeperAtTop: INITIAL_DATA.keeperAtTop,
          savedLineups: [],
          activeLineupId: null,
          matches: [],
          practiceSessions: [],
          nextGameNumber: 1,
          activeMatchId: null,
        };
        // Apply the new dark default once to older installations.
        // Subsequent explicit light/dark choices remain saved.
        const darkMode = saved.appearanceVersion === 1 && typeof saved.darkMode === 'boolean'
          ? saved.darkMode
          : true;
        if (Platform.OS !== 'web') Appearance.setColorScheme(darkMode ? 'dark' : 'light');
        setData({
          ...snapshot,
          savedTeams,
          customFormations,
          activeTeamId,
          clubs: organization.clubs,
          teams,
          seasons: organization.seasons,
          opponents: normalizeOpponents(saved.opponents),
          darkMode,
          colorTheme: normalizeColorTheme(saved.colorTheme),
          appearanceVersion: 1,
          ageGroup: snapshot.ageGroup,
          kitPaletteVersion: 1,
          lineupDisplay: normalizeLineupDisplay(saved.lineupDisplay),
          rosterDisplay: normalizeRosterDisplay(saved.rosterDisplay),
          modelProfile: snapshot.modelProfile,
          textSize: normalizeAppTextSize(saved.textSize),
          buttonSpacing: normalizeAppButtonSpacing(saved.buttonSpacing),
          buttonShape: normalizeAppButtonShape(saved.buttonShape, saved.buttonStyle),
          buttonTexture: normalizeAppButtonTexture(saved.buttonTexture, saved.buttonStyle),
          buttonOutline: normalizeAppButtonOutline(saved.buttonOutline, saved.buttonStyle),
          interfaceScale: normalizeInterfaceScale(saved.interfaceScale),
          tabBarSpacing: normalizeTabBarSpacing(saved.tabBarSpacing),
          dateFormat: normalizeDateFormat(saved.dateFormat),
          scoreboardLabelMode: normalizeScoreboardLabelMode(saved.scoreboardLabelMode),
          ourScoreSide: normalizeOurScoreSide(saved.ourScoreSide),
          scoreboardLayout: normalizeScoreboardLayout(saved.scoreboardLayout),
          scoreboardShowPeriod: typeof saved.scoreboardShowPeriod === 'boolean'
            ? normalizeScoreboardShowPeriod(saved.scoreboardShowPeriod)
            : saved.scoreboardLayout === 'standard',
          scoreboardQuickStats: normalizeScoreboardQuickStats(saved.scoreboardQuickStats),
          showMinuteSubstitutionPlanning: typeof saved.showMinuteSubstitutionPlanning === 'boolean'
            ? saved.showMinuteSubstitutionPlanning
            : false,
          showEventTrackingHeader: typeof saved.showEventTrackingHeader === 'boolean' ? saved.showEventTrackingHeader : true,
          centerEventTeamLabels: typeof saved.centerEventTeamLabels === 'boolean' ? saved.centerEventTeamLabels : true,
          otherEventsHeaderMode: normalizeOtherEventsHeaderMode(saved.otherEventsHeaderMode),
          eventPlayerView: normalizeEventPlayerView(saved.eventPlayerView),
          wearableLayout: normalizeWearableLayout(saved.wearableLayout),
          clubRestartRules: normalizeClubRestartRules(saved.clubRestartRules),
        });
      })
      .catch(() => {
        storageBlocked.current = true;
        if (active) setStorageError('Saved team data could not be read from this device.');
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!ready || storageBlocked.current) return;
    pendingSnapshotRef.current = data;
    if (persistenceTimerRef.current) {
      recordCoalescedPersistenceUpdate();
      clearTimeout(persistenceTimerRef.current);
    }
    persistenceTimerRef.current = setTimeout(() => {
      persistenceTimerRef.current = null;
      flushPendingSnapshotRef.current();
    }, 400);
    return () => {
      if (persistenceTimerRef.current) {
        clearTimeout(persistenceTimerRef.current);
        persistenceTimerRef.current = null;
      }
    };
  }, [data, ready]);

  const beginEdit = () => {
    storageBlocked.current = false;
    setStorageError(null);
  };
  const snapshotOf = (source: SquadSnapshot): SquadSnapshot => ({
    players: source.players,
    formationId: source.formationId,
    tactics: { ...source.tactics },
    phases: { ...source.phases },
    kit: { ...source.kit },
    ageGroup: source.ageGroup,
    modelProfile: source.modelProfile,
    assignments: source.assignments,
    keeperAtTop: source.keeperAtTop,
    savedLineups: source.savedLineups,
    activeLineupId: source.activeLineupId,
    matches: source.matches.map(copyMatchForSnapshot),
    practiceSessions: normalizePracticeSessions(source.practiceSessions),
    nextGameNumber: source.nextGameNumber,
    activeMatchId: source.activeMatchId,
  });
  const saveActiveTeamSnapshot = (next: SquadData, previous?: SquadData): SquadData => {
    if (!next.activeTeamId) return next;
    const activeIndex = next.savedTeams.findIndex((team) => team.id === next.activeTeamId);
    if (activeIndex < 0) return next;
    const snapshot = previous ? activeTeamSnapshot(previous, next) : snapshotOf(next);
    const currentTeam = next.savedTeams[activeIndex];
    if (previous && sameSnapshotFields(currentTeam, snapshot)) return next;
    const savedTeams = next.savedTeams.slice();
    savedTeams[activeIndex] = {
      ...currentTeam,
      ...snapshot,
      updatedAt: new Date().toISOString(),
    };
    return { ...next, savedTeams };
  };
  const updateSquad = (update: (previous: SquadData) => SquadData) => {
    beginEdit();
    setData((previous) => {
      const next = update(previous);
      if (next === previous) return previous;
      const savedLineups = next.savedLineups === previous.savedLineups && next.players === previous.players
        ? next.savedLineups
        : pruneSavedLineups(next.savedLineups, next.players);
      return saveActiveTeamSnapshot(
        savedLineups === next.savedLineups ? next : { ...next, savedLineups },
        previous,
      );
    });
  };
  const clearPlayerFromAssignments = (
    assignments: Record<string, string | null>,
    playerId: string,
  ) =>
    Object.fromEntries(
      Object.entries(assignments).map(([slotId, id]) => [
        slotId,
        id === playerId ? null : id,
      ]),
    );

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
  const setDarkMode = (darkMode: boolean) => {
    beginEdit();
    if (Platform.OS !== 'web') Appearance.setColorScheme(darkMode ? 'dark' : 'light');
    setData((previous) => ({ ...previous, darkMode }));
  };
  const setColorTheme = (colorTheme: ColorThemeId) => {
    beginEdit();
    setData((previous) => ({ ...previous, colorTheme: normalizeColorTheme(colorTheme) }));
  };
  const setTextSize = (textSize: AppTextSize) => {
    beginEdit();
    setData((previous) => ({ ...previous, textSize: normalizeAppTextSize(textSize) }));
  };
  const setButtonSpacing = (buttonSpacing: AppButtonSpacing) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      buttonSpacing: normalizeAppButtonSpacing(buttonSpacing),
    }));
  };
  const setButtonShape = (buttonShape: AppButtonShape) => {
    beginEdit();
    setData((previous) => ({ ...previous, buttonShape: normalizeAppButtonShape(buttonShape) }));
  };
  const setButtonTexture = (buttonTexture: AppButtonTexture) => {
    beginEdit();
    setData((previous) => ({ ...previous, buttonTexture: normalizeAppButtonTexture(buttonTexture) }));
  };
  const setButtonOutline = (buttonOutline: AppButtonOutline) => {
    beginEdit();
    setData((previous) => ({ ...previous, buttonOutline: normalizeAppButtonOutline(buttonOutline) }));
  };
  const setInterfaceScale = (interfaceScale: InterfaceScale) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      interfaceScale: normalizeInterfaceScale(interfaceScale),
    }));
  };
  const setTabBarSpacing = (tabBarSpacing: TabBarSpacing) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      tabBarSpacing: normalizeTabBarSpacing(tabBarSpacing),
    }));
  };
  const setDateFormat = (dateFormat: AppDateFormat) => {
    beginEdit();
    setData((previous) => ({ ...previous, dateFormat: normalizeDateFormat(dateFormat) }));
  };
  const setScoreboardLabelMode = (scoreboardLabelMode: ScoreboardLabelMode) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      scoreboardLabelMode: normalizeScoreboardLabelMode(scoreboardLabelMode),
    }));
  };
  const setOurScoreSide = (ourScoreSide: OurScoreSide) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      ourScoreSide: normalizeOurScoreSide(ourScoreSide),
    }));
  };
  const setScoreboardLayout = (scoreboardLayout: ScoreboardLayout) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      scoreboardLayout: normalizeScoreboardLayout(scoreboardLayout),
    }));
  };
  const setScoreboardShowPeriod = (scoreboardShowPeriod: boolean) => {
    beginEdit();
    setData((previous) => ({ ...previous, scoreboardShowPeriod: !!scoreboardShowPeriod }));
  };
  const setScoreboardQuickStats = (scoreboardQuickStats: ScoreboardQuickStat[]) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      scoreboardQuickStats: normalizeScoreboardQuickStats(scoreboardQuickStats),
    }));
  };
  const setShowMinuteSubstitutionPlanning = (showMinuteSubstitutionPlanning: boolean) => {
    beginEdit();
    setData((previous) => ({ ...previous, showMinuteSubstitutionPlanning: !!showMinuteSubstitutionPlanning }));
  };
  const setShowEventTrackingHeader = (showEventTrackingHeader: boolean) => {
    beginEdit();
    setData((previous) => ({ ...previous, showEventTrackingHeader: !!showEventTrackingHeader }));
  };
  const setCenterEventTeamLabels = (centerEventTeamLabels: boolean) => {
    beginEdit();
    setData((previous) => ({ ...previous, centerEventTeamLabels: !!centerEventTeamLabels }));
  };
  const setOtherEventsHeaderMode = (otherEventsHeaderMode: OtherEventsHeaderMode) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      otherEventsHeaderMode: normalizeOtherEventsHeaderMode(otherEventsHeaderMode),
    }));
  };
  const setEventPlayerView = (eventPlayerView: EventPlayerView) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      eventPlayerView: normalizeEventPlayerView(eventPlayerView),
    }));
  };
  const setWearableLayout = (wearableLayout: WearableLayout) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      wearableLayout: normalizeWearableLayout(wearableLayout),
    }));
  };
  const saveClubRestartRules = (clubId: string, ageGroups: TacticalAgeGroup[], rules: RestartRuleMap) => {
    if (!clubId || !ageGroups.length) return;
    beginEdit();
    setData((previous) => {
      const next = { ...normalizeClubRestartRules(previous.clubRestartRules) };
      const clubRules = { ...(next[clubId] ?? {}) };
      for (const ageGroup of ageGroups) {
        clubRules[ageGroup] = { ...(clubRules[ageGroup] ?? {}), ...rules };
      }
      next[clubId] = clubRules;
      return { ...previous, clubRestartRules: next };
    });
  };
  const setModelProfile = (profile: TacticalWeightProfile) => {
    const normalizedProfile = normalizeTacticalWeightProfile(profile);
    updateSquad((previous) => ({
      ...previous,
      ageGroup: normalizedProfile.ageGroup ?? null,
      modelProfile: normalizedProfile,
    }));
  };
  const setAgeGroup = (ageGroup: TacticalAgeGroup | null) => {
    const modelProfile = ageGroup ? getAgeWeightProfile(ageGroup) : DEFAULT_WEIGHT_PROFILE;
    updateSquad((previous) => ({ ...previous, ageGroup, modelProfile }));
  };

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
    if (!backup || typeof backup !== 'object' || Array.isArray(backup)) {
      return 'The backup file is not valid.';
    }
    const envelope = backup as Record<string, unknown>;
    if (
      envelope.format !== 'pitch-control-backup' ||
      envelope.version !== 1 ||
      !envelope.data ||
      typeof envelope.data !== 'object' ||
      Array.isArray(envelope.data)
    ) {
      return 'This is not a supported Pitch Control backup.';
    }
    const saved = envelope.data as Record<string, unknown>;
    if (!Array.isArray(saved.savedTeams) || !Array.isArray(saved.players)) {
      return 'The backup is missing its roster data.';
    }
    const previousCustomFormations = getCustomFormations();
    const customFormations = normalizeCustomFormations(saved.customFormations);
    registerCustomFormations(customFormations);
    const failRestore = (message: string) => {
      registerCustomFormations(previousCustomFormations);
      return message;
    };
    const upgradePalette = saved.kitPaletteVersion !== 1;
    let fallbackProfile = DEFAULT_WEIGHT_PROFILE;
    if (saved.modelProfile !== undefined) {
      try {
        fallbackProfile = normalizeTacticalWeightProfile(saved.modelProfile);
      } catch {
        return failRestore('The backup contains an invalid scoring profile.');
      }
    }
    const normalizedRosters = saved.savedTeams
      .map((team) => normalizeSavedTeam(team, upgradePalette, fallbackProfile))
      .filter((team): team is SavedTeam => team !== null);
    if (normalizedRosters.length !== saved.savedTeams.length) {
      return failRestore('Some rosters in this backup are incomplete or invalid. No data was changed.');
    }
    const seenIds = new Set<string>();
    if (normalizedRosters.some((team) => {
      if (seenIds.has(team.id)) return true;
      seenIds.add(team.id);
      return false;
    })) {
      return failRestore('This backup contains duplicate roster IDs.');
    }
    const organization = normalizeOrganizationData(
      { clubs: saved.clubs, teams: saved.teams, seasons: saved.seasons },
      normalizedRosters.map((roster) => ({
        id: roster.id,
        name: roster.name,
        clubId: roster.clubId,
        teamId: roster.teamId,
        seasonId: roster.seasonId,
      })),
    );
    const references = new Map(organization.rosterReferences.map((item) => [item.id, item]));
    const savedTeams = normalizedRosters.map((roster) => {
      const reference = references.get(roster.id);
      return reference
        ? { ...roster, clubId: reference.clubId, teamId: reference.teamId, seasonId: reference.seasonId }
        : roster;
    });
    const activeTeamId = typeof saved.activeTeamId === 'string' &&
      savedTeams.some((team) => team.id === saved.activeTeamId)
      ? saved.activeTeamId
      : null;
    const activeTeam = savedTeams.find((team) => team.id === activeTeamId);
    const snapshot = normalizeSnapshot(activeTeam ?? saved, upgradePalette, fallbackProfile);
    if (!snapshot) return failRestore('The backup does not include a valid current roster.');

    beginEdit();
    setData({
      ...snapshot,
      savedTeams,
      customFormations,
      activeTeamId,
      clubs: organization.clubs,
      teams: organization.teams,
      seasons: organization.seasons,
      opponents: normalizeOpponents(saved.opponents),
      darkMode: typeof saved.darkMode === 'boolean' ? saved.darkMode : INITIAL_DATA.darkMode,
      colorTheme: normalizeColorTheme(saved.colorTheme),
      appearanceVersion: 1,
      kitPaletteVersion: 1,
      lineupDisplay: normalizeLineupDisplay(saved.lineupDisplay),
      rosterDisplay: normalizeRosterDisplay(saved.rosterDisplay),
      textSize: normalizeAppTextSize(saved.textSize),
      buttonSpacing: normalizeAppButtonSpacing(saved.buttonSpacing),
      buttonShape: normalizeAppButtonShape(saved.buttonShape, saved.buttonStyle),
      buttonTexture: normalizeAppButtonTexture(saved.buttonTexture, saved.buttonStyle),
      buttonOutline: normalizeAppButtonOutline(saved.buttonOutline, saved.buttonStyle),
      interfaceScale: normalizeInterfaceScale(saved.interfaceScale),
      tabBarSpacing: normalizeTabBarSpacing(saved.tabBarSpacing),
      dateFormat: normalizeDateFormat(saved.dateFormat),
      scoreboardLabelMode: normalizeScoreboardLabelMode(saved.scoreboardLabelMode),
      ourScoreSide: normalizeOurScoreSide(saved.ourScoreSide),
      scoreboardLayout: normalizeScoreboardLayout(saved.scoreboardLayout),
      scoreboardShowPeriod: typeof saved.scoreboardShowPeriod === 'boolean'
        ? normalizeScoreboardShowPeriod(saved.scoreboardShowPeriod)
        : saved.scoreboardLayout === 'standard',
      scoreboardQuickStats: normalizeScoreboardQuickStats(saved.scoreboardQuickStats),
      showMinuteSubstitutionPlanning: typeof saved.showMinuteSubstitutionPlanning === 'boolean'
        ? saved.showMinuteSubstitutionPlanning
        : false,
      showEventTrackingHeader: typeof saved.showEventTrackingHeader === 'boolean' ? saved.showEventTrackingHeader : true,
      centerEventTeamLabels: typeof saved.centerEventTeamLabels === 'boolean' ? saved.centerEventTeamLabels : true,
      otherEventsHeaderMode: normalizeOtherEventsHeaderMode(saved.otherEventsHeaderMode),
      eventPlayerView: normalizeEventPlayerView(saved.eventPlayerView),
      wearableLayout: normalizeWearableLayout(saved.wearableLayout),
      clubRestartRules: normalizeClubRestartRules(saved.clubRestartRules),
    });
    if (Platform.OS !== 'web') {
      Appearance.setColorScheme(typeof saved.darkMode === 'boolean' && saved.darkMode ? 'dark' : 'light');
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
  const createPracticeSessionRecord = (date?: string): string | null => {
    if (!data.activeTeamId) return null;
    const session = makePracticeSession(data.players, date);
    updateSquad((previous) => ({
      ...previous,
      practiceSessions: [session, ...previous.practiceSessions],
    }));
    return session.id;
  };
  const createPracticeSessions = (dates: string[], time: string | null): string[] => {
    if (!data.activeTeamId) return [];
    const sessions = dates.map((date) => ({
      ...makePracticeSession(data.players, date),
      time,
    }));
    if (!sessions.length) return [];
    updateSquad((previous) => ({
      ...previous,
      practiceSessions: normalizePracticeSessions([...sessions, ...previous.practiceSessions]),
    }));
    return sessions.map(({ id }) => id);
  };
  const mergePracticeSessionsIntoRoster = (rosterId: string, sessions: unknown) => {
    const roster = data.savedTeams.find((team) => team.id === rosterId);
    if (!roster) return { added: 0, skipped: 0 };
    const existingSessions = data.activeTeamId === rosterId ? data.practiceSessions : roster.practiceSessions;
    const existingIds = new Set(existingSessions.map(({ id }) => id));
    const initialMerge = mergePracticeSessionRecords(existingSessions, sessions);
    const additions = initialMerge.sessions.filter(({ id }) => !existingIds.has(id));
    if (!additions.length) return { added: 0, skipped: initialMerge.skipped };

    beginEdit();
    setData((previous) => {
      const target = previous.savedTeams.find((team) => team.id === rosterId);
      if (!target) return previous;
      const currentSessions = previous.activeTeamId === rosterId
        ? previous.practiceSessions
        : target.practiceSessions;
      const mergedSessions = mergePracticeSessionRecords(currentSessions, additions).sessions;
      const updatedAt = new Date().toISOString();
      const savedTeams = previous.savedTeams.map((team) => team.id === rosterId
        ? { ...team, practiceSessions: mergedSessions, updatedAt }
        : team);
      return previous.activeTeamId === rosterId
        ? { ...previous, practiceSessions: mergedSessions, savedTeams }
        : { ...previous, savedTeams };
    });
    return { added: initialMerge.added, skipped: initialMerge.skipped };
  };
  const importLineupArchive = (
    rosterId: string,
    rawLineups: unknown,
    rawCustomFormations: unknown,
  ) => {
    const emptyResult = {
      addedLineups: 0,
      skippedLineups: 0,
      addedFormations: 0,
      skippedFormations: 0,
    };
    if (data.activeTeamId !== rosterId) {
      return { ...emptyResult, error: 'Select the matching saved roster before importing lineups.' };
    }
    if (!Array.isArray(rawLineups) || !Array.isArray(rawCustomFormations)) {
      return { ...emptyResult, error: 'The lineup archive is incomplete.' };
    }
    const incomingFormations = normalizeCustomFormations(rawCustomFormations);
    if (incomingFormations.length !== rawCustomFormations.length) {
      return { ...emptyResult, error: 'Some custom formations in this file are invalid. No data was changed.' };
    }
    const existingFormations = getCustomFormations();
    const conflictingFormation = incomingFormations.find((formation) => {
      const existing = existingFormations.find((candidate) => candidate.id === formation.id);
      return existing && JSON.stringify(existing) !== JSON.stringify(formation);
    });
    if (conflictingFormation) {
      return {
        ...emptyResult,
        error: `Custom formation “${conflictingFormation.name}” has a different definition on this device. No data was changed.`,
      };
    }
    const mergedFormations = mergeCustomFormationRecords(existingFormations, incomingFormations);
    let normalizedLineups: SavedLineup[] = [];
    let validationError: string | null = null;
    try {
      registerCustomFormations(mergedFormations);
      const playerIds = new Set(data.players.map((player) => player.id));
      const lineupIds = new Set<string>();
      for (const value of rawLineups) {
        if (!value || typeof value !== 'object' || Array.isArray(value)) {
          validationError = 'Some saved lineups in this file are invalid. No data was changed.';
          break;
        }
        const lineup = value as Partial<SavedLineup>;
        if (
          typeof lineup.id !== 'string' ||
          !lineup.id ||
          lineupIds.has(lineup.id) ||
          typeof lineup.name !== 'string' ||
          !lineup.name.trim() ||
          typeof lineup.formationId !== 'string' ||
          !lineup.assignments ||
          typeof lineup.assignments !== 'object' ||
          Array.isArray(lineup.assignments)
        ) {
          validationError = 'Some saved lineups in this file are incomplete or duplicated. No data was changed.';
          break;
        }
        lineupIds.add(lineup.id);
        const formation = FORMATIONS.find((candidate) => candidate.id === lineup.formationId);
        if (!formation) {
          validationError = `Formation for “${lineup.name}” is missing from this file. No data was changed.`;
          break;
        }
        const slotIds = new Set(formation.rows.flatMap((row) => row.slots.map((slot) => slot.id)));
        const assignedPlayers = new Set<string>();
        for (const [slotId, playerId] of Object.entries(lineup.assignments)) {
          if (!slotIds.has(slotId) || (playerId !== null && typeof playerId !== 'string')) {
            validationError = `Lineup “${lineup.name}” contains an invalid position assignment. No data was changed.`;
            break;
          }
          if (typeof playerId === 'string') {
            if (!playerIds.has(playerId) || assignedPlayers.has(playerId)) {
              validationError = `Lineup “${lineup.name}” refers to a missing or repeated player. Select the matching roster and try again.`;
              break;
            }
            assignedPlayers.add(playerId);
          }
        }
        if (validationError) break;
      }
      if (!validationError) {
        normalizedLineups = normalizeSavedLineups(
          rawLineups,
          data.players,
          normalizeLineup(data, data.players),
        );
        if (normalizedLineups.length !== rawLineups.length) {
          validationError = 'Some saved lineups could not be read. No data was changed.';
        }
      }
    } finally {
      registerCustomFormations(existingFormations);
    }
    if (validationError) return { ...emptyResult, error: validationError };

    const existingLineupIds = new Set(data.savedLineups.map((lineup) => lineup.id));
    const additions = normalizedLineups.filter((lineup) => !existingLineupIds.has(lineup.id));
    const skippedLineups = normalizedLineups.length - additions.length;
    const addedFormations = mergedFormations.length - existingFormations.length;
    const skippedFormations = incomingFormations.length - addedFormations;
    if (additions.length || addedFormations) {
      beginEdit();
      registerCustomFormations(mergedFormations);
      setData((previous) => {
        if (previous.activeTeamId !== rosterId) return previous;
        return saveActiveTeamSnapshot({
          ...previous,
          customFormations: mergedFormations,
          savedLineups: normalizeSavedLineups(
            [...previous.savedLineups, ...additions],
            previous.players,
            normalizeLineup(previous, previous.players),
          ),
        }, previous);
      });
    }
    return { addedLineups: additions.length, skippedLineups, addedFormations, skippedFormations };
  };
  const updatePracticeSession = (
    sessionId: string,
    patch: Partial<Pick<PracticeSession, 'date' | 'time' | 'title' | 'notes' | 'attendance' | 'drills' | 'observations'>>,
  ) => updateSquad((previous) => {
    if (!previous.practiceSessions.some((session) => session.id === sessionId)) return previous;
    const updatedAt = new Date().toISOString();
    return {
      ...previous,
      practiceSessions: normalizePracticeSessions(previous.practiceSessions.map((session) =>
        session.id === sessionId
          ? { ...session, ...patch, id: session.id, createdAt: session.createdAt, updatedAt }
          : session)),
    };
  });
  const deletePracticeSession = (sessionId: string) =>
    updateSquad((previous) => ({
      ...previous,
      practiceSessions: previous.practiceSessions.filter((session) => session.id !== sessionId),
    }));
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

  const wearableActionHandlersRef = useRef({
    addGoal,
    addMatchAction,
    recordOpponentEvent,
    recordSubstitutions,
    resumeMatchClock,
    selectMatch,
    stopMatchClock,
  });
  wearableActionHandlersRef.current = {
    addGoal,
    addMatchAction,
    recordOpponentEvent,
    recordSubstitutions,
    resumeMatchClock,
    selectMatch,
    stopMatchClock,
  };

  const watchSavedTeamName = data.savedTeams.find((item) =>
    item.id === data.activeTeamId || item.teamId === data.activeTeamId,
  )?.name;
  const watchTeam = data.teams.find((item) => item.id === data.activeTeamId);
  const watchTeamName = watchTeam?.name ?? watchSavedTeamName ?? 'Our Team';
  const watchTeamAbbreviation = watchTeam?.abbreviation ?? '';

  const wearableContextJson = useMemo(() => {
    const toWatchMatch = (item: GameDayMatch) => {
      const onField = getMatchOnField(item);
      const currentKeeperId = onField.find((entry) => entry.positionCode === 'GK')?.playerId ?? null;
      const availablePlayers = data.players.filter((player) =>
        !item.absentPlayerIds.includes(player.id),
      );
      return {
        id: item.id,
        gameNumber: item.gameNumber,
        opponentName: item.opponentName || 'Opponent',
        opponentAbbreviation: item.opponentAbbreviation,
        teamSide: item.teamSide,
        date: item.date,
        time: item.time,
        status: item.status,
        ourScore: item.goals.length,
        theirScore: item.opponentEvents.filter((event) => event.type === 'goal').length,
        elapsedSeconds: item.elapsedSeconds,
        clockStartedAt: item.clockStartedAt,
        clockPauseReason: item.clockPauseReason,
        periodFormat: item.periodFormat,
        isInProgress: isMatchInProgress(item.status),
        currentKeeperId,
        opponentRoster: (item.opponentRoster ?? []).slice(0, 100),
        goalEventIds: [
          ...item.goals.map((goal) => goal.id),
          ...item.opponentEvents
            .filter((event) => event.type === 'goal')
            .map((event) => event.id),
        ].slice(-500),
        players: availablePlayers.slice(0, 100).map((player) => ({
          id: player.id,
          name: player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player',
          isOnField: onField.some((entry) => entry.playerId === player.id),
          isGoalkeeper: currentKeeperId === player.id,
        })),
      };
    };
    const activeMatches = data.matches.filter((item) => item.id === data.activeMatchId);
    const otherMatches = data.matches.filter((item) =>
      item.id !== data.activeMatchId &&
      (isMatchInProgress(item.status) || item.status === 'scheduled'),
    );
    const matchList = [...activeMatches, ...otherMatches.slice(-99)];
    const watchMatches = matchList.map(toWatchMatch);
    const selectedWatchMatch = watchMatches.find((item) => item.id === data.activeMatchId) ?? null;
    return JSON.stringify({
      version: 3,
      teamName: watchTeamName,
      teamAbbreviation: watchTeamAbbreviation,
      scoreboardLabelMode: data.scoreboardLabelMode,
      ourScoreSide: data.ourScoreSide,
      wearableLayout: data.wearableLayout,
      activeMatchId: data.activeMatchId,
      match: selectedWatchMatch,
      matches: watchMatches,
      players: selectedWatchMatch?.players ?? [],
    });
  }, [
    data.matches,
    data.activeMatchId,
    data.players,
    data.scoreboardLabelMode,
    data.ourScoreSide,
    data.wearableLayout,
    watchTeamName,
    watchTeamAbbreviation,
  ]);

  useEffect(() => {
    if (Platform.OS !== 'android' || !ready || storageBlocked.current) return;
    const bridge = NativeModules.PitchControlWearBridge as {
      syncContext?: (json: string) => Promise<void>;
      getPendingEvents?: () => Promise<string>;
      acknowledgeEvent?: (eventId: string) => Promise<number>;
    } | undefined;
    if (!bridge?.syncContext || !bridge.getPendingEvents || !bridge.acknowledgeEvent) return;

    const eventEmitter = new NativeEventEmitter(NativeModules.PitchControlWearBridge);
    let cancelled = false;
    const publishContext = async () => {
      if (wearableContextPublishInFlightRef.current) {
        wearableContextPublishPendingRef.current = true;
        return;
      }
      wearableContextPublishPendingRef.current = false;
      const json = wearableContextJson;
      if (json.length > 256_000) {
        const issue: WearableSyncIssue = {
          key: 'wearable-context-size-limit',
          eventId: null,
          kind: 'Watch context',
          matchId: null,
          recordedAt: null,
          reason: 'This roster and match context is too large to send to the watch. Reduce the number of saved players or matches on this team.',
          summary: null,
        };
        setWearableSyncIssues((previous) =>
          previous.some((item) => item.key === issue.key)
            ? previous
            : [...previous.slice(-99), issue],
        );
        return;
      }
      setWearableSyncIssues((previous) =>
        previous.filter((item) => item.key !== 'wearable-context-size-limit'),
      );
      if (json === wearablePublishedContextRef.current) return;
      wearableContextPublishInFlightRef.current = true;
      try {
        await bridge.syncContext!(json);
        if (!cancelled) wearablePublishedContextRef.current = json;
      } catch {
        // Keep the last successful payload so the next publish trigger can retry.
      } finally {
        wearableContextPublishInFlightRef.current = false;
        if (wearableContextPublishPendingRef.current) {
          wearableContextPublishPendingRef.current = false;
          wearablePublishContextRef.current();
        }
      }
    };
    wearablePublishContextRef.current = () => {
      void publishContext();
    };

    const importEvent = (event: WearableEvent): string | null => {
      const actionHandlers = wearableActionHandlersRef.current;
      const match = dataRef.current.matches.find((item) => item.id === event.matchId);
      if (!match) return 'The watch event is waiting for its match to be available on this phone.';
      const recordedAt = event.recordedAt;
      const recordedMs = new Date(recordedAt).getTime();
      const minute = event.minute ?? Math.floor(getMatchElapsedSeconds(match, recordedMs) / 60);
      const baseId = `wear_${event.id}`;
      const hasId = (id: string) =>
        match.goals.some((entry) => entry.id === id) ||
        match.actions.some((entry) => entry.id === id) ||
        match.substitutions.some((entry) => entry.id === id) ||
        match.opponentEvents.some((entry) => entry.id === id);
      const ownPlayer = (id: string | null) => id
        ? dataRef.current.players.find((player) => player.id === id &&
          !match.absentPlayerIds.includes(player.id))
        : undefined;
      const opponentDetails = (playerName: string | null = event.opponentPlayerName) => ({
        playerName,
      });
      const addAction = (
        type: NewMatchAction['type'],
        id: string,
        playerId: string,
        extra: Partial<NewMatchAction> = {},
      ) => hasId(id) ? null : actionHandlers.addMatchAction(
        match.id,
        { type, playerId, ...extra } as NewMatchAction,
        recordedAt,
        id,
      );
      const addOpponent = (
        type: OpponentMatchEvent['type'],
        id: string,
        details: Parameters<typeof recordOpponentEvent>[4] = {},
      ) => hasId(id) ? null : actionHandlers.recordOpponentEvent(
        match.id,
        type,
        recordedAt,
        minute,
        details,
        id,
        true,
      ) ? null : 'The match could not accept this event yet.';
      const recordGoal = (
        scorerId: string,
        assisterId: string | null = event.assisterPlayerId,
      ) => hasId(baseId) ? null : actionHandlers.addGoal(
        match.id,
        scorerId,
        assisterId,
        event.goalType ?? 'open-play',
        '',
        recordedAt,
        event.assistType,
        baseId,
      );
      const keeperId = event.keeperPlayerId ?? getMatchOnField(match)
        .find((entry) => entry.positionCode === 'GK')?.playerId ?? null;

      if (event.kind === 'clock') {
        if (event.clockAction === 'pause') {
          actionHandlers.stopMatchClock(match.id, event.clockReason ?? 'other', recordedMs);
        } else {
          actionHandlers.resumeMatchClock(match.id, recordedMs);
        }
        return null;
      }
      if (event.kind === 'match-selection') {
        actionHandlers.selectMatch(match.id);
        return null;
      }
      if (!isMatchInProgress(match.status) && match.status !== 'ended') {
        return 'Start the match on the phone before recording watch events.';
      }

      if (event.kind === 'substitution') {
        if (!event.playerOffId || !ownPlayer(event.playerOffId)) {
          return 'Choose an available player leaving the field in the watch app.';
        }
        if (!event.playerOnId || !ownPlayer(event.playerOnId)) {
          return 'Choose an available player entering the match in the watch app.';
        }
        return actionHandlers.recordSubstitutions(
          match.id,
          [{ playerOffId: event.playerOffId, playerOnId: event.playerOnId }],
          recordedMs,
          baseId,
        );
      }

      if (event.kind === 'good-pass') {
        const passer = ownPlayer(event.fromPlayerId);
        const receiver = ownPlayer(event.toPlayerId);
        if (!passer || !receiver) return 'Choose the passer and receiver from this roster.';
        if (passer.id === receiver.id) return 'The passer and receiver must be different players.';
        return hasId(baseId) ? null : actionHandlers.addMatchAction(
          match.id,
          { type: 'good-pass', fromPlayerId: passer.id, toPlayerId: receiver.id },
          recordedAt,
          baseId,
        );
      }

      if (event.kind === 'foul') {
        if (!event.infractionType) return 'Choose the foul or infraction in the watch app.';
        if (event.card && !event.cardRecipientType) return 'Choose who received the card in the watch app.';
        if (event.side === 'them') {
          return addOpponent('foul', baseId, {
            playerName: event.opponentPlayerName,
            infractionType: event.infractionType,
            card: event.card,
            cardRecipientType: event.cardRecipientType,
          });
        }
        if (!ownPlayer(event.actorPlayerId)) return 'Choose the player who committed the foul.';
          return hasId(baseId) ? null : actionHandlers.addMatchAction(
          match.id,
          {
            type: 'foul',
            playerId: event.actorPlayerId!,
            infractionType: event.infractionType,
            card: event.card,
            cardRecipientType: event.cardRecipientType,
          },
          recordedAt,
          baseId,
        );
      }

      if (event.kind === 'interception') {
        if (event.side === 'us') {
          if (!ownPlayer(event.actorPlayerId)) return 'Choose the player who made the interception.';
          return addAction('interception', baseId, event.actorPlayerId!);
        }
        const turnoverPlayer = ownPlayer(event.turnoverLostPlayerId);
        if (!turnoverPlayer) return 'Choose our player who lost possession in the watch app.';
        return addOpponent('interception', baseId, {
          playerName: event.opponentPlayerName,
          turnoverLostPlayerId: turnoverPlayer.id,
          turnoverLostPlayerName: turnoverPlayer.nickname.trim() ||
            turnoverPlayer.firstName.trim() || turnoverPlayer.lastName.trim() || 'Player',
        });
      }

      if (event.kind === 'goal') {
        if (event.side === 'them') {
          const shotError = addOpponent('shot', `${baseId}_shot`, {
            ...opponentDetails(),
            onTarget: true,
          });
          if (shotError) return shotError;
          return addOpponent('goal', `${baseId}_goal`);
        }
        if (!ownPlayer(event.actorPlayerId)) return 'Choose an available scorer in the watch app.';
        if (event.assisterPlayerId && !ownPlayer(event.assisterPlayerId)) {
          return 'The selected assister is no longer available on this roster.';
        }
        return recordGoal(event.actorPlayerId!);
      }

      if (event.kind === 'shot') {
        if (event.side === 'us') {
          if (event.outcome === 'goal') {
            if (!ownPlayer(event.actorPlayerId)) return 'Choose an available scorer in the watch app.';
            return recordGoal(event.actorPlayerId!);
          }
          if (!ownPlayer(event.actorPlayerId)) return 'Choose an available shooter in the watch app.';
          const shotError = addAction(
            'shot',
            `${baseId}_shot`,
            event.actorPlayerId!,
            { onTarget: event.outcome !== 'off-target' },
          );
          if (shotError) return shotError;
          return event.outcome === 'saved'
            ? addOpponent('good-save', `${baseId}_save`, {
              saveType: event.saveType,
              saveStances: event.saveStances as SaveStance[],
            })
            : null;
        }

        const shotError = addOpponent('shot', `${baseId}_shot`, {
          ...opponentDetails(),
          onTarget: event.outcome !== 'off-target',
        });
        if (shotError) return shotError;
        if (event.outcome === 'goal') return addOpponent('goal', `${baseId}_goal`);
        if (event.outcome === 'saved') {
          const keeper = ownPlayer(keeperId);
          if (!keeper) return 'Choose the goalkeeper in the watch app before saving this shot.';
          return addAction('good-save', `${baseId}_save`, keeper.id, {
            saveType: event.saveType,
            saveStances: event.saveStances as SaveStance[],
          });
        }
        return null;
      }

      if (event.kind === 'save') {
        if (event.side === 'us') {
          const keeper = ownPlayer(keeperId);
          if (!keeper) return 'Choose the goalkeeper in the watch app before recording a save.';
          const shotError = addOpponent('shot', `${baseId}_shot`, {
            ...opponentDetails(),
            onTarget: true,
          });
          if (shotError) return shotError;
          return addAction('good-save', baseId, keeper.id, {
            saveType: event.saveType,
            saveStances: event.saveStances as SaveStance[],
          });
        }
        if (!ownPlayer(event.actorPlayerId)) return 'Choose an available shooter in the watch app.';
        const shotError = addAction('shot', `${baseId}_shot`, event.actorPlayerId!, { onTarget: true });
        if (shotError) return shotError;
        return addOpponent('good-save', baseId, {
          saveType: event.saveType,
          saveStances: event.saveStances as SaveStance[],
        });
      }

      if (event.kind === 'tackle') {
        if (event.side === 'us') {
          if (!ownPlayer(event.actorPlayerId)) return 'Choose an available player for this tackle.';
        return addAction('good-tackle', baseId, event.actorPlayerId!, {
          tackleType: event.tackleType,
        });
        }
        return addOpponent('good-tackle', baseId, {
          ...opponentDetails(),
          tackleType: event.tackleType,
        });
      }

      if (event.kind === 'card') {
        if (event.side === 'them') {
          return addOpponent('card', baseId, {
            ...opponentDetails(),
            card: event.card,
            cardRecipientType: event.cardRecipientType,
          });
        }
        const recipientType = event.cardRecipientType ?? 'player';
        const recipientId = recipientType === 'player' ? event.actorPlayerId ?? '' : '';
        if (recipientType === 'player' && !ownPlayer(recipientId)) {
          return 'Choose an available player for this card.';
        }
        return addAction('card', baseId, recipientId, {
          card: event.card,
          cardRecipientType: recipientType,
        });
      }

      return 'This watch event type is not supported.';
    };

    const persistWearableEventReceipt = async (eventId: string) => {
      const nextIds = new Set(wearableProcessedEventIdsRef.current);
      nextIds.add(eventId);
      const boundedIds = [...nextIds].slice(-5000);
      wearableProcessedEventIdsRef.current = new Set(boundedIds);
      await AsyncStorage.setItem(WEARABLE_PROCESSED_EVENTS_KEY, JSON.stringify(boundedIds));
    };

    const poll = async () => {
      if (
        cancelled ||
        AppState.currentState !== 'active' ||
        wearableSyncPaused ||
        !wearableSyncReviewReady
      ) return;
      if (wearablePollInFlightRef.current) {
        wearablePollRequestedRef.current = true;
        return;
      }
      wearablePollRequestedRef.current = false;
      const pollStartedAt = performanceNow();
      let queueSize = 0;
      let oldestEventAgeMs = 0;
      let failed = false;
      wearablePollInFlightRef.current = true;
      try {
        const raw = await bridge.getPendingEvents!();
        if (cancelled || wearableSyncPaused) return;
        const parsedInbox = parseWearableInboxPayload(raw);
        queueSize = parsedInbox.events.length;
        const oldestEventAt = parsedInbox.events.reduce(
          (oldest, event) => Math.min(oldest, Date.parse(event.recordedAt)),
          Number.POSITIVE_INFINITY,
        );
        oldestEventAgeMs = Number.isFinite(oldestEventAt)
          ? Math.max(0, Date.now() - oldestEventAt)
          : 0;
        const reviewItems = [
          ...parsedInbox.issues.map((issue) => ({ ...issue, canImport: false })),
          ...parsedInbox.events.map((event): WearableSyncIssue => {
            const match = dataRef.current.matches.find((item) => item.id === event.matchId);
            const needsStartedMatch = event.kind !== 'clock' && event.kind !== 'match-selection';
            const reason = !match
              ? 'This event’s match is not available on the phone.'
              : needsStartedMatch && !isMatchInProgress(match.status) && match.status !== 'ended'
                ? 'This match is still scheduled. Start that match on the phone before importing.'
                : 'Ready to import after review.';
            return {
              key: event.id,
              eventId: event.id,
              kind: event.kind,
              matchId: event.matchId,
              recordedAt: event.recordedAt,
              reason,
              canImport: true,
              summary: summarizeWearableEvent(event, (playerId) => {
                const player = dataRef.current.players.find((item) => item.id === playerId);
                return player
                  ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
                  : 'Unknown player';
              }),
            };
          }),
        ].sort((left, right) =>
          Date.parse(left.recordedAt ?? '') - Date.parse(right.recordedAt ?? '') ||
          left.key.localeCompare(right.key),
        );
        if (!wearableSyncReviewAccepted && reviewItems.length > 0) {
          wearablePendingPollRef.current = true;
          setWearableSyncReviewRequired(true);
          setWearableSyncReviewItems((previous) =>
            JSON.stringify(previous) === JSON.stringify(reviewItems) ? previous : reviewItems,
          );
          setWearableSyncIssues([]);
          return;
        }
        const skippedBacklogEvents = parsedInbox.events.filter((event) =>
          wearableReviewBacklogIdsRef.current.has(event.id) &&
          !wearableReviewApprovedIdsRef.current.has(event.id),
        );
        const skippedItems: WearableSyncIssue[] = skippedBacklogEvents.map((event) => {
          const match = dataRef.current.matches.find((item) => item.id === event.matchId);
          return {
            key: event.id,
            eventId: event.id,
            kind: event.kind,
            matchId: event.matchId,
            recordedAt: event.recordedAt,
            reason: 'Left queued during review. Select it if you want to import it.',
            canImport: true,
            summary: summarizeWearableEvent(event, (playerId) => {
              const player = dataRef.current.players.find((item) => item.id === playerId);
              return player
                ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
                : 'Unknown player';
            }),
          };
        });
        setWearableSyncReviewRequired(skippedItems.length > 0);
        setWearableSyncReviewItems((previous) =>
          JSON.stringify(previous) === JSON.stringify(skippedItems) ? previous : skippedItems,
        );
        const issues = [...parsedInbox.issues];
        const events = parsedInbox.events
          .filter((event) =>
            !wearableReviewBacklogIdsRef.current.has(event.id) ||
            wearableReviewApprovedIdsRef.current.has(event.id),
          )
          .sort((left, right) =>
            Date.parse(left.recordedAt) - Date.parse(right.recordedAt) ||
            left.id.localeCompare(right.id),
          );
        for (const event of events) {
          if (cancelled || wearableSyncPaused) break;
          if (wearableProcessingIdsRef.current.has(event.id)) continue;
          wearableProcessingIdsRef.current.add(event.id);
          const wasAlreadyApplied = wearableProcessedEventIdsRef.current.has(event.id);
          try {
            if (!wasAlreadyApplied) {
              const error = importEvent(event);
              if (error) {
                issues.push({
                  key: event.id,
                  eventId: event.id,
                  kind: event.kind,
                  matchId: event.matchId,
                  recordedAt: event.recordedAt,
                  reason: error,
                  summary: summarizeWearableEvent(event, (playerId) => {
                    const player = dataRef.current.players.find((item) => item.id === playerId);
                    return player
                      ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
                      : 'Unknown player';
                  }),
                });
                continue;
              }
            }
            await applyWearableEventOnce(
              event.id,
              wearableProcessedEventIdsRef.current,
              () => persistDataSnapshot(dataRef.current),
              () => persistWearableEventReceipt(event.id),
              async () => {
                const deletedCount = await bridge.acknowledgeEvent!(event.id);
                if (deletedCount === 0) {
                  throw new Error('Android found no matching watch event to remove.');
                }
              },
            );
          } catch (error) {
            const savedButNotAcknowledged =
              wasAlreadyApplied || wearableProcessedEventIdsRef.current.has(event.id);
            issues.push({
              key: event.id,
              eventId: event.id,
              kind: event.kind,
              matchId: event.matchId,
              recordedAt: event.recordedAt,
              reason: savedButNotAcknowledged
                ? `The phone saved this event but could not clear it from the watch queue${error instanceof Error && error.message.trim() ? `: ${error.message}` : '.'}`
                : error instanceof Error && error.message.trim()
                  ? `The phone could not save this event: ${error.message}`
                  : 'The phone could not save this event.',
              summary: summarizeWearableEvent(event, (playerId) => {
                const player = dataRef.current.players.find((item) => item.id === playerId);
                return player
                  ? player.nickname.trim() || player.firstName.trim() || player.lastName.trim() || 'Player'
                  : 'Unknown player';
              }),
            });
          } finally {
            wearableProcessingIdsRef.current.delete(event.id);
          }
        }
        const nextIssues = issues.slice(0, 100);
        wearablePendingPollRef.current = nextIssues.length > 0 || skippedItems.length > 0;
        setWearableSyncIssues((previous) =>
          JSON.stringify(previous) === JSON.stringify(nextIssues) ? previous : nextIssues,
        );
      } catch (error) {
        failed = true;
        wearablePendingPollRef.current = true;
        const issue: WearableSyncIssue = {
          key: 'inbox-read-error',
          eventId: null,
          kind: 'Watch inbox',
          matchId: null,
          recordedAt: null,
          reason: error instanceof Error && error.message.trim()
            ? `The phone could not read watch events: ${error.message}`
            : 'The phone could not read watch events.',
        };
        setWearableSyncIssues((previous) =>
          previous.length === 1 && previous[0].key === issue.key && previous[0].reason === issue.reason
            ? previous
            : [issue],
        );
      } finally {
        wearablePollInFlightRef.current = false;
        recordWearablePoll({
          durationMs: performanceNow() - pollStartedAt,
          queueSize,
          oldestEventAgeMs,
          failed,
        });
        if (wearablePollRequestedRef.current) {
          wearablePollRequestedRef.current = false;
          wearablePollRef.current();
        }
      }
    };

    wearablePollRef.current = () => {
      if (AppState.currentState === 'active' && !wearableSyncPaused) void poll();
    };
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void publishContext();
        if (!wearableSyncPaused) void poll();
      }
    });
    const inboxSubscription = eventEmitter.addListener('wearableInboxChanged', () => {
      if (AppState.currentState === 'active' && !wearableSyncPaused) {
        void publishContext();
        void poll();
      }
    });
    const contextChanged = wearableLastContextRef.current !== wearableContextJson;
    wearableLastContextRef.current = wearableContextJson;
    if (AppState.currentState === 'active') {
      void publishContext();
      if (!wearableSyncPaused && (!contextChanged || wearablePendingPollRef.current)) void poll();
    }
    return () => {
      cancelled = true;
      wearablePollRef.current = () => undefined;
      wearablePublishContextRef.current = () => undefined;
      appStateSubscription.remove();
      inboxSubscription.remove();
    };
  }, [
    ready,
    wearableSyncPaused,
    wearableSyncReviewReady,
    wearableSyncReviewAccepted,
    wearableContextJson,
  ]);

  const formation = FORMATIONS.find((item) => item.id === data.formationId) ?? FORMATIONS[0];
  const selectedMatchForKit = data.matches.find((match) => match.id === data.activeMatchId);
  const displayKit = getKitForChoice(data.kit, selectedMatchForKit?.kitChoice ?? 'home');
  const value = useMemo<SquadContextValue>(
    () => ({
      ...data,
      ready,
      storageError,
      wearableSyncPaused,
      wearableSyncSettingsReady,
      setWearableSyncPaused,
      wearableSyncIssues,
      wearableSyncReviewRequired,
      wearableSyncReviewItems,
      approveWearableSyncReview,
      discardWearableSyncReview,
      formation,
      displayKit,
      addPlayer,
      addPlayers,
      updatePlayer,
      deletePlayer,
      replaceRoster,
      setFormation,
      applyLineupDraft,
      saveCustomFormation,
      setTactics,
      setPhases,
      setKit,
      setLineupDisplay,
      setRosterDisplay,
      assignPlayer,
      setAssignments,
      setKeeperAtTop,
      setDarkMode,
      setColorTheme,
      setTextSize,
      setButtonSpacing,
      setButtonShape,
      setButtonTexture,
      setButtonOutline,
      setInterfaceScale,
      setTabBarSpacing,
      setDateFormat,
      setScoreboardLabelMode,
      setOurScoreSide,
      setScoreboardLayout,
      setScoreboardShowPeriod,
      setScoreboardQuickStats,
      setShowMinuteSubstitutionPlanning,
      setShowEventTrackingHeader,
      setCenterEventTeamLabels,
      setOtherEventsHeaderMode,
      setEventPlayerView,
      setWearableLayout,
      saveClubRestartRules,
      setAgeGroup,
      setModelProfile,
      saveSeasonRoster,
      updateClubTeamIdentity,
      setTeamRatingsEnabled,
      setTeamFootFitPreferences,
      setTeamHalfLengthMinutes,
      setTeamWarmupPlan,
      setTeamHomeVenue,
      saveOpponent,
      loadTeam,
      deleteTeam,
      importMatches,
      importSeasonArchive,
      restoreBackup,
      saveLineup,
      loadLineup,
      deleteLineup,
      transferPlayer,
      linkPlayerIdentities,
      createMatch,
      createPracticeSession: createPracticeSessionRecord,
      createPracticeSessions,
      mergePracticeSessionsIntoRoster,
      importLineupArchive,
      updatePracticeSession,
      deletePracticeSession,
      selectMatch,
      updateMatch,
      setMatchStatus,
      startMatch,
      setMatchElapsedSeconds,
      setMatchClockTimeAndPeriod,
      addMatchLineupPlan,
      removeMatchLineupPlan,
      applyMatchLineupPlan,
      addMatchSubstitutionPlan,
      queueMatchSubstitutions,
      queueMatchLineupEditBatch,
      removeMatchLineupEditBatch,
      applyMatchLineupEditBatch,
      removeMatchSubstitutionPlan,
      applyMatchSubstitutionPlan,
      stopMatchClock,
      resumeMatchClock,
      recordSubstitution,
      recordSubstitutions,
      recordMatchLineupEdits,
      applySavedLineupToMatch,
      recordOpponentEvent,
      updateOpponentShotTarget,
      deleteOpponentEvent,
      deleteMatch,
      addGoal,
      deleteGoal,
      addMatchAction,
      deleteMatchAction,
    }),
    [
      data,
      ready,
      storageError,
      wearableSyncPaused,
      wearableSyncSettingsReady,
      wearableSyncIssues,
      wearableSyncReviewRequired,
      wearableSyncReviewItems,
      approveWearableSyncReview,
      discardWearableSyncReview,
      formation,
    ],
  );
  const currentValueRef = useRef(value);
  currentValueRef.current = value;
  const stableActionsRef = useRef<Record<string, (...args: any[]) => any> | null>(null);
  if (!stableActionsRef.current) {
    stableActionsRef.current = {};
    Object.keys(value).forEach((key) => {
      if (typeof value[key as keyof SquadContextValue] !== 'function') return;
      stableActionsRef.current![key] = (...args: any[]) => {
        const currentAction = currentValueRef.current[key as keyof SquadContextValue];
        if (typeof currentAction !== 'function') {
          throw new Error(`Squad action ${key} is unavailable.`);
        }
        return (currentAction as (...actionArgs: any[]) => any)(...args);
      };
    });
  }
  const selectorValue = useMemo(
    () => ({ ...value, ...stableActionsRef.current }) as SquadContextValue,
    [value],
  );
  const selectorStore = selectorStoreRef.current;
  selectorStore.snapshot = selectorValue;
  useEffect(() => {
    [...selectorStore.listeners].forEach((listener) => listener());
  }, [selectorStore, selectorValue]);

  return (
    <SquadSelectorStoreContext.Provider value={selectorStore}>
      <SquadContext.Provider value={value}>{children}</SquadContext.Provider>
    </SquadSelectorStoreContext.Provider>
  );
}

export function useSquad() {
  const context = useContext(SquadContext);
  if (!context) throw new Error('useSquad must be used inside SquadProvider');
  return context;
}

export function useSquadSelector<T>(selector: (value: SquadContextValue) => T): T {
  const store = useContext(SquadSelectorStoreContext);
  if (!store) throw new Error('useSquadSelector must be used inside SquadProvider');

  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const selectedRef = useRef<{ initialized: boolean; value: T }>({
    initialized: false,
    value: undefined as T,
  });

  const getSnapshot = useCallback(() => {
    const snapshot = store.snapshot;
    if (!snapshot) throw new Error('Squad state is not ready.');
    const next = selectorRef.current(snapshot);
    if (
      !selectedRef.current.initialized ||
      !squadSelectionsEqual(selectedRef.current.value, next)
    ) {
      selectedRef.current = { initialized: true, value: next };
    }
    return selectedRef.current.value;
  }, [store]);

  const subscribe = useCallback((listener: () => void) =>
    store.subscribe(() => {
      const snapshot = store.snapshot;
      if (!snapshot) return;
      const next = selectorRef.current(snapshot);
      if (
        !selectedRef.current.initialized ||
        !squadSelectionsEqual(selectedRef.current.value, next)
      ) {
        selectedRef.current = { initialized: true, value: next };
        listener();
      }
    }), [store]);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useSquadSelection<Keys extends readonly (keyof SquadContextValue)[]>(
  keys: Keys,
): Pick<SquadContextValue, Keys[number]> {
  return useSquadSelector((value) => Object.fromEntries(
    keys.map((key) => [key, value[key]]),
  ) as Pick<SquadContextValue, Keys[number]>);
}

export function useSquadDarkMode() {
  return useSquadSelector((context) => context.darkMode);
}

export function useSquadColorTheme() {
  return useSquadSelector((context) => context.colorTheme);
}

export function useSquadTextSize() {
  return useSquadSelector((context) => context.textSize ?? DEFAULT_APP_TEXT_SIZE);
}

export function useSquadButtonSpacing() {
  return useSquadSelector((context) => context.buttonSpacing ?? DEFAULT_APP_BUTTON_SPACING);
}

export function useSquadButtonAppearance() {
  const context = useSquadSelector((value) => ({
    buttonShape: value.buttonShape,
    buttonTexture: value.buttonTexture,
    buttonOutline: value.buttonOutline,
  }));
  return {
    shape: context.buttonShape ?? DEFAULT_APP_BUTTON_SHAPE,
    texture: context.buttonTexture ?? DEFAULT_APP_BUTTON_TEXTURE,
    outline: context.buttonOutline ?? DEFAULT_APP_BUTTON_OUTLINE,
  };
}

export function useSquadInterfaceScale() {
  return useSquadSelector((context) => context.interfaceScale ?? DEFAULT_INTERFACE_SCALE);
}

export function useSquadTabBarSpacing() {
  return useSquadSelector((context) => context.tabBarSpacing ?? DEFAULT_TAB_BAR_SPACING);
}