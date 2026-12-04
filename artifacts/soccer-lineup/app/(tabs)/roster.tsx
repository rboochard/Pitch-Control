import { Feather } from '@expo/vector-icons';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  AccessibilityInfo,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  runOnJS,
  useAnimatedRef,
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
import { TopMenuButton, TopMenuRow } from '@/components/TopMenuRow';
import { ProgressiveControlPane } from '@/components/ProgressiveControlPane';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { PlayerTransferModal } from '@/components/PlayerTransferModal';
import { RosterDisplayControls } from '@/components/RosterDisplayControls';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { InsetDivider } from '@/components/InsetDivider';
import { submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { useColors } from '@/hooks/useColors';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { getInterfaceScaleFactor, scaleUiLayoutMetrics } from '@/constants/uiPreferences';
import { useSquad, useSquadButtonSpacing, useSquadInterfaceScale } from '@/store/SquadContext';
import { getRatingColor, getRatingBadgeColor, ratingScale } from '@/constants/ratingScale';
import { ROSTER_RATING_GROUPS, rosterPlayerName, type RosterDisplay } from '@/data/rosterDisplay';
import { getPlayerStatsSeasonId } from '@/data/playerStats';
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

type WindowRect = { x: number; y: number; width: number; height: number };
type MeasurableNode = {
  measureInWindow: (callback: (x: number, y: number, width: number, height: number) => void) => void;
  getBoundingClientRect?: () => { left: number; top: number; width: number; height: number };
};

function measureWindowRect(node: MeasurableNode): Promise<WindowRect> {
  if (Platform.OS === 'web' && node.getBoundingClientRect) {
    const rect = node.getBoundingClientRect();
    return Promise.resolve({ x: rect.left, y: rect.top, width: rect.width, height: rect.height });
  }
  return new Promise((resolve) => {
    node.measureInWindow((x, y, width, height) => resolve({ x, y, width, height }));
  });
}

export default function RosterScreen() {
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
  } = useSquad();
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const [search, setSearch] = useState('');
  const [activeTool, setActiveTool] = useState<'search' | 'sort' | 'display' | null>(null);
  const [lastSelectedTool, setLastSelectedTool] = useState<'search' | 'sort' | 'display' | null>(null);
  const [openSortSections, setOpenSortSections] = useState<
    Set<'mode' | 'nameField' | 'ratingGroup' | 'metric' | 'order'>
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
  const [reduceMotion, setReduceMotion] = useState(false);
  const selectionTranslateX = useSharedValue(0);
  const selectionTranslateY = useSharedValue(0);
  const selectionScaleX = useSharedValue(1);
  const selectionScaleY = useSharedValue(1);
  const selectionOpacity = useSharedValue(1);
  const pickerWidthProgress = useSharedValue(0);
  const displayedDetailsPlayerRef = useRef<Player | null>(null);
  const pendingDetailsAnimationRef = useRef(false);
  const playerSelectionButtonRefs = useRef(new Map<string, MeasurableNode>());
  const detailsCardRef = useAnimatedRef<View>();
  const selectionRequestIdRef = useRef(0);
  const pendingSelectionGeometryRef = useRef<{ source: WindowRect; detail: WindowRect } | null>(null);
  const availableWorkspaceWidth = Math.max(0, Math.min(viewportWidth, MAX_SCREEN_CONTENT_WIDTH) - 32);
  const expandedToolPaneWidth = Math.min(
    420,
    Math.max(320, Math.max(0, viewportWidth - 32) * 0.36),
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
  const showIncomingDetails = useCallback((player: Player) => {
    displayedDetailsPlayerRef.current = player;
    pendingDetailsAnimationRef.current = true;
    setDisplayedDetailsPlayer(player);
  }, []);
  useEffect(() => {
    if (!selectedPlayer) {
      cancelAnimation(selectionTranslateX);
      cancelAnimation(selectionTranslateY);
      cancelAnimation(selectionScaleX);
      cancelAnimation(selectionScaleY);
      cancelAnimation(selectionOpacity);
      displayedDetailsPlayerRef.current = null;
      pendingDetailsAnimationRef.current = false;
      setDisplayedDetailsPlayer(null);
      selectionTranslateX.value = 0;
      selectionTranslateY.value = 0;
      selectionScaleX.value = 1;
      selectionScaleY.value = 1;
      selectionOpacity.value = 1;
      return;
    }

    const currentPlayer = displayedDetailsPlayerRef.current;
    if (!currentPlayer || currentPlayer.id === selectedPlayer.id || reduceMotion) {
      cancelAnimation(selectionTranslateX);
      cancelAnimation(selectionTranslateY);
      cancelAnimation(selectionScaleX);
      cancelAnimation(selectionScaleY);
      cancelAnimation(selectionOpacity);
      displayedDetailsPlayerRef.current = selectedPlayer;
      pendingDetailsAnimationRef.current = false;
      setDisplayedDetailsPlayer(selectedPlayer);
      selectionTranslateX.value = 0;
      selectionTranslateY.value = 0;
      selectionScaleX.value = 1;
      selectionScaleY.value = 1;
      selectionOpacity.value = 1;
      return;
    }

    const geometry = pendingSelectionGeometryRef.current;
    pendingSelectionGeometryRef.current = null;
    cancelAnimation(selectionTranslateX);
    cancelAnimation(selectionTranslateY);
    cancelAnimation(selectionScaleX);
    cancelAnimation(selectionScaleY);
    cancelAnimation(selectionOpacity);
    const detailRect = geometry?.detail;
    const sourceRect = geometry?.source;
    const canMorphFromRow = !!detailRect && !!sourceRect &&
      detailRect.width > 0 && detailRect.height > 0 &&
      sourceRect.width > 0 && sourceRect.height > 0;
    const startScaleX = canMorphFromRow ? sourceRect.width / detailRect.width : 0.06;
    const startScaleY = canMorphFromRow ? sourceRect.height / detailRect.height : 0.08;
    const startTranslateX = canMorphFromRow ? sourceRect.x - detailRect.x : 36;
    const startTranslateY = canMorphFromRow
      ? sourceRect.y + sourceRect.height / 2 - (detailRect.y + detailRect.height / 2)
      : 0;
    selectionScaleY.value = withTiming(startScaleY, {
      duration: 250,
      easing: Easing.in(Easing.cubic),
    }, (finished) => {
      if (!finished) return;
      selectionScaleX.value = withTiming(startScaleX, {
        duration: 240,
        easing: Easing.inOut(Easing.cubic),
      });
      selectionTranslateX.value = withTiming(startTranslateX, {
        duration: 240,
        easing: Easing.inOut(Easing.cubic),
      }, (horizontalFinished) => {
        if (horizontalFinished) runOnJS(showIncomingDetails)(selectedPlayer);
      });
      selectionOpacity.value = withTiming(canMorphFromRow ? 0.55 : 0.45, {
        duration: 220,
        easing: Easing.in(Easing.cubic),
      });
    });
    selectionTranslateY.value = withTiming(startTranslateY, {
      duration: 250,
      easing: Easing.inOut(Easing.cubic),
    });
    return () => {
      cancelAnimation(selectionTranslateX);
      cancelAnimation(selectionTranslateY);
      cancelAnimation(selectionScaleX);
      cancelAnimation(selectionScaleY);
      cancelAnimation(selectionOpacity);
    };
  }, [selectedPlayer, reduceMotion, selectionOpacity, selectionScaleX, selectionScaleY, selectionTranslateX, selectionTranslateY, showIncomingDetails]);
  useEffect(() => {
    if (!pendingDetailsAnimationRef.current || !displayedDetailsPlayer) return;
    pendingDetailsAnimationRef.current = false;
    selectionScaleX.value = withTiming(1, {
      duration: 240,
      easing: Easing.inOut(Easing.cubic),
    }, (horizontalFinished) => {
      if (!horizontalFinished) return;
      selectionTranslateY.value = withTiming(0, {
        duration: 300,
        easing: Easing.out(Easing.cubic),
      });
      selectionScaleY.value = withTiming(1, {
        duration: 300,
        easing: Easing.out(Easing.cubic),
      });
      selectionOpacity.value = withTiming(1, {
        duration: 260,
        easing: Easing.out(Easing.cubic),
      });
    });
    selectionTranslateX.value = withTiming(0, {
      duration: 240,
      easing: Easing.inOut(Easing.cubic),
    });
  }, [displayedDetailsPlayer, selectionOpacity, selectionScaleX, selectionScaleY, selectionTranslateX, selectionTranslateY]);
  const detailsPlayer = displayedDetailsPlayer ?? selectedPlayer;
  const detailsPlayerSeasonId = detailsPlayer
    ? getPlayerStatsSeasonId(detailsPlayer, activeTeamId, savedTeams, seasons)
    : null;
  const detailsTransitionStyle = useAnimatedStyle(() => ({
    transformOrigin: 'left center',
    opacity: selectionOpacity.value,
    transform: [{
      translateX: selectionTranslateX.value,
    }, {
      translateY: selectionTranslateY.value,
    }, {
      scaleX: selectionScaleX.value,
    }, {
      scaleY: selectionScaleY.value,
    }],
  }));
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
    pickerWidthProgress.value = withTiming(activeTool ? 1 : 0, { duration: 250 });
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
  const setPlayerSelectionButtonRef = useCallback((playerId: string, node: MeasurableNode | null) => {
    if (node) playerSelectionButtonRefs.current.set(playerId, node);
    else playerSelectionButtonRefs.current.delete(playerId);
  }, []);
  const selectPlayerForDetails = useCallback(async (playerId: string) => {
    const requestId = ++selectionRequestIdRef.current;
    pendingSelectionGeometryRef.current = null;
    if (!detailsLayout || reduceMotion || displayedDetailsPlayerRef.current?.id === playerId) {
      setSelectedPlayerId(playerId);
      return;
    }
    const sourceNode = playerSelectionButtonRefs.current.get(playerId);
    const detailNode = detailsCardRef.current;
    if (sourceNode && detailNode) {
      const [source, detail] = await Promise.all([
        measureWindowRect(sourceNode),
        measureWindowRect(detailNode),
      ]);
      if (requestId !== selectionRequestIdRef.current) return;
      if (source.width > 0 && source.height > 0 && detail.width > 0 && detail.height > 0) {
        pendingSelectionGeometryRef.current = { source, detail };
      }
    }
    if (requestId === selectionRequestIdRef.current) setSelectedPlayerId(playerId);
  }, [detailsLayout, reduceMotion]);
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
        onSelectionButtonRef={setPlayerSelectionButtonRef}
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

  const renderRosterToolButtons = () => (
    <TopMenuRow testID="roster-controls">
      {([
        { id: 'search', label: 'Search', icon: APP_ICON_REGISTRY.rosterPage.search },
        { id: 'sort', label: 'Sort', icon: APP_ICON_REGISTRY.rosterPage.sort },
        { id: 'display', label: 'Display', icon: APP_ICON_REGISTRY.rosterPage.display },
      ] as const).map((tool) => {
        const expanded = activeTool === tool.id;
        const palette = submenuTogglePalette(colors, expanded);
        const summary = tool.id === 'sort'
          ? `, ${sortSummary}`
          : tool.id === 'search' && search
            ? `, ${search} active`
            : '';
        return (
          <TopMenuButton
            key={tool.id}
            label={tool.label}
            icon={tool.icon}
            expanded={expanded}
            palette={palette}
            accessibilityLabel={`${tool.label}${summary}`}
            titleGroupTestID={`roster-${tool.id}-toggle-title-group`}
            onPress={() => {
              setActiveTool((current) => current === tool.id ? null : tool.id);
              if (tool.id === 'sort') setOpenSortSections(new Set());
            }}
            testID={`roster-${tool.id}-toggle`}
          />
        );
      })}
    </TopMenuRow>
  );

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
          />
        </ExpandedMenuContent>
      ) : null}
    </>
  );

  const renderWideRosterToolsPane = () => (
    <ProgressiveControlPane
      expanded={activeTool !== null}
        expansionProgress={pickerWidthProgress}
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
            return;
          }
          const nextTool = id as NonNullable<typeof activeTool>;
          setActiveTool(nextTool);
          setLastSelectedTool(nextTool);
          if (nextTool === 'sort') setOpenSortSections(new Set());
        }}
        panel={activeTool ? renderActiveRosterTool() : null}
        testID="roster-sidebar-controls"
        panelTestID="roster-tools-pane-options"
      />
    </ProgressiveControlPane>
  );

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
          />
          <ScreenContextRow>
            <TeamContextSwitcher />
          </ScreenContextRow>
        </ScreenHeaderContextGroup>

        {!wideWorkspace ? renderRosterToolButtons() : null}
        {!wideWorkspace ? renderActiveRosterTool() : null}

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
                <RosterPlayerDetails
                  player={detailsPlayer ?? selectedPlayer}
                  display={rosterDisplay}
                  includeRatings={includeRatings}
                  wide
                  reflowStyle={detailsWidthStyle}
                  transitionStyle={detailsTransitionStyle}
                  cardRef={detailsCardRef}
                  onEdit={() => {
                    if (!detailsPlayer) return;
                    setEditingPlayer(detailsPlayer);
                    setEditorOpen(true);
                  }}
                  onTransfer={() => {
                    if (detailsPlayer) setTransferringPlayer(detailsPlayer);
                  }}
                  onShowStats={detailsPlayerSeasonId
                    ? () => {
                        router.push({
                          pathname: '/team/stats',
                          params: {
                            seasonId: detailsPlayerSeasonId,
                            identityId: detailsPlayer?.identityId || detailsPlayer?.id,
                            scope: 'player',
                            subview: 'total',
                            rosterId: activeTeamId,
                          },
                        });
                      }
                    : undefined}
                />
              </View>
            ) : wideWorkspace ? (
              <View style={styles.rosterGridWorkspace}>
                {renderWideRosterToolsPane()}
                <View style={[styles.playerList, styles.playerListWide, styles.rosterGridList]} testID="roster-two-column-list">
                  {filteredPlayers.map((player) => renderPlayerCard(player, false, true))}
                </View>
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
  wide = false,
  selectable = false,
  selected = false,
  onPress,
  onSelectionButtonRef,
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
  onSelectionButtonRef?: (playerId: string, node: MeasurableNode | null) => void;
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
        selected ? styles.playerCardSelected : null,
        selected ? {
          borderColor: colors.primary,
          borderLeftColor: colors.primary,
          backgroundColor: colors.primarySoft,
        } : null,
      ]}
      testID={`player-card-container-${player.id}`}
    >
      <View style={styles.playerTopRow}>
        <View
          ref={selectable
            ? (node) => onSelectionButtonRef?.(player.id, node as unknown as MeasurableNode | null)
            : undefined}
          collapsable={false}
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
                          backgroundColor: getRatingColor(overall),
                        },
                      ]}
                      testID={`roster-overall-rating-${player.id}`}
                    >
                      <Text style={[styles.overallValue, styles.gradientOverallValue, { color: ratingScale.text }]}>{overall}</Text>
                    </View>
                  </View>
                ) : (
                  <Text
                    style={[styles.overallValue, { color: colors.primary }]}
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
  rosterGridList: { flex: 1, minWidth: 0 },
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
  playerCardSelected: { borderWidth: 1.5, borderLeftWidth: 4 },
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