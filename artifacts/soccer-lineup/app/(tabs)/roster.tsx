import { Feather } from '@expo/vector-icons';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import React, { useEffect, useMemo, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { PlayerBadges } from '@/components/PlayerBadges';
import { RosterPlayerIdentity } from '@/components/RosterPlayerIdentity';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlayerEditor } from '@/components/PlayerEditor';
import { ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { PlayerTransferModal } from '@/components/PlayerTransferModal';
import { RosterDisplayControls } from '@/components/RosterDisplayControls';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { getInterfaceScaleFactor, scaleUiLayoutMetrics } from '@/constants/uiPreferences';
import { useSquad, useSquadButtonSpacing, useSquadInterfaceScale } from '@/store/SquadContext';
import { getRatingBadgeColor, ratingScale } from '@/constants/ratingScale';
import { ROSTER_RATING_GROUPS, rosterPlayerName, type RosterDisplay } from '@/data/rosterDisplay';
import { getPlayerStatsSeasonId } from '@/data/playerStats';
import {
  RATING_ATTRIBUTES,
  CATEGORY_LABELS,
  createPlayer,
  POSITION_OPTIONS,
  getCategoryRatings,
  getOverallRating,
  type AttributeKey,
  type Player,
  type RatingCategory,
} from '@/data/squad';
import { sortRosterPlayers } from '@/data/rosterSorting';

function getDisplayName(player: Player) {
  return rosterPlayerName(player);
}

export default function RosterScreen() {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const buttonSpacing = useSquadButtonSpacing();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const routeParams = useLocalSearchParams<{ addPlayer?: string }>();
  const {
    players,
    ready,
    storageError,
    rosterDisplay,
    activeTeamId,
    savedTeams,
    seasons,
    teams,
    addPlayer,
    updatePlayer,
    deletePlayer,
  } = useSquad();
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const [search, setSearch] = useState('');
  const [activeTool, setActiveTool] = useState<'search' | 'sort' | 'display' | null>(null);
  const [sortMode, setSortMode] = useState<'name' | 'rating'>('name');
  const [nameField, setNameField] = useState<'firstName' | 'lastName'>('firstName');
  const [nameDirection, setNameDirection] = useState<'asc' | 'desc'>('asc');
  const [sortCategory, setSortCategory] = useState<RatingCategory>('physical');
  const [sortMetric, setSortMetric] = useState<'average' | AttributeKey>('average');
  const [ratingDirection, setRatingDirection] = useState<'asc' | 'desc'>('desc');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const effectiveSortMode = includeRatings ? sortMode : 'name';
  const [transferringPlayer, setTransferringPlayer] = useState<Player | null>(null);
  const [transferNotice, setTransferNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = Platform.OS === 'web' ? 100 : insets.bottom + 88;

  const filteredPlayers = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    const matchesSearch = players
      .filter((player) => {
        const searchable = [
          player.firstName,
          player.lastName,
          player.nickname,
          player.jerseyNumber,
        ]
          .join(' ')
          .toLowerCase();
        return !normalized || searchable.includes(normalized);
      });
    return sortRosterPlayers(matchesSearch, {
      mode: effectiveSortMode,
      nameField,
      nameDirection,
      category: sortCategory,
      metric: sortMetric,
      ratingDirection,
    });
  }, [players, search, effectiveSortMode, nameField, nameDirection, sortCategory, sortMetric, ratingDirection]);

  const selectedMetricLabel = sortMetric === 'average'
    ? 'Group average'
    : RATING_ATTRIBUTES[sortCategory].find(({ key }) => key === sortMetric)?.label ?? 'Group average';
  const sortSummary = effectiveSortMode === 'name'
    ? `${nameField === 'firstName' ? 'First name' : 'Last name'} · ${nameDirection === 'asc' ? 'A–Z' : 'Z–A'}`
    : `${CATEGORY_LABELS[sortCategory]} · ${selectedMetricLabel} · ${ratingDirection === 'desc' ? 'High to low' : 'Low to high'}`;

  const sortChoice = (
    label: string,
    selected: boolean,
    onPress: () => void,
    testID: string,
    layout: 'half' | 'third' | 'natural' = 'natural',
  ) => {
    const palette = submenuChoicePalette(colors, selected);
    return (
      <Pressable
        key={testID}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        aria-pressed={selected}
        onPress={onPress}
        style={[
          styles.sortChoice,
          layout === 'half' ? styles.sortChoiceHalf : null,
          layout === 'third' ? styles.sortChoiceThird : null,
          {
            backgroundColor: palette.backgroundColor,
            borderColor: palette.borderColor,
          },
        ]}
        testID={testID}
      >
        <Text style={[styles.sortChoiceText, { color: palette.textColor }]}>
          {label}
        </Text>
      </Pressable>
    );
  };

  const openNewPlayer = () => {
    if (!ready) return;
    if (!activeRoster) {
      router.push({
        pathname: '/teams',
        params: { next: 'add-player', ...(!savedTeams.length ? { openSetup: 'team' } : {}) },
      });
      return;
    }
    setEditingPlayer(createPlayer());
    setEditorOpen(true);
  };

  useEffect(() => {
    if (!ready || !activeRoster || routeParams.addPlayer !== '1') return;
    router.setParams({ addPlayer: undefined });
    setEditingPlayer(createPlayer());
    setEditorOpen(true);
  }, [ready, activeRoster?.id, routeParams.addPlayer, router]);

  const closeEditor = () => setEditorOpen(false);

  const savePlayer = (player: Player) => {
    if (!activeRoster) {
      setEditorOpen(false);
      router.push({ pathname: '/teams', params: { next: 'add-player' } });
      return;
    }
    if (players.some((existing) => existing.id === player.id)) {
      updatePlayer(player);
    } else {
      addPlayer(player);
    }
    setEditorOpen(false);
  };

  const removePlayer = (playerId: string) => {
    deletePlayer(playerId);
    setEditorOpen(false);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.background }]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: topInset, paddingBottom: bottomInset },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader
          title="Roster"
          subtitle={<TeamContextSwitcher />}
          rightAction={
            <View style={styles.headerActions}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add player"
                 disabled={!ready}
                onPress={openNewPlayer}
                style={[styles.addButton, { backgroundColor: colors.primary }]}
                testID="add-player"
              >
                <Feather name="plus" size={19} color={colors.primaryForeground} />
                <Text style={[styles.addButtonText, { color: colors.primaryForeground }]}>
                  Add player
                </Text>
              </Pressable>
            <SettingsShortcut />
            </View>
          }
        />

        <View style={styles.rosterSummaryRow}>
          <Text style={[styles.rosterCount, { color: colors.mutedForeground }]}>
            {players.length === 1 ? '1 player' : `${players.length} players`} · stored on this device
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Player position suggestions"
            onPress={() => router.push({ pathname: '/suggestions', params: { view: 'players', from: 'roster' } })}
            style={styles.playerFitLink}
            testID="roster-player-suggestions"
          >
            <Feather name="compass" size={15} color={colors.primary} />
            <Text style={[styles.playerFitText, { color: colors.primary }]}>Player fit</Text>
          </Pressable>
        </View>

        <View style={styles.rosterToolbar}>
          {([
            { id: 'search', label: 'Search', icon: 'search' },
            { id: 'sort', label: 'Sort', icon: 'sliders' },
            { id: 'display', label: 'Display', icon: 'eye' },
          ] as const).map((tool) => {
            const expanded = activeTool === tool.id;
            const summary = tool.id === 'sort'
              ? `, ${sortSummary}`
              : tool.id === 'search' && search
                ? `, ${search} active`
                : '';
            return (
              <Pressable
                key={tool.id}
                accessibilityRole="button"
                accessibilityLabel={`${tool.label}${summary}`}
                accessibilityState={{ expanded }}
                aria-expanded={expanded}
                onPress={() => setActiveTool((current) => current === tool.id ? null : tool.id)}
                style={[
                  styles.rosterToolButton,
                  buttonSpacing === 'compact' && styles.compactRosterToolButton,
                  {
                    backgroundColor: expanded ? colors.secondary : colors.card,
                    borderColor: expanded ? colors.primary : colors.border,
                  },
                ]}
                testID={`roster-${tool.id}-toggle`}
              >
                <Feather
                  name={tool.icon}
                  size={15}
                  color={expanded ? colors.primary : colors.mutedForeground}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.rosterToolLabel, { color: colors.foreground }]}
                >
                  {tool.label}
                </Text>
                <Feather
                  name={expanded ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={colors.mutedForeground}
                />
              </Pressable>
            );
          })}
        </View>

        {activeTool === 'search' ? (
          <View style={[styles.searchField, { backgroundColor: colors.background, borderColor: colors.primarySoft }]}>
            <Feather name="search" size={17} color={colors.mutedForeground} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search your roster"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              returnKeyType="search"
              style={[styles.searchInput, { color: colors.foreground }]}
              testID="roster-search"
            />
            {search ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Clear roster search"
                onPress={() => setSearch('')}
                hitSlop={8}
              >
                <Feather name="x-circle" size={17} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {activeTool === 'sort' ? (
          <View style={[styles.toolPanel, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.sortControls}>
              <View style={styles.sortGroup}>
                <Text style={[styles.sortLabel, { color: colors.foreground }]}>Sort by</Text>
                <View style={styles.sortChoices}>
                    {sortChoice('Name', sortMode === 'name', () => setSortMode('name'), 'roster-sort-mode-name', 'half')}
                    {includeRatings ? sortChoice('Ratings', sortMode === 'rating', () => setSortMode('rating'), 'roster-sort-mode-ratings', 'half') : null}
                </View>
              </View>
              {effectiveSortMode === 'name' ? (
                <>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Name field</Text>
                    <View style={styles.sortChoices}>
                      {sortChoice('First name', nameField === 'firstName', () => setNameField('firstName'), 'roster-sort-name-first', 'half')}
                      {sortChoice('Last name', nameField === 'lastName', () => setNameField('lastName'), 'roster-sort-name-last', 'half')}
                    </View>
                  </View>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Order</Text>
                    <View style={styles.sortChoices}>
                      {sortChoice('A–Z', nameDirection === 'asc', () => setNameDirection('asc'), 'roster-sort-name-asc', 'half')}
                      {sortChoice('Z–A', nameDirection === 'desc', () => setNameDirection('desc'), 'roster-sort-name-desc', 'half')}
                    </View>
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Attribute group</Text>
                    <View style={styles.sortChoices}>
                      {(Object.keys(RATING_ATTRIBUTES) as RatingCategory[]).map((category) => sortChoice(
                        CATEGORY_LABELS[category],
                        sortCategory === category,
                        () => {
                          setSortCategory(category);
                          setSortMetric('average');
                        },
                        `roster-sort-category-${category}`,
                        'third',
                      ))}
                    </View>
                  </View>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Value to sort by</Text>
                    <View style={styles.sortChoices}>
                      {sortChoice('Group average', sortMetric === 'average', () => setSortMetric('average'), 'roster-sort-metric-average', 'third')}
                      {RATING_ATTRIBUTES[sortCategory].map(({ key, label }) => sortChoice(
                        label,
                        sortMetric === key,
                        () => setSortMetric(key),
                        `roster-sort-attribute-${key}`,
                        'third',
                      ))}
                    </View>
                  </View>
                  <View style={styles.sortGroup}>
                    <Text style={[styles.sortLabel, { color: colors.foreground }]}>Order</Text>
                    <View style={styles.sortChoices}>
                      {sortChoice('High to low', ratingDirection === 'desc', () => setRatingDirection('desc'), 'roster-sort-rating-desc', 'half')}
                      {sortChoice('Low to high', ratingDirection === 'asc', () => setRatingDirection('asc'), 'roster-sort-rating-asc', 'half')}
                    </View>
                  </View>
                </>
              )}
            </View>
          </View>
        ) : null}

        {ready && activeTool === 'display' ? <RosterDisplayControls includeRatings={includeRatings} /> : null}

        {transferNotice ? (
          <View
            style={[
              styles.transferNotice,
              {
                backgroundColor:
                  transferNotice.kind === 'error' ? colors.warningSurface : colors.accent,
              },
            ]}
          >
            <Feather
              name={transferNotice.kind === 'error' ? 'alert-circle' : 'check-circle'}
              size={15}
              color={transferNotice.kind === 'error' ? colors.destructive : colors.accentForeground}
            />
            <Text
              style={[
                styles.transferNoticeText,
                {
                  color:
                    transferNotice.kind === 'error'
                      ? colors.foreground
                      : colors.accentForeground,
                },
              ]}
            >
              {transferNotice.text}
            </Text>
          </View>
        ) : null}

        {storageError ? (
          <View style={[styles.storageWarning, { backgroundColor: colors.warningSurface }]}>
            <Feather name="alert-circle" size={16} color={colors.destructive} />
            <Text style={[styles.storageWarningText, { color: colors.foreground }]}>
              {storageError}
            </Text>
          </View>
        ) : null}

        {!ready ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={[styles.loadingText, { color: colors.mutedForeground }]}>
              Loading the saved roster
            </Text>
          </View>
        ) : filteredPlayers.length ? (
          <View style={styles.playerList}>
            {filteredPlayers.map((player) => {
              const seasonId = getPlayerStatsSeasonId(player, activeTeamId, savedTeams, seasons);
              return (
                <PlayerCard
                  key={player.id}
                  player={player}
                  display={rosterDisplay}
                  includeRatings={includeRatings}
                  compact={buttonSpacing === 'compact'}
                  onPress={() => {
                    setEditingPlayer(player);
                    setEditorOpen(true);
                  }}
                  onTransfer={() => setTransferringPlayer(player)}
                  onShowStats={seasonId
                    ? () => router.push({
                        pathname: '/stats',
                        params: {
                          seasonId,
                          identityId: player.identityId || player.id,
                          scope: 'player',
                          subview: 'total',
                          rosterId: activeTeamId,
                        },
                      })
                    : undefined}
                />
              );
            })}
          </View>
        ) : players.length === 0 ? (
          <View
            style={[
                compactCardStyle(styles.emptyCard),
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={[styles.emptyIcon, { backgroundColor: colors.accent }]}>
              <Feather name="users" size={22} color={colors.accentForeground} />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>
              Start with your players
            </Text>
            <Text style={[styles.emptyCopy, { color: colors.mutedForeground }]}>
              {includeRatings
                ? 'Add names, positions, and ratings to build a roster you can use for every lineup.'
                : 'Add names and positions to build a roster you can use for every lineup.'}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={openNewPlayer}
              style={[styles.emptyAction, { backgroundColor: colors.primary }]}
              testID="empty-roster-add"
            >
              <Feather name="plus" size={17} color={colors.primaryForeground} />
              <Text style={[styles.emptyActionText, { color: colors.primaryForeground }]}>
                Add your first player
              </Text>
            </Pressable>
          </View>
        ) : (
          <View
            style={[
              styles.noResults,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Feather name="search" size={20} color={colors.mutedForeground} />
            <Text style={[styles.noResultsText, { color: colors.mutedForeground }]}>
              No players match “{search}”
            </Text>
          </View>
        )}

        <View style={[styles.csvFooter, { borderTopColor: colors.border }]}>
          <Text style={[styles.csvFooterTitle, { color: colors.mutedForeground }]}>
            Import & export
          </Text>
          <Text style={[styles.transferNoticeText, { color: colors.mutedForeground }]}>
            Manage roster CSVs, matches, player stats, seasons, and backups in one place.
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open Data & backups settings"
            onPress={() => router.push({ pathname: '/settings', params: { expand: 'data' } })}
            style={[styles.csvButton, { backgroundColor: colors.secondary, borderColor: colors.border, borderWidth: 1 }]}
            testID="open-data-backups-from-roster"
          >
            <Feather name="archive" size={15} color={colors.primary} />
            <Text style={[styles.csvButtonText, { color: colors.foreground }]}>
              Data & backups
            </Text>
            <Feather name="arrow-up-right" size={14} color={colors.mutedForeground} />
          </Pressable>
        </View>
      </ScrollView>

      {editorOpen && editingPlayer ? (
        <PlayerEditor
          key={editingPlayer.id}
          initialPlayer={
            players.some((player) => player.id === editingPlayer.id)
              ? editingPlayer
              : null
          }
          players={players}
          includeRatings={includeRatings}
          onClose={closeEditor}
          onSave={savePlayer}
          onDelete={
            players.some((player) => player.id === editingPlayer.id)
              ? removePlayer
              : undefined
          }
        />
      ) : null}

      {transferringPlayer ? (
        <PlayerTransferModal
          key={transferringPlayer.id}
          player={transferringPlayer}
          onClose={() => setTransferringPlayer(null)}
          onTransferred={(text) => setTransferNotice({ kind: 'success', text })}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function PlayerCard({
  player,
  display,
  includeRatings = true,
  compact = false,
  onPress,
  onTransfer,
  onShowStats,
}: {
  player: Player;
  display: RosterDisplay;
  includeRatings?: boolean;
  compact?: boolean;
  onPress: () => void;
  onTransfer: () => void;
  onShowStats?: () => void;
}) {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const [expanded, setExpanded] = useState(false);
  const overall = getOverallRating(player);
  const categoryRatings = getCategoryRatings(player.ratings);
  const visibleGroups = ROSTER_RATING_GROUPS.filter((group) => display.attributeGroups[group]);
  const showRatingRow = includeRatings && display.groupRatings && visibleGroups.length > 0;
  const identityDisplay = !includeRatings && display.mainLabel === 'overall'
    ? { ...display, mainLabel: 'number' as const }
    : display;
  const showOverallAtRight = includeRatings && display.overall && display.mainLabel !== 'overall';
  const showNumberAtRight = includeRatings && display.mainLabel === 'overall' && display.number && !!player.jerseyNumber;
  const preferredFoot = player.leftFoot && player.rightFoot
    ? 'Both'
    : player.leftFoot
      ? 'Left'
      : player.rightFoot
        ? 'Right'
        : 'Not set';
  const shortCategory: Record<RatingCategory, string> = {
    physical: 'PHY',
    offense: 'OFF',
    defense: 'DEF',
    technical: 'TEC',
    mental: 'MEN',
    goalkeeper: 'GK',
  };
  const ratingSummaryRowStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.ratingSummaryRow) ?? {}, interfaceScale);
  const ratingBadgesStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.ratingBadges) ?? {}, interfaceScale);
  const compactRatingStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.compactRating) ?? {}, interfaceScale);
  const compactRatingValueBoxStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.compactRatingValueBox) ?? {}, interfaceScale);
  const detailBadgeStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.detailBadge) ?? {}, interfaceScale);
  const detailBadgesStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.detailBadges) ?? {}, interfaceScale);
  const positionDetailsStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.positionDetails) ?? {}, interfaceScale);

  return (
    <View
      style={[
        compactCardStyle(styles.playerCard),
        compact ? { paddingHorizontal: 11 * interfaceScale } : null,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID={`player-card-container-${player.id}`}
    >
      <View style={styles.playerTopRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${getDisplayName(player)}`}
          onPress={onPress}
          style={({ pressed }) => [styles.playerSummary, { opacity: pressed ? 0.78 : 1 }]}
          testID={`player-card-${player.id}`}
        >
          <RosterPlayerIdentity player={player} display={identityDisplay} />
          {showOverallAtRight ? (
            <View style={styles.playerRight}>
              <Text style={[styles.overallValue, { color: colors.primary }]}>{overall ?? '—'}</Text>
              <Text style={[styles.overallLabel, { color: colors.mutedForeground }]}>OVR</Text>
            </View>
          ) : null}
          {showNumberAtRight ? (
            <View style={styles.playerRight}>
              <Text style={[styles.overallValue, styles.numberAtRight, { color: colors.primary }]}>#{player.jerseyNumber}</Text>
              <Text style={[styles.overallLabel, { color: colors.mutedForeground }]}>NO.</Text>
            </View>
          ) : null}
        </Pressable>
        {onShowStats ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Show stats for ${getDisplayName(player)}`}
            onPress={onShowStats}
            hitSlop={8}
            style={({ pressed }) => [styles.statsButton, { opacity: pressed ? 0.58 : 1 }]}
            testID={`player-stats-${player.id}`}
          >
            <Feather name="bar-chart-2" size={15} color={colors.mutedForeground} />
          </Pressable>
        ) : null}
        {!showRatingRow ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${expanded ? 'Hide' : 'Show'} more information for ${getDisplayName(player)}`}
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((current) => !current)}
            style={({ pressed }) => [
              styles.expandButton,
              { backgroundColor: colors.secondary, opacity: pressed ? 0.72 : 1 },
            ]}
            testID={`expand-player-${player.id}`}
          >
            <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.foreground} />
          </Pressable>
        ) : null}
      </View>

      {showRatingRow ? (
        <View style={ratingSummaryRowStyle}>
          <View style={ratingBadgesStyle}>
          {visibleGroups.map((category) => {
            const value = categoryRatings[category];
            const ratingBackground = value === null
              ? colors.muted
              : display.attributeColorMode === 'theme'
                ? colors.primary
                : getRatingBadgeColor(value);
            const ratingTextColor = value === null
              ? colors.mutedForeground
              : display.attributeColorMode === 'theme'
                ? colors.primaryForeground
                : ratingScale.badgeText;
            return (
              <View
                key={category}
                style={[compactRatingStyle, { backgroundColor: colors.secondary }]}
              >
                <Text numberOfLines={1} style={[styles.compactRatingLabel, { color: colors.foreground }]}>
                  {shortCategory[category]}
                </Text>
                <View style={[
                  compactRatingValueBoxStyle,
                  { backgroundColor: ratingBackground },
                ]}>
                  <Text style={[
                    styles.compactRatingValue,
                    { color: ratingTextColor },
                  ]}>
                    {value ?? '—'}
                  </Text>
                </View>
              </View>
            );
          })}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${expanded ? 'Hide' : 'Show'} more information for ${getDisplayName(player)}`}
            accessibilityState={{ expanded }}
            onPress={() => setExpanded((current) => !current)}
            style={({ pressed }) => [
              styles.expandButton,
              { backgroundColor: colors.secondary, opacity: pressed ? 0.72 : 1 },
            ]}
            testID={`expand-player-${player.id}`}
          >
            <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.foreground} />
          </Pressable>
        </View>
      ) : null}

      {display.positions ? (
        <Text numberOfLines={1} style={[styles.positionSummary, { color: colors.mutedForeground }]}>
          Positions · {player.preferredPositions.join(', ') || 'Not set'}
        </Text>
      ) : null}

      {expanded ? (
        <>
          <View style={[styles.playerDivider, { borderTopColor: colors.border }]} />
          <View style={styles.playerDetails}>
            <View style={detailBadgesStyle}>
              <View style={[detailBadgeStyle, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  First name · {player.firstName || 'Not set'}
                </Text>
              </View>
              <View style={[detailBadgeStyle, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  Nickname · {player.nickname || 'Not set'}
                </Text>
              </View>
              <View style={[detailBadgeStyle, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  Last name · {player.lastName || 'Not set'}
                </Text>
              </View>
              <View style={[detailBadgeStyle, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  Experience · {player.yearsExperience === null ? 'Not set' : `${player.yearsExperience} yrs`}
                </Text>
              </View>
              <View style={[detailBadgeStyle, { backgroundColor: colors.background }]}>
                <Text style={[styles.detailText, { color: colors.foreground }]}>Foot</Text>
                <PlayerBadges leftFoot={player.leftFoot} rightFoot={player.rightFoot} />
                {!player.leftFoot && !player.rightFoot ? (
                  <Text style={[styles.detailText, { color: colors.foreground }]}>{preferredFoot}</Text>
                ) : null}
              </View>
              {player.goalkeeper ? (
                <View style={[detailBadgeStyle, { backgroundColor: colors.primary }]}>
                  <Text style={[styles.detailText, { color: colors.primaryForeground }]}>Goalkeeper</Text>
                </View>
              ) : null}
            </View>
            <View style={positionDetailsStyle}>
              {player.primaryPosition ? (
                <Text style={[styles.detailText, { color: colors.foreground }]}>
                  Primary position · {player.primaryPosition} — {POSITION_OPTIONS.find(({ code }) => code === player.primaryPosition)?.label}
                </Text>
              ) : null}
              <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
                Player positions · {player.preferredPositions.join(', ') || 'Not set'}
              </Text>
              <Text style={[styles.detailText, { color: colors.mutedForeground }]}>
                Coach positions · {player.coachPositions.join(', ') || 'Not set'}
              </Text>
            </View>
            <View style={styles.playerActions}>
              <Pressable
                accessibilityRole="button"
                onPress={onPress}
                style={[styles.playerAction, { backgroundColor: colors.primary }]}
                testID={`edit-player-${player.id}`}
              >
                <Feather name="edit-2" size={13} color={colors.primaryForeground} />
                <Text style={[styles.playerActionText, { color: colors.primaryForeground }]}>Edit player</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Copy or move ${getDisplayName(player)} to another team`}
                onPress={onTransfer}
                style={[styles.playerAction, { backgroundColor: colors.secondary }]}
                testID={`transfer-player-${player.id}`}
              >
                <Feather name="repeat" size={14} color={colors.foreground} />
                <Text style={[styles.playerActionText, { color: colors.foreground }]}>Copy or move</Text>
              </Pressable>
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 15 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  rosterCount: { fontSize: TEXT_SIZE.small, lineHeight: 18 },
  rosterSummaryRow: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  playerFitLink: { minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4 },
  playerFitText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    height: 41,
    borderRadius: 12,
  },
  addButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  rosterToolbar: { flexDirection: 'row', gap: 7 },
  rosterToolButton: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 11,
  },
  compactRosterToolButton: { paddingLeft: 14 },
  rosterToolLabel: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  toolPanel: {
    borderWidth: 1,
    borderRadius: 13,
    overflow: 'hidden',
  },
  searchField: {
    height: 46,
    borderWidth: 1,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
  },
  searchInput: { flex: 1, fontSize: TEXT_SIZE.body, height: '100%' },
  sortControls: { padding: 12, gap: 10 },
  sortGroup: { gap: 6 },
  sortLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  sortChoices: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  sortChoice: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderRadius: 9 },
  sortChoiceHalf: { flex: 1 },
  sortChoiceThird: { flexBasis: '31%', flexGrow: 1 },
  sortChoiceText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold, textAlign: 'center' },
  csvFooter: { marginTop: 4, paddingTop: 11, borderTopWidth: 1, gap: 8 },
  csvFooterTitle: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  csvButton: {
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  csvButtonText: { fontSize: 11, fontWeight: '700' },
  transferNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 11,
  },
  transferNoticeText: { flex: 1, fontSize: 11, lineHeight: 16 },
  storageWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 11,
    borderRadius: 11,
  },
  storageWarningText: { flex: 1, fontSize: 11, lineHeight: 16 },
  loading: { alignItems: 'center', justifyContent: 'center', gap: 10, padding: 50 },
  loadingText: { fontSize: 12 },
  playerList: { gap: 7 },
  playerCard: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 9,
    paddingVertical: 5,
    gap: 4,
  },
  playerTopRow: { flexDirection: 'row', alignItems: 'center' },
  playerSummary: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  statsButton: { width: 30, height: 34, alignItems: 'center', justifyContent: 'center' },
  playerRight: { alignItems: 'center', minWidth: 38 },
  overallValue: { fontSize: 20, lineHeight: 23, fontWeight: '800' },
  numberAtRight: { fontSize: TEXT_SIZE.section },
  overallLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8, marginTop: 1 },
  ratingSummaryRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  ratingBadges: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'nowrap', gap: 2 },
  compactRating: {
    flex: 1,
    minWidth: 0,
    minHeight: 29,
    flexDirection: 'row',
    gap: 2,
    paddingHorizontal: 2,
    paddingVertical: 3,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactRatingLabel: { flexShrink: 1, minWidth: 0, fontSize: 9, lineHeight: 11, fontWeight: '800', letterSpacing: 0.1 },
  compactRatingValueBox: { flexShrink: 0, minWidth: 22, height: 20, paddingHorizontal: 2, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  compactRatingValue: { fontSize: 11, lineHeight: 13, fontWeight: '800' },
  expandButton: { width: 28, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  positionSummary: { fontSize: 10, lineHeight: 13 },
  playerDivider: { borderTopWidth: 1, marginVertical: 2 },
  playerDetails: { gap: 8 },
  detailBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  detailBadge: { paddingHorizontal: 7, paddingVertical: 5, borderRadius: 7 },
  detailText: { fontSize: 9, lineHeight: 13 },
  positionDetails: { gap: 3 },
  playerActions: { flexDirection: 'row', gap: 7 },
  playerAction: {
    flex: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
    borderRadius: 9,
  },
  playerActionText: { fontSize: 10, fontWeight: '700' },
  emptyCard: {
    minHeight: 265,
    padding: 23,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyIcon: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: { fontSize: 18, fontWeight: '800' },
  emptyCopy: { fontSize: 12, lineHeight: 18, textAlign: 'center', maxWidth: 270, marginTop: 8 },
  emptyAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 43,
    paddingHorizontal: 15,
    borderRadius: 12,
    marginTop: 19,
  },
  emptyActionText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  noResults: {
    minHeight: 120,
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  noResultsText: { fontSize: 12 },
});