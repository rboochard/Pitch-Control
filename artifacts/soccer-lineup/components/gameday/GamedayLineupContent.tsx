import { Feather } from '@expo/vector-icons';
import type { Dispatch, SetStateAction } from 'react';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { InsetDivider } from '@/components/InsetDivider';
import { MatchLineupPlanner } from '@/components/MatchLineupPlanner';
import { MatchLineupMinutes } from '@/components/gameday/MatchLineupMinutes';
import { nestedSubmenuChoicePalette } from '@/components/submenuChoicePalette';
import { styles } from '@/components/gameday/gamedayStyles';
import {
  getMatchOnField,
  getMatchStartingLineup,
  type GameDayMatch,
} from '@/data/gameday';
import type { MatchLineupPlan } from '@/data/matchLineups';
import type { Formation, Player } from '@/data/squad';
import { getMatchLineupHistory } from '@/data/matchLineups';

type ColorPalette = ReturnType<typeof import('@/hooks/useColors').useColors>;

type GamedayLineupContentProps = {
  activeMatch: GameDayMatch | null;
  colors: ColorPalette;
  lineupIssue: string | null;
  players: Player[];
  updateCurrentMatch: (patch: Pick<GameDayMatch, 'absentPlayerIds'>) => void;
  openLineupForMatch: () => void;
  setStartingLineupPickerVisible: Dispatch<SetStateAction<boolean>>;
  savedStartingPlan: MatchLineupPlan | undefined;
  hasSavedMatchAssignments: boolean;
  startingLineupPreview: ReturnType<typeof getMatchStartingLineup>;
  matchLineupFormation: Formation;
  startingLineupHasUnavailablePlayer: boolean;
  hasStartingLineupSelection: boolean;
  onField: ReturnType<typeof getMatchOnField>;
  setSubstitutionModalInitialMode: Dispatch<SetStateAction<'current' | 'saved'>>;
  setSubstitutionModalVisible: Dispatch<SetStateAction<boolean>>;
  captainSummary: string;
  staleCaptainIds: string[];
  selectedCaptainIds: string[];
  openCaptainPicker: () => void;
  lineupInfoMode: 'history' | 'minutes';
  setLineupInfoMode: Dispatch<SetStateAction<'history' | 'minutes'>>;
  planOpenRequest: number;
  matchParticipants: { id: string; name: string }[];
};

