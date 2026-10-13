import { useEffect, useMemo, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { PlayerLinkModal } from '@/components/PlayerLinkModal';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { getPlayerSeasonStats, getSeasonPlayerIdentityOptions, type PlayerSeasonStats, type PlayerStatsRoster, type PlayerStatValues } from '@/data/playerStats';
import { formatIsoDate } from '@/data/dateFormat';
import { getMatchElapsedSeconds, getMatchPeriodLabel, getMatchPlayerMinutes, isMatchClockPeriod, CLOCK_PAUSE_REASONS, type ClockPauseReason, type GameDayMatch, type MatchStatus } from '@/data/gameday';
import { getPrimaryPositionGroup, type Player } from '@/data/squad';
import { getScoreboardSides } from '@/data/scoreboardDisplay';
import { MatchLineupPlanner } from '@/components/MatchLineupPlanner';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad } from '@/store/SquadContext';

type ExtraMetric = 'shots' | 'fouls' | 'interceptions' | 'yellowCards' | 'redCards';
type StatMetric = keyof PlayerStatValues | ExtraMetric;
type ReportScope = 'club' | 'team' | 'player' | 'match';
type ExtraStats = Record<ExtraMetric, number>;

const EXTRA_METRICS: ExtraMetric[] = ['shots', 'fouls', 'interceptions', 'yellowCards', 'redCards'];
const METRICS: { key: StatMetric; label: string }[] = [
  { key: 'goals', label: 'Goals' },
  { key: 'assists', label: 'Assists' },
  { key: 'shots', label: 'Shots' },
  { key: 'goodPassesMade', label: 'Good passes' },
  { key: 'goodPassesReceived', label: 'Received' },
  { key: 'tackles', label: 'Tackles' },
  { key: 'saves', label: 'Saves' },
  { key: 'fouls', label: 'Fouls' },
  { key: 'interceptions', label: 'Interceptions' },
  { key: 'yellowCards', label: 'Yellow cards' },
  { key: 'redCards', label: 'Red cards' },
  { key: 'minutesPlayed', label: 'Minutes' },
];

const SCOPES: { id: ReportScope; label: string }[] = [
  { id: 'club', label: 'Club' },
  { id: 'team', label: 'Team' },
  { id: 'player', label: 'Player' },
  { id: 'match', label: 'Match' },
];

const POSITION_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'GK', label: 'GK' },
  { id: 'DEF', label: 'DEF' },
  { id: 'MID', label: 'MID' },
  { id: 'FWD', label: 'FOR' },
] as const;

function emptyExtraStats(): ExtraStats {
  return { shots: 0, fouls: 0, interceptions: 0, yellowCards: 0, redCards: 0 };
}

function emptyReportValues(): PlayerStatValues & ExtraStats {
  return {
    goals: 0,
    assists: 0,
    goodPassesMade: 0,
    goodPassesReceived: 0,
    tackles: 0,
    saves: 0,
    minutesPlayed: 0,
    ...emptyExtraStats(),
  };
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
        if (action.type === 'shot') add(roster, action.playerId, 'shots');
        if (action.type === 'foul') add(roster, action.playerId, 'fouls');
        if (action.type === 'interception') add(roster, action.playerId, 'interceptions');
        if (action.type === 'card' && action.card === 'yellow') add(roster, action.playerId, 'yellowCards');
        if (action.type === 'card' && action.card === 'red') add(roster, action.playerId, 'redCards');
      }
    }
  }
  return { byIdentity, byRosterIdentity };
}

function getPositionGroups(player: Player): Set<string> {
  const positions = [
    player.primaryPosition,
    ...player.preferredPositions,
    ...player.coachPositions,
  ].filter(Boolean);
  return new Set(positions.map((position) => getPrimaryPositionGroup(position)).filter((group): group is string => !!group));
}

function getNextPeriodAction(match: Pick<GameDayMatch, 'status' | 'periodFormat'>): { status: MatchStatus; label: string } | null {
  const actions: Partial<Record<MatchStatus, { status: MatchStatus; label: string }>> = match.periodFormat === 'quarters'
    ? {
        'first-quarter': { status: 'quarter-break', label: 'End 1st quarter' },
        'quarter-break': { status: 'second-quarter', label: 'Start 2nd quarter' },
        'second-quarter': { status: 'halftime', label: 'Half time' },
        halftime: { status: 'third-quarter', label: 'Start 3rd quarter' },
        'third-quarter': { status: 'three-quarter-break', label: 'End 3rd quarter' },
        'three-quarter-break': { status: 'fourth-quarter', label: 'Start 4th quarter' },
        'fourth-quarter': { status: 'ended', label: 'End match' },
      }
    : {
        'first-half': { status: 'halftime', label: 'Half time' },
        halftime: { status: 'second-half', label: 'Start second half' },
        'second-half': { status: 'ended', label: 'End match' },
      };
  return actions[match.status] ?? null;
}

