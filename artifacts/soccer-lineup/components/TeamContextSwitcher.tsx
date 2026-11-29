import React, { useState } from 'react';
import { Alert, Modal, Platform, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Feather } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { formatSeasonRosterPath } from '@/data/organizations';
import { formationDisplayName } from '@/data/squad';
import { useColors } from '@/hooks/useColors';
import { selectableCardPalette } from '@/components/submenuChoicePalette';
import { TOP_MENU_CONTROL_MIN_HEIGHT, TOP_MENU_CONTROL_RADIUS } from '@/components/TopMenuRow';
import { adjustButtonPadding, BUTTON_SPACING_OPTIONS } from '@/constants/uiPreferences';
import { useSquad, useSquadButtonSpacing } from '@/store/SquadContext';
import { MOTION_DURATION, MOTION_EASING } from '@/components/motion';

type PickerStep = 'club' | 'team' | 'season' | 'context';
export type PageContextSegment = {
  id: string;
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  expanded?: boolean;
  disabled?: boolean;
  testID?: string;
  picker?: {
    stepLabel: string;
    title: string;
    summary?: string;
    hint: string;
    valueLabel?: string;
    onClose?: () => void;
    renderContent: (onComplete: () => void) => React.ReactNode;
  };
};

export function TeamContextSwitcher({
  showStatsShortcut = true,
  teamOnly = false,
  contextSegments = [],
  openContextPickerRequest = 0,
}: {
  showStatsShortcut?: boolean;
  teamOnly?: boolean;
  contextSegments?: PageContextSegment[];
  openContextPickerRequest?: number;
}) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const router = useRouter();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isLandscape = windowWidth > windowHeight;
  const buttonSpacing = useSquadButtonSpacing();
  const spacingOption = BUTTON_SPACING_OPTIONS.find((option) => option.id === buttonSpacing);
  const statsShortcutSize = adjustButtonPadding(
    { height: TOP_MENU_CONTROL_MIN_HEIGHT },
    spacingOption?.extraVertical ?? 0,
    spacingOption?.extraHorizontal ?? 0,
  ).height ?? TOP_MENU_CONTROL_MIN_HEIGHT;
  const {
    players,
    savedTeams,
    activeTeamId,
    clubs,
    teams,
    seasons,
    loadTeam,
  } = useSquad();
  const [visible, setVisible] = useState(false);
  const [pickerStep, setPickerStep] = useState<PickerStep>('club');
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedRosterId, setSelectedRosterId] = useState<string | null>(null);
  const pickerStepProgress = useSharedValue(1);
  const pickerStepMotionStyle = useAnimatedStyle(() => ({
    opacity: pickerStepProgress.value,
    transform: [{ translateY: (1 - pickerStepProgress.value) * 5 }],
  }));
  React.useEffect(() => {
    if (!visible) return;
    pickerStepProgress.value = reduceMotion ? 1 : 0.84;
    pickerStepProgress.value = withTiming(1, {
      duration: reduceMotion ? 0 : MOTION_DURATION.pickerStep,
      easing: MOTION_EASING.enter,
    });
  }, [pickerStepProgress, pickerStep, reduceMotion, visible]);
  const contextPickerSegment = contextSegments.find((segment) => !!segment.picker);
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeClub = clubs.find((club) => club.id === activeRoster?.clubId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const activeSeason = seasons.find((season) => season.id === activeRoster?.seasonId);
  const teamOptions = teams.flatMap((team) => {
    const teamRosters = savedTeams
      .filter((roster) => roster.teamId === team.id)
      .sort((first, second) => {
        const firstDate = seasons.find((season) => season.id === first.seasonId)?.startDate ?? '';
        const secondDate = seasons.find((season) => season.id === second.seasonId)?.startDate ?? '';
        return secondDate.localeCompare(firstDate);
      });
    const latestRoster = teamRosters[0];
    if (!latestRoster) return [];
    const club = clubs.find((item) => item.id === team.clubId);
    return [{
      teamId: team.id,
      clubId: team.clubId,
      name: team.name,
      abbreviation: team.abbreviation,
      title: [club?.name, team.name].filter(Boolean).join(' · '),
      latestRoster,
      seasonCount: teamRosters.length,
    }];
  });
  const activeTeamOption = teamOptions.find((option) => option.teamId === activeRoster?.teamId);
  const title = teamOnly
    ? activeTeamOption?.title ?? (teamOptions.length ? 'Choose a team' : 'Set up a team and season')
    : activeRoster
      ? formatSeasonRosterPath(activeRoster, clubs, teams, seasons)
      : savedTeams.length
        ? 'Choose a season roster'
        : 'Set up a team and season';
  const selectedClub = clubs.find((club) => club.id === selectedClubId);
  const selectedTeam = teamOptions.find((option) => option.teamId === selectedTeamId);
  const selectedRoster = savedTeams.find((roster) => roster.id === selectedRosterId) ??
    (activeRoster?.teamId === selectedTeamId ? activeRoster : undefined);
  const selectableClubIds = new Set(teamOptions.map((option) => option.clubId));
  const clubOptions = clubs
    .filter((club) => selectableClubIds.has(club.id))
    .sort((first, second) => first.name.localeCompare(second.name));
  const unlistedClubIds = [...selectableClubIds].filter((id) => !clubs.some((club) => club.id === id));
  const teamsForClub = teamOptions
    .filter((option) => option.clubId === selectedClubId)
    .sort((first, second) => first.name.localeCompare(second.name));
  const seasonRosters = selectedTeamId
    ? savedTeams
        .filter((roster) => roster.teamId === selectedTeamId)
        .sort((first, second) => {
          const firstDate = seasons.find((season) => season.id === first.seasonId)?.startDate ?? '';
          const secondDate = seasons.find((season) => season.id === second.seasonId)?.startDate ?? '';
          return secondDate.localeCompare(firstDate);
        })
    : [];
  const pickerSteps = [
    'Club',
    'Team',
    ...(!teamOnly ? ['Season'] : []),
    ...(contextPickerSegment?.picker ? [contextPickerSegment.picker.stepLabel] : []),
  ];
  const pickerBreadcrumbs = [
    {
      id: 'club' as const,
      label: selectedClub?.abbreviation?.trim() || selectedClub?.name || 'Club',
      fullLabel: selectedClub?.name || selectedClub?.abbreviation?.trim() || 'Club',
    },
    {
      id: 'team' as const,
      label: selectedTeam?.abbreviation?.trim() || selectedTeam?.name || 'Team',
      fullLabel: selectedTeam?.name || selectedTeam?.abbreviation?.trim() || 'Team',
    },
    ...(!teamOnly
      ? [{
          id: 'season' as const,
          label: seasons.find((season) => season.id === selectedRoster?.seasonId)?.name ?? 'Season',
          fullLabel: seasons.find((season) => season.id === selectedRoster?.seasonId)?.name ?? 'Season',
        }]
      : []),
    ...(contextPickerSegment?.picker
      ? [{
          id: 'context' as const,
          label: contextPickerSegment.picker.valueLabel ||
            contextPickerSegment.label ||
            contextPickerSegment.picker.stepLabel,
          fullLabel: contextPickerSegment.label || contextPickerSegment.picker.stepLabel,
        }]
      : []),
  ];
  const pickerValueMaxWidth = Math.max(
    42,
    Math.min(112, (Math.min(windowWidth, 480) - 184) / Math.max(1, pickerBreadcrumbs.length - 1)),
  );
  const pickerContextMaxWidth = Math.max(72, Math.min(150, Math.min(windowWidth, 480) - 320));
  const activeStepIndex = Math.max(0, pickerStep === 'context'
    ? pickerSteps.length - 1
    : pickerSteps.findIndex((step) => step.toLowerCase() === pickerStep));
  const stepCount = pickerSteps.length;
  const stepTitle = pickerStep === 'context'
    ? contextPickerSegment?.picker?.title ?? 'Choose a page option'
    : pickerStep === 'club'
    ? 'Choose a club'
    : pickerStep === 'team'
      ? 'Choose a team'
      : 'Choose a season';
  const stepHint = pickerStep === 'context'
    ? contextPickerSegment?.picker?.hint ?? ''
    : pickerStep === 'club'
    ? 'Start with the club. Its teams and seasons will appear in the next steps.'
    : pickerStep === 'team'
      ? `Choose a team${selectedClub ? ` in ${selectedClub.name}` : ''}.`
      : `Choose a season roster for ${selectedTeam?.name ?? 'this team'}.`;
  const closeSwitcher = () => {
    setVisible(false);
    contextPickerSegment?.picker?.onClose?.();
  };
  const stepBack = () => {
    if (pickerStep === 'context') {
      contextPickerSegment?.picker?.onClose?.();
      setPickerStep(teamOnly ? 'team' : 'season');
      return;
    }
    if (pickerStep === 'season') {
      setPickerStep('team');
      return;
    }
    if (pickerStep === 'team') {
      setPickerStep('club');
      return;
    }
    closeSwitcher();
  };

  const openSwitcherAt = (step: PickerStep = 'club') => {
    if (!(teamOnly ? teamOptions.length : savedTeams.length)) {
      router.push('/team');
      return;
    }
    setSelectedClubId(activeRoster?.clubId ?? null);
    setSelectedTeamId(activeRoster?.teamId ?? null);
    setSelectedRosterId(activeRoster?.id ?? null);
    setPickerStep(activeRoster ? (teamOnly && step === 'season' ? 'team' : step) : 'club');
    setVisible(true);
  };

  const openContextPicker = (segment: PageContextSegment) => {
    if (!segment.picker) {
      segment.onPress();
      return;
    }
    setSelectedClubId(activeRoster?.clubId ?? null);
    setSelectedTeamId(activeRoster?.teamId ?? null);
    setSelectedRosterId(activeRoster?.id ?? null);
    setPickerStep('context');
    setVisible(true);
    segment.onPress();
  };

  React.useEffect(() => {
    if (!openContextPickerRequest || !contextPickerSegment) return;
    setSelectedClubId(activeRoster?.clubId ?? null);
    setSelectedTeamId(activeRoster?.teamId ?? null);
    setSelectedRosterId(activeRoster?.id ?? null);
    setPickerStep('context');
    setVisible(true);
  }, [openContextPickerRequest]);

  const selectRoster = (rosterId: string) => {
    setSelectedRosterId(rosterId);
    if (rosterId === activeTeamId) {
      if (contextPickerSegment?.picker) {
        setPickerStep('context');
        setVisible(true);
        contextPickerSegment.onPress();
      } else {
        closeSwitcher();
      }
      return;
    }
    const select = () => {
      loadTeam(rosterId);
      if (contextPickerSegment?.picker) {
        setPickerStep('context');
        setVisible(true);
        contextPickerSegment.onPress();
      } else {
        closeSwitcher();
      }
    };
    if (!activeTeamId && players.length > 0) {
      const message = 'Your current working roster will be replaced. Save it as a season roster first if you want to keep it.';
      if (Platform.OS === 'web') {
        if (window.confirm(`Switch season rosters?\n${message}`)) select();
      } else {
        Alert.alert('Switch season rosters?', message, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Switch', onPress: select },
        ]);
      }
      return;
    }
    select();
  };

  const selectTeam = (teamId: string) => {
    const option = teamOptions.find((item) => item.teamId === teamId);
    if (!option) return;
    setSelectedTeamId(teamId);
    setSelectedRosterId(option.latestRoster.id);
    if (teamOnly) {
      selectRoster(option.latestRoster.id);
      return;
    }
    setPickerStep('season');
  };

  const selectClub = (clubId: string) => {
    setSelectedClubId(clubId);
    setSelectedTeamId(null);
    setSelectedRosterId(null);
    setPickerStep('team');
  };

  const openTeamStats = () => {
    if (!activeRoster) return;
    router.push({
      pathname: '/team/stats',
      params: {
        scope: 'team',
        subview: 'summary',
        seasonId: activeRoster.seasonId || undefined,
      },
    });
  };

  const renderChoice = ({
    id,
    title: optionTitle,
    summary,
    selected,
    onPress,
    testID,
  }: {
    id: string;
    title: string;
    summary: string;
    selected: boolean;
    onPress: () => void;
    testID: string;
  }) => {
    const palette = selectableCardPalette(colors, selected);
    return (
      <Pressable
        key={id}
        accessibilityRole="button"
        accessibilityLabel={`${optionTitle}. ${summary}${selected ? ', selected' : ''}`}
        accessibilityState={{ selected }}
        onPress={onPress}
        style={[
          styles.rosterOption,
          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
        ]}
        testID={testID}
      >
        <View style={styles.rosterCopy}>
          <Text numberOfLines={1} style={[styles.rosterTitle, { color: colors.foreground }]}>
            {optionTitle}
          </Text>
          <Text numberOfLines={1} style={[styles.rosterSummary, { color: colors.mutedForeground }]}>
            {summary}
          </Text>
        </View>
        {selected ? <Feather name="check-circle" size={18} color={colors.primary} /> : null}
      </Pressable>
    );
  };

  const teamSegments: PageContextSegment[] = activeRoster
    ? [
        {
          id: 'club',
          label: activeClub?.abbreviation?.trim() || activeClub?.name || 'Club',
          accessibilityLabel: `Choose club. Current: ${activeClub?.name ?? 'Club'}`,
          onPress: () => openSwitcherAt('club'),
          testID: 'team-context-switcher',
        },
        {
          id: 'team',
          label: activeTeam?.abbreviation?.trim() || activeTeam?.name || 'Team',
          accessibilityLabel: `Choose team. Current: ${activeTeam?.name ?? 'Team'}`,
          onPress: () => openSwitcherAt('team'),
          testID: 'team-context-team',
        },
        ...(!teamOnly
          ? [{
              id: 'season',
              label: activeSeason?.name === 'Dates not set' ? 'Season dates needed' : activeSeason?.name || 'Season',
              accessibilityLabel: `Choose season. Current: ${activeSeason?.name ?? 'Season'}`,
              onPress: () => openSwitcherAt('season'),
              testID: 'team-context-season',
            }]
          : []),
      ]
    : [{
        id: 'setup',
        label: title,
        accessibilityLabel: title,
        onPress: () => openSwitcherAt('club'),
        testID: 'team-context-switcher',
      }];
  const allSegments = [...teamSegments, ...contextSegments];

  return (
    <>
      <View
        style={[
          styles.contextRow,
          ((showStatsShortcut && !!activeRoster) || contextSegments.length > 0)
            ? styles.contextRowWithShortcut
            : styles.contextRowStandalone,
        ]}
        testID="page-context-breadcrumb-row"
      >
        <View
          style={[
            styles.breadcrumbBar,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              minHeight: statsShortcutSize,
            },
          ]}
          testID="team-context-switcher-bar"
        >
          <ScrollView
            style={styles.breadcrumbScroll}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.breadcrumbContent,
              { minHeight: statsShortcutSize - 2 },
              buttonSpacing === 'compact' && styles.breadcrumbContentCompact,
              buttonSpacing === 'standard' && styles.breadcrumbContentStandard,
            ]}
            accessibilityLabel="Selected team and page context"
            testID="team-context-breadcrumb"
          >
            {allSegments.map((segment, index) => (
              <React.Fragment key={segment.id}>
                {index > 0 ? (
                  <Feather name="chevron-right" size={13} color={colors.mutedForeground} />
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={segment.id === 'club' && activeRoster
                    ? `${teamOnly ? 'Switch team' : 'Switch season roster'}. Current: ${title}. ${segment.accessibilityLabel}`
                    : segment.accessibilityLabel ?? `Choose ${segment.label}`}
                  accessibilityState={{
                    disabled: segment.disabled ?? false,
                    ...(segment.expanded !== undefined
                      ? { expanded: segment.expanded }
                       : (segment.picker && pickerStep === 'context' && visible) ||
                           (segment.id === pickerStep && visible)
                        ? { expanded: true }
                        : {}),
                  }}
                   aria-expanded={segment.expanded ?? (
                     (segment.picker && pickerStep === 'context' && visible) ||
                     (segment.id === pickerStep && visible)
                   )}
                  disabled={segment.disabled}
                   onPress={() => openContextPicker(segment)}
                  style={({ pressed }) => [
                    styles.breadcrumbSegment,
                    { minHeight: statsShortcutSize - 2 },
                    index === 0 && buttonSpacing === 'compact' && styles.breadcrumbFirstCompact,
                    {
                      backgroundColor: pressed ? colors.secondary : 'transparent',
                      transform: [{ scale: pressed ? 0.985 : 1 }],
                    },
                  ]}
                  testID={segment.testID ?? `team-context-page-${segment.id}`}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.contextTitle,
                      { color: index >= teamSegments.length ? colors.foreground : colors.mutedForeground },
                    ]}
                  >
                    {segment.label}
                  </Text>
                </Pressable>
              </React.Fragment>
            ))}
          </ScrollView>
        </View>
        {showStatsShortcut && activeRoster ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View stats for ${title}`}
            onPress={openTeamStats}
            hitSlop={5}
            style={({ pressed }) => [
              styles.statsShortcut,
              {
                width: statsShortcutSize,
                height: statsShortcutSize,
                backgroundColor: colors.card,
                borderColor: colors.border,
                opacity: pressed ? 0.68 : 1,
                transform: [{ scale: pressed ? 0.97 : 1 }],
              },
            ]}
            testID="team-context-stats"
          >
            <Feather name="bar-chart-2" size={16} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>

      <Modal
        visible={visible}
        transparent
        animationType="fade"
        onRequestClose={stepBack}
      >
        <View style={styles.overlay}>
          <Pressable
            accessibilityLabel="Close team selector"
            onPress={closeSwitcher}
            style={StyleSheet.absoluteFill}
          />
          <View style={[
            styles.sheet,
            isLandscape ? styles.sheetLandscape : null,
            { backgroundColor: colors.background, borderColor: colors.border },
          ]} testID="team-context-selector-sheet">
            <View style={styles.sheetHeader}>
              <View style={styles.headerCopy}>
                <Text style={[styles.eyebrow, { color: colors.primary }]}>
                  {contextPickerSegment?.picker
                    ? `TEAM & LINEUP · STEP ${activeStepIndex + 1} OF ${stepCount}`
                    : teamOnly
                      ? `TEAM · STEP ${activeStepIndex + 1} OF ${stepCount}`
                      : `TEAM & SEASON · STEP ${activeStepIndex + 1} OF ${stepCount}`}
                </Text>
                <Text style={[styles.sheetTitle, { color: colors.foreground }]}>{stepTitle}</Text>
              </View>
              <View style={styles.headerActions}>
                {pickerStep !== 'club' ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Back to ${pickerStep === 'context'
                      ? teamOnly ? 'teams' : 'seasons'
                      : pickerStep === 'season' ? 'teams' : 'clubs'}`}
                    onPress={stepBack}
                    hitSlop={8}
                    style={styles.closeButton}
                    testID="team-context-back"
                  >
                    <Feather name="arrow-left" size={19} color={colors.mutedForeground} />
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close team selector"
                  onPress={closeSwitcher}
                  hitSlop={8}
                  style={styles.closeButton}
                  testID="team-context-close"
                >
                  <Feather name="x" size={20} color={colors.mutedForeground} />
                </Pressable>
              </View>
            </View>
            <View
              style={[
                styles.pickerBreadcrumbBar,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
              testID="team-context-step-progress"
            >
              <View style={styles.pickerBreadcrumbContent}>
                {pickerBreadcrumbs.map((segment, index) => {
                  const isActive = index === activeStepIndex;
                  const isComplete = index < activeStepIndex;
                  const valueMaxWidth = segment.id === 'context'
                    ? pickerContextMaxWidth
                    : pickerValueMaxWidth;
                  return (
                    <React.Fragment key={segment.id}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Choose ${segment.id}. Current selection: ${segment.fullLabel}`}
                        accessibilityState={{ disabled: index > activeStepIndex, selected: isActive }}
                        disabled={index > activeStepIndex}
                        onPress={() => setPickerStep(segment.id)}
                        style={({ pressed }) => [
                          styles.pickerBreadcrumbSegment,
                          { maxWidth: valueMaxWidth + 28 },
                          pressed && {
                            backgroundColor: colors.secondary,
                            transform: [{ scale: 0.985 }],
                          },
                        ]}
                        testID={`team-context-step-${segment.id === 'context'
                          ? contextPickerSegment?.picker?.stepLabel.toLowerCase() ?? 'context'
                          : segment.id}`}
                      >
                        <View
                          style={[
                            styles.pickerStepMarker,
                            {
                              backgroundColor: isComplete || isActive ? colors.primary : 'transparent',
                              borderColor: isComplete || isActive ? colors.primary : colors.border,
                            },
                          ]}
                          testID={`team-context-step-marker-${segment.id}`}
                        >
                          {isComplete ? <Feather name="check" size={11} color={colors.primaryForeground} /> : null}
                        </View>
                        <Text
                          style={[
                            styles.pickerValueLabel,
                            {
                              color: index <= activeStepIndex ? colors.foreground : colors.mutedForeground,
                              maxWidth: valueMaxWidth,
                            },
                          ]}
                          numberOfLines={1}
                          ellipsizeMode="tail"
                        >
                          {segment.label}
                        </Text>
                      </Pressable>
                      {index < pickerBreadcrumbs.length - 1 ? (
                        <View
                          style={[
                            styles.pickerStepConnector,
                            { backgroundColor: isComplete ? colors.primary : colors.border },
                          ]}
                          testID={`team-context-step-connector-${segment.id}`}
                        />
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </View>
            </View>
            {pickerStep === 'context' && contextPickerSegment?.picker?.summary ? (
              <Text style={[styles.pickerSummary, { color: colors.primary }]}>
                {contextPickerSegment.picker.summary}
              </Text>
            ) : null}
            {stepHint ? (
              <Text style={[styles.sheetHint, { color: colors.mutedForeground }]}>{stepHint}</Text>
            ) : null}
            <Animated.View style={[styles.pickerStepContent, pickerStepMotionStyle]}>
            {pickerStep === 'context' && contextPickerSegment?.picker ? (
              contextPickerSegment.picker.renderContent(closeSwitcher)
            ) : (
            <ScrollView
              style={[
                styles.rosterList,
                { maxHeight: isLandscape ? Math.max(120, windowHeight * 0.56) : 390 },
              ]}
              showsVerticalScrollIndicator={false}
            >
              {pickerStep === 'club' ? (
                <>
                  {clubOptions.map((club) => {
                    const clubTeams = teamOptions.filter((option) => option.clubId === club.id);
                    const rosterCount = savedTeams.filter((roster) => clubTeams.some((option) => option.teamId === roster.teamId)).length;
                    return renderChoice({
                      id: club.id,
                      title: club.name,
                      summary: `${clubTeams.length} ${clubTeams.length === 1 ? 'team' : 'teams'} · ${rosterCount} season ${rosterCount === 1 ? 'roster' : 'rosters'}`,
                      selected: club.id === activeRoster?.clubId,
                      onPress: () => selectClub(club.id),
                      testID: `team-context-club-option-${club.id}`,
                    });
                  })}
                  {unlistedClubIds.map((clubId) => {
                    const clubTeams = teamOptions.filter((option) => option.clubId === clubId);
                    const rosterCount = savedTeams.filter((roster) => clubTeams.some((option) => option.teamId === roster.teamId)).length;
                    return renderChoice({
                      id: clubId,
                      title: 'Club details unavailable',
                      summary: `${clubTeams.length} ${clubTeams.length === 1 ? 'team' : 'teams'} · ${rosterCount} season ${rosterCount === 1 ? 'roster' : 'rosters'}`,
                      selected: clubId === activeRoster?.clubId,
                      onPress: () => selectClub(clubId),
                      testID: `team-context-club-option-${clubId}`,
                    });
                  })}
                </>
              ) : null}
              {pickerStep === 'team' ? (
                teamsForClub.map((team) => {
                  const seasonName = seasons.find((season) => season.id === team.latestRoster.seasonId)?.name
                    ?? 'Season dates needed';
                  return renderChoice({
                    id: team.teamId,
                    title: team.name,
                    summary: `${team.abbreviation} · ${team.seasonCount} ${team.seasonCount === 1 ? 'season' : 'seasons'} · latest ${seasonName}`,
                    selected: team.teamId === activeRoster?.teamId,
                    onPress: () => selectTeam(team.teamId),
                    testID: `team-context-team-option-${team.teamId}`,
                  });
                })
              ) : null}
              {pickerStep === 'season' ? (
                seasonRosters.map((roster) => {
                  const season = seasons.find((item) => item.id === roster.seasonId);
                  const rosterTitle = season?.name === 'Dates not set'
                    ? 'Season dates needed'
                    : season?.name ?? 'Season';
                  return renderChoice({
                    id: roster.id,
                    title: rosterTitle,
                    summary: `${roster.players.length} players · ${formationDisplayName(roster.formationId)}`,
                    selected: roster.id === activeTeamId,
                    onPress: () => selectRoster(roster.id),
                    testID: `team-context-option-${roster.id}`,
                  });
                })
              ) : null}
            </ScrollView>
            )}
            </Animated.View>
            {pickerStep !== 'context' ? <Pressable
              accessibilityRole="button"
              onPress={() => {
                closeSwitcher();
                router.push('/team');
              }}
              style={[styles.manageButton, { borderColor: colors.border, backgroundColor: colors.secondary }]}
              testID="manage-teams"
            >
              <Feather name="edit-2" size={15} color={colors.primary} />
              <Text style={[styles.manageText, { color: colors.foreground }]}>Manage teams</Text>
            </Pressable> : null}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  contextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 0,
  },
  contextRowWithShortcut: { alignSelf: 'flex-start', maxWidth: '100%' },
  contextRowStandalone: { alignSelf: 'flex-start', maxWidth: '100%' },
  breadcrumbBar: {
    minWidth: 0,
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT,
    flexGrow: 0,
    flexShrink: 1,
    maxWidth: '100%',
    borderWidth: 1,
    borderRadius: TOP_MENU_CONTROL_RADIUS,
    overflow: 'hidden',
  },
  breadcrumbScroll: { alignSelf: 'flex-start', flexGrow: 0, flexShrink: 1 },
  breadcrumbContent: {
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT - 2,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    gap: 1,
  },
  breadcrumbContentCompact: { paddingLeft: 9 },
  breadcrumbContentStandard: { paddingLeft: 8 },
  breadcrumbSegment: {
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT - 2,
    maxWidth: 220,
    borderRadius: 8,
    paddingHorizontal: 7,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  breadcrumbFirstCompact: { paddingLeft: 11 },
  contextTitle: { flexShrink: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, textAlign: 'left' },
  statsShortcut: {
    borderWidth: 1,
    borderRadius: TOP_MENU_CONTROL_RADIUS,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: MODAL_SCRIM_COLOR,
  },
  sheet: {
    width: '100%',
    maxWidth: 480,
    maxHeight: '78%',
    flexShrink: 1,
    borderWidth: 1,
    borderRadius: 22,
    paddingTop: 17,
    paddingHorizontal: 18,
    paddingBottom: 18,
  },
  sheetLandscape: {
    maxHeight: '94%',
    paddingTop: 10,
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerCopy: { flex: 1, gap: 3 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.1 },
  sheetTitle: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  pickerBreadcrumbBar: {
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT,
    borderWidth: 1,
    borderRadius: TOP_MENU_CONTROL_RADIUS,
    overflow: 'hidden',
    marginTop: 6,
  },
  pickerStepContent: { flexShrink: 1, minHeight: 0 },
  pickerBreadcrumbContent: {
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT - 2,
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 6,
  },
  pickerBreadcrumbSegment: {
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT - 2,
    borderRadius: 8,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 3,
  },
  pickerStepMarker: {
    width: 16,
    height: 16,
    flexShrink: 0,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickerValueLabel: { flexShrink: 1, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  pickerStepConnector: { height: 1, minWidth: 3, flexGrow: 1, flexShrink: 1, marginHorizontal: 3 },
  pickerSummary: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, marginTop: 6 },
  sheetHint: { fontSize: TEXT_SIZE.small, lineHeight: 18, marginTop: 4, marginBottom: 11 },
  rosterList: { flexGrow: 0, flexShrink: 1, minHeight: 0, maxHeight: 390 },
  rosterOption: {
    minHeight: 54,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 8,
    marginBottom: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  rosterCopy: { flex: 1, minWidth: 0, gap: 2 },
  rosterTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  rosterSummary: { fontSize: TEXT_SIZE.caption },
  manageButton: {
    minHeight: 42,
    marginTop: 4,
    borderWidth: 1,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  manageText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
