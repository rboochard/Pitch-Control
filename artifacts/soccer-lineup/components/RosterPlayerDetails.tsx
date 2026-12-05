import { Feather } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { ROSTER_RATING_GROUPS, rosterPlayerName, type RosterDisplay } from '@/data/rosterDisplay';
import {
  CATEGORY_LABELS,
  getCategoryRatings,
  getOverallRating,
  POSITION_OPTIONS,
  type Player,
} from '@/data/squad';
import { getRatingBadgeColor, getRosterDarkRatingColor, ratingScale } from '@/constants/ratingScale';
import { TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useColors } from '@/hooks/useColors';

const GROUP_LABELS: Record<(typeof ROSTER_RATING_GROUPS)[number], string> = {
  physical: 'PHY',
  offense: 'OFF',
  defense: 'DEF',
  technical: 'TEC',
  mental: 'MEN',
  goalkeeper: 'GK',
};

interface RosterPlayerDetailsProps {
  player: Player;
  display: RosterDisplay;
  includeRatings: boolean;
  compact?: boolean;
  wide?: boolean;
  onEdit: () => void;
  onTransfer: () => void;
  onShowStats?: () => void;
}

export function RosterPlayerDetails({
  player,
  display,
  includeRatings,
  compact = false,
  wide = false,
  onEdit,
  onTransfer,
  onShowStats,
}: RosterPlayerDetailsProps) {
  const colors = useColors();
  const darkMode = colors.isDarkMode;
  const overall = getOverallRating(player);
  const categoryRatings = getCategoryRatings(player.ratings);
  const visibleGroups = ROSTER_RATING_GROUPS.filter((group) => display.attributeGroups[group]);
  const showRatings = includeRatings && display.groupRatings && visibleGroups.length > 0;
  const preferredFoot = player.leftFoot && player.rightFoot
    ? 'Both feet'
    : player.leftFoot
      ? 'Left foot'
      : player.rightFoot
        ? 'Right foot'
        : 'Not set';
  const fullName = [player.firstName, player.lastName].filter(Boolean).join(' ');
  const displayName = rosterPlayerName(player);
  const primaryPosition = player.primaryPosition
    ? `${player.primaryPosition} · ${POSITION_OPTIONS.find(({ code }) => code === player.primaryPosition)?.label ?? ''}`
    : 'Not set';
  const positionLabels = (positions: Player['preferredPositions']) =>
    positions.length
      ? positions.map((code) => `${code} · ${POSITION_OPTIONS.find(({ code: optionCode }) => optionCode === code)?.label ?? code}`).join(', ')
      : 'None selected';

  const fact = (label: string, value: string, key: string) => (
    <View key={key} style={[
      styles.fact,
      wide ? styles.factWide : null,
      { backgroundColor: colors.background, borderColor: colors.border },
    ]}>
      <Text style={[styles.factLabel, { color: colors.mutedForeground }]}>{label}</Text>
      <Text style={[styles.factValue, { color: colors.foreground }]}>{value}</Text>
    </View>
  );

  const section = (title: string, children: React.ReactNode, testID: string) => (
    <View
      style={[
        styles.section,
        wide ? styles.sectionWide : null,
        { backgroundColor: colors.muted, borderColor: colors.border },
      ]}
      key={testID}
      testID={testID}
    >
      <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{title}</Text>
      {children}
    </View>
  );

  return (
    <Animated.View
      style={[
        styles.details,
        compact ? styles.detailsCompact : null,
        wide ? styles.detailsWide : null,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID={`roster-player-details-${player.id}`}
    >
      <View style={styles.detailsContentClip}>
        <Animated.View
          style={[
            styles.detailsContent,
            compact ? styles.detailsContentCompact : null,
            wide ? styles.detailsContentWide : null,
          ]}
          testID={`roster-player-details-content-${player.id}`}
        >
      {!compact ? (
        <View
          style={[
            styles.profileHeader,
            wide ? styles.profileHeaderWide : null,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          testID={`roster-profile-header-${player.id}`}
        >
          <View style={[styles.jerseyBadge, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.jerseyNumber, { color: colors.primary }]}>
              {player.jerseyNumber ? `#${player.jerseyNumber}` : '—'}
            </Text>
            <Text style={[styles.jerseyLabel, { color: colors.mutedForeground }]}>PLAYER</Text>
          </View>
          <View style={styles.nameBlock}>
            <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.playerName, { color: colors.foreground }]}>{displayName}</Text>
            {fullName && fullName !== displayName ? (
              <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.fullName, { color: colors.mutedForeground }]}>{fullName}</Text>
            ) : null}
            <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.primaryPosition, { color: colors.primary }]}>{primaryPosition}</Text>
          </View>
          {includeRatings && display.overall ? (
            <View
              style={[styles.overallBadge, { backgroundColor: colors.background, borderColor: colors.border }]}
              testID={`roster-details-overall-${player.id}`}
            >
              <Text style={[styles.overallLabel, { color: colors.mutedForeground }]}>OVERALL</Text>
              <Text style={[styles.overallValue, { color: colors.primary }]}>{overall ?? '—'}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {showRatings ? section('Attribute ratings', (
        <View
          style={[styles.ratingGrid, wide ? styles.ratingGridWide : null]}
          testID={`roster-detail-ratings-${player.id}`}
        >
          {visibleGroups.map((group) => {
            const value = categoryRatings[group];
            const backgroundColor = value === null
              ? colors.muted
              : display.attributeColorMode === 'theme'
                ? darkMode ? colors.primarySoft : colors.primary
                : darkMode ? getRosterDarkRatingColor(value) : getRatingBadgeColor(value);
            const textColor = value === null
              ? colors.mutedForeground
              : display.attributeColorMode === 'theme'
                ? darkMode ? colors.foreground : colors.primaryForeground
                : ratingScale.text;
            return (
              <View
                key={group}
                style={[
                  styles.ratingCell,
                  wide ? styles.ratingCellWide : null,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
                testID={`roster-detail-rating-${player.id}-${group}`}
              >
                <Text style={[styles.ratingLabel, { color: colors.mutedForeground }]}>{GROUP_LABELS[group]}</Text>
                <View
                  style={[styles.ratingValueBox, { backgroundColor }]}
                  testID={`roster-detail-rating-value-${player.id}-${group}`}
                >
                  <Text
                    style={[styles.ratingValue, { color: textColor }]}
                    testID={`roster-detail-rating-label-${player.id}-${group}`}
                  >
                    {value ?? '—'}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ), `roster-details-ratings-section-${player.id}`) : null}

      {section('Positions', (
        <View style={[styles.factGrid, wide ? styles.factGridWide : null]}>
          {fact('Primary', primaryPosition, 'primary')}
          {fact('Player-selected', positionLabels(player.preferredPositions), 'preferred')}
          {fact('Coach-approved', positionLabels(player.coachPositions), 'coach')}
        </View>
      ), `roster-details-positions-section-${player.id}`)}

      {section('Player', (
        <View style={[styles.factGrid, wide ? styles.factGridWide : null]}>
          {fact('First name', player.firstName || 'Not set', 'first')}
          {fact('Nickname', player.nickname || 'Not set', 'nickname')}
          {fact('Last name', player.lastName || 'Not set', 'last')}
          {fact('Experience', player.yearsExperience === null ? 'Not set' : `${player.yearsExperience} years`, 'experience')}
          {fact('Preferred foot', preferredFoot, 'foot')}
          {fact('Goalkeeper', player.goalkeeper ? 'Yes' : 'No', 'goalkeeper')}
        </View>
      ), `roster-details-player-section-${player.id}`)}

      <View style={[styles.actions, wide ? styles.actionsWide : null]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Edit ${displayName}`}
          onPress={onEdit}
          style={[styles.actionButton, styles.editButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          testID={`roster-detail-edit-${player.id}`}
        >
          <Feather name="edit-2" size={14} color={colors.primaryForeground} />
          <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Edit</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Copy or move ${displayName} to another team`}
          onPress={onTransfer}
          style={[styles.actionButton, { backgroundColor: colors.background, borderColor: colors.border }]}
          testID={`roster-detail-transfer-${player.id}`}
        >
          <Feather name="repeat" size={14} color={colors.foreground} />
          <Text style={[styles.actionText, { color: colors.foreground }]}>Copy or move</Text>
        </Pressable>
        {onShowStats ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Show stats for ${displayName}`}
            onPress={onShowStats}
            style={[styles.actionButton, { backgroundColor: colors.background, borderColor: colors.border }]}
            testID={`roster-detail-stats-${player.id}`}
          >
            <Feather name="bar-chart-2" size={14} color={colors.foreground} />
            <Text style={[styles.actionText, { color: colors.foreground }]}>Stats</Text>
          </Pressable>
        ) : null}
      </View>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  details: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 14, minWidth: 0 },
  detailsContentClip: { minWidth: 0, alignSelf: 'stretch', overflow: 'hidden' },
  detailsContent: { minWidth: 0, gap: 14 },
  detailsWide: { minWidth: 280, padding: 10 },
  detailsCompact: { padding: 10, borderRadius: 12 },
  detailsContentCompact: { gap: 10 },
  detailsContentWide: { gap: 10 },
  profileHeader: { width: '100%', minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 13, padding: 10, overflow: 'hidden' },
  profileHeaderWide: { padding: 8 },
  jerseyBadge: { width: 60, minHeight: 60, flexShrink: 0, borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 2 },
  jerseyNumber: { fontSize: 22, lineHeight: 25, fontWeight: TEXT_WEIGHT.heavy },
  jerseyLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.5 },
  nameBlock: { flex: 1, minWidth: 0, gap: 3 },
  playerName: { fontSize: TEXT_ROLE_SIZE.sectionHeading, lineHeight: TEXT_ROLE_SIZE.sectionHeading + 3, fontWeight: TEXT_WEIGHT.heavy },
  fullName: { fontSize: TEXT_SIZE.small, lineHeight: TEXT_SIZE.body },
  primaryPosition: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  overallBadge: { width: 68, minWidth: 68, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 11, paddingHorizontal: 4, paddingVertical: 5 },
  overallLabel: { fontSize: 9, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.4 },
  overallValue: { fontSize: 21, lineHeight: 25, fontWeight: TEXT_WEIGHT.heavy },
  section: { width: '100%', minWidth: 0, gap: 7, borderWidth: 1, borderRadius: 12, padding: 8 },
  sectionWide: { gap: 6, padding: 6 },
  sectionTitle: { fontSize: TEXT_SIZE.subsection, fontWeight: TEXT_WEIGHT.bold },
  ratingGrid: { width: '100%', minWidth: 0, flexDirection: 'row', flexWrap: 'nowrap', gap: 5 },
  ratingGridWide: { gap: 4 },
  ratingCell: { flexGrow: 1, flexBasis: 0, minWidth: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 3, borderWidth: 1, borderRadius: 10, paddingHorizontal: 4, paddingVertical: 7 },
  ratingCellWide: { paddingVertical: 6 },
  ratingLabel: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  ratingValueBox: { minWidth: 27, height: 25, borderRadius: 7, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  ratingValue: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.heavy },
  factGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  factGridWide: { gap: 6 },
  fact: { flexGrow: 1, flexBasis: '31%', minWidth: 118, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 8, gap: 4 },
  factWide: { paddingHorizontal: 8, paddingVertical: 7, gap: 3 },
  factLabel: { fontSize: TEXT_SIZE.caption, lineHeight: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  factValue: { fontSize: TEXT_SIZE.small, lineHeight: TEXT_SIZE.body + 2, fontWeight: TEXT_WEIGHT.semibold },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  actionsWide: { gap: 6 },
  actionButton: { flex: 1, minWidth: 100, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10 },
  editButton: { minWidth: 82 },
  actionText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
});
