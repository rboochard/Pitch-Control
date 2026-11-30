import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Modal, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpQuestionMark } from '@/components/HelpTooltip';
import { PlayerLinkModal } from '@/components/PlayerLinkModal';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { SCREEN_STACK_GAP, ScreenContextRow, ScreenHeader, ScreenHeaderContextGroup, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { TopMenuButton, TopMenuRow } from '@/components/TopMenuRow';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { InsetDivider } from '@/components/InsetDivider';
import { SubsectionHeader } from '@/components/SubsectionHeader';
import { nestedSubmenuTogglePalette, submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { formatPlayerStatMetricValue, getMatchGoalkeepingEvents, getMatchGoalkeepingStats, getMatchShotStatsByPlayer, getMatchTeamStats, getPlayerSeasonGroupStats, getPlayerSeasonMatchRecords, getPlayerSeasonStats, getPlayerStatMetricAttempts, getPlayerStatMetricValue, getSeasonMatchRecords, getSeasonPlayerIdentityOptions, PLAYER_STAT_GROUPS, PLAYER_STAT_METRICS, seasonRosterLabel, type GoalkeeperMatchStats, type MatchGoalkeepingEvent, type PlayerSeasonStats, type PlayerStatsRoster, type PlayerStatMetric, type PlayerStatValues } from '@/data/playerStats';
import { getTeamSeasons } from '@/data/organizations';
import { formatIsoDate } from '@/data/dateFormat';
import { getMatchElapsedSeconds, getMatchPeriodLabel, getMatchPlayerMinutes, isMatchClockPeriod, setMatchGoalkeeperAttribution, type GameDayMatch } from '@/data/gameday';
import { getMatchLineupHistory } from '@/data/matchLineups';
import { formationDisplayName, getPrimaryPositionGroup, type Player } from '@/data/squad';
import { getScoreboardSides } from '@/data/scoreboardDisplay';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad } from '@/store/SquadContext';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { getScreenContentBottomPadding, isWideWorkspace, MAX_SCREEN_CONTENT_WIDTH, ROSTER_TWO_COLUMN_MIN_WIDTH, WIDE_LAYOUT_MIN_WIDTH } from '@/constants/responsive';
import { EmptyStateCard } from '@/components/EmptyStateCard';

type ExtraMetric = 'fouls' | 'interceptions' | 'yellowCards' | 'redCards';
type StatMetric = PlayerStatMetric;
type ReportScope = 'club' | 'team' | 'season' | 'player' | 'match';
type ReportSubview = 'total' | 'player' | 'club' | 'team' | 'match' | 'summary' | 'card';
type StatsReport = 'summary' | 'match' | 'card';
type ExtraStats = Record<ExtraMetric, number>;
type ReportStats = PlayerStatValues & ExtraStats;
type StatRow = {
  id: string;
  label: string;
  detail: string;
  value: number;
  sortKey?: string;
  shots?: number;
  shotsOnTarget?: number;
  goals?: number;
  attempts?: number;
};
type StatsMenu = 'report' | 'filters';
type StatsFilter = 'season' | 'player' | 'stat' | 'match';
type SummaryCategory = 'summary' | 'defensive' | 'offensive' | 'passing' | 'goalkeeping' | 'detailed';
type SummarySide = 'overall' | 'home' | 'away';
type SummaryColumnMetric = StatMetric | 'apps';
type PlayerSummaryRow = {
  id: string;
  name: string;
  jerseyNumber: string;
  apps: number;
  stats: ReportStats;
};
type MatchHighlight = {
  id: string;
  label: string;
  detail: string;
  side: 'us' | 'them';
  minuteLabel?: string;
  recordedAt: string;
  icon: 'target' | 'repeat' | 'alert-triangle' | 'activity' | 'shield';
};
type MatchLeader = {
  id: string;
  category: string;
  name: string;
  value: number;
};

const EXTRA_METRICS: ExtraMetric[] = ['fouls', 'interceptions', 'yellowCards', 'redCards'];
const SUMMARY_CATEGORIES: { id: SummaryCategory; label: string }[] = [
  { id: 'summary', label: 'Overview' },
  { id: 'defensive', label: 'Defense' },
  { id: 'offensive', label: 'Offense' },
  { id: 'passing', label: 'Passing' },
  { id: 'goalkeeping', label: 'GK' },
  { id: 'detailed', label: 'All Stats' },
];
const SUMMARY_CATEGORY_SHORT_LABELS: Record<SummaryCategory, string> = {
  summary: 'Overview',
  defensive: 'Def.',
  offensive: 'Off.',
  passing: 'Pass',
  goalkeeping: 'GK',
  detailed: 'All',
};
const SUMMARY_COLUMNS: Record<SummaryCategory, { label: string; metric: SummaryColumnMetric }[]> = {
  summary: [
    { label: 'Apps', metric: 'apps' },
    { label: 'Mins', metric: 'minutesPlayed' },
    { label: 'Goals', metric: 'goals' },
    { label: 'Assists', metric: 'assists' },
    { label: 'Yel', metric: 'yellowCards' },
    { label: 'Red', metric: 'redCards' },
  ],
  defensive: [
    { label: 'Tackles', metric: 'tackles' },
    { label: 'Interceptions', metric: 'interceptions' },
    { label: 'Turnovers Lost', metric: 'turnoversLost' },
    { label: 'Fouls', metric: 'fouls' },
    { label: 'Yel', metric: 'yellowCards' },
    { label: 'Red', metric: 'redCards' },
  ],
  offensive: [
    { label: 'Goals', metric: 'goals' },
    { label: 'Assists', metric: 'assists' },
    { label: 'Shots', metric: 'shots' },
    { label: 'On Target', metric: 'shotsOnTarget' },
    { label: 'Accuracy', metric: 'shootingAccuracy' },
    { label: 'Conversion', metric: 'goalConversion' },
  ],
  passing: [
    { label: 'Key Passes', metric: 'goodPassesMade' },
    { label: 'Received', metric: 'goodPassesReceived' },
  ],
  goalkeeping: [
    { label: 'Saves', metric: 'saves' },
    { label: 'Goals Against', metric: 'goalsConceded' },
    { label: 'On Target Against', metric: 'shotsFaced' },
    { label: 'Save %', metric: 'savePercentage' },
  ],
  detailed: [
    { label: 'Apps', metric: 'apps' },
    ...PLAYER_STAT_METRICS.map(({ key, label }) => ({ label, metric: key })),
  ],
};
const SCOPES: { id: ReportScope; label: string }[] = [
  { id: 'club', label: 'Club' },
  { id: 'team', label: 'Team' },
  { id: 'season', label: 'Season' },
  { id: 'player', label: 'Player' },
  { id: 'match', label: 'Match' },
];

const SUBVIEWS: Record<ReportScope, { id: ReportSubview; label: string }[]> = {
  match: [
    { id: 'total', label: 'Match Stats' },
  ],
  player: [
    { id: 'card', label: 'Player Card' },
    { id: 'match', label: 'Match Stats' },
  ],
  team: [
    { id: 'summary', label: 'Player Summary' },
    { id: 'total', label: 'Match Stats' },
    { id: 'card', label: 'Player Card' },
  ],
  season: [
    { id: 'summary', label: 'Player Summary' },
    { id: 'card', label: 'Player Card' },
  ],
  club: [
    { id: 'summary', label: 'Player Summary' },
    { id: 'card', label: 'Player Card' },
  ],
};

const REPORT_OPTIONS: { id: StatsReport; label: string }[] = [
  { id: 'summary', label: 'Player Summary' },
  { id: 'match', label: 'Match Stats' },
  { id: 'card', label: 'Player Card' },
];

const POSITION_FILTERS = [
  { id: 'GK', label: 'GK' },
  { id: 'DEF', label: 'DEF' },
  { id: 'MID', label: 'MID' },
  { id: 'FOR', label: 'FOR' },
] as const;
const MATCH_COMPARISON_ROWS: { label: string; metric: StatMetric }[] = [
  { label: 'Goals', metric: 'goals' },
  { label: 'Shots', metric: 'shots' },
  { label: 'Shots On Target', metric: 'shotsOnTarget' },
  { label: 'Shooting Accuracy', metric: 'shootingAccuracy' },
  { label: 'Goal Conversion', metric: 'goalConversion' },
  { label: 'Goals Per Shot On Target', metric: 'goalsPerShotOnTarget' },
  { label: 'Saves', metric: 'saves' },
  { label: 'Tackles', metric: 'tackles' },
  { label: 'Interceptions', metric: 'interceptions' },
  { label: 'Turnovers Lost', metric: 'turnoversLost' },
  { label: 'Fouls', metric: 'fouls' },
  { label: 'Yellow Cards', metric: 'yellowCards' },
  { label: 'Red Cards', metric: 'redCards' },
];

function emptyExtraStats(): ExtraStats {
  return { fouls: 0, interceptions: 0, yellowCards: 0, redCards: 0 };
}

function emptyReportValues(): PlayerStatValues & ExtraStats {
  return {
    goals: 0,
    goalsConceded: 0,
    assists: 0,
    shots: 0,
    shotsOnTarget: 0,
    shotsFaced: 0,
    goodPassesMade: 0,
    goodPassesReceived: 0,
    tackles: 0,
    turnoversLost: 0,
    saves: 0,
    minutesPlayed: 0,
    ...emptyExtraStats(),
  };
}

function getReportMetricValue(stats: ReportStats, metric: StatMetric): number {
  if (EXTRA_METRICS.includes(metric as ExtraMetric)) return stats[metric as ExtraMetric];
  return getPlayerStatMetricValue(stats, metric);
}

function sumGoalkeeperStats(target: GoalkeeperMatchStats, source?: GoalkeeperMatchStats): void {
  if (!source) return;
  target.shotsFaced += source.shotsFaced;
  target.saves += source.saves;
  target.goalsConceded += source.goalsConceded;
}

function getUnassignedGoalkeepingStats(
  rosters: PlayerStatsRoster[],
  season: { startDate: string; endDate: string } | null,
): GoalkeeperMatchStats {
  const total: GoalkeeperMatchStats = { shotsFaced: 0, saves: 0, goalsConceded: 0 };
  for (const roster of rosters) {
    for (const match of roster.matches) {
      if (season && (match.date < season.startDate || match.date > season.endDate)) continue;
      sumGoalkeeperStats(total, getMatchGoalkeepingStats(match).get(null));
    }
  }
  return total;
}

function metricAttempts(stats: ReportStats, metric: StatMetric): number {
  return getPlayerStatMetricAttempts(stats, metric);
}

function isCalculatedMetric(
  metric: StatMetric,
): metric is 'shootingAccuracy' | 'goalConversion' | 'goalsPerShotOnTarget' | 'savePercentage' {
  return metric === 'shootingAccuracy' ||
    metric === 'goalConversion' ||
    metric === 'goalsPerShotOnTarget' ||
    metric === 'savePercentage';
}

function getMatchReportStats(
  match: GameDayMatch,
  players: Player[],
  minutes = getMatchPlayerMinutes(match),
): Map<string, ReportStats> {
  const values = new Map<string, ReportStats>();
  const ensure = (id: string) => {
    if (!values.has(id)) values.set(id, emptyReportValues());
    return values.get(id)!;
  };
  players.forEach((player) => ensure(player.id));
  for (const goal of match.goals) {
    if (goal.scorerPlayerId) {
      ensure(goal.scorerPlayerId).goals += 1;
    }
    if (goal.assisterPlayerId) ensure(goal.assisterPlayerId).assists += 1;
  }
  for (const [playerId, shotStats] of getMatchShotStatsByPlayer(match)) {
    const stats = ensure(playerId);
    stats.shots += shotStats.shots;
    stats.shotsOnTarget += shotStats.shotsOnTarget;
  }
  for (const [goalkeeperId, goalkeeperStats] of getMatchGoalkeepingStats(match)) {
    if (!goalkeeperId) continue;
    const stats = ensure(goalkeeperId);
    stats.shotsFaced += goalkeeperStats.shotsFaced;
    stats.saves += goalkeeperStats.saves;
    stats.goalsConceded += goalkeeperStats.goalsConceded;
  }
  for (const action of match.actions) {
    if (action.type === 'good-pass') {
      if (action.fromPlayerId) ensure(action.fromPlayerId).goodPassesMade += 1;
      if (action.toPlayerId) ensure(action.toPlayerId).goodPassesReceived += 1;
      continue;
    }
    if (!action.playerId) continue;
    const stats = ensure(action.playerId);
    if (action.type === 'foul') stats.fouls += 1;
    if (action.type === 'interception') stats.interceptions += 1;
    if (action.type === 'good-tackle') stats.tackles += 1;
    const cardAssignedToPlayer = action.cardRecipientType === 'player' ||
      (action.cardRecipientType == null && !!action.card);
    if (cardAssignedToPlayer && action.card === 'yellow') stats.yellowCards += 1;
    if (cardAssignedToPlayer && action.card === 'red') stats.redCards += 1;
  }
  for (const event of match.opponentEvents ?? []) {
    if (
      (event.type === 'good-tackle' || event.type === 'interception') &&
      event.turnoverLostPlayerId
    ) {
      ensure(event.turnoverLostPlayerId).turnoversLost += 1;
    }
  }
  for (const [playerId, playerMinutes] of minutes) {
    ensure(playerId).minutesPlayed = playerMinutes;
  }
  return values;
}

function sumMatchReportStats(statsByPlayerId: Map<string, ReportStats>, playerIds: string[]): ReportStats {
  const total = emptyReportValues();
  for (const playerId of playerIds) {
    const stats = statsByPlayerId.get(playerId);
    if (!stats) continue;
    for (const key of Object.keys(total) as (keyof ReportStats)[]) {
      total[key] += stats[key];
    }
  }
  return total;
}

function collectExtraStats(rosters: PlayerStatsRoster[], season: { startDate: string; endDate: string } | null) {
  const byIdentity = new Map<string, ExtraStats>();
  const byRosterIdentity = new Map<string, ExtraStats>();
  const add = (roster: PlayerStatsRoster, playerId: string | null, metric: ExtraMetric) => {
    if (!playerId) return;
    const player = roster.players.find((candidate) => candidate.id === playerId);
    const identity = player?.identityId || playerId;
    if (!byIdentity.has(identity)) byIdentity.set(identity, emptyExtraStats());
    byIdentity.get(identity)![metric] += 1;
    const rosterKey = `${roster.id}:${identity}`;
    if (!byRosterIdentity.has(rosterKey)) byRosterIdentity.set(rosterKey, emptyExtraStats());
    byRosterIdentity.get(rosterKey)![metric] += 1;
  };
  for (const roster of rosters) {
    for (const match of roster.matches) {
      if (season && (match.date < season.startDate || match.date > season.endDate)) continue;
      for (const action of match.actions) {
        if (action.type === 'foul') add(roster, action.playerId, 'fouls');
        if (action.type === 'interception') add(roster, action.playerId, 'interceptions');
        const cardAssignedToPlayer = action.cardRecipientType === 'player' ||
          (action.cardRecipientType == null && !!action.playerId && !!action.card);
        if (cardAssignedToPlayer && action.card === 'yellow') add(roster, action.playerId, 'yellowCards');
        if (cardAssignedToPlayer && action.card === 'red') add(roster, action.playerId, 'redCards');
      }
    }
  }
  return { byIdentity, byRosterIdentity };
}

function collectExtraStatsAcrossSeasons(
  rosters: (PlayerStatsRoster & { seasonId: string })[],
  seasons: { id: string; name: string; startDate: string; endDate: string }[],
) {
  const combined = { byIdentity: new Map<string, ExtraStats>(), byRosterIdentity: new Map<string, ExtraStats>() };
  for (const season of seasons) {
    const result = collectExtraStats(
      rosters.filter((roster) => roster.seasonId === season.id),
      season,
    );
    for (const [identity, stats] of result.byIdentity) {
      if (!combined.byIdentity.has(identity)) combined.byIdentity.set(identity, emptyExtraStats());
      const total = combined.byIdentity.get(identity)!;
      for (const metric of EXTRA_METRICS) total[metric] += stats[metric];
    }
    for (const [rosterIdentity, stats] of result.byRosterIdentity) {
      if (!combined.byRosterIdentity.has(rosterIdentity)) {
        combined.byRosterIdentity.set(rosterIdentity, emptyExtraStats());
      }
      const total = combined.byRosterIdentity.get(rosterIdentity)!;
      for (const metric of EXTRA_METRICS) total[metric] += stats[metric];
    }
  }
  return combined;
}

function getUnassignedGoalkeepingStatsAcrossSeasons(
  rosters: (PlayerStatsRoster & { seasonId: string })[],
  seasons: { id: string; name: string; startDate: string; endDate: string }[],
): GoalkeeperMatchStats {
  const total: GoalkeeperMatchStats = { shotsFaced: 0, saves: 0, goalsConceded: 0 };
  const seasonById = new Map(seasons.map((season) => [season.id, season]));
  for (const roster of rosters) {
    const season = seasonById.get(roster.seasonId);
    if (!season) continue;
    for (const match of roster.matches) {
      if (match.date < season.startDate || match.date > season.endDate) continue;
      sumGoalkeeperStats(total, getMatchGoalkeepingStats(match).get(null));
    }
  }
  return total;
}

function getPlayerSeasonStatsAcrossSeasons(
  seasons: { id: string; name: string; startDate: string; endDate: string }[],
  rosters: (PlayerStatsRoster & { seasonId: string })[],
): PlayerSeasonStats[] {
  const merged = new Map<string, PlayerSeasonStats>();
  for (const season of seasons) {
    const seasonStats = getPlayerSeasonStats(
      season,
      rosters.filter((roster) => roster.seasonId === season.id),
    );
    for (const player of seasonStats) {
      const existing = merged.get(player.identityId);
      if (!existing) {
        merged.set(player.identityId, {
          ...player,
          totals: { ...player.totals },
          rosters: [...player.rosters],
        });
        continue;
      }
      for (const metric of Object.keys(existing.totals) as (keyof PlayerStatValues)[]) {
        existing.totals[metric] += player.totals[metric];
      }
      existing.rosters.push(...player.rosters);
      if (!existing.jerseyNumber && player.jerseyNumber) existing.jerseyNumber = player.jerseyNumber;
    }
  }
  return [...merged.values()].sort((first, second) => first.playerName.localeCompare(second.playerName));
}

function getPositionGroups(player: Player): Set<string> {
  const positions = [
    player.primaryPosition,
    ...player.preferredPositions,
    ...player.coachPositions,
  ].filter(Boolean);
  return new Set(positions.map((position) => getPrimaryPositionGroup(position)).filter((group): group is string => !!group));
}

export default function PlayerStatsScreen() {
  const colors = useColors();
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const isLandscape = viewportWidth > viewportHeight;
  const useWideStatGrid = viewportWidth >= WIDE_LAYOUT_MIN_WIDTH;
  const wideStatsWorkspace = isWideWorkspace(viewportWidth, viewportHeight);
  const compactCardStyle = useCompactCardStyle();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    seasonId?: string;
    identityId?: string;
    scope?: string;
    subview?: string;
    rosterId?: string;
  }>();
  const requestedSeasonId = typeof params.seasonId === 'string' ? params.seasonId : undefined;
  const requestedIdentityId = typeof params.identityId === 'string' ? params.identityId : undefined;
  const requestedRosterId = typeof params.rosterId === 'string' ? params.rosterId : undefined;
  const requestedScope = SCOPES.some((option) => option.id === params.scope)
    ? params.scope as ReportScope
    : undefined;
  const requestedSubview = requestedScope && SUBVIEWS[requestedScope].some((option) => option.id === params.subview)
    ? params.subview as ReportSubview
    : undefined;
  const {
    ready,
    dateFormat,
    players,
    clubs,
    teams,
    seasons,
    savedTeams,
    matches,
    activeMatchId,
    activeTeamId,
    scoreboardLabelMode,
    ourScoreSide,
    linkPlayerIdentities,
    updateMatch,
  } = useSquad();
  const [scope, setScope] = useState<ReportScope>('team');
  const [subviews, setSubviews] = useState<Record<ReportScope, ReportSubview>>({
    club: 'summary',
    team: 'summary',
    season: 'summary',
    player: 'card',
    match: 'total',
  });
  const [selectedSeasonId, setSelectedSeasonId] = useState<string | null>(null);
  const [statsRosterId, setStatsRosterId] = useState<string | null>(null);
  const [expandedMenu, setExpandedMenu] = useState<StatsMenu | null>(null);
  const [lastSelectedMenu, setLastSelectedMenu] = useState<StatsMenu | null>(null);
  const [expandedFilter, setExpandedFilter] = useState<StatsFilter | null>(null);
  const [selectedIdentityId, setSelectedIdentityId] = useState<string | null>(null);
  const [selectedCompareIdentityId, setSelectedCompareIdentityId] = useState<string | null>(null);
  const [playerPickerTarget, setPlayerPickerTarget] = useState<'primary' | 'compare'>('primary');
  const [selectedMetric, setSelectedMetric] = useState<StatMetric>('goals');
  const [selectedPositionGroups, setSelectedPositionGroups] = useState<string[] | null>(null);
  const [summaryCategory, setSummaryCategory] = useState<SummaryCategory>('summary');
  const [summaryCategoryExpanded, setSummaryCategoryExpanded] = useState(false);
  const [summarySide, setSummarySide] = useState<SummarySide>('overall');
  const [summaryMinimumApps, setSummaryMinimumApps] = useState(0);
  const [summaryAllPlayers, setSummaryAllPlayers] = useState(true);
  const [summarySortMetric, setSummarySortMetric] = useState<SummaryColumnMetric>('goals');
  const [summarySortDirection, setSummarySortDirection] = useState<'asc' | 'desc'>('desc');
  const [summaryCardWidth, setSummaryCardWidth] = useState(0);
  const [matchReportWidth, setMatchReportWidth] = useState(0);
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [expandedStatGroups, setExpandedStatGroups] = useState<Record<string, boolean>>({ Scoring: true });
  const [lineupDetailsExpanded, setLineupDetailsExpanded] = useState(false);
  const [expandedLineupId, setExpandedLineupId] = useState<string | null>(null);
  const [linkModalVisible, setLinkModalVisible] = useState(false);
  const [help, setHelp] = useState<{ title: string; text: string } | null>(null);
  const [goalkeeperEditor, setGoalkeeperEditor] = useState<Pick<MatchGoalkeepingEvent, 'source' | 'id'> | null>(null);
  const activeRosterInitialized = useRef(false);
  const previousActiveTeamId = useRef<string | null>(activeTeamId);
  const subview = subviews[scope];
  useEffect(() => {
    if (expandedMenu) setLastSelectedMenu(expandedMenu);
  }, [expandedMenu]);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const validSeasons = useMemo(
    () => getTeamSeasons(activeTeam?.id, savedTeams, seasons),
    [activeTeam?.id, savedTeams, seasons],
  );
  const season = validSeasons.find((item) => item.id === selectedSeasonId)
    ?? validSeasons.find((item) => item.id === activeRoster?.seasonId)
    ?? validSeasons[0]
    ?? null;
  const allSeasonRosters = useMemo(
    () => savedTeams.map((roster) => {
          const club = clubs.find((item) => item.id === roster.clubId);
          const team = teams.find((item) => item.id === roster.teamId);
          return {
            id: roster.id,
            clubId: roster.clubId,
            teamId: roster.teamId,
            seasonId: roster.seasonId,
            clubName: club?.name ?? 'Club',
            clubAbbreviation: club?.abbreviation ?? '',
            teamName: team?.name ?? roster.name,
            teamAbbreviation: team?.abbreviation ?? '',
            rosterName: roster.name,
            players: roster.players,
            matches: roster.matches,
          };
        }),
    [savedTeams, clubs, teams],
  );
  const seasonRosters = useMemo(
    () => season ? allSeasonRosters.filter((roster) => roster.seasonId === season.id) : [],
    [season, allSeasonRosters],
  );
  const allSeasonClubs = useMemo(
    () => clubs.filter((club) => allSeasonRosters.some((roster) => roster.clubId === club.id)),
    [clubs, allSeasonRosters],
  );
  const selectedClub = clubs.find((club) => club.id === activeRoster?.clubId) ?? null;
  const showingAllSeasons =
    (scope === 'team' || scope === 'club') &&
    (subview === 'summary' || subview === 'card');
  const scopeSeasonRecords = useMemo(
    () => showingAllSeasons
      ? seasons.filter((item) => allSeasonRosters.some((roster) =>
          roster.seasonId === item.id &&
          ((scope === 'team' && roster.teamId === activeTeam?.id) ||
            (scope === 'club' && roster.clubId === selectedClub?.id))) &&
          !!item.startDate && !!item.endDate)
      : season ? [season] : [],
    [showingAllSeasons, seasons, allSeasonRosters, scope, activeTeam?.id, selectedClub?.id, season],
  );
  const playerStats = useMemo(
    () => season ? getPlayerSeasonStats(season, seasonRosters) : [],
    [season, seasonRosters],
  );
  const identityOptions = useMemo(() => getSeasonPlayerIdentityOptions(seasonRosters), [seasonRosters]);
  const scopeRosters = useMemo(() => {
    if (scope === 'club') {
      return selectedClub
        ? allSeasonRosters.filter((roster) => roster.clubId === selectedClub.id)
        : [];
    }
    if (scope === 'team') {
      return activeTeam
        ? allSeasonRosters.filter((roster) => roster.teamId === activeTeam.id)
        : [];
    }
    if (scope === 'season') {
      return activeTeam && season
        ? seasonRosters.filter((roster) => roster.teamId === activeTeam.id)
        : [];
    }
    return showingAllSeasons ? allSeasonRosters : seasonRosters;
  }, [scope, selectedClub, activeTeam, seasonRosters, allSeasonRosters, showingAllSeasons, season]);
  const teamLabelsByRosterId = useMemo(
    () => new Map(scopeRosters.map((roster) => [roster.id, {
      full: roster.teamName || roster.rosterName,
      compact: roster.teamAbbreviation || roster.teamName || roster.rosterName,
    }])),
    [scopeRosters],
  );
  const getPlayerTeamLabels = (player: PlayerSeasonStats, compact = false) => {
    const labels = new Set<string>();
    for (const roster of player.rosters) {
      const teamLabel = teamLabelsByRosterId.get(roster.rosterId);
      if (teamLabel) labels.add(compact ? teamLabel.compact : teamLabel.full);
    }
    return [...labels].join(', ');
  };
  const scopedPlayerStats = useMemo(
    () => showingAllSeasons
      ? getPlayerSeasonStatsAcrossSeasons(scopeSeasonRecords, scopeRosters)
      : season ? getPlayerSeasonStats(season, scope === 'player' ? seasonRosters : scopeRosters) : [],
    [showingAllSeasons, scopeSeasonRecords, scopeRosters, season, scope, seasonRosters],
  );
  const extraStats = useMemo(
    () => showingAllSeasons
      ? collectExtraStatsAcrossSeasons(scopeRosters, scopeSeasonRecords)
      : collectExtraStats(scope === 'player' ? seasonRosters : scopeRosters, season),
    [showingAllSeasons, scopeSeasonRecords, scope, seasonRosters, scopeRosters, season],
  );
  const positionGroupsByIdentity = useMemo(() => {
    const result = new Map<string, Set<string>>();
    for (const roster of scope === 'player' ? seasonRosters : scopeRosters) {
      for (const player of roster.players) {
        const identity = player.identityId || player.id;
        const groups = result.get(identity) ?? new Set<string>();
        for (const group of getPositionGroups(player)) groups.add(group);
        result.set(identity, groups);
      }
    }
    return result;
  }, [scope, seasonRosters, scopeRosters]);
  const selectedMatch = matches.find((match) => match.id === selectedMatchId) ??
    matches.find((match) => match.id === activeMatchId) ??
    matches[0] ??
    null;
  const matchSeconds = selectedMatch ? getMatchElapsedSeconds(selectedMatch, Date.now()) : 0;
  const matchMinute = Math.floor(matchSeconds / 60);
  const matchStateLabel = selectedMatch
    ? `${selectedMatch.status === 'scheduled' ? 'Scheduled'
      : selectedMatch.status === 'ended' ? 'Final'
        : selectedMatch.clockPauseReason ? 'Paused'
          : isMatchClockPeriod(selectedMatch.status) ? 'In progress' : 'Interval'} · ${getMatchPeriodLabel(selectedMatch)}${
      selectedMatch.status === 'scheduled' ? '' : ` · ${matchMinute} min`
    }`
    : '';
  const matchPlayerMinutes = useMemo(
    () => selectedMatch ? getMatchPlayerMinutes(selectedMatch, matchSeconds) : new Map<string, number>(),
    [selectedMatch, matchSeconds],
  );
  const matchScore = selectedMatch
    ? [selectedMatch.goals.length, selectedMatch.opponentEvents.filter((event) => event.type === 'goal').length]
    : [0, 0];
  const scoreboardSides = selectedMatch ? getScoreboardSides({
    labelMode: scoreboardLabelMode,
    ourSide: ourScoreSide,
    ourAbbreviation: activeTeam?.abbreviation ?? '',
    opponentAbbreviation: selectedMatch.opponentAbbreviation,
    ourTeamSide: selectedMatch.teamSide,
    ourScore: matchScore[0],
    opponentScore: matchScore[1],
  }) : [];
  const matchComparisonColumns = scoreboardSides;
  const matchTeamStats = useMemo(
    () => selectedMatch ? getMatchTeamStats(selectedMatch) : null,
    [selectedMatch],
  );
  const matchPlayerStats = useMemo(() => {
    if (!selectedMatch) return new Map<string, ReportStats>();
    return getMatchReportStats(selectedMatch, players, matchPlayerMinutes);
  }, [selectedMatch, players, matchPlayerMinutes]);
  const matchUnassignedGoalkeeping = useMemo(
    () => selectedMatch ? getMatchGoalkeepingStats(selectedMatch).get(null) : undefined,
    [selectedMatch],
  );
  const matchGoalkeepingEvents = useMemo(
    () => selectedMatch ? getMatchGoalkeepingEvents(selectedMatch) : [],
    [selectedMatch],
  );
  const currentGoalkeeperEvent = goalkeeperEditor
    ? matchGoalkeepingEvents.find((event) =>
        event.source === goalkeeperEditor.source && event.id === goalkeeperEditor.id) ?? null
    : null;
  const matchLineupHistory = selectedMatch ? getMatchLineupHistory(selectedMatch) : [];
  const matchPlayerNames = new Map(players.map((player) => [
    player.id,
    player.nickname || player.firstName || player.lastName,
  ]));
  matchLineupHistory.forEach((snapshot) => snapshot.players.forEach((entry) => {
    matchPlayerNames.set(entry.playerId, entry.playerName);
  }));
  const goalkeeperCandidates = useMemo(() => {
    const names = new Map<string, string>();
    players.forEach((player) => names.set(
      player.id,
      player.nickname || player.firstName || player.lastName || 'Player',
    ));
    matchLineupHistory.forEach((snapshot) => snapshot.players.forEach((entry) => {
      names.set(entry.playerId, entry.playerName || names.get(entry.playerId) || 'Player');
    }));
    matchGoalkeepingEvents.forEach((event) => {
      if (event.goalkeeperPlayerId && !names.has(event.goalkeeperPlayerId)) {
        names.set(event.goalkeeperPlayerId, 'Goalkeeper');
      }
    });
    return [...names.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((first, second) => first.name.localeCompare(second.name));
  }, [players, matchLineupHistory, matchGoalkeepingEvents]);
  const matchMinuteRows = [...matchPlayerMinutes.entries()]
    .map(([id, minutes]) => ({ id, minutes, name: matchPlayerNames.get(id) ?? 'Player' }))
    .filter((row) => row.minutes > 0)
    .sort((first, second) => second.minutes - first.minutes || first.name.localeCompare(second.name));
  const matchParticipatingPlayers = useMemo(
    () => players.filter((player) => {
      const stats = matchPlayerStats.get(player.id);
      return !!stats && (
        (matchPlayerMinutes.get(player.id) ?? 0) > 0 ||
        PLAYER_STAT_METRICS.some((metric) => getReportMetricValue(stats, metric.key) > 0)
      );
    }),
    [players, matchPlayerStats, matchPlayerMinutes],
  );
  const matchHighlights = useMemo<MatchHighlight[]>(() => {
    if (!selectedMatch) return [];
    const highlights: MatchHighlight[] = [
      ...selectedMatch.goals.map((goal) => ({
        id: `goal-${goal.id}`,
        label: 'Goal',
        detail: [
          goal.scorerName.trim() || 'Scorer not recorded',
          goal.assisterName?.trim() ? `Assist: ${goal.assisterName.trim()}` : '',
        ].filter(Boolean).join(' · '),
        side: 'us' as const,
        recordedAt: goal.recordedAt,
        icon: 'target' as const,
      })),
      ...selectedMatch.opponentEvents.map((event) => ({
        id: `opponent-${event.id}`,
        label: event.type === 'goal'
          ? 'Goal'
          : event.type === 'good-save'
            ? 'Save'
            : event.type === 'good-tackle'
              ? 'Tackle'
              : event.type === 'interception'
                ? 'Interception'
                : event.type === 'card'
                  ? `${event.card === 'red' ? 'Red' : 'Yellow'} card`
                  : event.type === 'foul'
                    ? 'Foul'
                    : 'Shot',
        detail: [
          event.playerName?.trim() || (event.type === 'goal' ? 'Scorer not recorded' : ''),
          event.type === 'shot' && event.onTarget !== null
            ? event.onTarget ? 'On target' : 'Off target'
            : '',
        ].filter(Boolean).join(' · ') || 'Opponent event',
        side: 'them' as const,
        minuteLabel: event.minute > 0 ? `${event.minute}′` : undefined,
        recordedAt: event.recordedAt,
        icon: event.type === 'goal' ? 'target' as const
          : event.type === 'good-save' ? 'shield' as const
            : event.type === 'card' || event.type === 'foul' ? 'alert-triangle' as const
              : 'activity' as const,
      })),
      ...selectedMatch.actions
        .filter((action) => action.type !== 'good-pass' || !!action.fromPlayerName || !!action.toPlayerName)
        .map((action) => ({
          id: `action-${action.id}`,
          label: action.type === 'good-pass'
            ? 'Key pass'
            : action.type === 'good-save'
              ? 'Save'
              : action.type === 'good-tackle'
                ? 'Tackle'
                : action.type === 'interception'
                  ? 'Interception'
                  : action.type === 'foul'
                    ? 'Foul'
                    : action.type === 'card'
                      ? `${action.card === 'red' ? 'Red' : 'Yellow'} card`
                      : 'Shot',
          detail: action.type === 'good-pass'
            ? `${action.fromPlayerName || 'Teammate'} → ${action.toPlayerName || 'Receiver'}`
            : [
              action.playerName?.trim() || '',
              action.type === 'shot' && action.onTarget !== null
                ? action.onTarget ? 'On target' : 'Off target'
                : '',
              action.notes?.trim() || '',
            ].filter(Boolean).join(' · ') || 'Team event',
          side: 'us' as const,
          recordedAt: action.recordedAt,
          icon: action.type === 'good-pass' ? 'target' as const
            : action.type === 'good-save' ? 'shield' as const
              : action.type === 'card' || action.type === 'foul' ? 'alert-triangle' as const
                : 'activity' as const,
        })),
      ...selectedMatch.substitutions.map((substitution) => ({
        id: `substitution-${substitution.id}`,
        label: 'Substitution',
        detail: `${substitution.playerOffName} → ${substitution.playerOnName}`,
        side: 'us' as const,
        minuteLabel: substitution.minute > 0 ? `${substitution.minute}′` : undefined,
        recordedAt: substitution.recordedAt,
        icon: 'repeat' as const,
      })),
    ];
    const sortedHighlights = highlights.sort((first, second) => {
        const firstTime = Date.parse(first.recordedAt);
        const secondTime = Date.parse(second.recordedAt);
        const difference = (Number.isFinite(firstTime) ? firstTime : 0) -
          (Number.isFinite(secondTime) ? secondTime : 0);
        return difference || first.id.localeCompare(second.id);
      });
    const keyGoals = sortedHighlights.filter((highlight) => highlight.label === 'Goal');
    return [...new Map([...keyGoals, ...sortedHighlights.slice(-8)].map((highlight) => [
      highlight.id,
      highlight,
    ])).values()].sort((first, second) =>
      first.recordedAt.localeCompare(second.recordedAt) || first.id.localeCompare(second.id));
  }, [selectedMatch]);
  const matchLeaders = useMemo<MatchLeader[]>(() => {
    const categories: { category: string; metric: 'goals' | 'assists' | 'saves' }[] = [
      { category: 'Goals', metric: 'goals' },
      { category: 'Assists', metric: 'assists' },
      { category: 'Saves', metric: 'saves' },
    ];
    return categories.flatMap(({ category, metric }) => {
      const leader = matchParticipatingPlayers
        .map((player) => ({
          id: player.id,
          name: player.nickname || player.firstName || player.lastName || 'Player',
          value: matchPlayerStats.get(player.id)?.[metric] ?? 0,
        }))
        .filter((player) => player.value > 0)
        .sort((first, second) => second.value - first.value || first.name.localeCompare(second.name))[0];
      return leader ? [{ ...leader, category }] : [];
    });
  }, [matchParticipatingPlayers, matchPlayerStats]);
  const availablePositionGroups = useMemo(() => {
    const groups = new Set<string>();
    if (scope === 'match') {
      for (const player of matchParticipatingPlayers) {
        for (const group of getPositionGroups(player)) groups.add(group);
      }
    } else {
      for (const playerGroups of positionGroupsByIdentity.values()) {
        playerGroups.forEach((group) => groups.add(group));
      }
    }
    return groups;
  }, [scope, matchParticipatingPlayers, positionGroupsByIdentity]);
  const effectiveSelectedPositionGroups = useMemo(
    () => new Set(
      selectedPositionGroups === null
        ? availablePositionGroups
        : selectedPositionGroups.filter((group) => availablePositionGroups.has(group)),
    ),
    [selectedPositionGroups, availablePositionGroups],
  );
  const positionSelectionIsAll = availablePositionGroups.size === 0 ||
    effectiveSelectedPositionGroups.size === 0 ||
    effectiveSelectedPositionGroups.size === availablePositionGroups.size;
  const matchesPositionSelection = useMemo(
    () => (groups?: ReadonlySet<string>) =>
      positionSelectionIsAll || !!groups && [...groups].some((group) => effectiveSelectedPositionGroups.has(group)),
    [positionSelectionIsAll, effectiveSelectedPositionGroups],
  );
  const visiblePlayers = scopedPlayerStats.filter((player) =>
    matchesPositionSelection(positionGroupsByIdentity.get(player.identityId)));
  const selectedPlayer = visiblePlayers.find((player) => player.identityId === selectedIdentityId) ?? visiblePlayers[0] ?? null;
  const selectedComparePlayer = visiblePlayers.find((player) =>
    player.identityId === selectedCompareIdentityId &&
    player.identityId !== selectedPlayer?.identityId) ?? null;
  const matchPositionFiltered = matchParticipatingPlayers.filter((player) =>
    matchesPositionSelection(getPositionGroups(player)));
  const matchLeaderboard = matchPositionFiltered
    .map((player) => ({
      id: player.id,
      name: player.nickname || player.firstName || player.lastName,
      number: player.jerseyNumber,
      attempts: metricAttempts(matchPlayerStats.get(player.id) ?? emptyReportValues(), selectedMetric),
      shots: matchPlayerStats.get(player.id)?.shots ?? 0,
      shotsOnTarget: matchPlayerStats.get(player.id)?.shotsOnTarget ?? 0,
      goals: matchPlayerStats.get(player.id)?.goals ?? 0,
      value: getReportMetricValue(matchPlayerStats.get(player.id) ?? emptyReportValues(), selectedMetric),
    }))
    .sort((first, second) => second.value - first.value || first.name.localeCompare(second.name));
  const topPlayers = scopedPlayerStats
    .filter((player) => matchesPositionSelection(positionGroupsByIdentity.get(player.identityId)))
    .map((player) => ({
      id: player.identityId,
      name: player.playerName,
      number: player.jerseyNumber,
      attempts: getPlayerStatMetricAttempts(player.totals, selectedMetric),
      shots: player.totals.shots,
      shotsOnTarget: player.totals.shotsOnTarget,
      goals: player.totals.goals,
      value: EXTRA_METRICS.includes(selectedMetric as ExtraMetric)
        ? extraStats.byIdentity.get(player.identityId)?.[selectedMetric as ExtraMetric] ?? 0
        : getPlayerStatMetricValue(player.totals, selectedMetric),
    }))
    .sort((first, second) => second.value - first.value || first.name.localeCompare(second.name));
  const playerSummaryRows = useMemo<PlayerSummaryRow[]>(() => {
    if (!scopeSeasonRecords.length) return [];
    const rows = new Map<string, PlayerSummaryRow & { appearanceMatchIds: Set<string> }>();
    scopedPlayerStats.forEach((player) => {
      rows.set(player.identityId, {
        id: player.identityId,
        name: player.playerName,
        jerseyNumber: player.jerseyNumber,
        apps: 0,
        stats: emptyReportValues(),
        appearanceMatchIds: new Set<string>(),
      });
    });

    for (const roster of scopeRosters) {
      const rosterSeason = scopeSeasonRecords.find((item) => item.id === roster.seasonId);
      if (!rosterSeason) continue;
      for (const match of roster.matches) {
        if (match.date < rosterSeason.startDate || match.date > rosterSeason.endDate) continue;
        if (summarySide !== 'overall' && match.teamSide !== summarySide) continue;
        const matchStats = getMatchReportStats(match, roster.players);
        const lineupPlayerIds = match.status === 'scheduled'
          ? new Set<string>()
          : new Set(getMatchLineupHistory(match).flatMap((snapshot) =>
              snapshot.players.map((entry) => entry.playerId)));

        for (const player of roster.players) {
          const identityId = player.identityId || player.id;
          const row = rows.get(identityId);
          const line = matchStats.get(player.id);
          if (!row || !line) continue;
          for (const key of Object.keys(row.stats) as (keyof ReportStats)[]) {
            row.stats[key] += line[key];
          }
          const loggedStat = Object.entries(line).some(([key, value]) =>
            key !== 'minutesPlayed' && value > 0);
          if (line.minutesPlayed > 0 || lineupPlayerIds.has(player.id) || loggedStat) {
            row.appearanceMatchIds.add(`${roster.id}:${match.id}`);
          }
        }
      }
    }

    return [...rows.values()]
      .map(({ appearanceMatchIds, ...row }) => ({ ...row, apps: appearanceMatchIds.size }))
      .filter((row) => matchesPositionSelection(positionGroupsByIdentity.get(row.id)))
      .sort((first, second) => first.name.localeCompare(second.name));
  }, [scopeSeasonRecords, scopedPlayerStats, scopeRosters, summarySide, matchesPositionSelection, positionGroupsByIdentity]);
  const summaryColumns = SUMMARY_COLUMNS[summaryCategory];
  const visibleSummaryRows = playerSummaryRows
    .filter((row) => row.apps >= summaryMinimumApps)
    .filter((row) => summaryAllPlayers || summaryColumns.some(({ metric }) =>
      metric === 'apps' ? row.apps > 0 : getReportMetricValue(row.stats, metric) > 0))
    .sort((first, second) => {
      const firstValue = summarySortMetric === 'apps'
        ? first.apps : getReportMetricValue(first.stats, summarySortMetric);
      const secondValue = summarySortMetric === 'apps'
        ? second.apps : getReportMetricValue(second.stats, summarySortMetric);
      const difference = summarySortDirection === 'desc'
        ? secondValue - firstValue : firstValue - secondValue;
      return difference || first.name.localeCompare(second.name);
    });
  const summaryMatchSnapshot = useMemo(() => {
    const completedMatches = scopeRosters.flatMap((roster) => {
      const rosterSeason = scopeSeasonRecords.find((item) => item.id === roster.seasonId);
      if (!rosterSeason) return [];
      return roster.matches
        .filter((match) =>
          match.status === 'ended' &&
          match.date >= rosterSeason.startDate &&
          match.date <= rosterSeason.endDate)
        .map((match) => {
          const goalsFor = match.goals.length;
          const goalsAgainst = match.opponentEvents.filter((event) => event.type === 'goal').length;
          return {
            id: `${roster.id}:${match.id}`,
            opponent: match.opponentName.trim() || `Match ${match.gameNumber}`,
            date: match.date,
            goalsFor,
            goalsAgainst,
            result: goalsFor > goalsAgainst ? 'W' as const : goalsFor < goalsAgainst ? 'L' as const : 'D' as const,
          };
        });
    }).sort((first, second) =>
      second.date.localeCompare(first.date) || second.id.localeCompare(first.id));
    return completedMatches.reduce((snapshot, match) => {
      snapshot.played += 1;
      snapshot.goalsFor += match.goalsFor;
      snapshot.goalsAgainst += match.goalsAgainst;
      if (match.result === 'W') snapshot.wins += 1;
      else if (match.result === 'D') snapshot.draws += 1;
      else snapshot.losses += 1;
      return snapshot;
    }, {
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      recentMatches: completedMatches.slice(0, 4),
    });
  }, [scopeRosters, scopeSeasonRecords]);
  const selectedPlayerCardStats = selectedPlayer
    ? playerSummaryRows.find((row) => row.id === selectedPlayer.identityId) ?? null
    : null;
  const selectedComparePlayerCardStats = selectedComparePlayer
    ? playerSummaryRows.find((row) => row.id === selectedComparePlayer.identityId) ?? null
    : null;
  const getPlayerCardMetrics = (isGoalkeeper: boolean): { label: string; metric: SummaryColumnMetric | ExtraMetric }[] =>
    isGoalkeeper
      ? [
          { label: 'Saves', metric: 'saves' },
          { label: 'Save %', metric: 'savePercentage' },
          { label: 'Goals Against', metric: 'goalsConceded' },
          { label: 'On Target Against', metric: 'shotsFaced' },
        ]
      : [
          { label: 'Shots', metric: 'shots' },
          { label: 'Accuracy', metric: 'shootingAccuracy' },
          { label: 'Key Passes', metric: 'goodPassesMade' },
          { label: 'Tackles', metric: 'tackles' },
          { label: 'Interceptions', metric: 'interceptions' },
          { label: 'Turnovers Lost', metric: 'turnoversLost' },
        ];
  const activeReport: StatsReport = subview === 'summary'
    ? 'summary'
    : subview === 'card'
      ? 'card'
      : 'match';
  const landscapePlayerCompareEnabled =
    activeReport === 'card' &&
    isLandscape &&
    viewportWidth >= ROSTER_TWO_COLUMN_MIN_WIDTH &&
    visiblePlayers.length > 1;
  const seasonInReportScope =
    (scope === 'team' || scope === 'club' || scope === 'season') &&
    (activeReport === 'summary' || activeReport === 'card');
  const activeSubviewLabel = REPORT_OPTIONS.find((item) => item.id === activeReport)?.label ?? 'Match Stats';
  const activeScopeLabel = SCOPES.find((item) => item.id === scope)?.label ?? 'Stats';
  const reportScopeContext = () => {
    const clubName = selectedClub?.name
      ?? clubs.find((item) => item.id === activeRoster?.clubId)?.name
      ?? 'Club';
    const clubAbbreviation = selectedClub?.abbreviation?.trim();
    const teamName = activeTeam?.name ?? activeRoster?.name ?? 'Team';
    const formatContext = (clubLabel: string) => scope === 'club'
      ? clubLabel
      : scope === 'team'
        ? `${clubLabel} · ${teamName}`
        : scope === 'season'
          ? `${clubLabel} · ${teamName} · ${season?.name ?? 'Season'}`
          : activeScopeLabel;
    const fullContext = formatContext(clubName);
    return fullContext.length > 34 && clubAbbreviation
      ? formatContext(clubAbbreviation)
      : fullContext;
  };
  const statsHelpText = activeReport === 'summary'
    ? scope === 'season'
      ? 'Compare players in the selected team for the selected season.'
      : `Compare players in the selected ${scope} across all seasons.`
    : activeReport === 'match'
      ? 'Review the selected match and compare both teams’ recorded stats.'
      : 'Choose a player to see their season card and recorded stats.';
  const openStatsHelp = () => setHelp({
    title: `${activeScopeLabel} · ${activeSubviewLabel}`,
    text: statsHelpText,
  });
  const renderReportTitle = (title: string) => (
    <View style={styles.reportTitleGroup} testID="stats-report-title-group">
      <View style={styles.reportTitleHeading}>
        <Text
          style={[styles.sectionTitle, styles.reportTitleText, { color: colors.foreground }]}
          numberOfLines={1}
          testID="stats-report-heading"
        >
          {titleCaseHeader(title)}
        </Text>
        <InfoButton
          label={`About ${activeScopeLabel} ${activeSubviewLabel}`}
          onPress={openStatsHelp}
          testID="stats-help"
        />
      </View>
      <Text
        style={[styles.reportContextText, { color: colors.mutedForeground }]}
        numberOfLines={1}
        testID="stats-report-context"
      >
        {reportScopeContext()}
      </Text>
    </View>
  );
  const contextOptions: {
    id: StatsFilter;
    label: string;
    value: string;
    icon: React.ComponentProps<typeof Feather>['name'];
    interactive: boolean;
  }[] = [];
  if (validSeasons.length > 1 && !seasonInReportScope) {
    contextOptions.push({
      id: 'season',
      label: 'Season',
      value: season?.name ?? 'Choose',
      icon: APP_ICON_REGISTRY.statsContext.season,
      interactive: true,
    });
  }
  const playerPickerVisible = activeReport === 'card';
  if (playerPickerVisible && visiblePlayers.length > 1 && !landscapePlayerCompareEnabled) {
    contextOptions.push({
      id: 'player',
      label: 'Player',
      value: selectedPlayer?.playerName ?? 'Choose',
      icon: 'user',
      interactive: true,
    });
  }
  if (activeReport === 'match' && selectedMatch) {
    contextOptions.push({
      id: 'match',
      label: 'Selected Match',
      value: `${selectedMatch.opponentName.trim() || `Match ${selectedMatch.gameNumber}`} · ${
        selectedMatch.date ? formatIsoDate(selectedMatch.date, dateFormat) : 'No date'
      }`,
      icon: APP_ICON_REGISTRY.statsContext.match,
      interactive: matches.length > 1,
    });
  }
  const filterOptions: {
    id: StatsFilter;
    label: string;
    value: string;
    icon: React.ComponentProps<typeof Feather>['name'];
  }[] = [];
  const usesPositionFilter = availablePositionGroups.size > 1 && (
    scope === 'player'
      ? identityOptions.length > 1
      : (subview === 'player' || subview === 'summary' || subview === 'card') &&
        (scope === 'match' ? matchParticipatingPlayers.length > 1 : scopedPlayerStats.length > 1)
  );
  if (subview !== 'total' && subview !== 'summary' && subview !== 'card') {
    filterOptions.push({
      id: 'stat',
      label: 'Stat',
      value: PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label ?? 'Goals',
      icon: 'bar-chart-2',
    });
  }
  const hasSummaryFilters = (scope === 'club' || scope === 'team' || scope === 'season') &&
    subview === 'summary' && !!season && scopeRosters.length > 0;
  const positionFilterSummary = usesPositionFilter
    ? positionSelectionIsAll
      ? 'All Pos'
      : POSITION_FILTERS
        .filter((item) => effectiveSelectedPositionGroups.has(item.id))
        .map((item) => item.label)
        .join(', ')
    : null;
  const summaryFilterValue = [
    hasSummaryFilters
    ? `${summarySide === 'overall' ? 'All venues' : summarySide === 'home' ? 'Home' : 'Away'} · ${summaryMinimumApps ? `${summaryMinimumApps}+ appearances` : 'Any appearances'}`
      : null,
    positionFilterSummary,
    ...filterOptions.map((option) => option.value),
  ].filter(Boolean).join(' · ');
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = getScreenContentBottomPadding(Platform.OS === 'web', insets.bottom);
  useEffect(() => {
    if (!matches.length) {
      setSelectedMatchId(null);
      return;
    }
    if (!matches.some((match) => match.id === selectedMatchId)) {
      setSelectedMatchId(matches.find((match) => match.id === activeMatchId)?.id ?? matches[0].id);
    }
  }, [matches, activeMatchId, selectedMatchId]);

  const clearRouteSelection = () => {
    setStatsRosterId(null);
    router.setParams({
      seasonId: undefined,
      identityId: undefined,
      scope: undefined,
      subview: undefined,
      rosterId: undefined,
    });
  };
  const selectReport = (report: StatsReport) => {
    const nextScope: ReportScope = report === 'match'
      ? 'match'
      : scope === 'club' || scope === 'team' || scope === 'season'
        ? scope
        : 'team';
    const nextSubview: ReportSubview = report === 'summary'
      ? 'summary'
      : report === 'card'
        ? 'card'
        : 'total';
    setScope(nextScope);
    setSubviews((previous) => ({ ...previous, [nextScope]: nextSubview }));
    setExpandedFilter(null);
    if (report !== 'card') setSelectedCompareIdentityId(null);
    setSelectedPositionGroups(null);
    setSummaryCategoryExpanded(false);
    if (report === 'card') setSummarySide('overall');
  };
  const selectReportScope = (nextScope: 'team' | 'club' | 'season') => {
    setScope(nextScope);
    setSubviews((previous) => ({
      ...previous,
      [nextScope]: activeReport === 'summary' ? 'summary' : 'card',
    }));
    setSelectedIdentityId(null);
    setSelectedCompareIdentityId(null);
    setSelectedPositionGroups(null);
    setExpandedFilter(null);
  };
  const getSeasonMetricValue = (player: PlayerSeasonStats, key: StatMetric, rosterId?: string): number => {
    if (isCalculatedMetric(key)) {
      const stats = rosterId
        ? player.rosters.find((roster) => roster.rosterId === rosterId)?.stats
        : player.totals;
      return stats ? getPlayerStatMetricValue(stats, key) : 0;
    }
    if (EXTRA_METRICS.includes(key as ExtraMetric)) {
      const values = rosterId
        ? extraStats.byRosterIdentity.get(`${rosterId}:${player.identityId}`)
        : extraStats.byIdentity.get(player.identityId);
      return values?.[key as ExtraMetric] ?? 0;
    }
    if (rosterId) return player.rosters.find((roster) => roster.rosterId === rosterId)?.stats[key as keyof PlayerStatValues] ?? 0;
    return player.totals[key as keyof PlayerStatValues] ?? 0;
  };
  const totalSummaryStats = useMemo(() => {
    const totals = emptyReportValues();
    const summaryPlayers = scope === 'player'
      ? selectedPlayer ? [selectedPlayer] : []
      : scopedPlayerStats;
    for (const player of summaryPlayers) {
      for (const metric of PLAYER_STAT_METRICS) {
        if (!isCalculatedMetric(metric.key)) {
          totals[metric.key] += getSeasonMetricValue(
            player,
            metric.key,
            scope === 'player' ? statsRosterId ?? undefined : undefined,
          );
        }
      }
    }
    if (scope !== 'player') {
      const unassigned = showingAllSeasons
        ? getUnassignedGoalkeepingStatsAcrossSeasons(scopeRosters, scopeSeasonRecords)
        : getUnassignedGoalkeepingStats(scopeRosters, season);
      totals.shotsFaced += unassigned.shotsFaced;
      totals.saves += unassigned.saves;
      totals.goalsConceded += unassigned.goalsConceded;
    }
    return totals;
  }, [scope, selectedPlayer, scopedPlayerStats, extraStats, scopeRosters, season, statsRosterId, showingAllSeasons, scopeSeasonRecords]);
  const playerGroupRows = useMemo<StatRow[]>(() => {
    if (scope !== 'player' || !selectedPlayer || (subview !== 'club' && subview !== 'team')) return [];
    return getPlayerSeasonGroupStats([selectedPlayer], seasonRosters, subview)
      .map(({ groupId, groupLabel, rosterIds, stats }) => {
        const attempts = getPlayerStatMetricAttempts(stats, selectedMetric);
        const extraValue = EXTRA_METRICS.includes(selectedMetric as ExtraMetric)
          ? rosterIds.reduce((sum, rosterId) =>
              sum + (extraStats.byRosterIdentity.get(`${rosterId}:${selectedPlayer.identityId}`)?.[selectedMetric as ExtraMetric] ?? 0), 0)
          : 0;
        const value = EXTRA_METRICS.includes(selectedMetric as ExtraMetric)
          ? extraValue
          : getPlayerStatMetricValue(stats, selectedMetric);
        return {
          id: groupId,
          label: groupLabel,
          detail: `${rosterIds.length} ${rosterIds.length === 1 ? 'roster' : 'rosters'}`,
          value,
          shots: stats.shots,
          shotsOnTarget: stats.shotsOnTarget,
          goals: stats.goals,
          attempts,
        };
      })
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  }, [scope, subview, selectedPlayer, seasonRosters, selectedMetric, extraStats]);
  const clubTeamRows = useMemo<StatRow[]>(() => {
    if (scope !== 'club' || subview !== 'team') return [];
    return getPlayerSeasonGroupStats(scopedPlayerStats, scopeRosters, 'team')
      .map(({ groupId, groupLabel, rosterIds, stats }) => {
        let value = selectedMetric === 'savePercentage'
          ? stats.saves
          : EXTRA_METRICS.includes(selectedMetric as ExtraMetric)
            ? scopedPlayerStats.reduce((sum, player) =>
                sum + rosterIds.reduce((rosterSum, rosterId) =>
                  rosterSum + getSeasonMetricValue(player, selectedMetric, rosterId), 0), 0)
            : getPlayerStatMetricValue(stats, selectedMetric);
        let attempts = getPlayerStatMetricAttempts(stats, selectedMetric);
        for (const rosterId of rosterIds) {
          const roster = scopeRosters.find((item) => item.id === rosterId);
          if (!roster) continue;
          const unassignedGoalkeeping = showingAllSeasons
            ? getUnassignedGoalkeepingStatsAcrossSeasons([roster], scopeSeasonRecords)
            : getUnassignedGoalkeepingStats([roster], season);
          if (selectedMetric === 'shotsFaced') value += unassignedGoalkeeping.shotsFaced;
          if (selectedMetric === 'saves') value += unassignedGoalkeeping.saves;
          if (selectedMetric === 'goalsConceded') value += unassignedGoalkeeping.goalsConceded;
          if (selectedMetric === 'savePercentage') {
            value += unassignedGoalkeeping.saves;
            attempts += unassignedGoalkeeping.shotsFaced;
          }
        }
        if (selectedMetric === 'savePercentage') value = attempts ? (value / attempts) * 100 : 0;
        return {
          id: groupId,
          label: groupLabel,
          detail: 'Team total',
          value,
          shots: stats.shots,
          shotsOnTarget: stats.shotsOnTarget,
          attempts,
        };
      })
      .sort((a, b) => b.value - a.value || a.label.localeCompare(b.label));
  }, [scope, subview, scopeRosters, scopedPlayerStats, selectedMetric, extraStats, showingAllSeasons, scopeSeasonRecords, season]);
  const playerMatchRows = useMemo<StatRow[]>(() => {
    if (scope !== 'player' || subview !== 'match' || !selectedPlayer) return [];
    const rows: StatRow[] = [];
    if (!season) return rows;
    for (const { roster, match, playerIds } of getPlayerSeasonMatchRecords(season, seasonRosters, selectedPlayer.identityId)) {
      const matchStats = getMatchReportStats(match, roster.players);
      const stats = sumMatchReportStats(matchStats, playerIds);
      if (!PLAYER_STAT_METRICS.some((metric) => getReportMetricValue(stats, metric.key) > 0)) continue;
      rows.push({
        id: `${roster.id}:${match.id}`,
        label: `vs. ${match.opponentName.trim() || `Match ${match.gameNumber}`}`,
        detail: `${seasonRosterLabel(roster)} · ${formatIsoDate(match.date, dateFormat)}`,
        value: getReportMetricValue(stats, selectedMetric),
        shots: stats.shots,
        shotsOnTarget: stats.shotsOnTarget,
        goals: stats.goals,
        attempts: metricAttempts(stats, selectedMetric),
        sortKey: match.date,
      });
    }
    return rows.sort((a, b) => (b.sortKey ?? '').localeCompare(a.sortKey ?? '') || a.label.localeCompare(b.label));
  }, [scope, subview, selectedPlayer, seasonRosters, season, selectedMetric, dateFormat]);
  const clubMatchRows = useMemo<StatRow[]>(() => {
    if (scope !== 'club' || subview !== 'match') return [];
    const rows: StatRow[] = [];
    if (!season) return rows;
    for (const { roster, match } of getSeasonMatchRecords(season, scopeRosters)) {
      const stats = getMatchReportStats(match, roster.players);
      const values = [...stats.values()];
      const shots = values.reduce((sum, playerStats) => sum + playerStats.shots, 0);
      const shotsOnTarget = values.reduce((sum, playerStats) => sum + playerStats.shotsOnTarget, 0);
      const matchTotals = sumMatchReportStats(stats, [...stats.keys()]);
      const saveAttempts = values.reduce((sum, playerStats) => sum + playerStats.shotsFaced, 0);
      const saves = values.reduce((sum, playerStats) => sum + playerStats.saves, 0);
      const unassignedGoalkeeping = getMatchGoalkeepingStats(match).get(null);
      const totalShotsFaced = values.reduce((sum, playerStats) => sum + playerStats.shotsFaced, 0) +
        (unassignedGoalkeeping?.shotsFaced ?? 0);
      const value = selectedMetric === 'shootingAccuracy' ||
        selectedMetric === 'goalConversion' ||
        selectedMetric === 'goalsPerShotOnTarget'
        ? getPlayerStatMetricValue(matchTotals, selectedMetric)
        : selectedMetric === 'savePercentage'
          ? ((saves + (unassignedGoalkeeping?.saves ?? 0)) /
            (saveAttempts + (unassignedGoalkeeping?.shotsFaced ?? 0) || 1)) * 100
          : selectedMetric === 'shotsFaced'
            ? totalShotsFaced
            : selectedMetric === 'saves'
              ? saves + (unassignedGoalkeeping?.saves ?? 0)
              : selectedMetric === 'goalsConceded'
                ? values.reduce((sum, playerStats) => sum + playerStats.goalsConceded, 0) +
                  (unassignedGoalkeeping?.goalsConceded ?? 0)
                : values.reduce((sum, playerStats) => sum + getReportMetricValue(playerStats, selectedMetric), 0);
      const opponentScore = match.opponentEvents.filter((event) => event.type === 'goal').length;
      rows.push({
        id: `${roster.id}:${match.id}`,
        label: `vs. ${match.opponentName.trim() || `Match ${match.gameNumber}`}`,
        detail: `${roster.teamAbbreviation || roster.teamName} · ${formatIsoDate(match.date, dateFormat)} · ${match.goals.length}–${opponentScore}`,
        value,
        shots,
        shotsOnTarget,
        goals: matchTotals.goals,
        attempts: selectedMetric === 'savePercentage'
          ? saveAttempts + (unassignedGoalkeeping?.shotsFaced ?? 0)
          : getPlayerStatMetricAttempts(matchTotals, selectedMetric),
        sortKey: match.date,
      });
    }
    return rows.sort((a, b) => (b.sortKey ?? '').localeCompare(a.sortKey ?? '') || a.label.localeCompare(b.label));
  }, [scope, subview, scopeRosters, season, selectedMetric, dateFormat]);

  useEffect(() => {
    if (!ready) return;
    if (!activeRosterInitialized.current) {
      activeRosterInitialized.current = true;
      previousActiveTeamId.current = activeTeamId;
      return;
    }
    if (previousActiveTeamId.current === activeTeamId) return;
    previousActiveTeamId.current = activeTeamId;
    setSelectedSeasonId(null);
    setStatsRosterId(null);
    setSelectedIdentityId(null);
    setSelectedCompareIdentityId(null);
    setScope('team');
    setExpandedMenu(null);
    setExpandedFilter(null);
    setSelectedPositionGroups(null);
  }, [ready, activeTeamId]);

  useEffect(() => {
    if (selectedPositionGroups === null) return;
    const validGroups = selectedPositionGroups.filter((group) => availablePositionGroups.has(group));
    if (validGroups.length !== selectedPositionGroups.length) {
      setSelectedPositionGroups(validGroups.length ? validGroups : null);
    }
  }, [availablePositionGroups, selectedPositionGroups]);

  useEffect(() => {
    if (requestedSeasonId && validSeasons.some((item) => item.id === requestedSeasonId)) {
      setSelectedSeasonId(requestedSeasonId);
    }
    if (requestedIdentityId) {
      setSelectedIdentityId(requestedIdentityId);
      setSelectedCompareIdentityId(null);
    }
    if (requestedScope) {
      setScope(requestedScope);
      setExpandedMenu(null);
      setExpandedFilter(null);
      if (requestedSubview) {
        setSubviews((previous) => ({ ...previous, [requestedScope]: requestedSubview }));
      }
    }
    if (requestedRosterId && savedTeams.some((roster) => roster.id === requestedRosterId)) {
      setStatsRosterId(requestedRosterId);
    }
    if (requestedSeasonId || requestedIdentityId || requestedScope || requestedRosterId) {
      router.setParams({
        seasonId: undefined,
        identityId: undefined,
        scope: undefined,
        subview: undefined,
        rosterId: undefined,
      });
    }
  }, [
    requestedSeasonId,
    requestedIdentityId,
    requestedScope,
    requestedSubview,
    requestedRosterId,
    validSeasons,
    savedTeams,
    router,
  ]);

  const metricPicker = (
    <View style={styles.filterGroup} testID="stats-metric-picker">
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {PLAYER_STAT_METRICS.map((metric) => {
          const selected = selectedMetric === metric.key;
          const palette = submenuChoicePalette(colors, selected);
          return (
            <Pressable key={metric.key} accessibilityRole="button" accessibilityState={{ selected }}
              aria-pressed={selected}
              onPress={() => {
                setSelectedMetric(metric.key);
                setExpandedFilter(null);
              }}
              style={[styles.metricChip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
              testID={`stats-metric-option-${metric.key}`}>
              <Text style={[styles.chipText, { color: palette.textColor }]}>{metric.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
  const positionPicker = usesPositionFilter ? (
    <View style={styles.positionFilterGroup} testID="stats-position-filter">
      <Text style={[styles.statsFilterLabel, { color: colors.foreground }]}>Positions</Text>
      <View style={styles.positionFilters}>
        {POSITION_FILTERS.filter((position) => availablePositionGroups.has(position.id)).map((position) => {
          const selected = effectiveSelectedPositionGroups.has(position.id) || positionSelectionIsAll;
          const palette = submenuChoicePalette(colors, selected);
          return (
            <Pressable
              key={position.id}
              accessibilityRole="button"
              accessibilityLabel={`${selected ? 'Exclude' : 'Include'} ${position.label} players`}
              accessibilityState={{ selected, disabled: selected && effectiveSelectedPositionGroups.size <= 1 && !positionSelectionIsAll }}
              aria-pressed={selected}
              disabled={selected && effectiveSelectedPositionGroups.size <= 1 && !positionSelectionIsAll}
              onPress={() => {
                const updatedGroups = new Set(
                  positionSelectionIsAll ? availablePositionGroups : effectiveSelectedPositionGroups,
                );
                if (updatedGroups.has(position.id)) updatedGroups.delete(position.id);
                else updatedGroups.add(position.id);
                const allGroupsSelected = updatedGroups.size === availablePositionGroups.size;
                setSelectedPositionGroups(allGroupsSelected ? null : [...updatedGroups]);
                if (scope === 'player') {
                  const matchesNextSelection = (player: PlayerSeasonStats) => {
                    const groups = positionGroupsByIdentity.get(player.identityId);
                    return allGroupsSelected || !!groups && [...groups].some((group) => updatedGroups.has(group));
                  };
                  const currentPlayer = scopedPlayerStats.find((player) => player.identityId === selectedIdentityId);
                  if (!currentPlayer || !matchesNextSelection(currentPlayer)) {
                    const nextPlayer = scopedPlayerStats.find(matchesNextSelection);
                    setSelectedIdentityId(nextPlayer?.identityId ?? null);
                  }
                }
              }}
              style={[
                styles.positionFilter,
                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
              ]}
              testID={`stats-position-option-${position.id}`}
            >
              <Text style={[styles.positionFilterText, { color: palette.textColor }]}>{position.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  ) : null;
  const renderUnassignedGoalkeeping = (
    stats?: GoalkeeperMatchStats,
    testID = 'stats-unassigned-goalkeeper',
  ) => stats && (stats.shotsFaced > 0 || stats.saves > 0 || stats.goalsConceded > 0) ? (
    <View
      style={[compactCardStyle(styles.metricListCard), contentCardPalette(colors)]}
      testID={testID}
    >
      <Text style={[styles.statListLabel, { color: colors.foreground }]}>Unassigned goalkeeper</Text>
      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
        {stats.shotsFaced} shots on target against · {stats.saves} saves · {stats.goalsConceded} goals conceded
      </Text>
    </View>
  ) : null;
  const renderGoalkeeperAttribution = () => (
    <View
      style={[compactCardStyle(styles.goalkeeperAttributionCard), contentCardPalette(colors)]}
      testID="match-goalkeeper-attribution"
    >
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Goalkeeper attribution</Text>
      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
        {matchGoalkeepingEvents.filter((event) => !event.goalkeeperPlayerId).length
          ? `${matchGoalkeepingEvents.filter((event) => !event.goalkeeperPlayerId).length} event${matchGoalkeepingEvents.filter((event) => !event.goalkeeperPlayerId).length === 1 ? '' : 's'} unassigned. Review each event to choose a keeper or leave it unassigned.`
          : 'Review the keeper recorded for shots on target, goals, and saves.'}
      </Text>
      {matchGoalkeepingEvents.length ? matchGoalkeepingEvents.map((event) => {
        const keeperName = event.goalkeeperPlayerId
          ? matchPlayerNames.get(event.goalkeeperPlayerId) ?? 'Goalkeeper'
          : 'Unassigned';
        const eventLabel = event.type === 'goal'
          ? 'Opponent goal'
          : event.type === 'save' ? 'Save' : 'Opponent shot on target';
        const eventTime = event.minute !== null
          ? `Minute ${event.minute}`
          : event.recordedAt && Number.isFinite(Date.parse(event.recordedAt))
            ? new Date(event.recordedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
            : 'Time not recorded';
        return (
          <View key={`${event.source}:${event.id}`} style={[styles.goalkeeperAttributionRow, { borderTopColor: colors.border }]}>
            <View style={styles.goalkeeperAttributionCopy}>
              <Text style={[styles.statListLabel, { color: colors.foreground }]}>{eventLabel} · {eventTime}</Text>
              <Text style={[styles.mutedCaption, { color: event.goalkeeperPlayerId ? colors.mutedForeground : colors.destructive }]}>
                {keeperName}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${event.goalkeeperPlayerId ? 'Change' : 'Assign'} goalkeeper for ${eventLabel}`}
              onPress={() => setGoalkeeperEditor({ source: event.source, id: event.id })}
              style={[styles.goalkeeperEditButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID={`match-goalkeeper-edit-${event.source}-${event.id}`}
            >
              <Text style={[styles.goalkeeperEditButtonText, { color: colors.primary }]}>
                {event.goalkeeperPlayerId ? 'Change' : 'Assign'}
              </Text>
            </Pressable>
          </View>
        );
      }) : (
        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
          No shots on target, goals, or saves recorded in this match.
        </Text>
      )}
    </View>
  );
  const chooseGoalkeeperForEvent = (goalkeeperPlayerId: string | null) => {
    if (!selectedMatch || !goalkeeperEditor) return;
    const correctedMatch = setMatchGoalkeeperAttribution(
      selectedMatch,
      goalkeeperEditor.source,
      goalkeeperEditor.id,
      goalkeeperPlayerId,
    );
    if (correctedMatch !== selectedMatch) {
      updateMatch(correctedMatch.id, {
        actions: correctedMatch.actions,
        opponentEvents: correctedMatch.opponentEvents,
      });
    }
    setGoalkeeperEditor(null);
  };
  const renderMetricList = (
    values: ReportStats,
    title: string,
    testID: string,
    unassignedGoalkeeping?: GoalkeeperMatchStats,
  ) => (
    <View style={[compactCardStyle(styles.metricListCard), contentCardPalette(colors)]} testID={testID}>
      {renderReportTitle(title)}
      <View style={useWideStatGrid ? styles.statGroupGrid : undefined}>
        {PLAYER_STAT_GROUPS.map((group) => {
          const expanded = expandedStatGroups[group.label] === true;
          return (
            <View
              key={group.label}
              style={[
                styles.statSubsection,
                useWideStatGrid && styles.statSubsectionWide,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
              testID={`${testID}-group-${group.label.toLowerCase().replace(/\s+/g, '-')}`}
            >
              <SubsectionHeader
                title={group.label}
                expanded={expanded}
                onPress={() => setExpandedStatGroups((previous) => ({
                  ...previous,
                  [group.label]: !expanded,
                }))}
                testID={`${testID}-group-toggle-${group.label.toLowerCase().replace(/\s+/g, '-')}`}
              />
              {expanded ? (
                <View style={styles.statGroupRows}>
                  {group.label === 'Scoring' ? (
                    <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                      Accuracy = shots on target ÷ shots. Goal conversion = goals ÷ shots. Goals per shot on target = goals ÷ shots on target.
                    </Text>
                  ) : null}
                  {group.label === 'Goalkeeping' ? (
                    <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                      Save percentage = saves ÷ shots on target against.
                    </Text>
                  ) : null}
                  {group.keys.map((key) => {
                    const metric = PLAYER_STAT_METRICS.find((item) => item.key === key);
                    if (!metric) return null;
                    return (
                      <View key={metric.key} style={[styles.statListRow, { borderTopColor: colors.border }]}>
                        <Text style={[styles.statListLabel, { color: colors.foreground }]}>{titleCaseHeader(metric.label)}</Text>
                        <Text style={[styles.statListValue, { color: colors.primary }]}>
                          {formatPlayerStatMetricValue(getReportMetricValue(values, metric.key), metric.key, metricAttempts(values, metric.key))}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      {renderUnassignedGoalkeeping(unassignedGoalkeeping, `${testID}-unassigned-goalkeeper`)}
    </View>
  );
  const renderStatRows = (title: string, rows: StatRow[], emptyText: string, testID: string) => (
    <View style={[compactCardStyle(styles.leaderboardCard), contentCardPalette(colors)]} testID={testID}>
      <View style={styles.leaderboardHeader}>
        {renderReportTitle(title)}
        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>{PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}</Text>
      </View>
      {rows.length ? rows.map((row, index) => (
        <View key={row.id} style={[styles.rankRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.rankNumber, { color: colors.mutedForeground }]}>{index + 1}</Text>
          <View style={styles.rowCopy}>
            <Text style={[styles.rankName, { color: colors.foreground }]} numberOfLines={1}>{row.label}</Text>
            <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]} numberOfLines={1}>{row.detail}</Text>
          </View>
          <Text style={[styles.rankValue, { color: colors.primary }]}>
            {formatPlayerStatMetricValue(
              row.value,
              selectedMetric,
              row.attempts ?? 0,
            )}
          </Text>
        </View>
      )) : (
        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>{emptyText}</Text>
      )}
    </View>
  );
  const renderSummarySnapshot = () => (
    <View
      style={[
        styles.summarySnapshotPane,
        summaryCardWidth >= 760 ? styles.summarySnapshotPaneWide : styles.summarySnapshotPaneStacked,
      ]}
      testID="player-summary-season-snapshot"
    >
      <Text style={[styles.summarySnapshotTitle, { color: colors.foreground }]}>
        {scope === 'club' ? 'Club Snapshot' : scope === 'team' ? 'Team Snapshot' : 'Season Snapshot'}
      </Text>
      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
        {showingAllSeasons ? 'Across all seasons' : season?.name ?? 'Selected season'}
        {' · '}{summaryMatchSnapshot.played} completed {summaryMatchSnapshot.played === 1 ? 'match' : 'matches'}
      </Text>
      {summaryMatchSnapshot.played ? (
        <>
          <View style={styles.summarySnapshotRecord}>
            {[
              { label: 'W', value: summaryMatchSnapshot.wins, color: colors.primary },
              { label: 'D', value: summaryMatchSnapshot.draws, color: colors.mutedForeground },
              { label: 'L', value: summaryMatchSnapshot.losses, color: colors.destructive },
            ].map((item) => (
              <View key={item.label} style={[styles.summarySnapshotRecordCell, { borderColor: colors.border }]}>
                <Text style={[styles.summarySnapshotValue, { color: item.color }]}>{item.value}</Text>
                <Text style={[styles.summarySnapshotLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
              </View>
            ))}
          </View>
          <View style={styles.summarySnapshotGoals}>
            <View style={[styles.summarySnapshotGoalRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.summarySnapshotLabel, { color: colors.mutedForeground }]}>Goals for</Text>
              <Text style={[styles.summarySnapshotGoalValue, { color: colors.foreground }]}>{summaryMatchSnapshot.goalsFor}</Text>
            </View>
            <View style={[styles.summarySnapshotGoalRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.summarySnapshotLabel, { color: colors.mutedForeground }]}>Goals against</Text>
              <Text style={[styles.summarySnapshotGoalValue, { color: colors.foreground }]}>{summaryMatchSnapshot.goalsAgainst}</Text>
            </View>
          </View>
          <Text style={[styles.summarySnapshotRecentHeading, { color: colors.foreground }]}>Recent Results</Text>
          <View>
            {summaryMatchSnapshot.recentMatches.map((match) => {
              const resultColor = match.result === 'W'
                ? colors.primary
                : match.result === 'L' ? colors.destructive : colors.mutedForeground;
              return (
                <View
                  key={match.id}
                  style={[styles.summarySnapshotMatchRow, { borderTopColor: colors.border }]}
                  testID={`player-summary-result-${match.id}`}
                >
                  <View style={styles.summarySnapshotMatchCopy}>
                    <Text numberOfLines={1} style={[styles.summarySnapshotOpponent, { color: colors.foreground }]}>
                      {match.opponent}
                    </Text>
                    <Text style={[styles.summarySnapshotDate, { color: colors.mutedForeground }]}>
                      {formatIsoDate(match.date, dateFormat)}
                    </Text>
                  </View>
                  <Text style={[styles.summarySnapshotScore, { color: colors.foreground }]}>
                    {match.goalsFor}–{match.goalsAgainst}
                  </Text>
                  <Text style={[styles.summarySnapshotResult, { color: resultColor }]}>{match.result}</Text>
                </View>
              );
            })}
          </View>
        </>
      ) : (
        <Text style={[styles.summarySnapshotEmpty, { color: colors.mutedForeground }]}>
          No completed matches yet.
        </Text>
      )}
    </View>
  );
  const renderPlayerSummary = () => (
    <View
      style={[compactCardStyle(styles.playerSummaryCard), contentCardPalette(colors)]}
      onLayout={(event) => {
        const nextWidth = Math.round(event.nativeEvent.layout.width);
        setSummaryCardWidth((current) => current === nextWidth ? current : nextWidth);
      }}
      testID="player-summary-table"
    >
      {renderReportTitle(`Player Summary by ${activeScopeLabel}`)}
      <View style={[styles.summaryBody, summaryCardWidth >= 760 && styles.summaryBodyWide]}>
      <View style={styles.summaryTableColumn}>
      <View style={styles.summaryCategoryGroup} testID="player-summary-category-options">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Category: ${SUMMARY_CATEGORIES.find((item) => item.id === summaryCategory)?.label ?? 'Overview'}`}
          accessibilityState={{ expanded: summaryCategoryExpanded }}
          aria-expanded={summaryCategoryExpanded}
          onPress={() => setSummaryCategoryExpanded((expanded) => !expanded)}
          style={[
            styles.summaryCategorySelect,
            nestedSubmenuTogglePalette(colors, summaryCategoryExpanded),
          ]}
          testID="player-summary-category-dropdown"
        >
          <Text
            style={[styles.statsFilterLabel, { color: colors.foreground }]}
            testID="player-summary-category-label"
          >
            Category
          </Text>
          <Feather
            name={summaryCategoryExpanded ? 'chevron-up' : 'chevron-down'}
            size={16}
            color={nestedSubmenuTogglePalette(colors, summaryCategoryExpanded).iconColor}
          />
        </Pressable>
        {summaryCategoryExpanded ? (
          <>
            <View style={styles.summaryCategoryChoices} testID="player-summary-category-choices">
              {SUMMARY_CATEGORIES.map((category) => {
                const selected = summaryCategory === category.id;
                const palette = submenuChoicePalette(colors, selected);
                return (
                  <Pressable
                    key={category.id}
                    accessibilityRole="button"
                    accessibilityLabel={category.label}
                    accessibilityState={{ selected }}
                    aria-pressed={selected}
                    onPress={() => {
                      setSummaryCategory(category.id);
                      const firstSort = category.id === 'summary'
                        ? 'goals' as const
                        : SUMMARY_COLUMNS[category.id][0].metric;
                      setSummarySortMetric(firstSort);
                      setSummarySortDirection('desc');
                      setSummaryCategoryExpanded(false);
                    }}
                    style={[
                      styles.statsChoiceButton,
                      styles.summaryCategoryChoice,
                      {
                        backgroundColor: palette.backgroundColor,
                        borderColor: palette.borderColor,
                      },
                    ]}
                    testID={`player-summary-category-${category.id}`}
                  >
                    <Text style={[styles.statsChoiceText, { color: palette.textColor }]}>
                      {SUMMARY_CATEGORY_SHORT_LABELS[category.id]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <InsetDivider testID="player-summary-category-divider" />
          </>
        ) : null}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.summaryTableScroll}>
        <View
          style={[
            styles.summaryTable,
            {
              width: Math.max(
                summaryCardWidth - 16 - (summaryCardWidth >= 760 ? 260 : 0),
                132 + summaryColumns.length * 54,
              ),
            },
          ]}
          testID="player-summary-table-grid"
        >
          <View style={[
            styles.summaryTableRow,
            useWideStatGrid && styles.summaryTableRowWide,
            styles.summaryTableHeader,
            useWideStatGrid && styles.summaryTableHeaderWide,
            { borderBottomColor: colors.border },
          ]}>
            <Text style={[
              useWideStatGrid ? styles.summaryPlayerColumnWide : styles.summaryPlayerColumn,
              styles.summaryTableHeading,
              { color: colors.mutedForeground },
            ]}>Player</Text>
            {summaryColumns.map((column) => {
              const sorted = summarySortMetric === column.metric;
              return (
                <Pressable
                  key={`${column.metric}-${column.label}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Sort by ${column.label}`}
                  onPress={() => {
                    if (summarySortMetric === column.metric) {
                      setSummarySortDirection((direction) => direction === 'desc' ? 'asc' : 'desc');
                    } else {
                      setSummarySortMetric(column.metric);
                      setSummarySortDirection('desc');
                    }
                  }}
                  style={[
                    useWideStatGrid ? styles.summaryMetricColumnWide : styles.summaryMetricColumn,
                    styles.summarySortButton,
                  ]}
                  testID={`player-summary-sort-${column.metric}`}
                >
                  <Text numberOfLines={2} style={[styles.summaryTableHeading, { color: sorted ? colors.primary : colors.mutedForeground }]}>
                    {column.label}
                  </Text>
                  {sorted ? (
                    <Feather name={summarySortDirection === 'desc' ? 'arrow-down' : 'arrow-up'} size={11} color={colors.primary} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
          {visibleSummaryRows.length ? visibleSummaryRows.map((row) => (
            <View key={row.id} style={[
              styles.summaryTableRow,
              useWideStatGrid && styles.summaryTableRowWide,
              { borderBottomColor: colors.border },
            ]}
              testID={`player-summary-row-${row.id}`}>
              <View style={useWideStatGrid ? styles.summaryPlayerColumnWide : styles.summaryPlayerColumn}>
                {row.jerseyNumber ? (
                  <Text style={[styles.summaryJersey, { color: colors.primary }]}>{`#${row.jerseyNumber}`}</Text>
                ) : null}
                <View style={styles.summaryPlayerCopy}>
                  <Text numberOfLines={1} style={[styles.summaryPlayerName, { color: colors.foreground }]}>{row.name}</Text>
                  <Text numberOfLines={1} style={[styles.summaryPlayerPosition, { color: colors.mutedForeground }]}>
                    {[...(positionGroupsByIdentity.get(row.id) ?? [])].join(' · ') || '—'}
                  </Text>
                </View>
              </View>
              {summaryColumns.map((column) => {
                const value = column.metric === 'apps'
                  ? String(row.apps)
                  : formatPlayerStatMetricValue(
                      getReportMetricValue(row.stats, column.metric),
                      column.metric,
                      metricAttempts(row.stats, column.metric),
                    );
                return (
                  <Text
                    key={`${row.id}-${column.metric}-${column.label}`}
                    numberOfLines={1}
                    style={[
                      useWideStatGrid ? styles.summaryMetricColumnWide : styles.summaryMetricColumn,
                      styles.summaryTableValue,
                      { color: colors.foreground },
                    ]}
                  >
                    {value}
                  </Text>
                );
              })}
            </View>
          )) : (
            <Text style={[styles.summaryEmptyText, { color: colors.mutedForeground }]}>
              No player stats match these filters yet.
            </Text>
          )}
        </View>
      </ScrollView>
      </View>
      {renderSummarySnapshot()}
      </View>
    </View>
  );
  const renderPlayerCard = () => {
    if (!selectedPlayer || !selectedPlayerCardStats) {
      return (
        <EmptyStateCard
          icon="user"
          title={titleCaseHeader('Choose a player')}
          message="Select a player to see their season card and recorded stats."
        />
      );
    }
    const renderPlayerCardItem = (player: PlayerSeasonStats) => {
      const row = playerSummaryRows.find((item) => item.id === player.identityId);
      if (!row) return null;
      const positions = [...(positionGroupsByIdentity.get(player.identityId) ?? [])];
      const isGoalkeeper = positionGroupsByIdentity.get(player.identityId)?.has('GK') ?? false;
      const metrics = getPlayerCardMetrics(isGoalkeeper);
      const playerInitials = player.playerName.trim().split(/\s+/).slice(0, 2)
        .map((part) => part[0] ?? '').join('').toUpperCase() || '?';
      const badgeMark = player.jerseyNumber ? `#${player.jerseyNumber}` : positions[0] ?? playerInitials;
      const coverage = scope === 'season' ? 'Selected season totals' : 'Across all seasons';
      const cardContext = [
        scope === 'club' ? getPlayerTeamLabels(player, true) : '',
        coverage,
      ].filter(Boolean).join(' · ');
      const highlights = [
        { label: 'Apps', value: String(row.apps) },
        { label: 'Goals', value: String(row.stats.goals) },
        { label: 'Assists', value: String(row.stats.assists) },
        { label: 'Minutes', value: String(row.stats.minutesPlayed) },
      ];
      const cardStatValue = (metric: SummaryColumnMetric | ExtraMetric) => {
        if (metric === 'apps') return String(row.apps);
        return formatPlayerStatMetricValue(
          getReportMetricValue(row.stats, metric),
          metric,
          metricAttempts(row.stats, metric),
        );
      };
      return (
        <View
          key={player.identityId}
          style={[
            landscapePlayerCompareEnabled && selectedComparePlayer
              ? styles.playerCardComparisonItem
              : null,
            landscapePlayerCompareEnabled && selectedComparePlayer
              ? { backgroundColor: colors.secondary, borderColor: colors.border }
              : null,
          ]}
          testID={`stats-player-card-item-${player.identityId}`}
        >
          <View
            style={[
              styles.playerCardHero,
              { backgroundColor: colors.primarySoft, borderColor: colors.primary },
            ]}
          >
            <View style={[styles.playerCardBadge, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.playerCardJersey, { color: colors.primary }]}>
                {badgeMark}
              </Text>
              {player.jerseyNumber ? (
                <Text style={[styles.playerCardPosition, { color: colors.mutedForeground }]}>
                  {positions.join(' · ') || 'Player'}
                </Text>
              ) : null}
            </View>
            <View style={styles.playerCardIdentity}>
              <Text style={[styles.playerCardEyebrow, { color: colors.primary }]}>SEASON PLAYER CARD</Text>
              <Text style={[styles.playerCardName, { color: colors.foreground }]} numberOfLines={2}>
                {player.playerName}
              </Text>
              <Text style={[styles.playerCardMeta, { color: colors.mutedForeground }]} numberOfLines={1}>
                {cardContext}
              </Text>
            </View>
          </View>
          <View style={styles.playerCardHighlights}>
            {highlights.map((item) => (
              <View
                key={item.label}
                style={[styles.playerCardHighlight, { backgroundColor: colors.card, borderColor: colors.border }]}
              >
                <Text style={[styles.playerCardHighlightLabel, { color: colors.mutedForeground }]}>{item.label}</Text>
                <Text style={[styles.playerCardHighlightValue, { color: colors.primary }]}>{item.value}</Text>
              </View>
            ))}
          </View>
          <Text style={[styles.playerCardSectionTitle, { color: colors.foreground }]}>
            {isGoalkeeper ? 'Goalkeeping' : 'On-field stats'}
          </Text>
          <View style={styles.playerCardMetricGrid}>
            {metrics.map((item) => (
              <View
                key={item.metric}
                style={[styles.playerCardMetricCell, { backgroundColor: colors.background, borderColor: colors.border }]}
              >
                <Text style={[styles.playerCardMetricLabel, { color: colors.mutedForeground }]} numberOfLines={2}>
                  {item.label}
                </Text>
                <Text style={[styles.playerCardMetricValue, { color: colors.foreground }]}>
                  {cardStatValue(item.metric)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      );
    };
    const cards = [
      selectedPlayer,
      ...(landscapePlayerCompareEnabled && selectedComparePlayer && selectedComparePlayerCardStats
        ? [selectedComparePlayer]
        : []),
    ];
    return (
      <View
        style={[compactCardStyle(styles.playerCard), contentCardPalette(colors)]}
        testID="player-card-view"
      >
        {renderReportTitle('Player Performance')}
        <View
          style={landscapePlayerCompareEnabled && cards.length > 1 ? styles.playerCardComparisonRow : undefined}
          testID={landscapePlayerCompareEnabled && cards.length > 1 ? 'stats-player-card-comparison' : undefined}
        >
          {cards.map(renderPlayerCardItem)}
        </View>
      </View>
    );
  };
  const renderMatchHighlights = () => (
    <View style={[compactCardStyle(styles.matchHighlightsCard), contentCardPalette(colors)]} testID="stats-match-highlights">
      {renderReportTitle('Match Highlights')}
      {matchHighlights.length ? (
        <View style={styles.matchHighlightList}>
          {matchHighlights.map((highlight) => (
            <View
              key={highlight.id}
              style={[styles.matchHighlightRow, { borderTopColor: colors.border }]}
              testID={`stats-match-highlight-${highlight.id}`}
            >
              <View style={[styles.matchHighlightIcon, { backgroundColor: colors.secondary }]}>
                <Feather name={highlight.icon} size={14} color={colors.primary} />
              </View>
              <View style={styles.matchHighlightCopy}>
                <View style={styles.matchHighlightHeading}>
                  <Text style={[styles.matchHighlightLabel, { color: colors.foreground }]}>{highlight.label}</Text>
                  <Text style={[styles.matchHighlightSide, { color: colors.mutedForeground }]}>
                    {scoreboardSides.find((side) => side.side === highlight.side)?.label ??
                      (highlight.side === 'us' ? 'Us' : 'Them')}
                  </Text>
                  {highlight.minuteLabel ? (
                    <Text style={[styles.matchHighlightMinute, { color: colors.primary }]}>{highlight.minuteLabel}</Text>
                  ) : null}
                </View>
                <Text numberOfLines={2} style={[styles.matchHighlightDetail, { color: colors.mutedForeground }]}>
                  {highlight.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
          No goals or notable events have been logged for this match.
        </Text>
      )}
      {matchLeaders.length ? (
        <>
          <InsetDivider testID="stats-match-highlights-divider" />
          <Text style={[styles.matchHighlightsSubheading, { color: colors.foreground }]}>Our Top Contributors</Text>
          <View>
            {matchLeaders.map((leader) => (
              <View key={leader.category} style={[styles.matchLeaderRow, { borderTopColor: colors.border }]}>
                <Text style={[styles.matchLeaderCategory, { color: colors.mutedForeground }]}>{leader.category}</Text>
                <Text numberOfLines={1} style={[styles.matchLeaderName, { color: colors.foreground }]}>{leader.name}</Text>
                <Text style={[styles.matchLeaderValue, { color: colors.primary }]}>{leader.value}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}
    </View>
  );
  const renderMatchLineupDetails = () => (
    <View style={[compactCardStyle(styles.seasonCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: lineupDetailsExpanded }}
        onPress={() => setLineupDetailsExpanded((value) => !value)} style={styles.sectionToggle}>
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{titleCaseHeader('Minutes & lineup history')}</Text>
        <Feather name={lineupDetailsExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
      </Pressable>
      {lineupDetailsExpanded ? (
        <View style={styles.matchDetails}>
          <Text style={[styles.filterLabel, { color: colors.mutedForeground }]}>{titleCaseHeader('Minutes played')}</Text>
          {matchMinuteRows.length ? matchMinuteRows.map((row) => (
            <View key={row.id} style={[styles.rankRow, { borderTopColor: colors.border }]}>
              <Text style={[styles.rankName, { color: colors.foreground }]}>{row.name}</Text>
              <Text style={[styles.rankValue, { color: colors.primary }]}>{row.minutes} min</Text>
            </View>
          )) : (
            <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>No player minutes recorded for this match.</Text>
          )}
          <Text style={[styles.filterLabel, { color: colors.mutedForeground }]}>{titleCaseHeader('Lineup history')}</Text>
          {matchLineupHistory.length ? [...matchLineupHistory].reverse().map((snapshot) => {
            const expanded = expandedLineupId === snapshot.id;
            return (
              <View key={snapshot.id} style={[styles.lineupHistoryRow, { borderTopColor: colors.border }]}>
                <Pressable accessibilityRole="button" accessibilityState={{ expanded }}
                  onPress={() => setExpandedLineupId(expanded ? null : snapshot.id)}
                  style={styles.lineupHistoryToggle}>
                  <View style={styles.flex}>
                    <Text style={[styles.rankName, { color: colors.foreground }]}>{snapshot.name}</Text>
                    <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                      {snapshot.elapsedSeconds === 0 ? 'Start' : `${Math.floor(snapshot.elapsedSeconds / 60)} min`}
                      {' · '}{snapshot.formationId ? formationDisplayName(snapshot.formationId) : 'Formation not recorded'}
                      {' · '}{snapshot.players.length} players
                    </Text>
                  </View>
                  <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={colors.mutedForeground} />
                </Pressable>
                {expanded ? (
                  <View style={styles.lineupHistoryPlayers}>
                    {snapshot.players.map((entry) => (
                      <View key={entry.slotId} style={styles.lineupHistoryPlayer}>
                        <Text style={[styles.lineupHistoryPosition, { color: colors.primary }]}>{entry.positionCode}</Text>
                        <Text style={[styles.rankName, { color: colors.foreground }]}>{entry.playerName}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          }) : (
            <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>No lineup or substitution history recorded.</Text>
          )}
        </View>
      ) : null}
    </View>
  );
  const renderMatchComparison = () => matchTeamStats ? (
    <View
      style={[compactCardStyle(styles.matchComparisonCard), contentCardPalette(colors)]}
      testID="stats-match-comparison"
    >
      {renderReportTitle('Team Comparison')}
      <View style={[styles.matchComparisonRow, styles.matchComparisonHeader, { borderBottomColor: colors.border }]}>
        <Text style={[styles.matchComparisonStat, { color: colors.mutedForeground }]}>Stat</Text>
        {matchComparisonColumns.map((column) => (
          <Text key={column.side} numberOfLines={1}
            testID={`stats-match-side-${column.side}`}
            style={[styles.matchComparisonTeam, { color: colors.primary }]}>
            {column.label}
          </Text>
        ))}
      </View>
      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
        Accuracy = on-target shots ÷ all shots. Goal conversion = goals ÷ all shots. Goals per shot on target = goals ÷ on-target shots.
      </Text>
      {MATCH_COMPARISON_ROWS.map(({ label, metric }) => (
        <View key={metric} style={[styles.matchComparisonRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.matchComparisonStat, { color: colors.foreground }]}>{label}</Text>
          {matchComparisonColumns.map((column) => {
            const values: ReportStats = { ...emptyReportValues(), ...matchTeamStats[column.side] };
            return (
              <Text key={column.side} style={[styles.matchComparisonValue, { color: colors.primary }]}>
                {metric === 'turnoversLost' && column.side === 'them'
                  ? '—'
                  : formatPlayerStatMetricValue(
                      getReportMetricValue(values, metric),
                      metric,
                      metricAttempts(values, metric),
                    )}
              </Text>
            );
          })}
        </View>
      ))}
    </View>
  ) : null;
  const toggleLandscapePlayerPicker = (target: 'primary' | 'compare') => {
    if (expandedFilter === 'player' && playerPickerTarget === target) {
      setExpandedFilter(null);
      return;
    }
    setPlayerPickerTarget(target);
    setExpandedFilter('player');
  };
  const renderLandscapePlayerPicker = (
    target: 'primary' | 'compare',
    player: PlayerSeasonStats | null,
  ) => {
    const expanded = expandedFilter === 'player' && playerPickerTarget === target;
    const palette = submenuTogglePalette(colors, expanded);
    const label = target === 'primary' ? 'Player 1' : 'Player 2';
    const playerLabel = player
      ? `${player.playerName}${scope === 'club' ? ` · ${getPlayerTeamLabels(player, true)}` : ''}`
      : 'Choose player';
    return (
      <Pressable
        key={target}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${playerLabel}`}
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={() => toggleLandscapePlayerPicker(target)}
        style={[
          styles.playerCompareSelector,
          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
        ]}
        testID={`stats-player-${target}-picker`}
      >
        <Feather name="user" size={14} color={palette.iconColor} />
        <View style={styles.playerCompareSelectorCopy}>
          <Text style={[styles.playerCompareSelectorLabel, { color: colors.mutedForeground }]}>{label}</Text>
          <Text numberOfLines={1} style={[styles.playerCompareSelectorValue, { color: colors.foreground }]}>
            {playerLabel}
          </Text>
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={15} color={palette.chevronColor} />
      </Pressable>
    );
  };
  const renderFilterChoices = () => {
    if (!expandedFilter ||
      (!([...filterOptions, ...contextOptions].some((option) => option.id === expandedFilter)) &&
        !(landscapePlayerCompareEnabled && expandedFilter === 'player') &&
        !(expandedFilter === 'season' && seasonInReportScope))) return null;
    const playerTarget = landscapePlayerCompareEnabled ? playerPickerTarget : 'primary';
    switch (expandedFilter) {
      case 'season':
        return (
          <View style={styles.filterChoicePanel} testID="stats-season-selector">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {validSeasons.map((item) => {
                const selected = item.id === season?.id;
                const palette = submenuChoicePalette(colors, selected);
                return (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    aria-pressed={selected}
                    onPress={() => {
                      clearRouteSelection();
                      setSelectedSeasonId(item.id);
                      setSelectedIdentityId(null);
                      setSelectedCompareIdentityId(null);
                      setSelectedPositionGroups(null);
                      setExpandedFilter(null);
                    }}
                    style={[styles.seasonChip, { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor }]}
                    testID={`stats-season-option-${item.id}`}
                  >
                    <Text style={[styles.chipText, { color: palette.textColor }]}>
                      {item.name} · {formatIsoDate(item.startDate, dateFormat)}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        );
      case 'stat':
        return <View style={styles.filterChoicePanel}>{metricPicker}</View>;
      case 'player':
        return (
          <View style={styles.filterChoicePanel} testID="stats-player-picker">
            {landscapePlayerCompareEnabled ? (
              <Text style={[styles.playerPickerHeading, { color: colors.mutedForeground }]}>
                Choose {playerTarget === 'primary' ? 'Player 1' : 'Player 2'}
              </Text>
            ) : null}
            <View style={styles.contextOptionGrid} testID="stats-player-options-grid">
              {visiblePlayers
                .filter((player) => playerTarget !== 'compare' ||
                  player.identityId !== selectedPlayer?.identityId)
                .map((player) => {
                const selected = playerTarget === 'compare'
                  ? selectedComparePlayer?.identityId === player.identityId
                  : selectedPlayer?.identityId === player.identityId;
                const palette = submenuChoicePalette(colors, selected);
                const teamLabel = scope === 'club' ? getPlayerTeamLabels(player) : '';
                return (
                  <Pressable
                    key={player.identityId}
                    accessibilityRole="button"
                    accessibilityLabel={`${player.playerName}${teamLabel ? `, ${teamLabel}` : ''}`}
                    accessibilityState={{ selected }}
                    aria-pressed={selected}
                    onPress={() => {
                      clearRouteSelection();
                      if (landscapePlayerCompareEnabled && playerTarget === 'compare') {
                        setSelectedCompareIdentityId(player.identityId);
                      } else {
                        setSelectedIdentityId(player.identityId);
                        if (selectedCompareIdentityId === player.identityId) {
                          setSelectedCompareIdentityId(null);
                        }
                      }
                      setExpandedFilter(null);
                    }}
                      style={[
                        styles.playerChip,
                        styles.contextGridOption,
                        {
                          backgroundColor: palette.backgroundColor,
                          borderColor: palette.borderColor,
                        },
                      ]}
                      testID={`stats-player-option-${player.identityId}`}
                  >
                    {player.jerseyNumber ? (
                      <Text style={[styles.playerJersey, { color: selected ? colors.primaryForeground : colors.primary }]}>
                        #{player.jerseyNumber}
                      </Text>
                    ) : null}
                    <View style={styles.playerOptionCopy}>
                      <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.chipText, styles.contextOptionText, { color: palette.textColor }]}>
                        {player.playerName}
                      </Text>
                      {teamLabel ? (
                        <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.playerOptionTeam, { color: palette.textColor }]}>
                          {teamLabel}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      case 'match':
        return (
          <View style={styles.filterChoicePanel} testID="stats-match-picker">
            <View style={styles.contextOptionGrid} testID="stats-match-options-grid">
              {matches.map((match) => {
                const selected = selectedMatch?.id === match.id;
                const palette = submenuChoicePalette(colors, selected);
                return (
                  <Pressable
                    key={match.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    aria-pressed={selected}
                    onPress={() => {
                      setSelectedMatchId(match.id);
                      setSelectedPositionGroups(null);
                      setLineupDetailsExpanded(false);
                      setExpandedLineupId(null);
                      setExpandedFilter(null);
                    }}
                    style={[
                      styles.seasonChip,
                      styles.contextGridOption,
                      styles.contextMatchOption,
                      { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                    ]}
                    testID={`stats-match-option-${match.id}`}
                  >
                    <Text style={[styles.chipText, styles.contextOptionText, { color: palette.textColor }]} numberOfLines={2} ellipsizeMode="tail">
                      {match.opponentName.trim() || `Match ${match.gameNumber}`} · {match.date ? formatIsoDate(match.date, dateFormat) : 'No date'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
    }
  };

  if (!ready) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Loading player stats…</Text>
      </View>
    );
  }

  return (
    <View style={[
      styles.screen,
      {
        backgroundColor: colors.background,
        paddingTop: Platform.OS === 'web' ? 0 : topInset,
      },
    ]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH },
          { paddingTop: Platform.OS === 'web' ? topInset : 0, paddingBottom: bottomInset },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeaderContextGroup>
          <ScreenHeader
            title="Stats"
            rightAction={
              <View style={styles.headerActions}>
                {scope === 'player' && identityOptions.length > 1 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setLinkModalVisible(true)}
                    style={[styles.linkButton, { borderColor: colors.border, backgroundColor: colors.card }]}
                    testID="player-stats-link"
                  >
                    <Feather name="link-2" size={17} color={colors.primary} />
                    <Text style={[styles.linkButtonText, { color: colors.foreground }]}>Link</Text>
                  </Pressable>
                ) : null}
                <CalendarShortcut />
              </View>
            }
          />
          <ScreenContextRow>
            <TeamContextSwitcher showStatsShortcut={false} />
          </ScreenContextRow>
        </ScreenHeaderContextGroup>

        <View
          style={[styles.statsWorkspace, wideStatsWorkspace && styles.statsWorkspaceWide]}
          testID="stats-adaptive-workspace"
        >
        <ProgressiveControlPane
          enabled={wideStatsWorkspace}
          expanded={wideStatsWorkspace && expandedMenu !== null}
          style={[styles.statsControlRail, wideStatsWorkspace && styles.statsControlRailWide]}
          testID="stats-control-rail"
        >
          {wideStatsWorkspace ? (
            <ProgressiveMenuRail
              items={[
                {
                  id: 'report',
                  label: 'Report',
                  icon: 'file-text',
                  testID: 'stats-menu-report',
                  accessibilityLabel: `Report, ${activeSubviewLabel}`,
                },
                {
                  id: 'filters',
                  label: 'Filters',
                  icon: 'filter',
                  testID: 'stats-menu-filters',
                  accessibilityLabel: `Filters, ${summaryFilterValue || 'None'}`,
                  disabled: filterOptions.length === 0 && !hasSummaryFilters && !usesPositionFilter,
                },
              ]}
              activeId={expandedMenu}
              selectedId={lastSelectedMenu}
              onSelect={(id) => {
                if (!id) {
                  setExpandedMenu(null);
                  setExpandedFilter(null);
                  return;
                }
                setExpandedMenu(id as StatsMenu);
                setExpandedFilter(null);
              }}
              testID="stats-controls"
              panelTestID="stats-control-options"
            />
          ) : (
            <TopMenuRow testID="stats-controls">
              {([
                { id: 'report', label: 'Report', icon: 'file-text' },
                { id: 'filters', label: 'Filters', icon: 'filter' },
              ] as const).map((menu) => {
                const expanded = expandedMenu === menu.id;
                const disabled = menu.id === 'filters' &&
                  filterOptions.length === 0 && !hasSummaryFilters && !usesPositionFilter;
                const currentValue = menu.id === 'report'
                  ? activeSubviewLabel
                  : summaryFilterValue || 'None';
                return (
                  <TopMenuButton
                    key={menu.id}
                    label={menu.label}
                    icon={menu.icon}
                    expanded={expanded}
                    palette={submenuTogglePalette(colors, expanded)}
                    accessibilityLabel={`${menu.label}, ${currentValue}`}
                    titleGroupTestID={`stats-menu-${menu.id}-title-group`}
                    labelTestID={`stats-menu-label-${menu.id}`}
                    disabled={disabled}
                    onPress={() => {
                      setExpandedMenu((current) => current === menu.id ? null : menu.id);
                      setExpandedFilter(null);
                    }}
                    testID={`stats-menu-${menu.id}`}
                  />
                );
              })}
            </TopMenuRow>
          )}

          {expandedMenu === 'report' ? (
            <ExpandedMenuContent insetContent testID="stats-report-options">
              <ScrollView
                style={styles.reportPickerOptions}
                showsVerticalScrollIndicator={false}
                testID="stats-report-options-scroll"
              >
                <View style={styles.statsExpandedChoiceContent}>
                  <View style={styles.statsChoiceGrid}>
                    {REPORT_OPTIONS.map((option) => {
                      const selected = activeReport === option.id;
                      const palette = submenuChoicePalette(colors, selected);
                      return (
                        <Pressable
                          key={option.id}
                          accessibilityRole="button"
                          accessibilityLabel={`Report, ${option.label}`}
                          accessibilityState={{ selected }}
                          aria-pressed={selected}
                          onPress={() => selectReport(option.id)}
                          style={[
                            styles.statsChoiceButton,
                            {
                              backgroundColor: palette.backgroundColor,
                              borderColor: palette.borderColor,
                            },
                          ]}
                          testID={`stats-report-${option.id}`}
                        >
                          <Text style={[styles.statsChoiceText, { color: palette.textColor }]}>{option.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                {(activeReport === 'summary' || activeReport === 'card') &&
                season && allSeasonClubs.length > 0 &&
                (scope === 'team' || scope === 'club' || scope === 'season') ? (
                  <>
                    <InsetDivider
                      testID="stats-report-scope-divider"
                      style={styles.reportScopeDivider}
                    />
                    <View style={styles.reportScopeGroup} testID="stats-report-scope">
                      <Text style={[styles.reportScopeLabel, { color: colors.mutedForeground }]}>Scope</Text>
                      <View style={styles.reportContextScopeChoices}>
                        {([
                          { id: 'club', label: 'Club' },
                          { id: 'team', label: 'Team' },
                          { id: 'season', label: 'Season' },
                        ] as const).map((option) => {
                          const selected = scope === option.id;
                          const palette = submenuChoicePalette(colors, selected);
                          return (
                            <Pressable
                              key={option.id}
                              accessibilityRole="button"
                              accessibilityLabel={`${option.label} stats`}
                              accessibilityState={{ selected }}
                              aria-pressed={selected}
                              onPress={() => selectReportScope(option.id)}
                              style={[
                                styles.statsChoiceButton,
                                styles.reportScopeChoice,
                                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                              ]}
                              testID={`stats-report-scope-${option.id}`}
                            >
                              <Text numberOfLines={1} style={[styles.statsChoiceText, { color: palette.textColor }]}>
                                {option.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </>
                ) : null}
              </ScrollView>
            </ExpandedMenuContent>
          ) : null}

          {expandedMenu === 'filters' ? (
            <ExpandedMenuContent insetContent testID="stats-filter-options">
              <View style={styles.statsFilterContent}>
              {positionPicker}
              {hasSummaryFilters ? (
                <>
                {positionPicker ? <InsetDivider testID="stats-filter-divider-summary" /> : null}
                <View style={styles.summaryFiltersPanel} testID="player-summary-filter-controls">
                  <View style={styles.summaryFilterGroup}>
                    <Text style={[styles.summaryFilterLabel, { color: colors.foreground }]}>Venue</Text>
                    <View style={styles.summaryFilterChoices}>
                      {([
                        { id: 'overall', label: 'Overall' },
                        { id: 'home', label: 'Home' },
                        { id: 'away', label: 'Away' },
                      ] as const).map((option) => {
                        const selected = summarySide === option.id;
                        const palette = submenuChoicePalette(colors, selected);
                        return (
                          <Pressable
                            key={option.id}
                            accessibilityRole="button"
                            accessibilityState={{ selected }}
                            aria-pressed={selected}
                            onPress={() => setSummarySide(option.id)}
                            style={[
                              styles.summaryFilterChip,
                              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                            ]}
                            testID={`player-summary-side-${option.id}`}
                          >
                            <Text style={[styles.summaryFilterText, { color: palette.textColor }]}>{option.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                  <InsetDivider testID="stats-filter-divider-minimum" />
                  <View style={styles.summaryFilterGroup}>
                    <Text style={[styles.summaryFilterLabel, { color: colors.foreground }]}>Minimum Appearances</Text>
                    <View style={styles.summaryFilterChoices}>
                      {[0, 1, 3, 5].map((minimum) => {
                        const selected = summaryMinimumApps === minimum;
                        const palette = submenuChoicePalette(colors, selected);
                        return (
                          <Pressable
                            key={minimum}
                            accessibilityRole="button"
                            accessibilityLabel={`Minimum ${minimum} apps`}
                            accessibilityState={{ selected }}
                            aria-pressed={selected}
                            onPress={() => setSummaryMinimumApps(minimum)}
                            style={[
                              styles.summaryFilterChip,
                              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                            ]}
                            testID={`player-summary-min-apps-${minimum}`}
                          >
                            <Text style={[styles.summaryFilterText, { color: palette.textColor }]}>
                              {minimum === 0 ? 'Any' : `${minimum}+`}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <View style={styles.summaryFilterChoices}>
                      {(() => {
                        const palette = submenuChoicePalette(colors, summaryAllPlayers);
                        return (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Include players with no recorded stats"
                            accessibilityState={{ selected: summaryAllPlayers }}
                            aria-pressed={summaryAllPlayers}
                            onPress={() => setSummaryAllPlayers((value) => !value)}
                            style={[
                              styles.summaryFilterChip,
                              styles.summaryFilterFullRow,
                              { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                            ]}
                            testID="player-summary-all-players"
                          >
                            <Text style={[styles.summaryFilterText, { color: palette.textColor }]}>
                              Include zero-stat players
                            </Text>
                          </Pressable>
                        );
                      })()}
                    </View>
                  </View>
                </View>
                </>
              ) : null}
              {filterOptions.length ? <>
                {hasSummaryFilters || positionPicker ? <InsetDivider testID="stats-filter-divider-options" /> : null}
                <View style={styles.statsFilterList}>
                {filterOptions.map((option, index) => {
                  const expanded = expandedFilter === option.id;
                  const palette = submenuTogglePalette(colors, expanded);
                  return (
                    <Fragment key={option.id}>
                    {index > 0 ? <InsetDivider testID={`stats-filter-divider-${option.id}`} /> : null}
                    <View style={styles.statsFilterGroup}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`${option.label}: ${option.value}`}
                        accessibilityState={{ expanded }}
                        aria-expanded={expanded}
                        onPress={() => setExpandedFilter((current) => current === option.id ? null : option.id)}
                        style={[
                          styles.statsFilterRow,
                          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                        ]}
                        testID={`stats-filter-${option.id}`}
                      >
                        <Text style={[styles.statsFilterLabel, { color: colors.foreground }]} numberOfLines={1}>{option.label}</Text>
                        <Text style={[styles.statsFilterValue, { color: colors.mutedForeground }]} numberOfLines={1}>{option.value}</Text>
                        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={palette.chevronColor} />
                      </Pressable>
                      {expanded ? renderFilterChoices() : null}
                    </View>
                    </Fragment>
                  );
                })}
                </View>
              </> : null}
            </View>
            </ExpandedMenuContent>
          ) : null}

          {expandedMenu === 'filters' && (contextOptions.length || landscapePlayerCompareEnabled) ? (
            <View style={styles.contextSelectors} testID="stats-context-selectors">
              {contextOptions.map((option) => {
                const expanded = expandedFilter === option.id;
                const palette = submenuTogglePalette(colors, expanded && option.interactive);
                return (
                  <View key={option.id} style={styles.statsFilterGroup}>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`${option.label}: ${option.value}`}
                      accessibilityState={{ expanded, disabled: !option.interactive }}
                      aria-expanded={expanded}
                      disabled={!option.interactive}
                      onPress={() => {
                        setExpandedMenu('filters');
                        setExpandedFilter((current) => current === option.id ? null : option.id);
                      }}
                      style={[
                        styles.statsFilterRow,
                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                      ]}
                      testID={`stats-context-${option.id}`}
                    >
                      <Feather name={option.icon} size={15} color={palette.iconColor} />
                      <Text style={[styles.statsFilterLabel, { color: colors.foreground }]} numberOfLines={1}>{option.label}</Text>
                      <Text style={[styles.statsFilterValue, { color: colors.mutedForeground }]} numberOfLines={1}>{option.value}</Text>
                      {option.interactive ? <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={palette.chevronColor} /> : null}
                    </Pressable>
                    {expanded ? renderFilterChoices() : null}
                  </View>
                );
              })}
              {landscapePlayerCompareEnabled ? (
                <View style={styles.playerCompareControls} testID="stats-player-compare-controls">
                  <View style={styles.playerCompareSelectorRow}>
                    {renderLandscapePlayerPicker('primary', selectedPlayer)}
                    {renderLandscapePlayerPicker('compare', selectedComparePlayer)}
                  </View>
                  {expandedFilter === 'player' ? renderFilterChoices() : null}
                </View>
              ) : null}
            </View>
          ) : null}

        </ProgressiveControlPane>
        <View
          style={[styles.statsReportMain, wideStatsWorkspace && styles.statsReportMainWide]}
          testID="stats-report-main"
        >

          {scope === 'club' || scope === 'team' || scope === 'season' ? (
          <>
            {season ? (
              <>
                {scopeRosters.length ? (
                  <>
                    {subview === 'total' && scope === 'club' ? renderMetricList(
                      totalSummaryStats,
                      scope === 'club' ? 'Club totals' : 'Team totals',
                      `${scope}-total-stats`,
                      getUnassignedGoalkeepingStats(scopeRosters, season),
                    ) : null}
                    {subview === 'player' ? (
                      <>
                        {renderStatRows(
                          `Players · ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}`,
                          topPlayers.filter((item) => isCalculatedMetric(selectedMetric) ? item.attempts > 0 : item.value > 0).slice(0, 12).map((player) => ({
                            id: player.id,
                            label: `${player.number ? `#${player.number} ` : ''}${player.name}`,
                            detail: Array.from(positionGroupsByIdentity.get(player.id) ?? []).join(' · '),
                            value: player.value,
                            attempts: player.attempts,
                          })),
                          `No ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label.toLowerCase()} recorded for this season and position yet.`,
                          `${scope}-players`,
                        )}
                        {renderUnassignedGoalkeeping(
                          getUnassignedGoalkeepingStats(scopeRosters, season),
                          `${scope}-players-unassigned-goalkeeper`,
                        )}
                      </>
                    ) : null}
                    {subview === 'summary' ? renderPlayerSummary() : null}
                    {subview === 'card' ? renderPlayerCard() : null}
                    {scope === 'club' && subview === 'team' ? renderStatRows(
                      `Teams · ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}`,
                      clubTeamRows,
                      `No team totals for ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label.toLowerCase()} yet.`,
                      'club-teams',
                    ) : null}
                    {scope === 'club' && subview === 'team' ? renderUnassignedGoalkeeping(
                      getUnassignedGoalkeepingStats(scopeRosters, season),
                      'club-teams-unassigned-goalkeeper',
                    ) : null}
                    {scope === 'club' && subview === 'match' ? renderStatRows(
                      `Matches · ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}`,
                      clubMatchRows,
                      'No matches recorded in this club and season.',
                      'club-matches',
                    ) : null}
                    {scope === 'club' && subview === 'match' ? renderUnassignedGoalkeeping(
                      getUnassignedGoalkeepingStats(scopeRosters, season),
                      'club-matches-unassigned-goalkeeper',
                    ) : null}
                  </>
                ) : (
                  <EmptyStateCard
                    icon={scope === 'club' ? 'briefcase' : 'users'}
                    title={titleCaseHeader(scope === 'club' ? 'No rosters for this club in this season' : 'No roster for this team in this season')}
                    message="Add a team roster to this season to show its stats."
                  />
                )}
              </>
            ) : (
              <EmptyStateCard
                icon="calendar"
                title={titleCaseHeader('Set up a season to see team stats')}
                message="Choose a season and add a team roster to start tracking results."
                actionLabel="Open team setup"
                actionIcon="arrow-up-right"
                onAction={() => router.push({ pathname: '/team', params: { openSetup: 'season' } })}
              />
            )}
          </>
        ) : null}

        {scope === 'match' || (scope === 'team' && subview === 'total') ? (
          <View
            style={styles.matchReport}
            onLayout={(event) => {
              const nextWidth = Math.round(event.nativeEvent.layout.width);
              setMatchReportWidth((current) => current === nextWidth ? current : nextWidth);
            }}
            testID="stats-match-report-layout"
          >
            {matches.length ? (
              <>
                {selectedMatch ? (
                  <>
                    <View style={[compactCardStyle(styles.matchScoreboard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>{matchStateLabel}</Text>
                      <View style={styles.scoreRow} testID="stats-match-score-row">
                        {scoreboardSides.map((side) => (
                          <View key={side.side} style={styles.scoreSide}>
                            <Text style={[styles.scoreLabel, { color: colors.mutedForeground }]}>{side.label}</Text>
                            <Text style={[styles.scoreNumber, { color: colors.foreground }]}>{side.score}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                    <View style={[
                      styles.matchReportColumns,
                      matchReportWidth >= 760 && styles.matchReportColumnsWide,
                    ]} testID="stats-match-report-columns">
                      <View style={[
                        styles.matchComparisonColumn,
                        matchReportWidth >= 760 && styles.matchComparisonColumnWide,
                      ]}>
                        {subview === 'player' ? (
                          <>
                            {renderStatRows(
                              `Players · ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label}`,
                              matchLeaderboard.filter((item) => isCalculatedMetric(selectedMetric) ? item.attempts > 0 : item.value > 0).slice(0, 12).map((player) => ({
                                id: player.id,
                                label: `${player.number ? `#${player.number} ` : ''}${player.name}`,
                                detail: 'Match total',
                                value: player.value,
                                attempts: player.attempts,
                              })),
                              'No player stats recorded yet.',
                              'match-players',
                            )}
                            {renderUnassignedGoalkeeping(matchUnassignedGoalkeeping, 'match-players-unassigned-goalkeeper')}
                          </>
                        ) : renderMatchComparison()}
                        {subview === 'total'
                          ? renderUnassignedGoalkeeping(matchUnassignedGoalkeeping, 'match-comparison-unassigned-goalkeeper')
                          : null}
                        {renderGoalkeeperAttribution()}
                      </View>
                      <View style={[
                        styles.matchHighlightsColumn,
                        matchReportWidth >= 760 && styles.matchHighlightsColumnWide,
                      ]}>
                        {renderMatchHighlights()}
                        {renderMatchLineupDetails()}
                      </View>
                    </View>
                  </>
                ) : null}
              </>
            ) : (
              <EmptyStateCard
                icon={APP_ICON_REGISTRY.matchPage.emptyState}
                title={titleCaseHeader('No matches yet')}
                message="Create a match in Game Day to see its report here."
              />
            )}
          </View>
        ) : null}

        {scope === 'player' && validSeasons.length ? (
          <>
            {seasonRosters.length ? (
              <>
                {selectedPlayer ? (
                  <>
                    {subview === 'total' ? renderMetricList(
                      totalSummaryStats,
                      `${selectedPlayer.playerName} · Season Total`,
                      'player-total-stats',
                    ) : null}
                    {subview === 'card' ? renderPlayerCard() : null}
                    {subview === 'club' || subview === 'team' ? renderStatRows(
                      `${selectedPlayer.playerName} · ${subview === 'club' ? 'By club' : 'By team'}`,
                      playerGroupRows,
                      `No ${PLAYER_STAT_METRICS.find((item) => item.key === selectedMetric)?.label.toLowerCase()} recorded for this player in the selected ${subview}.`,
                      `player-${subview}-totals`,
                    ) : null}
                    {subview === 'match' ? renderStatRows(
                      `${selectedPlayer.playerName} · By match`,
                      playerMatchRows,
                      'No match stats recorded for this player in this season.',
                      'player-match-totals',
                    ) : null}
                  </>
                ) : (
                  <EmptyStateCard
                    icon="users"
                    title={titleCaseHeader('No players in this season yet')}
                    message="Add players to a roster linked to this season to see their stats."
                  />
                )}
              </>
            ) : (
              <EmptyStateCard
                icon="users"
                title={titleCaseHeader('No rosters for this season')}
                message="Create or assign a team roster to this season in Roster."
              />
            )}
          </>
        ) : scope === 'player' ? (
          <EmptyStateCard
            icon="calendar"
            title={titleCaseHeader('Set up a season to see player stats')}
            message="Choose a season and add players to a team roster to view individual stats."
            actionLabel="Open roster setup"
            actionIcon="arrow-up-right"
            onAction={() => router.push({ pathname: '/team', params: { openSetup: 'season' } })}
          />
        ) : null}
        </View>
        </View>
      </ScrollView>

      <Modal
        visible={goalkeeperEditor !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setGoalkeeperEditor(null)}
      >
        <View style={styles.helpOverlay} testID="match-goalkeeper-editor">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss goalkeeper choices"
            onPress={() => setGoalkeeperEditor(null)}
            style={StyleSheet.absoluteFill}
            testID="match-goalkeeper-editor-backdrop"
          />
          <View accessibilityViewIsModal style={[styles.goalkeeperEditorCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.helpHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Choose goalkeeper</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close goalkeeper choices"
                onPress={() => setGoalkeeperEditor(null)}
                hitSlop={8}
                style={styles.helpClose}
                testID="match-goalkeeper-editor-close"
              >
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
              {currentGoalkeeperEvent?.type === 'goal'
                ? 'Choose who faced this goal. The paired shot stays one attempt.'
                : currentGoalkeeperEvent?.type === 'save'
                  ? 'Choose who made this save.'
                  : 'Choose who faced this shot.'}
            </Text>
            <ScrollView style={styles.goalkeeperChoices} keyboardShouldPersistTaps="handled">
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: currentGoalkeeperEvent?.goalkeeperPlayerId === null }}
                onPress={() => chooseGoalkeeperForEvent(null)}
                style={[styles.goalkeeperChoice, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                testID="match-goalkeeper-choice-unassigned"
              >
                <Text style={[styles.goalkeeperChoiceText, { color: colors.foreground }]}>Leave unassigned</Text>
                {currentGoalkeeperEvent?.goalkeeperPlayerId === null
                  ? <Feather name="check" size={18} color={colors.primary} />
                  : null}
              </Pressable>
              {goalkeeperCandidates.map((candidate) => (
                <Pressable
                  key={candidate.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: currentGoalkeeperEvent?.goalkeeperPlayerId === candidate.id }}
                  onPress={() => chooseGoalkeeperForEvent(candidate.id)}
                  style={[styles.goalkeeperChoice, { borderColor: colors.border, backgroundColor: colors.card }]}
                  testID={`match-goalkeeper-choice-${candidate.id}`}
                >
                  <Text style={[styles.goalkeeperChoiceText, { color: colors.foreground }]}>{candidate.name}</Text>
                  {currentGoalkeeperEvent?.goalkeeperPlayerId === candidate.id
                    ? <Feather name="check" size={18} color={colors.primary} />
                    : null}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
      <PlayerLinkModal
        visible={linkModalVisible}
        candidates={identityOptions}
        onClose={() => setLinkModalVisible(false)}
        onLink={(keepIdentityId, mergeIdentityId) => {
          linkPlayerIdentities(keepIdentityId, mergeIdentityId);
          setSelectedIdentityId(keepIdentityId);
        }}
      />
      <Modal visible={help !== null} transparent animationType="fade" onRequestClose={() => setHelp(null)}>
        <View style={styles.helpOverlay}>
          <Pressable accessibilityRole="button" accessibilityLabel="Dismiss help"
            onPress={() => setHelp(null)} style={StyleSheet.absoluteFill} testID="stats-help-backdrop" />
          <View accessibilityViewIsModal
            style={[styles.helpCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.helpHeader}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{help ? titleCaseHeader(help.title) : ''}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close help"
                onPress={() => setHelp(null)} hitSlop={8} style={styles.helpClose}
                testID="stats-help-close">
                <Feather name="x" size={20} color={colors.foreground} />
              </Pressable>
            </View>
            <Text style={[styles.helpText, { color: colors.foreground }]}>{help?.text}</Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function InfoButton({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress} hitSlop={6} style={styles.helpButton} testID={testID}>
      <HelpQuestionMark />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  helpButton: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  scopeBlock: { gap: 5 },
  statsWorkspace: { width: '100%', gap: SCREEN_STACK_GAP },
  statsWorkspaceWide: { flexDirection: 'row', alignItems: 'stretch' },
  statsControlRail: { width: '100%', minWidth: 0, gap: SCREEN_STACK_GAP },
  statsControlRailWide: { minWidth: 0, maxWidth: 420, flexShrink: 0 },
  statsReportMain: { width: '100%', minWidth: 0, gap: SCREEN_STACK_GAP },
  statsReportMainWide: { flex: 1 },
  reportTitleGroup: { minWidth: 0, gap: 2 },
  reportTitleHeading: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  reportTitleText: { flexShrink: 1 },
  reportContextText: { fontSize: TEXT_SIZE.caption, lineHeight: 14, fontWeight: TEXT_WEIGHT.medium },
  statsFilterContent: { width: '100%', gap: 6 },
  statsExpandedChoiceContent: { width: '100%', paddingTop: 9 },
  statsChoiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statsChoiceButton: { flex: 1, minWidth: 0, minHeight: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 5, alignItems: 'center', justifyContent: 'center' },
  statsChoiceText: { fontSize: TEXT_ROLE_SIZE.choiceLabel, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  reportContextScopeChoices: { width: '100%', alignSelf: 'center', flexDirection: 'row', gap: 6 },
  reportScopeGroup: { alignItems: 'center', gap: 6 },
  reportPickerOptions: { flexGrow: 0, maxHeight: 420 },
  reportScopeLabel: { fontSize: TEXT_SIZE.caption, lineHeight: 14, fontWeight: TEXT_WEIGHT.semibold },
  reportScopeChoice: { flex: 1, minWidth: 0, minHeight: 38, paddingHorizontal: 6 },
  reportScopeDivider: { marginTop: 8, marginBottom: 8 },
  contextSelectors: { marginTop: 10, gap: 4 },
  playerCompareControls: { gap: 5 },
  playerCompareSelectorRow: { flexDirection: 'row', gap: 7 },
  playerCompareSelector: { flex: 1, minWidth: 0, minHeight: 44, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', gap: 7 },
  playerCompareSelectorCopy: { flex: 1, minWidth: 0, gap: 1 },
  playerCompareSelectorLabel: { fontSize: TEXT_SIZE.caption, lineHeight: 13, fontWeight: TEXT_WEIGHT.semibold },
  playerCompareSelectorValue: { fontSize: TEXT_ROLE_SIZE.controlLabel, lineHeight: 16, fontWeight: TEXT_WEIGHT.bold },
  playerOptionCopy: { flex: 1, minWidth: 0, gap: 1 },
  playerOptionTeam: { fontSize: 10, lineHeight: 12, fontWeight: TEXT_WEIGHT.medium, opacity: 0.78 },
  playerPickerHeading: { fontSize: TEXT_SIZE.caption, lineHeight: 14, fontWeight: TEXT_WEIGHT.semibold, marginBottom: 5 },
  statsFilterList: { gap: 5 },
  statsFilterGroup: { gap: 4 },
  statsFilterRow: { minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', gap: 7 },
  statsFilterLabel: { fontSize: TEXT_ROLE_SIZE.controlLabel, lineHeight: 14, fontWeight: TEXT_WEIGHT.bold },
  statsFilterValue: { flex: 1, minWidth: 0, textAlign: 'right', fontSize: TEXT_ROLE_SIZE.controlLabel, lineHeight: 14, fontWeight: TEXT_WEIGHT.semibold },
  filterChoicePanel: { paddingTop: 4 },
  contextOptionGrid: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  contextGridOption: { flexBasis: '47%', flexGrow: 1, maxWidth: '100%', minWidth: 0 },
  contextMatchOption: { minHeight: 46, paddingVertical: 5 },
  contextOptionText: { flexShrink: 1 },
  summaryCategoryGroup: { alignItems: 'stretch', gap: 6, paddingBottom: 3 },
  summaryCategorySelect: { minHeight: 38, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  summaryCategoryChoices: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  summaryCategoryChoice: { flexBasis: '30%', flexGrow: 1, minWidth: 82 },
  summaryBody: { width: '100%', gap: 10 },
  summaryBodyWide: { flexDirection: 'row', alignItems: 'stretch' },
  summaryTableColumn: { flex: 1, minWidth: 0, gap: 4 },
  summarySnapshotPane: { minWidth: 0, gap: 7 },
  summarySnapshotPaneWide: { width: 248, flexShrink: 0, borderLeftWidth: 1, paddingLeft: 12 },
  summarySnapshotPaneStacked: { borderTopWidth: 1, paddingTop: 9 },
  summarySnapshotTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  summarySnapshotRecord: { flexDirection: 'row', gap: 6 },
  summarySnapshotRecordCell: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center', gap: 1 },
  summarySnapshotValue: { fontSize: 18, fontWeight: TEXT_WEIGHT.heavy, fontVariant: ['tabular-nums'] },
  summarySnapshotLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  summarySnapshotGoals: { gap: 3 },
  summarySnapshotGoalRow: { minHeight: 28, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  summarySnapshotGoalValue: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  summarySnapshotRecentHeading: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, marginTop: 2 },
  summarySnapshotMatchRow: { minHeight: 44, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 7 },
  summarySnapshotMatchCopy: { flex: 1, minWidth: 0, gap: 1 },
  summarySnapshotOpponent: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  summarySnapshotDate: { fontSize: TEXT_SIZE.caption },
  summarySnapshotScore: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  summarySnapshotResult: { width: 18, textAlign: 'right', fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.heavy },
  summarySnapshotEmpty: { fontSize: TEXT_SIZE.small, paddingVertical: 8 },
  summaryFiltersPanel: { gap: 6 },
  summaryFilterGroup: { alignItems: 'stretch', gap: 4 },
  summaryFilterChoices: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 4 },
  summaryFilterChip: { flex: 1, flexBasis: 0, minWidth: 0, minHeight: 30, borderWidth: 1, borderRadius: 8, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  summaryFilterFullRow: { flexBasis: '100%' },
  summaryFilterText: { fontSize: TEXT_ROLE_SIZE.choiceLabel, fontWeight: TEXT_WEIGHT.semibold },
  summaryFilterLabel: { fontSize: TEXT_ROLE_SIZE.controlLabel, lineHeight: 14, fontWeight: TEXT_WEIGHT.bold },
  subtitle: { fontSize: TEXT_SIZE.small, lineHeight: 19, marginTop: 3 },
  linkButton: { minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  linkButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  seasonCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 4 },
  sectionTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  filterLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  filterGroup: { gap: 4 },
  metricChip: { minHeight: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, paddingVertical: 5, justifyContent: 'center' },
  positionFilterGroup: { gap: 4 },
  positionFilters: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  positionFilter: { flexGrow: 1, flexBasis: '22%', minWidth: 68, minHeight: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 8, paddingVertical: 5, alignItems: 'center', justifyContent: 'center' },
  positionFilterText: { fontSize: TEXT_ROLE_SIZE.choiceLabel, fontWeight: TEXT_WEIGHT.semibold },
  leaderboardCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 4 },
  metricListCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 4 },
  statSubsection: { borderWidth: 1, borderRadius: 11, padding: 4, gap: 4 },
  statGroupRows: { paddingHorizontal: 8, paddingBottom: 2 },
  statListRow: { minHeight: 31, borderTopWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  statListLabel: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.medium },
  statListValue: { minWidth: 36, textAlign: 'right', fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  statGroupGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 7 },
  statSubsectionWide: { width: '48.5%' },
  playerSummaryCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 4 },
  playerCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 8 },
  playerCardComparisonRow: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  playerCardComparisonItem: { flex: 1, minWidth: 0, borderWidth: 1, borderRadius: 12, padding: 8, gap: 8 },
  playerCardHero: { minHeight: 104, borderWidth: 1, borderRadius: 13, padding: 9, flexDirection: 'row', alignItems: 'center', gap: 10 },
  playerCardBadge: { width: 74, height: 84, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center', padding: 4, gap: 3 },
  playerCardJersey: { fontSize: 25, fontWeight: TEXT_WEIGHT.heavy, fontVariant: ['tabular-nums'] },
  playerCardPosition: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  playerCardIdentity: { flex: 1, minWidth: 0, gap: 3 },
  playerCardEyebrow: { fontSize: 10, fontWeight: TEXT_WEIGHT.heavy, letterSpacing: 1 },
  playerCardName: { fontSize: TEXT_SIZE.section, lineHeight: 23, fontWeight: TEXT_WEIGHT.heavy },
  playerCardMeta: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  playerCardHighlights: { flexDirection: 'row', gap: 5 },
  playerCardHighlight: { flex: 1, minWidth: 0, minHeight: 55, borderWidth: 1, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3, paddingVertical: 4, gap: 1 },
  playerCardHighlightLabel: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold },
  playerCardHighlightValue: { fontSize: 18, fontWeight: TEXT_WEIGHT.heavy, fontVariant: ['tabular-nums'] },
  playerCardSectionTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, marginTop: 1 },
  playerCardMetricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  playerCardMetricCell: { flexBasis: '30%', flexGrow: 1, minWidth: 92, minHeight: 48, borderWidth: 1, borderRadius: 9, paddingHorizontal: 7, paddingVertical: 5, justifyContent: 'center', gap: 2 },
  playerCardMetricLabel: { fontSize: 10, fontWeight: TEXT_WEIGHT.semibold },
  playerCardMetricValue: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy, fontVariant: ['tabular-nums'] },
  summaryTableScroll: { paddingRight: 2 },
  summaryTable: { minWidth: '100%' },
  summaryTableRow: { minHeight: 40, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center' },
  summaryTableRowWide: { width: '100%', minHeight: 34 },
  summaryTableHeader: { minHeight: 34 },
  summaryTableHeaderWide: { minHeight: 28 },
  summaryPlayerColumn: { width: 132, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'center', gap: 4 },
  summaryPlayerColumnWide: { flex: 1.55, minWidth: 132, paddingHorizontal: 2, flexDirection: 'row', alignItems: 'center', gap: 4 },
  summaryTableHeading: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  summaryMetricColumn: { width: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  summaryMetricColumnWide: { flex: 1, minWidth: 54, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 1 },
  summarySortButton: { minHeight: 34, flexDirection: 'row', gap: 2 },
  summaryTableValue: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, fontVariant: ['tabular-nums'], textAlign: 'center' },
  summaryJersey: { minWidth: 24, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  summaryPlayerCopy: { flex: 1, minWidth: 0, gap: 1 },
  summaryPlayerName: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  summaryPlayerPosition: { fontSize: TEXT_SIZE.caption },
  summaryEmptyText: { minHeight: 40, textAlignVertical: 'center', paddingHorizontal: 6, fontSize: TEXT_SIZE.small },
  matchComparisonCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 4 },
  matchComparisonRow: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1 },
  matchComparisonHeader: { minHeight: 32, borderTopWidth: 0, borderBottomWidth: 1 },
  matchComparisonStat: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.medium },
  matchComparisonTeam: { width: 68, textAlign: 'center', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  matchComparisonValue: { width: 68, textAlign: 'center', fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  leaderboardHeader: { gap: 2, marginBottom: 2 },
  rankRow: { minHeight: 40, borderTopWidth: 1, paddingTop: 5, flexDirection: 'row', alignItems: 'center', gap: 9 },
  rankNumber: { width: 23, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  rankName: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  rowCopy: { flex: 1, gap: 1 },
  rankValue: { minWidth: 36, textAlign: 'right', fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  matchReport: { gap: 7 },
  matchReportColumns: { width: '100%', gap: 7 },
  matchReportColumnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  matchComparisonColumn: { width: '100%', minWidth: 0, gap: 7 },
  matchComparisonColumnWide: { flex: 1 },
  matchHighlightsColumn: { width: '100%', minWidth: 0, gap: 7 },
  matchHighlightsColumnWide: { width: 290, flexShrink: 0 },
  matchHighlightsCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 6 },
  matchHighlightList: { gap: 0 },
  matchHighlightRow: { minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', gap: 8 },
  matchHighlightIcon: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  matchHighlightCopy: { flex: 1, minWidth: 0, gap: 1 },
  matchHighlightHeading: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  matchHighlightLabel: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  matchHighlightSide: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  matchHighlightMinute: { marginLeft: 'auto', fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  matchHighlightDetail: { fontSize: TEXT_SIZE.caption, lineHeight: 15 },
  matchHighlightsSubheading: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  matchLeaderRow: { minHeight: 29, borderTopWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', gap: 7 },
  matchLeaderCategory: { width: 56, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  matchLeaderName: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  matchLeaderValue: { minWidth: 22, textAlign: 'right', fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  goalkeeperAttributionCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 4 },
  goalkeeperAttributionRow: { minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 7, flexDirection: 'row', alignItems: 'center', gap: 10 },
  goalkeeperAttributionCopy: { flex: 1, gap: 2 },
  goalkeeperEditButton: { minHeight: 36, borderWidth: 1, borderRadius: 9, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  goalkeeperEditButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  goalkeeperEditorCard: { width: '100%', maxWidth: 440, maxHeight: '78%', borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  goalkeeperChoices: { flexGrow: 0 },
  goalkeeperChoice: { minHeight: 48, borderWidth: 1, borderRadius: 10, marginTop: 7, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  goalkeeperChoiceText: { flex: 1, fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  matchScoreboard: { width: '100%', maxWidth: 680, alignSelf: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 14, padding: 7, gap: 4 },
  scoreRow: { width: '100%', maxWidth: 460, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', marginTop: 1 },
  scoreSide: { flex: 1, alignItems: 'center', gap: 1 },
  scoreLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  scoreNumber: { fontSize: 30, lineHeight: 34, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  sectionToggle: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  matchDetails: { gap: 7 },
  lineupHistoryRow: { borderTopWidth: 1, paddingTop: 7, gap: 6 },
  lineupHistoryToggle: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineupHistoryPlayers: { gap: 3, paddingBottom: 4 },
  lineupHistoryPlayer: { minHeight: 30, flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineupHistoryPosition: { width: 42, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  chips: { flexDirection: 'row', gap: 6, paddingRight: 4 },
  seasonChip: { minHeight: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, justifyContent: 'center' },
  chipText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  mutedCaption: { fontSize: TEXT_SIZE.caption, lineHeight: 17 },
  playerChip: { minHeight: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6 },
  playerJersey: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  flex: { flex: 1 },
  rosterHeading: { marginTop: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rosterCard: { borderWidth: 1, borderRadius: 14, padding: 7, gap: 4 },
  rosterCardHeader: { gap: 2 },
  rosterTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  rosterSubtitle: { fontSize: TEXT_SIZE.caption },
  rosterMetricGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 7 },
  rosterMetric: { width: '33.333%', alignItems: 'center', gap: 2 },
  rosterMetricValue: { fontSize: 20, fontWeight: TEXT_WEIGHT.bold },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: MODAL_SCRIM_COLOR },
  helpCard: { width: '100%', maxWidth: 440, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22 },
});