export default function PlayerStatsScreen() {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ seasonId?: string; identityId?: string }>();
  const requestedSeasonId = typeof params.seasonId === 'string' ? params.seasonId : undefined;
  const requestedIdentityId = typeof params.identityId === 'string' ? params.identityId : undefined;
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
    selectMatch,
    updateMatch,
    startMatch,
    setMatchStatus,
    stopMatchClock,
    resumeMatchClock,
    linkPlayerIdentities,
  } = useSquad();
  const [scope, setScope] = useState<ReportScope>('player');
  const [selectedSeasonId, setSelectedSeasonId] = useState<string | null>(null);
  const [selectedIdentityId, setSelectedIdentityId] = useState<string | null>(null);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<StatMetric>('goals');
  const [selectedPositionGroup, setSelectedPositionGroup] = useState('all');
  const [selectedMatchId, setSelectedMatchId] = useState<string | null>(null);
  const [clockNow, setClockNow] = useState(Date.now());
  const [statsIssue, setStatsIssue] = useState<string | null>(null);
  const [pauseReasonChoices, setPauseReasonChoices] = useState(false);
  const [lineupDetailsExpanded, setLineupDetailsExpanded] = useState(false);
  const [linkModalVisible, setLinkModalVisible] = useState(false);
  const [help, setHelp] = useState<{ title: string; text: string } | null>(null);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const validSeasons = useMemo(
    () => seasons.filter((season) => season.startDate && season.endDate).sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [seasons],
  );
  const season = validSeasons.find((item) => item.id === selectedSeasonId) ?? validSeasons[0] ?? null;
  const seasonRosters = useMemo(
    () => season
      ? savedTeams.filter((roster) => roster.seasonId === season.id).map((roster) => {
          const club = clubs.find((item) => item.id === roster.clubId);
          const team = teams.find((item) => item.id === roster.teamId);
          return {
            id: roster.id,
             clubId: roster.clubId,
             teamId: roster.teamId,
            clubName: club?.name ?? 'Club',
            clubAbbreviation: club?.abbreviation ?? '',
            teamName: team?.name ?? roster.name,
            teamAbbreviation: team?.abbreviation ?? '',
            rosterName: roster.name,
            players: roster.players,
            matches: roster.matches,
          };
        })
      : [],
    [season, savedTeams, clubs, teams],
  );
  const playerStats = useMemo(
    () => season ? getPlayerSeasonStats(season, seasonRosters) : [],
    [season, seasonRosters],
  );
  const identityOptions = useMemo(() => getSeasonPlayerIdentityOptions(seasonRosters), [seasonRosters]);
  const scopeRosters = useMemo(() => {
    if (scope === 'club') return selectedClubId ? seasonRosters.filter((roster) => roster.clubId === selectedClubId) : [];
    if (scope === 'team') return activeTeam ? seasonRosters.filter((roster) => roster.teamId === activeTeam.id) : [];
    return seasonRosters;
  }, [scope, selectedClubId, activeTeam, seasonRosters]);
  const scopedPlayerStats = useMemo(
    () => season ? getPlayerSeasonStats(season, scope === 'player' ? seasonRosters : scopeRosters) : [],
    [season, scope, seasonRosters, scopeRosters],
  );
  const extraStats = useMemo(
    () => collectExtraStats(scope === 'player' ? seasonRosters : scopeRosters, season),
    [scope, seasonRosters, scopeRosters, season],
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
  const visiblePlayers = scopedPlayerStats.filter((player) =>
    selectedPositionGroup === 'all' || positionGroupsByIdentity.get(player.identityId)?.has(selectedPositionGroup));
  const selectedPlayer = visiblePlayers.find((player) => player.identityId === selectedIdentityId) ?? visiblePlayers[0] ?? null;
  const selectedMatch = matches.find((match) => match.id === selectedMatchId) ??
    matches.find((match) => match.id === activeMatchId) ??
    matches[0] ??
    null;
  const matchSeconds = selectedMatch ? getMatchElapsedSeconds(selectedMatch, clockNow) : 0;
  const matchMinute = Math.floor(matchSeconds / 60);
  const matchClock = `${matchMinute}:${String(matchSeconds % 60).padStart(2, '0')}`;
  const matchScore = selectedMatch
    ? [selectedMatch.goals.length, selectedMatch.opponentEvents.filter((event) => event.type === 'goal').length]
    : [0, 0];
  const scoreboardSides = selectedMatch ? getScoreboardSides({
    labelMode: scoreboardLabelMode,
    ourSide: ourScoreSide,
    ourAbbreviation: activeTeam?.abbreviation ?? '',
    opponentAbbreviation: selectedMatch.opponentAbbreviation,
    ourScore: matchScore[0],
    opponentScore: matchScore[1],
  }) : [];
  const periodAction = selectedMatch ? getNextPeriodAction(selectedMatch) : null;
  const matchPlayerStats = useMemo(() => {
    const values = new Map<string, PlayerStatValues & ExtraStats>();
    const ensure = (id: string) => {
      if (!values.has(id)) values.set(id, emptyReportValues());
      return values.get(id)!;
    };
    if (!selectedMatch) return values;
    for (const goal of selectedMatch.goals) {
      if (goal.scorerPlayerId) ensure(goal.scorerPlayerId).goals += 1;
      if (goal.assisterPlayerId) ensure(goal.assisterPlayerId).assists += 1;
    }
    for (const action of selectedMatch.actions) {
      if (action.type === 'good-pass') {
        if (action.fromPlayerId) ensure(action.fromPlayerId).goodPassesMade += 1;
        if (action.toPlayerId) ensure(action.toPlayerId).goodPassesReceived += 1;
        continue;
      }
      if (!action.playerId) continue;
      const stats = ensure(action.playerId);
      if (action.type === 'shot') stats.shots += 1;
      if (action.type === 'foul') stats.fouls += 1;
      if (action.type === 'interception') stats.interceptions += 1;
      if (action.type === 'good-tackle') stats.tackles += 1;
      if (action.type === 'good-save') stats.saves += 1;
      if (action.type === 'card' && action.card === 'yellow') stats.yellowCards += 1;
      if (action.type === 'card' && action.card === 'red') stats.redCards += 1;
    }
    for (const [playerId, minutes] of getMatchPlayerMinutes(selectedMatch, clockNow)) {
      ensure(playerId).minutesPlayed = minutes;
    }
    return values;
  }, [selectedMatch, clockNow]);
  const matchPositionFiltered = players.filter((player) =>
    selectedPositionGroup === 'all' || getPositionGroups(player).has(selectedPositionGroup));
  const matchLeaderboard = matchPositionFiltered
    .map((player) => ({ id: player.id, name: player.nickname || player.firstName || player.lastName, number: player.jerseyNumber, value: matchPlayerStats.get(player.id)?.[selectedMetric] ?? 0 }))
    .sort((first, second) => second.value - first.value || first.name.localeCompare(second.name));
  const topPlayers = scopedPlayerStats
    .filter((player) => selectedPositionGroup === 'all' || positionGroupsByIdentity.get(player.identityId)?.has(selectedPositionGroup))
    .map((player) => ({
      id: player.identityId,
      name: player.playerName,
      number: player.jerseyNumber,
      value: EXTRA_METRICS.includes(selectedMetric as ExtraMetric)
        ? extraStats.byIdentity.get(player.identityId)?.[selectedMetric as ExtraMetric] ?? 0
        : player.totals[selectedMetric as keyof PlayerStatValues],
    }))
    .sort((first, second) => second.value - first.value || first.name.localeCompare(second.name));
  const selectedClub = clubs.find((club) => club.id === selectedClubId) ?? null;
  const reportScopeDetail = scope === 'club'
    ? `${selectedClub?.name ?? 'Select a club'} · ${season?.name ?? 'Choose a season'}`
    : scope === 'team'
      ? `${activeTeam?.name ?? 'Select a team above'} · ${season?.name ?? 'Choose a season'}`
      : scope === 'player'
        ? season
          ? `${selectedPlayer?.playerName ?? (visiblePlayers.length ? 'Select a player' : 'No players in this season')} · ${season.name} · all rosters`
          : 'Choose a season'
        : `${activeTeam?.name ?? activeRoster?.name ?? 'Select a team above'} · ${
          selectedMatch
            ? `${selectedMatch.opponentName.trim() || `Match ${selectedMatch.gameNumber}`} · ${
              selectedMatch.date ? formatIsoDate(selectedMatch.date, dateFormat) : 'No date'
            }`
            : 'Choose a match'
        }`;
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = Platform.OS === 'web' ? 112 : insets.bottom + 96;
  useEffect(() => {
    if (!activeRoster) return;
    setSelectedClubId((current) => current ?? activeRoster.clubId);
  }, [activeRoster?.clubId, activeRoster?.teamId]);
  useEffect(() => {
    if (!matches.length) {
      setSelectedMatchId(null);
      return;
    }
    if (!matches.some((match) => match.id === selectedMatchId)) {
      setSelectedMatchId(matches.find((match) => match.id === activeMatchId)?.id ?? matches[0].id);
    }
  }, [matches, activeMatchId, selectedMatchId]);
  useEffect(() => {
    if (!selectedMatch?.clockStartedAt) return;
    const timer = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [selectedMatch?.clockStartedAt]);

  const clearRouteSelection = () => {
    if (requestedSeasonId || requestedIdentityId) {
      router.setParams({ seasonId: undefined, identityId: undefined });
    }
  };
  const getSeasonMetricValue = (player: PlayerSeasonStats, key: StatMetric, rosterId?: string): number => {
    if (EXTRA_METRICS.includes(key as ExtraMetric)) {
      const values = rosterId
        ? extraStats.byRosterIdentity.get(`${rosterId}:${player.identityId}`)
        : extraStats.byIdentity.get(player.identityId);
      return values?.[key as ExtraMetric] ?? 0;
    }
    if (rosterId) return player.rosters.find((roster) => roster.rosterId === rosterId)?.stats[key as keyof PlayerStatValues] ?? 0;
    return player.totals[key as keyof PlayerStatValues] ?? 0;
  };

  useEffect(() => {
    if (requestedSeasonId && validSeasons.some((item) => item.id === requestedSeasonId)) {
      setSelectedSeasonId(requestedSeasonId);
    }
    if (requestedIdentityId) setSelectedIdentityId(requestedIdentityId);
  }, [requestedSeasonId, requestedIdentityId, validSeasons]);

  if (!ready) {
    return (
      <View style={[styles.loading, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Loading player stats…</Text>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset, paddingBottom: bottomInset },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Stats"
          subtitle={<TeamContextSwitcher />}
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
            <InfoButton
              label="About stats"
              onPress={() => setHelp({
                title: `${SCOPES.find((item) => item.id === scope)?.label ?? 'Stats'} stats`,
                text: scope === 'club'
                  ? 'Choose a season, club, statistic, and position group to compare the club’s leading players.'
                  : scope === 'team'
                    ? 'Choose a season, statistic, and position group to compare leading players for the team selected above.'
                    : scope === 'match'
                      ? 'Match stats show the score, clock, event leaders, player minutes, and lineup history.'
                      : 'Player totals combine match events and lineup minutes within the selected season. By-roster totals keep each team separate.',
              })}
              testID="stats-help"
            />
            <SettingsShortcut />
            </View>
          }
        />

        <View style={styles.scopeBlock}>
          <View style={styles.scopeTabs}>
            {SCOPES.map((option) => {
              const selected = scope === option.id;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    setScope(option.id);
                    setStatsIssue(null);
                    if (option.id === 'club' && !selectedClubId) setSelectedClubId(activeRoster?.clubId ?? clubs[0]?.id ?? null);
                  }}
                  style={[
                    styles.scopeTab,
                    {
                      backgroundColor: selected ? colors.primary : colors.secondary,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                  testID={`stats-scope-${option.id}`}
                >
                  <Text style={[styles.scopeTabText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{option.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.reportScope} testID="stats-scope-summary">
            <View style={[styles.reportScopeBadge, { backgroundColor: colors.secondary }]}>
              <Text style={[styles.reportScopeBadgeText, { color: colors.primary }]}>
                {SCOPES.find((option) => option.id === scope)?.label.toUpperCase()}
              </Text>
            </View>
            <Text style={[styles.reportScopeDetail, { color: colors.foreground }]} numberOfLines={2}>
              {reportScopeDetail}
            </Text>
          </View>
        </View>

        {scope === 'club' || scope === 'team' ? (
          <View style={[compactCardStyle(styles.seasonCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.seasonHeading}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Season</Text>
              {season ? (
                <Text style={[styles.dateRange, { color: colors.mutedForeground }]}>
                  {formatIsoDate(season.startDate, dateFormat)} – {formatIsoDate(season.endDate, dateFormat)}
                </Text>
              ) : null}
            </View>
            {validSeasons.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {validSeasons.map((item) => {
                  const selected = item.id === season?.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => setSelectedSeasonId(item.id)}
                      style={[styles.seasonChip, { backgroundColor: selected ? colors.primary : colors.secondary, borderColor: selected ? colors.primary : colors.border }]}
                    >
                      <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{item.name}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            ) : null}
            {scope === 'club' ? (
              <>
                <Text style={[styles.filterLabel, { color: colors.mutedForeground }]}>Club</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                  {clubs.map((club) => {
                    const selected = selectedClubId === club.id;
                    return (
                      <Pressable key={club.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setSelectedClubId(club.id)}
                        style={[styles.seasonChip, { backgroundColor: selected ? colors.primary : colors.background, borderColor: selected ? colors.primary : colors.border }]}>
                        <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{club.name}</Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </>
            ) : null}
          </View>
        ) : null}

        {scope === 'club' || scope === 'team' ? (
          <>
            {season ? (
              <>
                <View style={styles.filterGroup}>
                  <Text style={[styles.filterLabel, { color: colors.mutedForeground }]}>Stat</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    {METRICS.map((metric) => {
                      const selected = selectedMetric === metric.key;
                      return (
                        <Pressable key={metric.key} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setSelectedMetric(metric.key)}
                          style={[styles.metricChip, { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.border }]}>
                          <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{metric.label}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
                <View style={styles.positionFilters}>
                  {POSITION_FILTERS.map((position) => {
                    const selected = selectedPositionGroup === position.id;
                    return (
                      <Pressable key={position.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setSelectedPositionGroup(position.id)}
                        style={[styles.positionFilter, { backgroundColor: selected ? colors.secondary : colors.card, borderColor: selected ? colors.primary : colors.border }]}>
                        <Text style={[styles.positionFilterText, { color: selected ? colors.primary : colors.foreground }]}>{position.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={[compactCardStyle(styles.leaderboardCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={styles.leaderboardHeader}>
                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Top {METRICS.find((item) => item.key === selectedMetric)?.label.toLowerCase()}</Text>
                    <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>{scope === 'club' ? selectedClub?.name ?? 'Club' : activeTeam?.name ?? 'Team'}</Text>
                  </View>
                  {topPlayers.filter((item) => item.value > 0).slice(0, 12).map((player, index) => (
                    <View key={player.id} style={[styles.rankRow, { borderTopColor: colors.border }]}>
                      <Text style={[styles.rankNumber, { color: colors.mutedForeground }]}>{index + 1}</Text>
                      <Text style={[styles.rankName, { color: colors.foreground }]}>{player.number ? `#${player.number} ` : ''}{player.name}</Text>
                      <Text style={[styles.rankValue, { color: colors.primary }]}>{Math.round(player.value)}</Text>
                    </View>
                  ))}
                  {!topPlayers.some((item) => item.value > 0) ? (
                    <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                      No {METRICS.find((item) => item.key === selectedMetric)?.label.toLowerCase()} recorded for this season and position yet.
                    </Text>
                  ) : null}
                </View>
              </>
            ) : (
              <View style={[compactCardStyle(styles.emptyCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Feather name="calendar" size={24} color={colors.primary} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Set up a season to see team stats</Text>
                <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/teams', params: { openSetup: 'season' } })}
                  style={[styles.setupButton, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.setupButtonText, { color: colors.primaryForeground }]}>Open team setup</Text>
                </Pressable>
              </View>
            )}
          </>
        ) : null}

        {scope === 'match' ? (
          <View style={styles.matchReport}>
            {matches.length ? (
              <>
                <View style={[compactCardStyle(styles.seasonCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Match</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    {matches.map((match) => {
                      const selected = selectedMatch?.id === match.id;
                      return (
                        <Pressable key={match.id} accessibilityRole="button" accessibilityState={{ selected }}
                          onPress={() => { setSelectedMatchId(match.id); selectMatch(match.id); setStatsIssue(null); }}
                          style={[styles.seasonChip, { backgroundColor: selected ? colors.primary : colors.secondary, borderColor: selected ? colors.primary : colors.border }]}>
                          <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]} numberOfLines={1}>
                            {match.opponentName.trim() || `Match ${match.gameNumber}`} · {match.date || 'No date'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
                {selectedMatch ? (
                  <>
                    <View style={[compactCardStyle(styles.matchScoreboard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Text style={[styles.matchClock, { color: colors.primary }]}>{matchClock}</Text>
                      <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                        {selectedMatch.clockPauseReason
                          ? `PAUSED · ${CLOCK_PAUSE_REASONS.find(({ id }) => id === selectedMatch.clockPauseReason)?.label.toUpperCase()}`
                          : selectedMatch.status === 'scheduled' ? 'NOT STARTED'
                            : selectedMatch.status === 'ended' ? 'FINAL'
                              : isMatchClockPeriod(selectedMatch.status) ? 'LIVE' : 'INTERVAL'}
                        {' · '}{getMatchPeriodLabel(selectedMatch)}
                      </Text>
                      <View style={styles.scoreRow}>
                        {scoreboardSides.map((side) => (
                          <View key={side.side} style={styles.scoreSide}>
                            <Text style={[styles.scoreLabel, { color: colors.mutedForeground }]}>{side.label}</Text>
                            <Text style={[styles.scoreNumber, { color: colors.foreground }]}>{side.score}</Text>
                          </View>
                        ))}
                      </View>
                      <View style={styles.matchControls}>
                        {selectedMatch.status === 'scheduled' ? (
                          <>
                            <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/', params: { matchSetup: selectedMatch.id } })}
                              style={[styles.controlButton, { backgroundColor: colors.secondary, borderColor: colors.border }]} testID="stats-set-match-lineup">
                              <Feather name="layout" size={15} color={colors.primary} />
                              <Text style={[styles.linkButtonText, { color: colors.foreground }]}>Set lineup</Text>
                            </Pressable>
                            <Pressable accessibilityRole="button" onPress={() => setStatsIssue(startMatch(selectedMatch.id))}
                              style={[styles.controlButton, { backgroundColor: colors.primary, borderColor: colors.primary }]} testID="stats-start-match">
                              <Feather name="play" size={15} color={colors.primaryForeground} />
                              <Text style={[styles.linkButtonText, { color: colors.primaryForeground }]}>Start match</Text>
                            </Pressable>
                          </>
                        ) : selectedMatch.status !== 'ended' ? (
                          <>
                            {selectedMatch.clockStartedAt ? (
                              <Pressable accessibilityRole="button" onPress={() => { stopMatchClock(selectedMatch.id, 'other'); setPauseReasonChoices(true); }}
                                style={[styles.controlButton, { backgroundColor: colors.secondary, borderColor: colors.border }]} testID="stats-stop-clock">
                                <Feather name="pause" size={15} color={colors.primary} />
                                <Text style={[styles.linkButtonText, { color: colors.foreground }]}>Stop clock</Text>
                              </Pressable>
                            ) : (
                              <Pressable accessibilityRole="button" onPress={() => resumeMatchClock(selectedMatch.id)}
                                style={[styles.controlButton, { backgroundColor: colors.primary, borderColor: colors.primary }]} testID="stats-resume-clock">
                                <Feather name="play" size={15} color={colors.primaryForeground} />
                                <Text style={[styles.linkButtonText, { color: colors.primaryForeground }]}>Start time again</Text>
                              </Pressable>
                            )}
                            {periodAction ? (
                              <Pressable accessibilityRole="button" onPress={() => setMatchStatus(selectedMatch.id, periodAction.status)}
                                style={[styles.controlButton, { backgroundColor: colors.card, borderColor: colors.border }]} testID="stats-next-period">
                                <Text style={[styles.linkButtonText, { color: colors.foreground }]}>{periodAction.label}</Text>
                              </Pressable>
                            ) : null}
                          </>
                        ) : null}
                      </View>
                      {pauseReasonChoices ? (
                        <View style={styles.pauseReasonRow}>
                          <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>Stopped because:</Text>
                          {CLOCK_PAUSE_REASONS.filter(({ id }) => id === 'injury' || id === 'other').map((reason) => (
                            <Pressable key={reason.id} accessibilityRole="button" onPress={() => {
                              stopMatchClock(selectedMatch.id, reason.id as ClockPauseReason);
                              setPauseReasonChoices(false);
                            }} style={[styles.reasonChip, { backgroundColor: colors.secondary, borderColor: colors.border }]}>
                              <Text style={[styles.reasonText, { color: colors.foreground }]}>{reason.label}</Text>
                            </Pressable>
                          ))}
                          <Pressable accessibilityRole="button" onPress={() => setPauseReasonChoices(false)} style={styles.reasonChip}>
                            <Text style={[styles.reasonText, { color: colors.mutedForeground }]}>Done</Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                    {selectedMatch.status === 'scheduled' ? (
                      <View style={[compactCardStyle(styles.seasonCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Unavailable</Text>
                        <View style={styles.rosterChips}>
                          {players.map((player) => {
                            const absent = selectedMatch.absentPlayerIds.includes(player.id);
                            return (
                              <Pressable key={player.id} accessibilityRole="button" accessibilityState={{ selected: absent }}
                                onPress={() => updateMatch(selectedMatch.id, { absentPlayerIds: absent
                                  ? selectedMatch.absentPlayerIds.filter((id) => id !== player.id)
                                  : [...selectedMatch.absentPlayerIds, player.id] })}
                                style={[styles.seasonChip, { backgroundColor: absent ? colors.destructive : colors.background, borderColor: colors.border }]}>
                                <Text style={[styles.chipText, { color: absent ? colors.primaryForeground : colors.foreground }]}>
                                  {absent ? '× ' : ''}{player.nickname || player.firstName || player.lastName}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                    ) : null}
                    <View style={styles.filterGroup}>
                      <Text style={[styles.filterLabel, { color: colors.mutedForeground }]}>Stat</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                        {METRICS.map((metric) => {
                          const selected = selectedMetric === metric.key;
                          return (
                            <Pressable key={metric.key} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setSelectedMetric(metric.key)}
                              style={[styles.metricChip, { backgroundColor: selected ? colors.primary : colors.card, borderColor: selected ? colors.primary : colors.border }]}>
                              <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>{metric.label}</Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                    <View style={styles.positionFilters}>
                      {POSITION_FILTERS.map((position) => {
                        const selected = selectedPositionGroup === position.id;
                        return (
                          <Pressable key={position.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setSelectedPositionGroup(position.id)}
                            style={[styles.positionFilter, { backgroundColor: selected ? colors.secondary : colors.card, borderColor: selected ? colors.primary : colors.border }]}>
                            <Text style={[styles.positionFilterText, { color: selected ? colors.primary : colors.foreground }]}>{position.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <View style={[compactCardStyle(styles.leaderboardCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Match leaders · {METRICS.find((item) => item.key === selectedMetric)?.label}</Text>
                      {matchLeaderboard.filter((item) => item.value > 0).slice(0, 12).map((player, index) => (
                        <View key={player.id} style={[styles.rankRow, { borderTopColor: colors.border }]}>
                          <Text style={[styles.rankNumber, { color: colors.mutedForeground }]}>{index + 1}</Text>
                          <Text style={[styles.rankName, { color: colors.foreground }]}>{player.number ? `#${player.number} ` : ''}{player.name}</Text>
                          <Text style={[styles.rankValue, { color: colors.primary }]}>{Math.round(player.value)}</Text>
                        </View>
                      ))}
                      {!matchLeaderboard.some((item) => item.value > 0) ? (
                        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>No player stats recorded yet.</Text>
                      ) : null}
                    </View>
                    <View style={[compactCardStyle(styles.seasonCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: lineupDetailsExpanded }}
                        onPress={() => setLineupDetailsExpanded((value) => !value)} style={styles.sectionToggle}>
                        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Player minutes & lineup</Text>
                        <Feather name={lineupDetailsExpanded ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
                      </Pressable>
                      {lineupDetailsExpanded ? (
                        <>
                          {players.map((player) => {
                            const minutes = getMatchPlayerMinutes(selectedMatch, clockNow).get(player.id);
                            return minutes ? (
                              <View key={player.id} style={[styles.rankRow, { borderTopColor: colors.border }]}>
                                <Text style={[styles.rankName, { color: colors.foreground }]}>{player.nickname || player.firstName || player.lastName}</Text>
                                <Text style={[styles.rankValue, { color: colors.primary }]}>{minutes} min</Text>
                              </View>
                            ) : null;
                          })}
                          <MatchLineupPlanner key={selectedMatch.id} match={selectedMatch} seconds={matchSeconds} />
                        </>
                      ) : null}
                    </View>
                  </>
                ) : null}
              </>
            ) : (
              <View style={[compactCardStyle(styles.emptyCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Feather name="calendar" size={24} color={colors.primary} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No matches yet</Text>
                <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Create a match to see its score, time and player stats here.</Text>
              </View>
            )}
            {statsIssue ? <Text accessibilityRole="alert" style={[styles.issue, { color: colors.destructive }]}>{statsIssue}</Text> : null}
          </View>
        ) : null}

        {scope === 'player' && validSeasons.length ? (
          <>
            <View style={[compactCardStyle(styles.seasonCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.seasonHeading}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Season</Text>
                {season ? (
                  <Text style={[styles.dateRange, { color: colors.mutedForeground }]}>
                    {formatIsoDate(season.startDate, dateFormat)} – {formatIsoDate(season.endDate, dateFormat)}
                  </Text>
                ) : null}
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                {validSeasons.map((item) => {
                  const selected = item.id === season?.id;
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                       onPress={() => {
                         clearRouteSelection();
                         setSelectedSeasonId(item.id);
                       }}
                      style={[
                        styles.seasonChip,
                        {
                          backgroundColor: selected ? colors.primary : colors.secondary,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                        {item.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>

            {seasonRosters.length ? (
              <>
                <View style={styles.positionFilters}>
                  {POSITION_FILTERS.map((position) => {
                    const selected = selectedPositionGroup === position.id;
                    return (
                      <Pressable key={position.id} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setSelectedPositionGroup(position.id)}
                        style={[styles.positionFilter, { backgroundColor: selected ? colors.secondary : colors.card, borderColor: selected ? colors.primary : colors.border }]}>
                        <Text style={[styles.positionFilterText, { color: selected ? colors.primary : colors.foreground }]}>{position.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <View style={styles.playerHeading}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Player</Text>
                  <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                    {visiblePlayers.length} players
                  </Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                  {visiblePlayers.map((player) => {
                    const selected = selectedPlayer?.identityId === player.identityId;
                    return (
                      <Pressable
                        key={player.identityId}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                         onPress={() => {
                           clearRouteSelection();
                           setSelectedIdentityId(player.identityId);
                         }}
                        style={[
                          styles.playerChip,
                          {
                            backgroundColor: selected ? colors.primary : colors.card,
                            borderColor: selected ? colors.primary : colors.border,
                          },
                        ]}
                      >
                        {player.jerseyNumber ? (
                          <Text style={[styles.playerJersey, { color: selected ? colors.primaryForeground : colors.primary }]}>
                            #{player.jerseyNumber}
                          </Text>
                        ) : null}
                        <Text style={[styles.chipText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                          {player.playerName}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {selectedPlayer ? (
                  <>
                    <View style={[compactCardStyle(styles.playerCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                      <View style={styles.playerCardHeader}>
                        <View style={styles.flex}>
                          <Text style={[styles.playerName, { color: colors.foreground }]}>{selectedPlayer.playerName}</Text>
                          {selectedPlayer.jerseyNumber ? (
                            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                              Jersey #{selectedPlayer.jerseyNumber}
                            </Text>
                          ) : null}
                        </View>
                        <View style={[styles.totalBadge, { backgroundColor: colors.primarySoft }]}>
                          <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>TOTAL</Text>
                          <Text style={[styles.totalNumber, { color: colors.primary }]}>
                            {selectedPlayer.rosters.length} {selectedPlayer.rosters.length === 1 ? 'roster' : 'rosters'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.metricGrid}>
                        {METRICS.map((metric) => (
                          <View
                            key={metric.key}
                            style={[styles.metricTile, { backgroundColor: colors.background, borderColor: colors.border }]}
                          >
                            <Text style={[styles.metricValue, { color: colors.foreground }]}>
                              {Math.round(getSeasonMetricValue(selectedPlayer, metric.key))}
                            </Text>
                            <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{metric.label}</Text>
                          </View>
                        ))}
                      </View>
                    </View>

                    <View style={styles.rosterHeading}>
                      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>By roster</Text>
                      <InfoButton
                        label="How roster totals are calculated"
                        onPress={() => setHelp({
                          title: 'By roster',
                          text: 'Each column includes match events and lineup minutes only for matches dated within the selected season. The same player stays separated by roster.',
                        })}
                        testID="stats-roster-help"
                      />
                    </View>
                    {selectedPlayer.rosters.map((roster) => (
                      <View
                        key={roster.rosterId}
                        style={[styles.rosterCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                      >
                        <View style={styles.rosterCardHeader}>
                          <Text style={[styles.rosterTitle, { color: colors.foreground }]}>{roster.rosterLabel}</Text>
                          <Text style={[styles.rosterSubtitle, { color: colors.mutedForeground }]}>
                            {seasonRosters.find((item) => item.id === roster.rosterId)?.rosterName}
                          </Text>
                        </View>
                        <View style={styles.rosterMetricGrid}>
                          {METRICS.map((metric) => (
                            <View key={metric.key} style={styles.rosterMetric}>
                              <Text style={[styles.rosterMetricValue, { color: colors.primary }]}>
                                {Math.round(getSeasonMetricValue(selectedPlayer, metric.key, roster.rosterId))}
                              </Text>
                              <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{metric.label}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    ))}
                  </>
                ) : (
                  <View style={[compactCardStyle(styles.emptyCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No players in this season yet</Text>
                    <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                      Add players to a roster linked to this season to see their stats.
                    </Text>
                  </View>
                )}
              </>
            ) : (
              <View style={[compactCardStyle(styles.emptyCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
                <Feather name="users" size={24} color={colors.primary} />
                <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No rosters for this season</Text>
                <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                  Create or assign a team roster to this season in Roster.
                </Text>
              </View>
            )}
          </>
        ) : scope === 'player' ? (
          <View style={[compactCardStyle(styles.emptyCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="calendar" size={24} color={colors.primary} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Set up a season to see player stats</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/teams', params: { openSetup: 'season' } })}
              style={[styles.setupButton, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.setupButtonText, { color: colors.primaryForeground }]}>Open roster setup</Text>
            </Pressable>
          </View>
        ) : null}
      </ScrollView>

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
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{help?.title}</Text>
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
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress} hitSlop={6} style={styles.helpButton} testID={testID}>
      <Feather name="info" size={17} color={colors.mutedForeground} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 14 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  helpButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  scopeBlock: { gap: 5 },
  scopeTabs: { flexDirection: 'row', gap: 7 },
  scopeTab: { flex: 1, minHeight: 38, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  scopeTabText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  reportScope: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 2 },
  reportScopeBadge: { borderRadius: 7, paddingHorizontal: 8, paddingVertical: 4 },
  reportScopeBadgeText: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.6 },
  reportScopeDetail: { flex: 1, fontSize: TEXT_SIZE.small, lineHeight: 17, fontWeight: TEXT_WEIGHT.semibold },
  subtitle: { fontSize: TEXT_SIZE.small, lineHeight: 19, marginTop: 3 },
  linkButton: { minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  linkButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  seasonCard: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 10 },
  seasonHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  dateRange: { fontSize: TEXT_SIZE.caption, textAlign: 'right' },
  filterLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  filterGroup: { gap: 4 },
  metricChip: { minHeight: 34, borderWidth: 1, borderRadius: 11, paddingHorizontal: 10, justifyContent: 'center' },
  positionFilters: { flexDirection: 'row', gap: 6 },
  positionFilter: { flex: 1, minHeight: 32, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  positionFilterText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  leaderboardCard: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 7 },
  leaderboardHeader: { gap: 2, marginBottom: 2 },
  rankRow: { minHeight: 40, borderTopWidth: 1, paddingTop: 5, flexDirection: 'row', alignItems: 'center', gap: 9 },
  rankNumber: { width: 23, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  rankName: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  rankValue: { minWidth: 36, textAlign: 'right', fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  matchReport: { gap: 12 },
  matchScoreboard: { alignItems: 'center', borderWidth: 1, borderRadius: 16, padding: 12, gap: 5 },
  matchClock: { fontSize: 34, lineHeight: 40, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  scoreRow: { width: '100%', flexDirection: 'row', alignItems: 'center', marginTop: 1 },
  scoreSide: { flex: 1, alignItems: 'center', gap: 1 },
  scoreLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  scoreNumber: { fontSize: 30, lineHeight: 34, fontWeight: TEXT_WEIGHT.bold, fontVariant: ['tabular-nums'] },
  matchControls: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 7 },
  controlButton: { flex: 1, minWidth: '46%', minHeight: 40, borderWidth: 1, borderRadius: 11, paddingHorizontal: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  pauseReasonRow: { width: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 6 },
  reasonChip: { minHeight: 29, borderWidth: 1, borderColor: 'transparent', borderRadius: 9, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  reasonText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  rosterChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sectionToggle: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  issue: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  chips: { flexDirection: 'row', gap: 8, paddingRight: 4 },
  seasonChip: { minHeight: 38, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, justifyContent: 'center' },
  chipText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  playerHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mutedCaption: { fontSize: TEXT_SIZE.caption, lineHeight: 17 },
  playerChip: { minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6 },
  playerJersey: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  playerCard: { borderWidth: 1, borderRadius: 17, padding: 14, gap: 12 },
  playerCardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1 },
  playerName: { fontSize: 22, fontWeight: TEXT_WEIGHT.bold },
  totalBadge: { alignItems: 'center', justifyContent: 'center', minWidth: 74, borderRadius: 12, paddingHorizontal: 8, paddingVertical: 6 },
  totalLabel: { fontSize: 9, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1 },
  totalNumber: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, marginTop: 2 },
  metricGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  metricTile: { width: '31.5%', minHeight: 66, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 1 },
  metricValue: { fontSize: 22, fontWeight: TEXT_WEIGHT.bold },
  metricLabel: { fontSize: TEXT_SIZE.caption, textAlign: 'center' },
  rosterHeading: { marginTop: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rosterCard: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 12 },
  rosterCardHeader: { gap: 2 },
  rosterTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  rosterSubtitle: { fontSize: TEXT_SIZE.caption },
  rosterMetricGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  rosterMetric: { width: '33.333%', alignItems: 'center', gap: 2 },
  rosterMetricValue: { fontSize: 20, fontWeight: TEXT_WEIGHT.bold },
  emptyCard: { alignItems: 'center', borderWidth: 1, borderRadius: 18, padding: 20, gap: 9, marginTop: 4 },
  emptyTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  setupButton: { marginTop: 5, minHeight: 43, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  setupButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: 'rgba(0,0,0,0.58)' },
  helpCard: { width: '100%', maxWidth: 440, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22 },
});