export function GamedayLineupContent({
  activeMatch,
  colors,
  lineupIssue,
  players,
  updateCurrentMatch,
  openLineupForMatch,
  setStartingLineupPickerVisible,
  savedStartingPlan,
  hasSavedMatchAssignments,
  startingLineupPreview,
  matchLineupFormation,
  startingLineupHasUnavailablePlayer,
  hasStartingLineupSelection,
  onField,
  setSubstitutionModalInitialMode,
  setSubstitutionModalVisible,
  captainSummary,
  staleCaptainIds,
  selectedCaptainIds,
  openCaptainPicker,
  lineupInfoMode,
  setLineupInfoMode,
  planOpenRequest,
  matchParticipants,
}: GamedayLineupContentProps) {
  const renderMatchCaptains = () => {
    if (!activeMatch) return null;
    const readOnly = activeMatch.status === 'ended';
    return (
      <View style={styles.matchCaptainSection} testID="gameday-captains">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Assign captains. Current captains: ${captainSummary || 'none assigned'}${staleCaptainIds.length ? ', review required' : ''}`}
          accessibilityHint={readOnly ? 'Captain assignments are read-only after a match ends' : 'Choose up to three players from the starting lineup or bench'}
          accessibilityState={{ disabled: readOnly }}
          disabled={readOnly}
          onPress={openCaptainPicker}
          style={[
            styles.matchCaptainButton,
            {
              backgroundColor: colors.secondary,
              borderColor: colors.border,
              opacity: readOnly ? 0.68 : 1,
            },
          ]}
          testID="gameday-assign-captains"
        >
          <View style={[styles.matchCaptainIcon, { backgroundColor: colors.primarySoft }]}>
            <Text style={[styles.matchCaptainIconLetter, { color: colors.primary }]}>C</Text>
          </View>
          <View style={styles.matchCaptainButtonCopy}>
            <Text style={[styles.matchCaptainButtonTitle, { color: colors.foreground }]}>Assign Captains</Text>
            <Text
              numberOfLines={2}
              style={[
                styles.matchCaptainButtonSummary,
                { color: staleCaptainIds.length ? colors.destructive : colors.mutedForeground },
              ]}
              testID="gameday-captain-summary"
            >
              {captainSummary || 'None assigned'}{staleCaptainIds.length ? ' · Review needed' : ''}
            </Text>
          </View>
          <Text style={[styles.matchCaptainCount, { color: colors.mutedForeground }]} testID="gameday-captain-count">
            {selectedCaptainIds.length}/3
          </Text>
          <Feather name={readOnly ? 'lock' : 'chevron-right'} size={17} color={colors.mutedForeground} />
        </Pressable>
      </View>
    );
  };

  const renderLineupContent = () => activeMatch ? (
    <View style={styles.lineupSectionContent} testID="gameday-lineup-section">
      {lineupIssue ? <Text accessibilityRole="alert" style={[styles.body, { color: colors.destructive }]}>{lineupIssue}</Text> : null}
      {activeMatch.status === 'scheduled' ? (
            <>
              <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Unavailable</Text>
              <View style={styles.rosterChips}>
                {players.map((player) => {
                  const absent = activeMatch.absentPlayerIds.includes(player.id);
                  const name = player.nickname || player.firstName || player.lastName || 'Player';
                  const palette = nestedSubmenuChoicePalette(colors, absent);
                  return (
                    <Pressable
                      key={player.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: absent }}
                      accessibilityLabel={`${name}, ${absent ? 'unavailable' : 'available'}`}
                      onPress={() => updateCurrentMatch({
                        absentPlayerIds: absent
                          ? activeMatch.absentPlayerIds.filter((id) => id !== player.id)
                          : [...activeMatch.absentPlayerIds, player.id],
                      })}
                      style={[
                        styles.rosterChip,
                        styles.unavailablePlayerChip,
                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                      ]}
                      testID={`gameday-unavailable-player-${player.id}`}
                    >
                      <Text style={[
                        styles.rosterChipText,
                        styles.unavailablePlayerChipText,
                        { color: palette.textColor },
                      ]}>{absent ? '× ' : ''}{name}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <InsetDivider testID="gameday-lineup-divider-starting" />
              <View style={styles.startingLineupCard}>
                <View style={styles.startingLineupHeaderRow}>
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Starting lineup</Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Edit or create a lineup"
                    onPress={openLineupForMatch}
                    style={[styles.startingLineupEditButton, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                    testID="gameday-set-lineup"
                  >
                    <Feather name="edit-3" size={14} color={colors.primary} />
                    <Text style={[styles.startingLineupEditText, { color: colors.foreground }]}>Edit / Create</Text>
                  </Pressable>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Choose a saved starting lineup"
                  accessibilityHint="Opens the lineup picker"
                  testID="gameday-starting-lineup-toggle"
                  onPress={() => setStartingLineupPickerVisible(true)}
                  style={[
                    styles.startingLineupDropdown,
                    {
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <View style={styles.flex}>
                    <Text numberOfLines={1} style={[styles.startingLineupName, { color: colors.foreground }]}>
                      {savedStartingPlan?.name === 'Current pitch'
                        ? 'Current lineup'
                        : savedStartingPlan?.name ?? (hasSavedMatchAssignments
                          ? 'Current lineup'
                          : startingLineupPreview.length ? 'Current lineup preview' : 'Choose a saved lineup')}
                    </Text>
                    <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                      {startingLineupPreview.length} players · {matchLineupFormation.name} · {!hasStartingLineupSelection ? 'Not applied' : startingLineupHasUnavailablePlayer ? 'Review lineup' : 'Set for kickoff'}
                    </Text>
                  </View>
                  <Feather name="chevron-right" size={17} color={colors.mutedForeground} />
                </Pressable>
              </View>
              {startingLineupPreview.length === 0 ? (
                <Text style={[styles.body, { color: colors.mutedForeground }]}>
                  Select or create a lineup with available players before starting the match.
                </Text>
              ) : null}
              {renderMatchCaptains()}
            </>
          ) : (
            <>
              <View style={styles.liveLineupStatus}>
                <View style={styles.flex}>
                  <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Current lineup</Text>
                  <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                    {matchLineupFormation.name} · {onField.length} players on field
                  </Text>
                </View>
              </View>
              <View style={styles.lineupToolsActions} testID="gameday-live-lineup-actions">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Edit or create saved lineups"
                  onPress={openLineupForMatch}
                  style={[styles.lineupToolsAction, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                  testID="gameday-manage-saved-lineups"
                >
                  <Feather name="edit-3" size={14} color={colors.primary} />
                  <Text style={[styles.startingLineupEditText, { color: colors.foreground }]}>Edit / Create</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Choose a saved lineup for this match"
                  onPress={() => {
                    setSubstitutionModalInitialMode('saved');
                    setSubstitutionModalVisible(true);
                  }}
                  style={[styles.lineupToolsAction, { borderColor: colors.border, backgroundColor: colors.secondary }]}
                  testID="gameday-use-saved-lineup"
                >
                  <Feather name="folder" size={14} color={colors.primary} />
                  <Text style={[styles.startingLineupEditText, { color: colors.foreground }]}>Use saved lineup</Text>
                </Pressable>
              </View>
              {renderMatchCaptains()}
            </>
          )}
            {activeMatch.status !== 'scheduled' ? (
              <>
                <InsetDivider testID="gameday-lineup-divider-history" />
                <View style={styles.lineupInfoModeRow} testID="gameday-lineup-info-mode">
                  {([
                    ['history', 'History', 'clock'],
                    ['minutes', 'Minutes', 'bar-chart-2'],
                  ] as const).map(([id, label, icon]) => {
                    const selected = lineupInfoMode === id;
                    const palette = nestedSubmenuChoicePalette(colors, selected);
                    return (
                      <Pressable
                        key={id}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        onPress={() => setLineupInfoMode(id)}
                        style={[
                          styles.lineupInfoModeButton,
                          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                        ]}
                        testID={`gameday-lineup-info-${id}`}
                      >
                        <Feather name={icon} size={14} color={palette.textColor} />
                        <Text style={[styles.startingLineupEditText, { color: palette.textColor }]}>{label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                {lineupInfoMode === 'history' ? (
                  <>
                    <MatchLineupPlanner
                      key={activeMatch.id}
                      match={activeMatch}
                      openRequest={planOpenRequest}
                      allowPlanning={false}
                      inlineHistory
                    />
                    {!getMatchLineupHistory(activeMatch).length &&
                      !(activeMatch.lineupPlans ?? []).some((plan) => plan.timing !== 'start') ? (
                        <Text style={[styles.matchMenuSummaryText, { color: colors.mutedForeground }]}>
                          No lineup changes have been recorded yet.
                        </Text>
                      ) : null}
                  </>
                ) : (
                  <MatchLineupMinutes
                    match={activeMatch}
                    participants={matchParticipants}
                    onField={onField}
                  />
                )}
              </>
            ) : (
            <MatchLineupPlanner
              key={activeMatch.id}
              match={activeMatch}
              openRequest={planOpenRequest}
              allowPlanning={false}
            />
      )}
    </View>
  ) : null;

  return renderLineupContent();
}
