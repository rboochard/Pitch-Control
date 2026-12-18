import { Feather } from '@expo/vector-icons';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { InsetDivider } from '@/components/InsetDivider';
import { MatchClockText } from '@/components/MatchClockText';
import { contentCardPalette } from '@/components/surfacePalette';
import { styles } from '@/components/gameday/gamedayStyles';
import {
  SCOREBOARD_QUICK_STAT_OPTIONS,
  getScoreboardSides,
  type ScoreboardLayout,
  type ScoreboardQuickStat,
} from '@/data/scoreboardDisplay';
import { getMatchPeriodNumber, type GameDayMatch } from '@/data/gameday';
import type { getMatchTeamStats } from '@/data/playerStats';

type ColorPalette = ReturnType<typeof import('@/hooks/useColors').useColors>;
type CompactCardStyle = ReturnType<typeof import('@/hooks/useCompactCardStyle').useCompactCardStyle>;

type GamedayScoreboardProps = {
  activeMatch: GameDayMatch | null;
  colors: ColorPalette;
  compactCardStyle: CompactCardStyle;
  scoreboardLayout: ScoreboardLayout;
  scoreboardShowPeriod: boolean;
  scoreboardQuickStats: ScoreboardQuickStat[];
  scoreboardSides: ReturnType<typeof getScoreboardSides>;
  matchTeamStats: ReturnType<typeof getMatchTeamStats> | null;
  captainSummary: string;
  landscape?: boolean;
  clockIsRunning: boolean;
  clockCanRespond: boolean;
  clockStateLabel: string;
  clockStateEmphasized: boolean;
  clockStateIcon: 'radio' | 'check' | 'clock' | 'pause';
  openClockEditor: () => void;
  startOrResumeMatchClock: () => void;
  pauseMatchClock: () => void;
};

