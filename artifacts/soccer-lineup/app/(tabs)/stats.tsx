import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { FlatList, Modal, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { PlayerLinkModal } from '@/components/PlayerLinkModal';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { ScreenContextRow, ScreenHeader, ScreenHeaderActionButton, ScreenHeaderContextGroup, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { PortraitMenuArea } from '@/components/PortraitMenuRow';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { InsetDivider } from '@/components/InsetDivider';
import { nestedSubmenuTogglePalette, submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { titleCaseHeader } from '@/constants/typography';
import { formatPlayerStatMetricValue, getMatchGoalkeepingEvents, getMatchGoalkeepingStats, getMatchTeamStats, getPlayerSeasonGroupStats, getPlayerSeasonMatchRecords, getPlayerSeasonStats, getPlayerStatMetricAttempts, getPlayerStatMetricValue, getSeasonMatchRecords, getSeasonPlayerIdentityOptions, PLAYER_STAT_METRICS, seasonRosterLabel, type GoalkeeperMatchStats, type MatchGoalkeepingEvent, type PlayerSeasonStats, type PlayerStatValues } from '@/data/playerStats';
import { getTeamSeasons } from '@/data/organizations';
import { formatIsoDate } from '@/data/dateFormat';
import { getMatchElapsedSeconds, getMatchPeriodLabel, getMatchPlayerMinutes, isMatchClockPeriod, setMatchGoalkeeperAttribution } from '@/data/gameday';
import { getMatchLineupHistory } from '@/data/matchLineups';
import { getScoreboardSides } from '@/data/scoreboardDisplay';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useMatchNow } from '@/hooks/useMatchNow';
import { useSquadSelection } from '@/store/SquadContext';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { getScreenContentBottomPadding, isWideWorkspace, MAX_SCREEN_CONTENT_WIDTH, ROSTER_TWO_COLUMN_MIN_WIDTH, WIDE_LAYOUT_MIN_WIDTH } from '@/constants/responsive';
import { VIRTUALIZED_LIST_PROPS } from '@/constants/listVirtualization';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { PlayerSummarySection } from '@/components/stats/PlayerSummarySection';
import { StatsModals } from '@/components/stats/StatsModals';
import { StatsReportBody } from '@/components/stats/StatsReportBody';
import { FilterChoices, MetricPicker, PositionPicker } from '@/components/stats/StatsFilterControls';
import { StatsMenuPanels } from '@/components/stats/StatsMenuPanels';
import { GoalkeeperAttribution, MetricList, StatRows } from '@/components/stats/StatsMetricSections';
import { MatchComparison, MatchHighlights, MatchMinutes } from '@/components/stats/StatsMatchSections';
import { StatsReportTitle, UnassignedGoalkeeping } from '@/components/stats/StatsShared';
import { PlayerCardSection, SummarySnapshot } from '@/components/stats/StatsSummarySections';
import { collectExtraStats, collectExtraStatsAcrossSeasons, emptyReportValues, EXTRA_METRICS, getMatchReportStats, getPlayerSeasonStatsAcrossSeasons, getPositionGroups, getReportMetricValue, getUnassignedGoalkeepingStats, getUnassignedGoalkeepingStatsAcrossSeasons, isCalculatedMetric, MATCH_COMPARISON_ROWS, metricAttempts, POSITION_FILTERS, REPORT_OPTIONS, SCOPES, SUBVIEWS, SUMMARY_CATEGORIES, SUMMARY_CATEGORY_SHORT_LABELS, SUMMARY_COLUMNS, sumMatchReportStats, type ExtraMetric, type MatchHighlight, type MatchLeader, type PlayerSummaryRow, type ReportScope, type ReportStats, type ReportSubview, type StatMetric, type StatRow, type StatsFilter, type StatsMenu, type StatsReport, type SummaryCategory, type SummaryColumnMetric, type SummarySide } from '@/components/stats/statsModel';
import { styles } from '@/components/stats/statsStyles';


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
  } = useSquadSelection([
    'ready',
    'dateFormat',
    'players',
    'clubs',
    'teams',
    'seasons',
    'savedTeams',
    'matches',
    'activeMatchId',
    'activeTeamId',
    'scoreboardLabelMode',
    'ourScoreSide',
    'linkPlayerIdentities',
    'updateMatch',
  ] as const);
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
  const matchNow = useMatchNow(selectedMatch, 'minute');
  const matchSeconds = selectedMatch ? getMatchElapsedSeconds(selectedMatch, matchNow) : 0;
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
  // A phone card is narrower than the fixed 54-point metric columns. Shrink the
  // columns to the card so the last ones stay visible; only a table with many
  // columns (All Stats) still scrolls sideways.
  const fitSummaryTable = !useWideStatGrid && summaryCardWidth > 0;
  const collapsedTableWidth = Math.max(292, summaryCardWidth - 16);
  const collapsedMetricWidth = Math.max(
    34,
    Math.min(44, Math.floor((collapsedTableWidth - 76) / summaryColumns.length)),
  );
  const collapsedPlayerWidth = Math.max(
    76,
    collapsedTableWidth - summaryColumns.length * collapsedMetricWidth,
  );
  const summaryGridWidth = fitSummaryTable
    ? Math.max(
        collapsedTableWidth,
        collapsedPlayerWidth + summaryColumns.length * collapsedMetricWidth,
      )
    : Math.max(
        summaryCardWidth - 16 - (summaryCardWidth >= 760 ? 260 : 0),
        132 + summaryColumns.length * 54,
      );
  const summaryTableMaxHeight = Math.max(180, Math.min(480, Math.round(viewportHeight * 0.55)));
  const summaryPlayerColumnStyle = fitSummaryTable ? { width: collapsedPlayerWidth } : null;
  const summaryMetricColumnStyle = fitSummaryTable ? { width: collapsedMetricWidth } : null;
  // A narrow column needs a smaller heading so words like Assists stay on one line.
  const summaryMetricHeadingStyle = fitSummaryTable && collapsedMetricWidth < 44
    ? { fontSize: 10 }
    : null;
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
    <StatsReportTitle
      title={title}
      activeScopeLabel={activeScopeLabel}
      activeSubviewLabel={activeSubviewLabel}
      context={reportScopeContext()}
      onHelp={openStatsHelp}
    />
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
    <MetricPicker
      selectedMetric={selectedMetric}
      setSelectedMetric={setSelectedMetric}
      setExpandedFilter={setExpandedFilter}
    />
  );
  const positionPicker = usesPositionFilter ? (
    <PositionPicker
      availablePositionGroups={availablePositionGroups}
      effectiveSelectedPositionGroups={effectiveSelectedPositionGroups}
      positionSelectionIsAll={positionSelectionIsAll}
      scope={scope}
      scopedPlayerStats={scopedPlayerStats}
      positionGroupsByIdentity={positionGroupsByIdentity}
      selectedIdentityId={selectedIdentityId}
      setSelectedPositionGroups={setSelectedPositionGroups}
      setSelectedIdentityId={setSelectedIdentityId}
    />
  ) : null;
  const renderUnassignedGoalkeeping = (
    stats?: GoalkeeperMatchStats,
    testID = 'stats-unassigned-goalkeeper',
  ) => <UnassignedGoalkeeping stats={stats} testID={testID} />;
  const renderGoalkeeperAttribution = () => (
    <GoalkeeperAttribution
      events={matchGoalkeepingEvents}
      playerNames={matchPlayerNames}
      onEdit={setGoalkeeperEditor}
    />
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
    <MetricList
      values={values}
      title={title}
      testID={testID}
      unassignedGoalkeeping={unassignedGoalkeeping}
      renderReportTitle={renderReportTitle}
      expandedStatGroups={expandedStatGroups}
      setExpandedStatGroups={setExpandedStatGroups}
      useWideStatGrid={useWideStatGrid}
    />
  );
  const renderStatRows = (title: string, rows: StatRow[], emptyText: string, testID: string) => (
    <StatRows
      title={title}
      rows={rows}
      emptyText={emptyText}
      testID={testID}
      selectedMetric={selectedMetric}
      renderReportTitle={renderReportTitle}
    />
  );
  const renderPlayerSummary = () => (
    <PlayerSummarySection
      scope={scope}
      activeScopeLabel={activeScopeLabel}
      renderReportTitle={renderReportTitle}
      summaryCardWidth={summaryCardWidth}
      setSummaryCardWidth={setSummaryCardWidth}
      summaryCategory={summaryCategory}
      setSummaryCategory={setSummaryCategory}
      summaryCategoryExpanded={summaryCategoryExpanded}
      setSummaryCategoryExpanded={setSummaryCategoryExpanded}
      summarySortMetric={summarySortMetric}
      setSummarySortMetric={setSummarySortMetric}
      summarySortDirection={summarySortDirection}
      setSummarySortDirection={setSummarySortDirection}
      summaryColumns={summaryColumns}
      summaryGridWidth={summaryGridWidth}
      summaryTableMaxHeight={summaryTableMaxHeight}
      visibleSummaryRows={visibleSummaryRows}
      summaryPlayerColumnStyle={summaryPlayerColumnStyle}
      summaryMetricColumnStyle={summaryMetricColumnStyle}
      summaryMetricHeadingStyle={summaryMetricHeadingStyle}
      positionGroupsByIdentity={positionGroupsByIdentity}
      showingAllSeasons={showingAllSeasons}
      seasonName={season?.name}
      summaryMatchSnapshot={summaryMatchSnapshot}
      dateFormat={dateFormat}
      useWideStatGrid={useWideStatGrid}
    />
  );
  const renderPlayerCard = () => (
    <PlayerCardSection
      selectedPlayer={selectedPlayer}
      selectedPlayerCardStats={selectedPlayerCardStats}
      selectedComparePlayer={selectedComparePlayer}
      selectedComparePlayerCardStats={selectedComparePlayerCardStats}
      playerSummaryRows={playerSummaryRows}
      positionGroupsByIdentity={positionGroupsByIdentity}
      landscapePlayerCompareEnabled={landscapePlayerCompareEnabled}
      scope={scope}
      getPlayerTeamLabels={getPlayerTeamLabels}
      renderReportTitle={renderReportTitle}
    />
  );
  const renderMatchHighlights = () => (
    <MatchHighlights
      highlights={matchHighlights}
      leaders={matchLeaders}
      scoreboardSides={scoreboardSides}
      renderReportTitle={renderReportTitle}
    />
  );
  const renderMatchMinutes = () => <MatchMinutes rows={matchMinuteRows} />;
  const renderMatchComparison = () => (
    <MatchComparison
      matchTeamStats={matchTeamStats}
      columns={matchComparisonColumns}
      renderReportTitle={renderReportTitle}
    />
  );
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
  const renderFilterChoices = () => (
    <FilterChoices
      expandedFilter={expandedFilter}
      filterOptions={filterOptions}
      contextOptions={contextOptions}
      landscapePlayerCompareEnabled={landscapePlayerCompareEnabled}
      seasonInReportScope={seasonInReportScope}
      playerPickerTarget={playerPickerTarget}
      validSeasons={validSeasons}
      season={season}
      dateFormat={dateFormat}
      metricPicker={metricPicker}
      visiblePlayers={visiblePlayers}
      selectedPlayer={selectedPlayer}
      selectedComparePlayer={selectedComparePlayer}
      selectedCompareIdentityId={selectedCompareIdentityId}
      scope={scope}
      getPlayerTeamLabels={getPlayerTeamLabels}
      matches={matches}
      selectedMatch={selectedMatch}
      clearRouteSelection={clearRouteSelection}
      setSelectedSeasonId={setSelectedSeasonId}
      setSelectedIdentityId={setSelectedIdentityId}
      setSelectedCompareIdentityId={setSelectedCompareIdentityId}
      setSelectedPositionGroups={setSelectedPositionGroups}
      setExpandedFilter={setExpandedFilter}
      setSelectedMatchId={setSelectedMatchId}
    />
  );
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
                  <ScreenHeaderActionButton
                    label="Link"
                    icon="link-2"
                    variant="outline"
                    onPress={() => setLinkModalVisible(true)}
                    testID="player-stats-link"
                  />
                ) : null}
                <CalendarShortcut />
              </View>
            }
            context={
              <ScreenContextRow>
                <TeamContextSwitcher showStatsShortcut={false} />
              </ScreenContextRow>
            }
          />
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
                  disabled: filterOptions.length === 0 && !hasSummaryFilters && !usesPositionFilter &&
                    contextOptions.length === 0 && !landscapePlayerCompareEnabled,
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
          ) : null}
          <PortraitMenuArea
            wide={wideStatsWorkspace}
            items={[
              {
                id: 'report',
                label: 'Report',
                icon: 'file-text',
                testID: 'stats-menu-report',
                accessibilityLabel: `Report, ${activeSubviewLabel}`,
                titleGroupTestID: 'stats-menu-report-title-group',
                labelTestID: 'stats-menu-label-report',
              },
              {
                id: 'filters',
                label: 'Filters',
                icon: 'filter',
                testID: 'stats-menu-filters',
                accessibilityLabel: `Filters, ${summaryFilterValue || 'None'}`,
                titleGroupTestID: 'stats-menu-filters-title-group',
                labelTestID: 'stats-menu-label-filters',
                disabled: filterOptions.length === 0 && !hasSummaryFilters && !usesPositionFilter &&
                    contextOptions.length === 0 && !landscapePlayerCompareEnabled,
              },
            ]}
            activeId={expandedMenu}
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
          >

          <StatsMenuPanels
            expandedMenu={expandedMenu}
            activeReport={activeReport}
            scope={scope}
            season={season}
            allSeasonClubs={allSeasonClubs}
            selectReport={selectReport}
            selectReportScope={selectReportScope}
            positionPicker={positionPicker}
            hasSummaryFilters={hasSummaryFilters}
            summarySide={summarySide}
            setSummarySide={setSummarySide}
            summaryMinimumApps={summaryMinimumApps}
            setSummaryMinimumApps={setSummaryMinimumApps}
            summaryAllPlayers={summaryAllPlayers}
            setSummaryAllPlayers={setSummaryAllPlayers}
            filterOptions={filterOptions}
            expandedFilter={expandedFilter}
            setExpandedFilter={setExpandedFilter}
            renderFilterChoices={renderFilterChoices}
            contextOptions={contextOptions}
            landscapePlayerCompareEnabled={landscapePlayerCompareEnabled}
            setExpandedMenu={setExpandedMenu}
            selectedPlayer={selectedPlayer}
            selectedComparePlayer={selectedComparePlayer}
            renderLandscapePlayerPicker={renderLandscapePlayerPicker}
          />
          </PortraitMenuArea>
        </ProgressiveControlPane>
        <View
          style={[styles.statsReportMain, wideStatsWorkspace && styles.statsReportMainWide]}
          testID="stats-report-main"
        >

          <StatsReportBody
            scope={scope}
            subview={subview}
            season={season}
            scopeRosters={scopeRosters}
            seasonRosters={seasonRosters}
            validSeasons={validSeasons}
            selectedPlayer={selectedPlayer}
            playerGroupRows={playerGroupRows}
            playerMatchRows={playerMatchRows}
            clubTeamRows={clubTeamRows}
            clubMatchRows={clubMatchRows}
            topPlayers={topPlayers}
            matchLeaderboard={matchLeaderboard}
            positionGroupsByIdentity={positionGroupsByIdentity}
            totalSummaryStats={totalSummaryStats}
            selectedMetric={selectedMetric}
            selectedMatch={selectedMatch}
            matches={matches}
            matchReportWidth={matchReportWidth}
            setMatchReportWidth={setMatchReportWidth}
            matchStateLabel={matchStateLabel}
            scoreboardSides={scoreboardSides}
            matchUnassignedGoalkeeping={matchUnassignedGoalkeeping}
            router={router}
            renderMetricList={renderMetricList}
            renderStatRows={renderStatRows}
            renderUnassignedGoalkeeping={renderUnassignedGoalkeeping}
            renderPlayerSummary={renderPlayerSummary}
            renderPlayerCard={renderPlayerCard}
            renderMatchComparison={renderMatchComparison}
            renderGoalkeeperAttribution={renderGoalkeeperAttribution}
            renderMatchHighlights={renderMatchHighlights}
            renderMatchMinutes={renderMatchMinutes}
          />
        </View>
        </View>
      </ScrollView>

      <StatsModals
        goalkeeperEditor={goalkeeperEditor}
        setGoalkeeperEditor={setGoalkeeperEditor}
        currentGoalkeeperEvent={currentGoalkeeperEvent}
        goalkeeperCandidates={goalkeeperCandidates}
        chooseGoalkeeperForEvent={chooseGoalkeeperForEvent}
        linkModalVisible={linkModalVisible}
        setLinkModalVisible={setLinkModalVisible}
        identityOptions={identityOptions}
        linkPlayerIdentities={linkPlayerIdentities}
        setSelectedIdentityId={setSelectedIdentityId}
        help={help}
        setHelp={setHelp}
      />
    </View>
  );
}
