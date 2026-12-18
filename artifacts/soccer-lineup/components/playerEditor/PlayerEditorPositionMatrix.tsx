import { Feather } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { SuitabilityDetails } from '@/components/SuitabilityDetails';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { RatingBadge } from '@/components/playerEditor/PlayerEditorRatingControls';
import { styles } from '@/components/playerEditor/playerEditorStyles';
import { getPositionFit, getPositionGroupFit, rankPositionFits } from '@/data/recommendations';
import { POSITION_OPTIONS, POSITION_GROUPS, type Player, type PositionCode } from '@/data/squad';
import type { FootFitPreferences } from '@/data/footFitPreferences';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';

const POSITION_LINEUP_ORDER: PositionCode[] = [
  'GK',
  'LWB', 'LB', 'CB', 'RB', 'RWB',
  'LM', 'CDM', 'CM', 'CAM', 'RM',
  'LW', 'CF', 'ST', 'RW',
];

export function PositionMatrix({
  player,
  primaryPosition,
  playerSelected,
  coachSelected,
  onToggle,
  onPrimaryToggle,
  allExpanded,
  includeRatings = true,
  footFitPreferences,
}: {
  player: Player;
  primaryPosition: PositionCode | null;
  playerSelected: PositionCode[];
  coachSelected: PositionCode[];
  onToggle: (list: 'preferredPositions' | 'coachPositions', code: PositionCode) => void;
  onPrimaryToggle: (code: PositionCode) => void;
  allExpanded?: { expanded: boolean };
  includeRatings?: boolean;
  footFitPreferences?: FootFitPreferences;
}) {
  const colors = useColors();
  const { formation, tactics, modelProfile } = useSquad();
  const context = useMemo(() => ({
    formationId: formation.id,
    tactics,
    modelProfile,
    footFitPreferences,
  }), [formation.id, tactics, modelProfile, footFitPreferences]);
  const [detail, setDetail] = useState<PositionCode | null>(null);
  const [groups, setGroups] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (allExpanded !== undefined) setGroups(Object.fromEntries(POSITION_GROUPS.map((group) => [group.id, allExpanded.expanded])));
  }, [allExpanded]);
  const positionRanks = useMemo(
    () => new Map<PositionCode, number>(
      includeRatings
        ? rankPositionFits(player, context).slice(0, 3).map((fit, index) => [fit.code, index + 1] as const)
        : [],
    ),
    [includeRatings, player, context],
  );
  const groupFits = useMemo(
    () => Object.fromEntries(POSITION_GROUPS.map((group) => [
      group.id,
      includeRatings ? getPositionGroupFit(player, group.codes, context) : null,
    ])),
    [includeRatings, player, context],
  );
  return (
    <View style={styles.positionSection}>
      <View style={styles.positionLegend}>
        <View style={styles.positionLegendHeading}>
          <Text testID="position-legend-label" style={[styles.legendLabel, { color: colors.mutedForeground }]}>POSITION</Text>
          <HelpTooltip
            title="Position groups"
            message="Player preferences and coach approvals are independent. Tap the star to set one primary position. The group score averages available position-fit scores; the count shows rated roles. A dash means there is not enough rated evidence. Ranks 1–3 mark the player's top positions for the team's current formation and tactics."
            testID="player-help-position-groups"
          />
        </View>
        <Text style={[styles.legendLabel, { width: 104, textAlign: 'center', color: colors.mutedForeground }]}>PLAYER / COACH</Text>
        <Text style={[styles.legendLabel, styles.primaryLegend, { color: colors.mutedForeground }]}>MAIN</Text>
        {includeRatings ? <Text style={[styles.legendLabel, { width: 52, textAlign: 'center', color: colors.mutedForeground }]}>ATTR. FIT</Text> : null}
      </View>
      <View style={styles.positionGrid}>
        {POSITION_GROUPS.map((group) => {
          const expanded = !!groups[group.id];
          const palette = submenuTogglePalette(colors, expanded);
          const selectedCodes = group.codes.filter(
            (code) => code === primaryPosition || playerSelected.includes(code) || coachSelected.includes(code),
          );
          return (
          <View key={group.id} style={styles.positionGroup}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            aria-expanded={expanded}
            testID={`position-group-${group.id}`}
            onPress={() => setGroups((previous) => ({ ...previous, [group.id]: !previous[group.id] }))}
            style={[
              styles.positionGroupHeader,
              {
                backgroundColor: palette.backgroundColor,
                borderColor: palette.borderColor,
                borderWidth: 1,
                borderRadius: 9,
                paddingHorizontal: 10,
                paddingVertical: 4,
              },
            ]}
          >
            <View style={styles.positionGroupHeading}>
              <Text style={[styles.positionGroupName, { color: colors.foreground }]}>{group.label}</Text>
              {includeRatings ? (
                <Text style={[styles.positionGroupCount, { color: colors.mutedForeground }]}>
                  {groupFits[group.id]?.ratedPositions ?? 0}/{group.codes.length}
                </Text>
              ) : null}
            </View>
            {selectedCodes.length ? (
              <Text testID={`position-group-selection-${group.id}`} numberOfLines={1} style={[styles.positionGroupSelection, { color: colors.mutedForeground }]}>
                {selectedCodes.map((code) => code === primaryPosition ? `Main ${code}` : code).join(', ')}
              </Text>
            ) : null}
            {includeRatings ? (
              <RatingBadge
                value={groupFits[group.id]?.score ?? null}
                approximate={groupFits[group.id]?.limited ?? false}
                prominent
                frameColor={palette.backgroundColor}
                testID={`position-fit-group-overall-${group.id}`}
              />
            ) : null}
            <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={palette.chevronColor} />
          </Pressable>
        {expanded ? (
          <View style={styles.positionGroupPanel} testID={`position-group-content-${group.id}`}>
          {POSITION_OPTIONS
            .filter(({ code }) => group.codes.includes(code))
            .sort((first, second) => POSITION_LINEUP_ORDER.indexOf(first.code) - POSITION_LINEUP_ORDER.indexOf(second.code))
            .map(
          ({ code, label }) => {
            const fit = includeRatings ? getPositionFit(player, code, context) : null;
            const positionRank = positionRanks.get(code);
            return (
            <View
              key={code}
              style={[
                styles.positionChip,
              ]}
              testID={`position-fit-row-${code}`}
            >
              <View style={styles.positionName}>
              <Text style={[styles.positionCode, { color: colors.foreground }]}>
                {code}
              </Text>
              <Text
                style={[styles.positionLabel, { color: colors.mutedForeground }]}
              >
                {label}
              </Text>
              </View>
              <View style={styles.positionChoiceRow}>
                <PositionHalf
                  label="PLAYER"
                  icon="user"
                  selected={playerSelected.includes(code)}
                  color={colors.primary}
                  selectedTextColor={colors.primaryForeground}
                  onPress={() => onToggle('preferredPositions', code)}
                  accessibilityLabel={`${label}, player preference`}
                  testID={`player-position-${code}`}
                />
                <PositionHalf
                  label="COACH"
                  icon="check"
                  selected={coachSelected.includes(code)}
                  color={colors.accent}
                  selectedTextColor={colors.accentForeground}
                  onPress={() => onToggle('coachPositions', code)}
                  accessibilityLabel={`${label}, coach approved`}
                  testID={`coach-position-${code}`}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: primaryPosition === code }}
                accessibilityLabel={`${label}, ${primaryPosition === code ? 'primary position' : 'set as primary position'}`}
                onPress={() => onPrimaryToggle(code)}
                testID={`primary-position-${code}`}
                style={[
                  styles.primaryPositionButton,
                  {
                    backgroundColor: primaryPosition === code ? colors.primary : colors.secondary,
                    borderColor: primaryPosition === code ? colors.primary : colors.border,
                  },
                ]}
              >
                <Feather
                  name="star"
                  size={13}
                  color={primaryPosition === code ? colors.primaryForeground : colors.mutedForeground}
                  fill={primaryPosition === code ? colors.primaryForeground : undefined}
                />
              </Pressable>
              {includeRatings ? <Pressable style={styles.attributeFitSection} accessibilityRole="button" onPress={() => setDetail(code)}
                testID={`attribute-fit-${code}`} accessibilityLabel={`${label}, attribute fit ${fit ? `${Math.round(fit.score)} out of 100` : 'not enough ratings'}`}>
                  <Text style={{ color: fit ? colors.primary : colors.mutedForeground, fontSize: 12, fontWeight: '800' }}>
                    {fit ? `${Math.round(fit.score)}/100` : '—'}
                  </Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 8, lineHeight: 12, textAlign: 'center' }}>
                  {positionRank ? (
                    <Text testID={`position-fit-rank-${code}`} style={{ color: colors.primary, fontWeight: '800' }}>
                      #{positionRank} ·
                    </Text>
                  ) : null}
                  {fit ? ` ${fit.known}/${fit.total}${fit.coverage < 0.65 ? ' · Limited' : ''}` : 'Not rated'}
                </Text>
              </Pressable> : null}
            </View>
            );
          },
          )}
          </View>
        ) : null}
        </View>
        );
        })}
      </View>
      {includeRatings && detail && <SuitabilityDetails player={player} code={detail} context={context} onClose={() => setDetail(null)} />}
    </View>
  );
}

function PositionHalf({
  label,
  icon,
  selected,
  color,
  selectedTextColor,
  onPress,
  accessibilityLabel,
  testID,
}: {
  label: string;
  icon: 'user' | 'check';
  selected: boolean;
  color: string;
  selectedTextColor: string;
  onPress: () => void;
  accessibilityLabel: string;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      onPress={onPress}
      style={[
        styles.positionToggle,
        {
          backgroundColor: selected ? color : colors.secondary,
          borderColor: selected ? color : colors.border,
        },
      ]}
      testID={testID}
    >
      <Feather
        name={icon}
        size={9}
        color={selected ? selectedTextColor : colors.mutedForeground}
      />
      <Text
        style={[
          styles.positionToggleText,
          { color: selected ? selectedTextColor : colors.mutedForeground },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
