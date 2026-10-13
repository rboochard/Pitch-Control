import { useEffect, useMemo, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { PlayerLinkModal } from '@/components/PlayerLinkModal';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { getPlayerSeasonStats, getSeasonPlayerIdentityOptions, type PlayerStatValues } from '@/data/playerStats';
import { formatIsoDate } from '@/data/dateFormat';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad } from '@/store/SquadContext';

const METRICS: { key: keyof PlayerStatValues; label: string }[] = [
  { key: 'goals', label: 'Goals' },
  { key: 'assists', label: 'Assists' },
  { key: 'goodPassesMade', label: 'Good passes' },
  { key: 'goodPassesReceived', label: 'Received' },
  { key: 'tackles', label: 'Tackles' },
  { key: 'saves', label: 'Saves' },
  { key: 'minutesPlayed', label: 'Minutes' },
];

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
    clubs,
    teams,
    seasons,
    savedTeams,
    matches,
    activeMatchId,
    linkPlayerIdentities,
  } = useSquad();
  const [selectedSeasonId, setSelectedSeasonId] = useState<string | null>(null);
  const [selectedIdentityId, setSelectedIdentityId] = useState<string | null>(null);
  const [linkModalVisible, setLinkModalVisible] = useState(false);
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
  const selectedPlayer = playerStats.find((player) => player.identityId === selectedIdentityId) ?? playerStats[0] ?? null;
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = Platform.OS === 'web' ? 112 : insets.bottom + 96;

  const clearRouteSelection = () => {
    if (requestedSeasonId || requestedIdentityId) {
      router.setParams({ seasonId: undefined, identityId: undefined });
    }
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
          subtitle={
            <View style={styles.headerSubtitle}>
              <TeamContextSwitcher />
              <Text style={{ color: colors.mutedForeground }}>
                Season totals from saved match events
              </Text>
            </View>
          }
          rightAction={
            <View style={styles.headerActions}>
            {activeMatchId && matches.find((match) => match.id === activeMatchId)?.status === 'scheduled' ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  router.push({ pathname: '/', params: { matchSetup: activeMatchId } });
                }}
                style={[styles.linkButton, { borderColor: colors.primary, backgroundColor: colors.primary }]}
                testID="stats-set-match-lineup"
              >
                <Feather name="layout" size={16} color={colors.primaryForeground} />
                <Text style={[styles.linkButtonText, { color: colors.primaryForeground }]}>Set lineup</Text>
              </Pressable>
            ) : null}
            {identityOptions.length > 1 ? (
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
            <SettingsShortcut />
            </View>
          }
        />

        {validSeasons.length ? (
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
                <View style={styles.playerHeading}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Player</Text>
                  <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                    {seasonRosters.length} {seasonRosters.length === 1 ? 'roster' : 'rosters'}
                  </Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                  {playerStats.map((player) => {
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
                              {selectedPlayer.totals[metric.key]}
                            </Text>
                            <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{metric.label}</Text>
                          </View>
                        ))}
                      </View>
                    </View>

                    <View style={styles.rosterHeading}>
                      <View style={styles.flex}>
                        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>By roster</Text>
                        <Text style={[styles.mutedCaption, { color: colors.mutedForeground }]}>
                          Only events inside this season’s dates are counted.
                        </Text>
                      </View>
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
                                {roster.stats[metric.key]}
                              </Text>
                              <Text style={[styles.metricLabel, { color: colors.mutedForeground }]}>{metric.label}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    ))}
                    <Text style={[styles.disclaimer, { color: colors.mutedForeground }]}>
                      Totals are calculated from goals, assists, good passes, tackles, and saves logged in Matches.
                    </Text>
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
        ) : (
          <View style={[compactCardStyle(styles.emptyCard), { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Feather name="calendar" size={24} color={colors.primary} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>Set up a season to see player stats</Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Add a club, team, and season date range to a saved roster. Then player stats will be calculated from matches in that range.
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/teams', params: { openSetup: 'season' } })}
              style={[styles.setupButton, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.setupButtonText, { color: colors.primaryForeground }]}>Open roster setup</Text>
            </Pressable>
          </View>
        )}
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 14 },
  headerSubtitle: { alignItems: 'flex-start', gap: 6 },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  subtitle: { fontSize: TEXT_SIZE.small, lineHeight: 19, marginTop: 3 },
  linkButton: { minHeight: 40, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  linkButtonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  seasonCard: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 10 },
  seasonHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  dateRange: { fontSize: TEXT_SIZE.caption, textAlign: 'right' },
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
  rosterHeading: { marginTop: 2 },
  rosterCard: { borderWidth: 1, borderRadius: 16, padding: 13, gap: 12 },
  rosterCardHeader: { gap: 2 },
  rosterTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  rosterSubtitle: { fontSize: TEXT_SIZE.caption },
  rosterMetricGrid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  rosterMetric: { width: '33.333%', alignItems: 'center', gap: 2 },
  rosterMetricValue: { fontSize: 20, fontWeight: TEXT_WEIGHT.bold },
  disclaimer: { fontSize: TEXT_SIZE.caption, lineHeight: 17, marginTop: 2 },
  emptyCard: { alignItems: 'center', borderWidth: 1, borderRadius: 18, padding: 20, gap: 9, marginTop: 4 },
  emptyTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  setupButton: { marginTop: 5, minHeight: 43, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  setupButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
