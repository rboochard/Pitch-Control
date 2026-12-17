import { Feather } from '@expo/vector-icons';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  AccessibilityInfo,
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { VIRTUALIZED_LIST_PROPS } from '@/constants/listVirtualization';
import Animated, {
  cancelAnimation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { RosterPlayerIdentity } from '@/components/RosterPlayerIdentity';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PlayerEditor } from '@/components/PlayerEditor';
import { RosterPlayerDetails } from '@/components/RosterPlayerDetails';
import { SCREEN_STACK_GAP, ScreenContextRow, ScreenHeader, ScreenHeaderActionButton, ScreenHeaderContextGroup, screenHeaderTopPadding } from '@/components/ScreenHeader';
import { PortraitMenuRow } from '@/components/PortraitMenuRow';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { MOTION_DURATION } from '@/constants/motion';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { PlayerTransferModal } from '@/components/PlayerTransferModal';
import { RosterDisplayControls } from '@/components/RosterDisplayControls';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { InsetDivider } from '@/components/InsetDivider';
import { submenuChoicePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { useColors } from '@/hooks/useColors';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { getInterfaceScaleFactor, scaleUiLayoutMetrics } from '@/constants/uiPreferences';
import { useSquadSelection, useSquadButtonSpacing, useSquadInterfaceScale } from '@/store/SquadContext';
import { getRatingColor, getRatingBadgeColor, getRosterDarkRatingColor, ratingScale } from '@/constants/ratingScale';
import { ROSTER_RATING_GROUPS, rosterPlayerName, type RosterDisplay } from '@/data/rosterDisplay';
import { getPlayerStatsSeasonId } from '@/data/playerStats';
import { usePerformanceScreenCommit } from '@/data/performanceDiagnostics';
import {
  RATING_ATTRIBUTES,
  CATEGORY_LABELS,
  createPlayer,
  getCategoryRatings,
  getOverallRating,
  type AttributeKey,
  type Player,
  type RatingCategory,
} from '@/data/squad';
import { sortRosterPlayers } from '@/data/rosterSorting';
import { getRosterColumnCount, getScreenContentBottomPadding, isWideWorkspace, MAX_SCREEN_CONTENT_WIDTH } from '@/constants/responsive';

function getDisplayName(player: Player) {
  return rosterPlayerName(player);
}

export default function RosterScreen() {
  usePerformanceScreenCommit('Roster');
  const colors = useColors();
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const wideWorkspace = isWideWorkspace(viewportWidth, viewportHeight);
  const rosterColumnCount = getRosterColumnCount(viewportWidth);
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
    setRosterDisplay,
    activeTeamId,
    savedTeams,
    seasons,
    teams,
    addPlayer,
    updatePlayer,
    deletePlayer,
  } = useSquadSelection([
    'players',
    'ready',
    'storageError',
    'rosterDisplay',
    'setRosterDisplay',
    'activeTeamId',
    'savedTeams',
    'seasons',
    'teams',
    'addPlayer',
    'updatePlayer',
    'deletePlayer',
  ] as const);
  const darkMode = colors.isDarkMode;
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const [search, setSearch] = useState('');
  const [activeTool, setActiveTool] = useState<'search' | 'sort' | 'display' | null>(null);
  const [lastSelectedTool, setLastSelectedTool] = useState<'search' | 'sort' | 'display' | null>(null);
  const [openSortSections, setOpenSortSections] = useState<
    Set<'mode' | 'nameField' | 'ratingGroup' | 'metric' | 'order'>
  >(() => new Set());
  const [openDisplaySections, setOpenDisplaySections] = useState<
    Set<'wideViewMode' | 'fields' | 'ratings' | 'mainLabel'>
  >(() => new Set());
  const [sortMode, setSortMode] = useState<'name' | 'rating'>('name');
  const [nameField, setNameField] = useState<'firstName' | 'lastName'>('firstName');
  const [nameDirection, setNameDirection] = useState<'asc' | 'desc'>('asc');
  const [sortCategory, setSortCategory] = useState<RatingCategory>('physical');
  const [sortMetric, setSortMetric] = useState<'average' | AttributeKey>('average');
  const [ratingDirection, setRatingDirection] = useState<'asc' | 'desc'>('desc');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [displayedDetailsPlayer, setDisplayedDetailsPlayer] = useState<Player | null>(null);
  const [incomingDetailsPlayer, setIncomingDetailsPlayer] = useState<Player | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const detailsTransitionProgress = useSharedValue(0);
  const detailsRevealMaxWidth = useSharedValue(0);
  const detailsPaneWidth = useSharedValue(0);
  const [detailsPaneMeasuredWidth, setDetailsPaneMeasuredWidth] = useState(0);
  const pickerWidthProgress = useSharedValue(0);
  const displayedDetailsPlayerRef = useRef<Player | null>(null);
  const incomingDetailsPlayerRef = useRef<Player | null>(null);
  const availableWorkspaceWidth = Math.max(0, Math.min(viewportWidth, MAX_SCREEN_CONTENT_WIDTH) - 32);
  const expandedToolPaneWidth = Math.min(
    360,
    Math.max(220, availableWorkspaceWidth * 0.3),
  );
  const effectiveSortMode = includeRatings ? sortMode : 'name';
  const [transferringPlayer, setTransferringPlayer] = useState<Player | null>(null);
  const [transferNotice, setTransferNotice] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const topInset = screenHeaderTopPadding(insets.top);
  const bottomInset = getScreenContentBottomPadding(Platform.OS === 'web', insets.bottom);

  useEffect(() => {
    let mounted = true;
    let subscription: ReturnType<typeof AccessibilityInfo.addEventListener> | undefined;
    try {
      AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => {
          if (mounted) setReduceMotion(enabled);
        })
        .catch(() => undefined);
      subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    } catch {
      setReduceMotion(true);
    }
    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, []);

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
  const selectedPlayer = filteredPlayers.find((player) => player.id === selectedPlayerId) ?? filteredPlayers[0] ?? null;
  const commitIncomingDetailsPlayer = useCallback((playerId: string) => {
    const player = incomingDetailsPlayerRef.current;
    if (!player || player.id !== playerId) return;
    // Leave the completed transition at its end position until React replaces
    // it with a separate, non-animated settled card. Resetting here flashes the
    // previous profile back into view before React commits the new contents.
    displayedDetailsPlayerRef.current = player;
    setDisplayedDetailsPlayer(player);
    incomingDetailsPlayerRef.current = null;
    setIncomingDetailsPlayer(null);
  }, []);
  useLayoutEffect(() => {
    if (!selectedPlayer) {
      cancelAnimation(detailsTransitionProgress);
      displayedDetailsPlayerRef.current = null;
      incomingDetailsPlayerRef.current = null;
      setDisplayedDetailsPlayer(null);
      setIncomingDetailsPlayer(null);
      detailsTransitionProgress.value = 0;
      detailsRevealMaxWidth.value = 0;
      return;
    }

    const currentPlayer = displayedDetailsPlayerRef.current;
    const shouldAnimate = currentPlayer && currentPlayer.id !== selectedPlayer.id && !reduceMotion;
    cancelAnimation(detailsTransitionProgress);
    if (!shouldAnimate) {
      displayedDetailsPlayerRef.current = selectedPlayer;
      incomingDetailsPlayerRef.current = null;
      setDisplayedDetailsPlayer(selectedPlayer);
      setIncomingDetailsPlayer(null);
      detailsTransitionProgress.value = 0;
      detailsRevealMaxWidth.value = 0;
    } else {
      incomingDetailsPlayerRef.current = selectedPlayer;
      setIncomingDetailsPlayer(selectedPlayer);
      detailsTransitionProgress.value = 0;
      detailsRevealMaxWidth.value = 0;
      detailsTransitionProgress.value = withTiming(1, { duration: MOTION_DURATION }, (finished) => {
        if (finished) runOnJS(commitIncomingDetailsPlayer)(selectedPlayer.id);
      });
    }
    return () => {
      cancelAnimation(detailsTransitionProgress);
    };
  }, [
    selectedPlayer,
    reduceMotion,
    detailsTransitionProgress,
    detailsRevealMaxWidth,
    commitIncomingDetailsPlayer,
  ]);
  useAnimatedReaction(
    () => detailsTransitionProgress.value * detailsPaneWidth.value,
    (nextWidth) => {
      if (nextWidth > detailsRevealMaxWidth.value) detailsRevealMaxWidth.value = nextWidth;
    },
  );
  const incomingDetailsRevealStyle = useAnimatedStyle(() => ({
    width: detailsRevealMaxWidth.value,
  }));
  const renderDetailsCard = (player: Player) => {
    const playerSeasonId = getPlayerStatsSeasonId(player, activeTeamId, savedTeams, seasons);
    return (
      <RosterPlayerDetails
        player={player}
        display={rosterDisplay}
        includeRatings={includeRatings}
        wide
        onEdit={() => {
          setEditingPlayer(player);
          setEditorOpen(true);
        }}
        onTransfer={() => setTransferringPlayer(player)}
        onShowStats={playerSeasonId
          ? () => router.push({
              pathname: '/team/stats',
              params: {
                seasonId: playerSeasonId,
                identityId: player.identityId || player.id,
                scope: 'player',
                subview: 'total',
                rosterId: activeTeamId,
              },
            })
          : undefined}
      />
    );
  };
  const pickerWidthStyle = useAnimatedStyle(() => ({
    width: `${interpolate(pickerWidthProgress.value, [0, 1], [42, 33])}%`,
  }));
  const detailsWidthStyle = useAnimatedStyle(() => {
    const progress = pickerWidthProgress.value;
    const paneWidth = interpolate(progress, [0, 1], [44, expandedToolPaneWidth]);
    const pickerWidth = availableWorkspaceWidth * interpolate(progress, [0, 1], [0.42, 0.33]);
    const detailsWidth = availableWorkspaceWidth - paneWidth - pickerWidth - 26;
    const needsOwnRow = detailsWidth < 280;
    return {
      flexGrow: 0,
      flexShrink: 0,
      flexBasis: needsOwnRow ? '100%' : detailsWidth,
      width: needsOwnRow ? '100%' : detailsWidth,
    };
  }, [availableWorkspaceWidth, expandedToolPaneWidth]);
  useEffect(() => {
    cancelAnimation(pickerWidthProgress);
    if (reduceMotion) {
      pickerWidthProgress.value = activeTool ? 1 : 0;
      return;
    }
    pickerWidthProgress.value = withTiming(activeTool ? 1 : 0, { duration: MOTION_DURATION });
    return () => cancelAnimation(pickerWidthProgress);
  }, [activeTool, pickerWidthProgress, reduceMotion]);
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

  const sortSection = (
    section: 'mode' | 'nameField' | 'ratingGroup' | 'metric' | 'order',
    title: string,
    summary: string,
    choices: React.ReactNode,
  ) => {
    const expanded = openSortSections.has(section);
    return (
      <View style={styles.sortGroup}>
        <RosterDisclosureHeader
          title={title}
          summary={summary}
          expanded={expanded}
          onPress={() => setOpenSortSections((current) => {
            const next = new Set(current);
            if (next.has(section)) next.delete(section);
            else next.add(section);
            return next;
          })}
          testID={`roster-sort-section-${section}`}
        />
        {expanded ? <View style={styles.sortChoices}>{choices}</View> : null}
      </View>
    );
  };

  const openNewPlayer = () => {
    if (!ready) return;
    if (!activeRoster) {
      router.push({
        pathname: '/team',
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
      router.push({ pathname: '/team', params: { next: 'add-player' } });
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

  const detailsLayout = wideWorkspace && rosterDisplay.wideViewMode === 'details';
  const gridLayout = wideWorkspace && rosterDisplay.wideViewMode === 'grid';
  const responsiveGrid = gridLayout || (!wideWorkspace && rosterColumnCount > 1);
  const selectPlayerForDetails = useCallback((playerId: string) => {
    setSelectedPlayerId(playerId);
  }, []);
  const renderPlayerCard = (
    player: Player,
    selectable = false,
    grid = false,
  ) => {
    const seasonId = getPlayerStatsSeasonId(player, activeTeamId, savedTeams, seasons);
    return (
      <PlayerCard
        key={player.id}
        player={player}
        display={rosterDisplay}
        includeRatings={includeRatings}
        compact={buttonSpacing === 'compact'}
        wide={grid}
        selectable={selectable}
        selected={selectable && selectedPlayer?.id === player.id}
        onPress={() => {
          if (selectable) {
            void selectPlayerForDetails(player.id);
            return;
          }
          setEditingPlayer(player);
          setEditorOpen(true);
        }}
        onTransfer={() => setTransferringPlayer(player)}
        onShowStats={seasonId
          ? () => router.push({
              pathname: '/team/stats',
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
  };

  const renderActiveRosterTool = () => (
    <>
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
        <ExpandedMenuContent insetContent testID="roster-sort-options">
          <View style={styles.sortControls}>
            {sortSection(
              'mode',
              'Sort by',
              effectiveSortMode === 'name' ? 'Name' : 'Ratings',
              <>
                {sortChoice('Name', sortMode === 'name', () => setSortMode('name'), 'roster-sort-mode-name', 'half')}
                {includeRatings ? sortChoice('Ratings', sortMode === 'rating', () => setSortMode('rating'), 'roster-sort-mode-ratings', 'half') : null}
              </>,
            )}
            {effectiveSortMode === 'name' ? (
              <>
                <InsetDivider testID="roster-sort-divider-nameField" />
                {sortSection(
                  'nameField',
                  'Name field',
                  nameField === 'firstName' ? 'First name' : 'Last name',
                  <>
                    {sortChoice('First name', nameField === 'firstName', () => setNameField('firstName'), 'roster-sort-name-first', 'half')}
                    {sortChoice('Last name', nameField === 'lastName', () => setNameField('lastName'), 'roster-sort-name-last', 'half')}
                  </>,
                )}
                <InsetDivider testID="roster-sort-divider-order" />
                {sortSection(
                  'order',
                  'Order',
                  nameDirection === 'asc' ? 'A–Z' : 'Z–A',
                  <>
                    {sortChoice('A–Z', nameDirection === 'asc', () => setNameDirection('asc'), 'roster-sort-name-asc', 'half')}
                    {sortChoice('Z–A', nameDirection === 'desc', () => setNameDirection('desc'), 'roster-sort-name-desc', 'half')}
                  </>,
                )}
              </>
            ) : (
              <>
                <InsetDivider testID="roster-sort-divider-ratingGroup" />
                {sortSection(
                  'ratingGroup',
                  'Attribute group',
                  CATEGORY_LABELS[sortCategory],
                  <>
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
                  </>,
                )}
                <InsetDivider testID="roster-sort-divider-metric" />
                {sortSection(
                  'metric',
                  'Value to sort by',
                  selectedMetricLabel,
                  <>
                    {sortChoice('Group average', sortMetric === 'average', () => setSortMetric('average'), 'roster-sort-metric-average', 'third')}
                    {RATING_ATTRIBUTES[sortCategory].map(({ key, label }) => sortChoice(
                      label,
                      sortMetric === key,
                      () => setSortMetric(key),
                      `roster-sort-attribute-${key}`,
                      'third',
                    ))}
                  </>,
                )}
                <InsetDivider testID="roster-sort-divider-order" />
                {sortSection(
                  'order',
                  'Order',
                  ratingDirection === 'desc' ? 'High to low' : 'Low to high',
                  <>
                    {sortChoice('High to low', ratingDirection === 'desc', () => setRatingDirection('desc'), 'roster-sort-rating-desc', 'half')}
                    {sortChoice('Low to high', ratingDirection === 'asc', () => setRatingDirection('asc'), 'roster-sort-rating-asc', 'half')}
                  </>,
                )}
              </>
            )}
          </View>
        </ExpandedMenuContent>
      ) : null}

      {ready && activeTool === 'display' ? (
        <ExpandedMenuContent insetContent testID="roster-display-options">
          <RosterDisplayControls
            includeRatings={includeRatings}
            embedded
            showWideViewMode={wideWorkspace}
            openSections={openDisplaySections}
            onOpenSectionsChange={setOpenDisplaySections}
          />
        </ExpandedMenuContent>
      ) : null}
    </>
  );

  const renderWideRosterToolsPane = () => (
    <ProgressiveControlPane
      expanded={activeTool !== null}
      expansionProgress={pickerWidthProgress}
      expandedWidthOverride={expandedToolPaneWidth}
      style={styles.rosterToolsPane}
      testID="roster-tools-pane"
    >
      <ProgressiveMenuRail
        items={[
          {
            id: 'search',
            label: 'Search',
            icon: APP_ICON_REGISTRY.rosterPage.search,
            testID: 'roster-search-toggle',
            accessibilityLabel: `Search${search ? `, ${search} active` : ''}`,
          },
          {
            id: 'sort',
            label: 'Sort',
            icon: APP_ICON_REGISTRY.rosterPage.sort,
            testID: 'roster-sort-toggle',
            accessibilityLabel: `Sort, ${sortSummary}`,
          },
          {
            id: 'display',
            label: 'Display',
            icon: APP_ICON_REGISTRY.rosterPage.display,
            testID: 'roster-display-toggle',
          },
        ]}
        activeId={activeTool}
        selectedId={lastSelectedTool}
        onSelect={(id) => {
          if (!id) {
            setActiveTool(null);
            setOpenDisplaySections(new Set());
            return;
          }
          const nextTool = id as NonNullable<typeof activeTool>;
          setActiveTool(nextTool);
          setLastSelectedTool(nextTool);
          if (nextTool === 'sort') setOpenSortSections(new Set());
          if (nextTool !== 'display') setOpenDisplaySections(new Set());
        }}
        panel={activeTool ? renderActiveRosterTool() : null}
        testID="roster-sidebar-controls"
        panelTestID="roster-tools-pane-options"
      />
    </ProgressiveControlPane>
  );

  const rosterHeader = (
    <View style={styles.rosterListHeader}>
      <ScreenHeaderContextGroup>
        <ScreenHeader
          title="Roster"
          rightAction={
            <View style={styles.headerActions}>
              <ScreenHeaderActionButton
                label="Add player"
                disabled={!ready}
                onPress={openNewPlayer}
                testID="add-player"
              />
              <CalendarShortcut />
            </View>
          }
          context={<ScreenContextRow><TeamContextSwitcher /></ScreenContextRow>}
        />
      </ScreenHeaderContextGroup>

      {!wideWorkspace ? (
        <PortraitMenuRow
          items={[
            {
              id: 'search',
              label: 'Search',
              icon: APP_ICON_REGISTRY.rosterPage.search,
              testID: 'roster-search-toggle',
              accessibilityLabel: `Search${search ? `, ${search} active` : ''}`,
              titleGroupTestID: 'roster-search-toggle-title-group',
            },
            {
              id: 'sort',
              label: 'Sort',
              icon: APP_ICON_REGISTRY.rosterPage.sort,
              testID: 'roster-sort-toggle',
              accessibilityLabel: `Sort, ${sortSummary}`,
              titleGroupTestID: 'roster-sort-toggle-title-group',
            },
            {
              id: 'display',
              label: 'Display',
              icon: APP_ICON_REGISTRY.rosterPage.display,
              testID: 'roster-display-toggle',
              accessibilityLabel: 'Display',
              titleGroupTestID: 'roster-display-toggle-title-group',
            },
          ]}
          activeId={activeTool}
          onSelect={(id) => {
            setActiveTool(id as typeof activeTool);
            if (id !== 'display') setOpenDisplaySections(new Set());
            if (id === 'sort' || (!id && activeTool === 'sort')) setOpenSortSections(new Set());
          }}
          panel={activeTool ? renderActiveRosterTool() : null}
          testID="roster-controls"
        />
      ) : null}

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
    </View>
  );

  const rosterFooter = (
    <View style={[styles.csvFooter, styles.rosterListFooter, { borderTopColor: colors.border }]}>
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
  );

  const virtualizeRosterList = ready && filteredPlayers.length > 0 && !detailsLayout && !wideWorkspace;
  const virtualizeRosterGrid = ready && filteredPlayers.length > 0 && gridLayout;

  return (
    <KeyboardAvoidingView
      style={[
        styles.screen,
        {
          backgroundColor: colors.background,
          paddingTop: Platform.OS === 'web' ? 0 : topInset,
        },
      ]}
      behavior="padding"
      keyboardVerticalOffset={0}
    >
      {virtualizeRosterGrid ? (
        <View style={[styles.rosterGridScreen, { paddingTop: Platform.OS === 'web' ? topInset : 0 }]}>
          <View style={[styles.rosterGridScreenContent, { maxWidth: MAX_SCREEN_CONTENT_WIDTH }]}>
            {rosterHeader}
            <View style={[styles.rosterGridWorkspace, styles.rosterGridWorkspaceStretch]}>
              {renderWideRosterToolsPane()}
              <FlatList
                {...VIRTUALIZED_LIST_PROPS}
                style={styles.rosterGridList}
                contentContainerStyle={[styles.rosterGridListContent, { paddingBottom: bottomInset }]}
                data={filteredPlayers}
                key="roster-wide-grid"
                numColumns={2}
                columnWrapperStyle={styles.rosterGridRow}
                keyExtractor={(player) => player.id}
                renderItem={({ item }) => (
                  <View style={[styles.rosterListCell, styles.rosterListCellGrid]}>
                    {renderPlayerCard(item, false, false)}
                  </View>
                )}
                ListFooterComponent={rosterFooter}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                showsVerticalScrollIndicator={false}
                testID="roster-two-column-list"
              />
            </View>
          </View>
        </View>
      ) : virtualizeRosterList ? (
        <FlatList
          {...VIRTUALIZED_LIST_PROPS}
          style={styles.rosterListScreen}
          data={filteredPlayers}
          key={responsiveGrid ? 'roster-grid' : 'roster-list'}
          numColumns={responsiveGrid ? 2 : 1}
          columnWrapperStyle={responsiveGrid ? styles.rosterGridRow : undefined}
          keyExtractor={(player) => player.id}
          renderItem={({ item }) => (
            <View style={[styles.rosterListCell, responsiveGrid && styles.rosterListCellGrid]}>
              {renderPlayerCard(item, false, false)}
            </View>
          )}
          ListHeaderComponent={rosterHeader}
          ListFooterComponent={rosterFooter}
          contentContainerStyle={[
            styles.content,
            styles.rosterVirtualContent,
            { maxWidth: MAX_SCREEN_CONTENT_WIDTH },
            { paddingTop: Platform.OS === 'web' ? topInset : 0, paddingBottom: bottomInset },
          ]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          testID={responsiveGrid ? 'roster-two-column-list' : 'roster-list'}
        />
      ) : (
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { maxWidth: MAX_SCREEN_CONTENT_WIDTH },
          { paddingTop: Platform.OS === 'web' ? topInset : 0, paddingBottom: bottomInset },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeaderContextGroup>
          <ScreenHeader
            title="Roster"
            rightAction={
              <View style={styles.headerActions}>
                <ScreenHeaderActionButton
                  label="Add player"
                  disabled={!ready}
                  onPress={openNewPlayer}
                  testID="add-player"
                />
                <CalendarShortcut />
              </View>
            }
            context={<ScreenContextRow><TeamContextSwitcher /></ScreenContextRow>}
          />
        </ScreenHeaderContextGroup>

        {!wideWorkspace ? (
          <PortraitMenuRow
            items={[
              {
                id: 'search',
                label: 'Search',
                icon: APP_ICON_REGISTRY.rosterPage.search,
                testID: 'roster-search-toggle',
                accessibilityLabel: `Search${search ? `, ${search} active` : ''}`,
                titleGroupTestID: 'roster-search-toggle-title-group',
              },
              {
                id: 'sort',
                label: 'Sort',
                icon: APP_ICON_REGISTRY.rosterPage.sort,
                testID: 'roster-sort-toggle',
                accessibilityLabel: `Sort, ${sortSummary}`,
                titleGroupTestID: 'roster-sort-toggle-title-group',
              },
              {
                id: 'display',
                label: 'Display',
                icon: APP_ICON_REGISTRY.rosterPage.display,
                testID: 'roster-display-toggle',
                titleGroupTestID: 'roster-display-toggle-title-group',
              },
            ]}
            activeId={activeTool}
            onSelect={(id) => {
              setActiveTool(id as typeof activeTool);
              if (id === 'sort' || (!id && activeTool === 'sort')) setOpenSortSections(new Set());
            }}
            panel={activeTool ? renderActiveRosterTool() : null}
            testID="roster-controls"
          />
        ) : null}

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
          <>
            {detailsLayout && selectedPlayer ? (
              <View
                style={[
                  styles.rosterWorkspace,
                  activeTool ? styles.rosterWorkspaceToolExpanded : null,
                ]}
                testID="roster-details-layout"
              >
                {renderWideRosterToolsPane()}
                <Animated.View
                  style={[
                    styles.playerPickerPanel,
                    pickerWidthStyle,
                    { backgroundColor: colors.card, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.playerPickerHeading}>
                    <Text style={[styles.playerPickerTitle, { color: colors.foreground }]}>Players</Text>
                    <Text style={[styles.playerPickerCount, { color: colors.mutedForeground }]}>
                      {filteredPlayers.length}
                    </Text>
                  </View>
                  <View
                    style={styles.playerPickerList}
                    testID="roster-player-picker-list"
                  >
                    {filteredPlayers.map((player) => renderPlayerCard(player, true, false))}
                  </View>
                </Animated.View>
                <Animated.View
                  style={[
                    styles.detailsPaneViewport,
                    Platform.OS === 'web' ? styles.detailsPaneSticky : null,
                    detailsWidthStyle,
                  ]}
                  onLayout={(event) => {
                    const width = event.nativeEvent.layout.width;
                    detailsPaneWidth.value = width;
                    setDetailsPaneMeasuredWidth(width);
                  }}
                  testID="roster-details-pane-viewport"
                >
                  {incomingDetailsPlayer ? (
                    <View
                      key={`transition-${incomingDetailsPlayer.id}`}
                      pointerEvents="none"
                      style={styles.detailsPaneTransitionRow}
                      testID="roster-details-transition"
                    >
                      <Animated.View
                        style={[styles.detailsPaneIncomingClip, incomingDetailsRevealStyle]}
                        testID="roster-details-incoming"
                      >
                        <View style={[styles.detailsPaneIncomingCard, { width: detailsPaneMeasuredWidth || 280 }]}>
                          {renderDetailsCard(incomingDetailsPlayer)}
                        </View>
                      </Animated.View>
                      <View
                        style={[styles.detailsPaneOutgoingCard, { width: detailsPaneMeasuredWidth || 280 }]}
                        testID="roster-details-outgoing"
                      >
                        {renderDetailsCard(displayedDetailsPlayer ?? selectedPlayer!)}
                      </View>
                    </View>
                  ) : (
                    <View
                      key={`settled-${displayedDetailsPlayer?.id ?? selectedPlayer.id}`}
                      style={styles.detailsPaneContent}
                      testID="roster-details-outgoing"
                    >
                      {renderDetailsCard(displayedDetailsPlayer ?? selectedPlayer)}
                    </View>
                  )}
                </Animated.View>
              </View>
            ) : (
              <View style={[styles.playerList, responsiveGrid && styles.playerListWide]} testID={responsiveGrid ? 'roster-two-column-list' : undefined}>
                {filteredPlayers.map((player) => renderPlayerCard(player, false, responsiveGrid))}
              </View>
            )}
          </>
        ) : players.length === 0 ? (
          <EmptyStateCard
            icon="users"
            title="Start with your players"
            message={
              includeRatings
                ? 'Add names, positions, and ratings to build a roster you can use for every lineup.'
                : 'Add names and positions to build a roster you can use for every lineup.'
            }
            actionLabel="Add your first player"
            onAction={openNewPlayer}
            actionTestID="empty-roster-add"
            testID="empty-roster"
          />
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

        {rosterFooter}
      </ScrollView>
      )}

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
  wide = false,
  selectable = false,
  selected = false,
  onPress,
  onTransfer,
  onShowStats,
}: {
  player: Player;
  display: RosterDisplay;
  includeRatings?: boolean;
  compact?: boolean;
  wide?: boolean;
  selectable?: boolean;
  selected?: boolean;
  onPress: () => void;
  onTransfer: () => void;
  onShowStats?: () => void;
}) {
  const colors = useColors();
  const darkMode = colors.isDarkMode;
  const compactCardStyle = useCompactCardStyle();
  const interfaceScale = getInterfaceScaleFactor(useSquadInterfaceScale());
  const [expanded, setExpanded] = useState(false);
  const overall = getOverallRating(player);
  const categoryRatings = getCategoryRatings(player.ratings);
  const visibleGroups = ROSTER_RATING_GROUPS.filter((group) => display.attributeGroups[group]);
  const compactSelectedRow = selectable && selected;
  const showRatingRow = includeRatings && display.groupRatings && visibleGroups.length > 0 && !compactSelectedRow;
  const identityDisplay = compactSelectedRow && display.mainLabel === 'overall'
    ? { ...display, mainLabel: 'number' as const }
    : !includeRatings && display.mainLabel === 'overall'
    ? { ...display, mainLabel: 'number' as const }
    : display;
  const showOverallAtRight = includeRatings && display.overall && display.mainLabel !== 'overall' && !compactSelectedRow;
  const showNumberAtRight = includeRatings && display.mainLabel === 'overall' && display.number && !!player.jerseyNumber && !compactSelectedRow;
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
  const overallRatingFrameStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.overallRatingFrame) ?? {}, interfaceScale);
  const overallRatingBadgeStyle = scaleUiLayoutMetrics(StyleSheet.flatten(styles.overallRatingBadge) ?? {}, interfaceScale);

  return (
    <View
      style={[
        compactCardStyle(styles.playerCard),
        wide && styles.playerCardWide,
        compact ? { paddingHorizontal: 11 * interfaceScale } : null,
        contentCardPalette(colors),
        selected ? {
          borderColor: colors.primary,
          backgroundColor: colors.secondary,
        } : null,
      ]}
      testID={`player-card-container-${player.id}`}
    >
      <View style={styles.playerTopRow}>
        <View
          style={styles.playerSummaryFrame}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={selectable
              ? `${selected ? 'Selected' : 'Show details for'} ${getDisplayName(player)}`
              : `Edit ${getDisplayName(player)}`}
            accessibilityState={selectable ? { selected } : undefined}
            onPress={onPress}
            style={({ pressed }) => [styles.playerSummary, { opacity: pressed ? 0.78 : 1 }]}
            testID={`player-card-${player.id}`}
          >
            <RosterPlayerIdentity player={player} display={identityDisplay} />
            {showOverallAtRight ? (
              <View style={styles.playerRight}>
                {overall !== null && display.attributeColorMode === 'gradient' ? (
                  <View
                    style={[overallRatingFrameStyle, { backgroundColor: colors.card }]}
                    testID={`roster-overall-rating-frame-${player.id}`}
                  >
                    <View
                      style={[
                        overallRatingBadgeStyle,
                        {
                      backgroundColor: darkMode ? getRosterDarkRatingColor(overall) : getRatingColor(overall),
                        },
                      ]}
                      testID={`roster-overall-rating-${player.id}`}
                    >
                      <Text style={[styles.overallValue, styles.gradientOverallValue, { color: ratingScale.text }]}>{overall}</Text>
                    </View>
                  </View>
                ) : (
                  <Text
                    style={[styles.overallValue, { color: darkMode ? colors.foreground : colors.primary }]}
                    testID={`roster-overall-rating-${player.id}`}
                  >
                    {overall ?? '—'}
                  </Text>
                )}
              </View>
            ) : null}
            {showNumberAtRight ? (
              <View style={styles.playerRight}>
                <Text style={[styles.overallValue, styles.numberAtRight, { color: colors.primary }]}>#{player.jerseyNumber}</Text>
                <Text style={[styles.overallLabel, { color: colors.mutedForeground }]}>NO.</Text>
              </View>
            ) : null}
          </Pressable>
        </View>
        {onShowStats && !selectable ? (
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
        {!selectable && !showRatingRow ? (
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
        <View style={ratingSummaryRowStyle} testID={`roster-rating-summary-${player.id}`}>
          <View style={ratingBadgesStyle}>
          {visibleGroups.map((category) => {
            const value = categoryRatings[category];
            const ratingBackground = value === null
              ? colors.muted
              : display.attributeColorMode === 'theme'
                ? darkMode ? colors.primarySoft : colors.primary
                : darkMode ? getRosterDarkRatingColor(value) : getRatingBadgeColor(value);
            const ratingTextColor = value === null
              ? colors.mutedForeground
              : display.attributeColorMode === 'theme'
                ? darkMode ? colors.foreground : colors.primaryForeground
                : darkMode ? ratingScale.text : ratingScale.badgeText;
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
                ]} testID={`roster-rating-summary-value-${player.id}-${category}`}>
                  <Text style={[
                    styles.compactRatingValue,
                    { color: ratingTextColor },
                  ]} testID={`roster-rating-summary-label-${player.id}-${category}`}>
                    {value ?? '—'}
                  </Text>
                </View>
              </View>
            );
          })}
          </View>
          {!selectable ? (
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
      ) : null}

      {display.positions && !compactSelectedRow ? (
        <Text numberOfLines={1} style={[styles.positionSummary, { color: colors.mutedForeground }]}>
          Positions · {player.preferredPositions.join(', ') || 'Not set'}
        </Text>
      ) : null}

      {expanded && !selectable ? (
        <RosterPlayerDetails
          player={player}
          display={display}
          includeRatings={includeRatings}
          compact
          onEdit={onPress}
          onTransfer={onTransfer}
          onShowStats={compact ? undefined : onShowStats}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  rosterListScreen: { flex: 1 },
  rosterGridScreen: { flex: 1 },
  rosterGridScreenContent: { flex: 1, width: '100%', alignSelf: 'center', paddingHorizontal: 16 },
  rosterGridWorkspaceStretch: { flex: 1, minHeight: 0 },
  rosterGridListContent: { width: '100%' },
  rosterVirtualContent: { gap: 0 },
  rosterListHeader: { gap: SCREEN_STACK_GAP, marginBottom: SCREEN_STACK_GAP },
  rosterListFooter: { marginTop: SCREEN_STACK_GAP },
  rosterListCell: { marginBottom: 7 },
  rosterListCellGrid: { flex: 1, minWidth: 0 },
  rosterGridRow: { gap: 8 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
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
  sortControls: { width: '100%', paddingVertical: 10, gap: 6 },
  sortGroup: { gap: 6 },
  sortChoices: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  sortChoice: { minHeight: 38, justifyContent: 'center', paddingHorizontal: 11, paddingVertical: 5, borderWidth: 1, borderRadius: 9 },
  sortChoiceHalf: { flex: 1 },
  sortChoiceThird: { flexBasis: '31%' },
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
  rosterToolsPane: { minWidth: 0, maxWidth: 420, flexShrink: 0 },
  rosterWorkspace: { position: 'relative', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 12 },
  rosterWorkspaceToolExpanded: { columnGap: 12, rowGap: 12 },
  rosterGridWorkspace: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  detailsPaneViewport: { minWidth: 280, alignSelf: 'flex-start', overflow: 'hidden', borderRadius: 16, position: 'relative' },
  detailsPaneSticky: { position: 'sticky' as 'relative', top: 16 },
  detailsPaneContent: { width: '100%' },
  detailsPaneTransitionRow: { width: '100%', flexDirection: 'row', overflow: 'hidden', alignItems: 'stretch' },
  detailsPaneIncomingClip: { width: 0, flexShrink: 0, overflow: 'hidden', position: 'relative' },
  detailsPaneOutgoingCard: { flexShrink: 0 },
  detailsPaneIncomingCard: { position: 'absolute', top: 0, left: 0, bottom: 0 },
  rosterGridList: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  playerPickerPanel: { width: '42%', minWidth: 0, gap: 8, borderWidth: 1, borderRadius: 14, padding: 10 },
  playerPickerHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  playerPickerTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  playerPickerCount: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  playerPickerList: { gap: 6 },
  playerList: { gap: 7 },
  playerListWide: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start' },
  playerCard: {
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 9,
    paddingVertical: 5,
    gap: 4,
  },
  playerCardWide: { width: '48.8%' },
  playerTopRow: { flexDirection: 'row', alignItems: 'center' },
  playerSummaryFrame: { flex: 1, minWidth: 0, alignSelf: 'stretch' },
  playerSummary: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8 },
  statsButton: { width: 30, height: 34, alignItems: 'center', justifyContent: 'center' },
  playerRight: { alignItems: 'center', minWidth: 46 },
  overallRatingFrame: { width: 46, height: 34, padding: 2, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  overallRatingBadge: { width: 42, height: 30, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  overallValue: { fontSize: 20, lineHeight: 23, fontWeight: '800' },
  gradientOverallValue: { fontSize: 18, lineHeight: 22 },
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