export function GamedayScoreboard({
  activeMatch,
  colors,
  compactCardStyle,
  scoreboardLayout,
  scoreboardShowPeriod,
  scoreboardQuickStats,
  scoreboardSides,
  matchTeamStats,
  captainSummary,
  landscape,
  clockIsRunning,
  clockCanRespond,
  clockStateLabel,
  clockStateEmphasized,
  clockStateIcon,
  openClockEditor,
  startOrResumeMatchClock,
  pauseMatchClock,
}: GamedayScoreboardProps) {
  const renderClockFace = (compact = false, raised = false, landscape = false) => (
    <View style={styles.scoreboardClock}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={clockIsRunning ? 'Stop clock' : activeMatch?.status === 'scheduled' ? 'Start match clock' : 'Start clock'}
        accessibilityState={{ disabled: !clockCanRespond }}
        disabled={!clockCanRespond}
        hitSlop={{ top: 8, bottom: 8, left: 12, right: 12 }}
        onPress={clockIsRunning ? pauseMatchClock : startOrResumeMatchClock}
        style={styles.clockActionButton}
        testID="gameday-clock-action"
      >
        <MatchClockText
          match={activeMatch}
          style={[
            styles.matchClock,
            compact ? styles.matchClockCompact : null,
            raised ? styles.raisedMatchClock : null,
            raised && compact ? styles.raisedMatchClockCompact : null,
            landscape ? styles.raisedMatchClockLandscape : null,
            { color: colors.foreground },
          ]}
        />
      </Pressable>
      <View
        accessibilityLabel={clockStateLabel}
        accessibilityLiveRegion="polite"
        style={[
          styles.matchStatusBadge,
          {
            backgroundColor: clockStateEmphasized ? colors.primarySoft : colors.secondary,
            borderColor: clockStateEmphasized ? colors.primary : colors.border,
          },
        ]}
        testID="gameday-clock-status"
      >
        <Feather name={clockStateIcon} size={11} color={clockStateEmphasized ? colors.primary : colors.mutedForeground} />
        <Text numberOfLines={1} style={[styles.matchStatus, { color: clockStateEmphasized ? colors.primary : colors.mutedForeground }]}>
          {clockStateLabel}
        </Text>
      </View>
    </View>
  );
  const renderScoreboard = (landscape = false) => (
    <View
      style={[
        compactCardStyle(styles.scoreboard),
        scoreboardLayout === 'compact' ? styles.scoreboardCompact : null,
        landscape ? styles.scoreboardLandscapeCompact : null,
        contentCardPalette(colors),
      ]}
      testID="gameday-scoreboard"
    >
      {landscape || scoreboardLayout === 'scores-up' ? (
        <View style={[styles.scoreboardRaisedRow, landscape ? styles.scoreboardRaisedRowLandscape : null]}>
          {renderScoreTeam(scoreboardSides[0], false, true, landscape)}
          <View style={[styles.scoreboardRaisedClock, landscape ? styles.scoreboardRaisedClockLandscape : null]}>
            {renderClockFace(false, true, landscape)}
            {scoreboardShowPeriod && activeMatch ? (
              <Text
                style={[styles.scorePeriodInline, { color: colors.mutedForeground }]}
                testID="gameday-scoreboard-period"
              >
                {activeMatch.periodFormat === 'quarters' ? 'Quarter' : 'Half'} {getMatchPeriodNumber(activeMatch)}
              </Text>
            ) : null}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit match time"
              onPress={openClockEditor}
              style={[
                styles.scoreboardRaisedEditButton,
                landscape ? styles.scoreboardRaisedEditButtonLandscape : null,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
              testID="gameday-edit-clock"
            >
              <Feather name="edit-2" size={12} color={colors.foreground} />
            </Pressable>
          </View>
          {renderScoreTeam(scoreboardSides[1], false, true, landscape)}
        </View>
      ) : (
        <>
          <View
            style={[
              styles.scoreboardClockRow,
              scoreboardLayout === 'compact' ? styles.scoreboardClockRowCompact : null,
              landscape ? styles.scoreboardClockRowLandscape : null,
            landscape ? styles.scoreboardClockRowLandscapeCompact : null,
            ]}
          >
            {renderClockFace(scoreboardLayout === 'compact')}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit match time"
              onPress={openClockEditor}
              style={[
                styles.scoreboardEditButton,
                landscape ? styles.scoreboardEditButtonLandscape : null,
                { backgroundColor: colors.secondary, borderColor: colors.border },
              ]}
              testID="gameday-edit-clock"
            >
              <Feather name="edit-2" size={16} color={colors.foreground} />
            </Pressable>
          </View>
          <View style={styles.scoreboardScore}>
            {renderScoreTeam(scoreboardSides[0], scoreboardLayout === 'compact')}
            {scoreboardShowPeriod && activeMatch ? (
              <View style={styles.scorePeriod} testID="gameday-scoreboard-period">
                <Text style={[styles.scorePeriodText, { color: colors.mutedForeground }]}>
                  {activeMatch.periodFormat === 'quarters' ? 'Quarter' : 'Half'}
                </Text>
                <Text style={[styles.scorePeriodNumber, { color: colors.primary }]}>
                  {getMatchPeriodNumber(activeMatch)}
                </Text>
              </View>
            ) : null}
            {renderScoreTeam(scoreboardSides[1], scoreboardLayout === 'compact')}
          </View>
        </>
      )}
      {scoreboardQuickStats.length && matchTeamStats ? (
        <>
        <InsetDivider testID="gameday-scoreboard-quick-stats-divider" />
        <View
          style={styles.scoreboardQuickStats}
          testID="gameday-scoreboard-quick-stats"
        >
          {scoreboardQuickStats.map((stat) => {
            const option = SCOREBOARD_QUICK_STAT_OPTIONS.find(({ id }) => id === stat);
            const values = scoreboardSides.map(({ side }) => {
              const value = matchTeamStats[side][stat];
              return value == null ? '—' : String(value);
            });
            return (
            <View
              key={stat}
              style={[
                styles.scoreboardQuickStatRow,
                landscape ? styles.scoreboardQuickStatRowLandscape : null,
                { borderTopColor: colors.border },
              ]}
            >
                <Text style={[styles.scoreboardQuickStatValue, styles.scoreboardQuickStatSideValue, { color: colors.foreground }]}>
                  {values[0]}
                </Text>
                <Text style={[styles.scoreboardQuickStatLabel, { color: colors.mutedForeground }]}>
                  {option?.label ?? stat}
                </Text>
                <Text style={[styles.scoreboardQuickStatValue, styles.scoreboardQuickStatSideValue, { color: colors.foreground }]}>
                  {values[1]}
                </Text>
              </View>
            );
          })}
        </View>
        </>
      ) : null}
      {captainSummary ? (
        <Text
          numberOfLines={1}
          style={[styles.scoreboardCaptains, { color: colors.mutedForeground }]}
          testID="gameday-match-captains-summary"
        >
          Captains · {captainSummary}
        </Text>
      ) : null}
    </View>
  );
  const renderScoreTeam = (side: typeof scoreboardSides[number], compact = false, raised = false, landscape = false) => (
    <View key={side.side} style={[
      styles.scoreTeam,
      compact ? styles.scoreTeamCompact : null,
      raised ? styles.raisedScoreTeam : null,
    ]} testID={`gameday-score-team-${side.side}`}>
      <Text
        numberOfLines={1}
        style={[
          styles.scoreTeamName,
          landscape ? styles.scoreTeamNameLandscape : null,
          { color: colors.mutedForeground },
        ]}
        testID={`gameday-score-team-name-${side.side}`}
      >
        {side.label}
      </Text>
      <Text style={[
        styles.scoreNumber,
        compact ? styles.scoreNumberCompact : null,
        raised ? (compact ? styles.raisedScoreNumberCompact : styles.raisedScoreNumber) : null,
        landscape ? styles.raisedScoreNumberLandscape : null,
        { color: colors.foreground },
      ]} testID={`gameday-score-team-value-${side.side}`}>{side.score}</Text>
    </View>
  );

  return renderScoreboard(landscape);
}
