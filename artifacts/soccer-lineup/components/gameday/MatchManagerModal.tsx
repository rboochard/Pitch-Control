import React, { type Dispatch, type SetStateAction } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { DateTimePickerButton } from '@/components/DateTimePickerButton';
import { InsetDivider } from '@/components/InsetDivider';
import { submenuChoicePalette, submenuTogglePalette } from '@/components/submenuChoicePalette';
import { formatIsoDate, parseDisplayDate } from '@/data/dateFormat';
import type { AppDateFormat } from '@/data/dateFormat';
import { MATCH_PERIOD_OPTIONS, type GameDayMatch } from '@/data/gameday';
import { getFieldKitOptions } from '@/data/kit';
import { generateTeamAbbreviation } from '@/data/organizations';
import { getRestartRule, type ClubRestartRules } from '@/data/restartRules';
import { formationDisplayName, type Formation } from '@/data/squad';
import type { ScoreboardLabelMode } from '@/data/scoreboardDisplay';
import type { useColors } from '@/hooks/useColors';
import type { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import type { SavedTeam, SquadData } from '@/store/squadContextModel';
import { formatPickerTime, localDateToIso, parseMatchTime } from './gamedayHelpers';
import { styles } from './gamedayStyles';

type MatchUpdatePatch = Partial<Pick<GameDayMatch, 'opponentId' | 'opponentName' | 'opponentAbbreviation' | 'date' | 'time' | 'location' | 'locationMapsUrl' | 'opponentFormationId' | 'teamSide' | 'kitChoice' | 'periodFormat' | 'opponentRoster' | 'absentPlayerIds' | 'captainPlayerIds' | 'lineupFormationId' | 'starterAssignments'>>;

export function MatchManagerModal({
  activeMatch,
  activeRoster,
  addOpponentPlayer,
  chooseMatchSide,
  clubRestartRules,
  colors,
  compactCardStyle,
  dateDraft,
  dateFormat,
  dateInputIssue,
  formationOptions,
  isAddingMatch,
  kit,
  manageMatchVisible,
  matchDetailsExpanded,
  matchDetailsScrollMaxHeight,
  matchSheetMaxHeight,
  openMatchMap,
  opponentDetailsExpanded,
  opponentPlayerDraft,
  removeCurrentMatch,
  removeOpponentPlayer,
  scoreboardLabelMode,
  setDateDraft,
  setDateInputIssue,
  setIsAddingMatch,
  setManageMatchVisible,
  setMatchDetailsExpanded,
  setOpponentDetailsExpanded,
  setOpponentManagerVisible,
  setOpponentPlayerDraft,
  updateCurrentMatch,
}: {
  activeMatch: GameDayMatch;
  activeRoster: SavedTeam | undefined;
  addOpponentPlayer: () => void;
  chooseMatchSide: (teamSide: 'home' | 'away') => void;
  clubRestartRules: ClubRestartRules;
  colors: ReturnType<typeof useColors>;
  compactCardStyle: ReturnType<typeof useCompactCardStyle>;
  dateDraft: string;
  dateFormat: AppDateFormat;
  dateInputIssue: boolean;
  formationOptions: Formation[];
  isAddingMatch: boolean;
  kit: SquadData['kit'];
  manageMatchVisible: boolean;
  matchDetailsExpanded: boolean;
  matchDetailsScrollMaxHeight: number;
  matchSheetMaxHeight: number;
  openMatchMap: () => void;
  opponentDetailsExpanded: boolean;
  opponentPlayerDraft: string;
  removeCurrentMatch: () => void;
  removeOpponentPlayer: (name: string) => void;
  scoreboardLabelMode: ScoreboardLabelMode;
  setDateDraft: Dispatch<SetStateAction<string>>;
  setDateInputIssue: Dispatch<SetStateAction<boolean>>;
  setIsAddingMatch: Dispatch<SetStateAction<boolean>>;
  setManageMatchVisible: Dispatch<SetStateAction<boolean>>;
  setMatchDetailsExpanded: Dispatch<SetStateAction<boolean>>;
  setOpponentDetailsExpanded: Dispatch<SetStateAction<boolean>>;
  setOpponentManagerVisible: Dispatch<SetStateAction<boolean>>;
  setOpponentPlayerDraft: Dispatch<SetStateAction<string>>;
  updateCurrentMatch: (patch: MatchUpdatePatch) => void;
}) {
  return (
    <>
            <Modal
              visible={manageMatchVisible}
              transparent
              animationType="fade"
              onRequestClose={() => {
                setManageMatchVisible(false);
                setIsAddingMatch(false);
              }}
            >
              <View style={styles.modalOverlay}>
                <Pressable accessibilityLabel="Close match manager" onPress={() => { setManageMatchVisible(false); setIsAddingMatch(false); }} style={StyleSheet.absoluteFill} />
                <View
                  testID="gameday-match-manager"
                  style={[
                    styles.matchSheet,
                    {
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                      maxHeight: matchSheetMaxHeight,
                    },
                  ]}
                >
                  <View style={styles.sheetHeader}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]}>{isAddingMatch ? 'Add Match' : 'Edit Match'}</Text>
                    <Pressable accessibilityLabel="Close match manager" onPress={() => { setManageMatchVisible(false); setIsAddingMatch(false); }} hitSlop={8}>
                      <Feather name="x" size={20} color={colors.mutedForeground} />
                    </Pressable>
                  </View>
                  <KeyboardAwareScrollViewCompat
                    keyboardShouldPersistTaps="handled"
                    style={[
                      styles.manageMatchScroll,
                      { maxHeight: matchDetailsScrollMaxHeight },
                    ]}
                    contentContainerStyle={styles.manageMatchContent}
                    testID="gameday-match-manager-scroll"
                  >
                <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: matchDetailsExpanded }}
                    onPress={() => setMatchDetailsExpanded((expanded) => !expanded)}
                    style={[
                      styles.sectionToggle,
                      {
                        backgroundColor: submenuTogglePalette(colors, matchDetailsExpanded).backgroundColor,
                        borderColor: submenuTogglePalette(colors, matchDetailsExpanded).borderColor,
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                      },
                    ]}
                    testID="match-details-toggle"
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Match details</Text>
                      {!matchDetailsExpanded ? (
                        <Text style={[styles.body, { color: colors.mutedForeground }]}>
                          {[activeMatch.opponentName.trim() || 'Opponent TBD', activeMatch.teamSide === 'home' ? 'Home' : 'Away', MATCH_PERIOD_OPTIONS.find(({ id }) => id === activeMatch.periodFormat)?.label, activeMatch.date ? formatIsoDate(activeMatch.date, dateFormat) : null, activeMatch.time, activeMatch.location, activeMatch.opponentFormationId ? formationDisplayName(activeMatch.opponentFormationId) : null].filter(Boolean).join(' · ')}
                        </Text>
                      ) : null}
                    </View>
                    <Feather
                      name={matchDetailsExpanded ? 'chevron-up' : 'chevron-down'}
                      size={18}
                      color={submenuTogglePalette(colors, matchDetailsExpanded).chevronColor}
                    />
                  </Pressable>
                  {matchDetailsExpanded ? <>
                  <View style={styles.fieldHeadingRow}>
                    <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Opponent Team</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Choose or add a saved opponent"
                      onPress={() => setOpponentManagerVisible(true)}
                      style={[styles.opponentsButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                      testID="gameday-opponents"
                    >
                      <Feather name="users" size={15} color={colors.primary} />
                      <Text style={[styles.opponentsButtonText, { color: colors.foreground }]}>Opponents</Text>
                    </Pressable>
                  </View>
                  <TextInput
                    value={activeMatch.opponentName}
                    onChangeText={(opponentName) => {
                      const oldGeneratedCode = generateTeamAbbreviation(activeMatch.opponentName);
                      const shouldRegenerateCode = !activeMatch.opponentAbbreviation ||
                        activeMatch.opponentAbbreviation === oldGeneratedCode;
                      updateCurrentMatch({
                        opponentName,
                        ...(opponentName !== activeMatch.opponentName
                          ? {
                              opponentId: null,
                              ...(activeMatch.teamSide === 'away'
                                ? { location: '', locationMapsUrl: '' }
                                : {}),
                            }
                          : {}),
                        ...(shouldRegenerateCode
                          ? { opponentAbbreviation: generateTeamAbbreviation(opponentName) }
                          : {}),
                      });
                    }}
                    placeholder="Team name"
                    placeholderTextColor={colors.mutedForeground}
                    maxLength={72}
                    style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                    testID="gameday-opponent-name"
                  />
                  {scoreboardLabelMode === 'abbreviation' ? (
                    <>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Opponent code · 3–4</Text>
                      <TextInput
                        value={activeMatch.opponentAbbreviation}
                        onChangeText={(value) => updateCurrentMatch({
                          opponentAbbreviation: value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4),
                        })}
                        placeholder="Generated from opponent name"
                        placeholderTextColor={colors.mutedForeground}
                        maxLength={4}
                        autoCapitalize="characters"
                        autoCorrect={false}
                        style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                        testID="gameday-opponent-code"
                      />
                    </>
                  ) : null}
                  <View style={styles.fieldRow}>
                    <View testID="gameday-date-column" style={[styles.fieldColumn, styles.dateColumn]}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Date</Text>
                      <View style={styles.pickerInputRow}>
                        <TextInput
                          value={dateDraft}
                          onChangeText={(value) => {
                            setDateDraft(value);
                            setDateInputIssue(false);
                            if (!value.trim()) updateCurrentMatch({ date: '' });
                            else {
                              const isoDate = parseDisplayDate(value, dateFormat);
                              if (isoDate) updateCurrentMatch({ date: isoDate });
                            }
                          }}
                          onEndEditing={() => {
                            const parsed = parseDisplayDate(dateDraft, dateFormat);
                            if (dateDraft.trim() && !parsed) {
                              setDateInputIssue(true);
                              setDateDraft(activeMatch.date ? formatIsoDate(activeMatch.date, dateFormat) : '');
                            } else if (parsed) setDateDraft(formatIsoDate(parsed, dateFormat));
                          }}
                          placeholder={dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'}
                          placeholderTextColor={colors.mutedForeground}
                          maxLength={10}
                          autoCapitalize="none"
                          keyboardType="numbers-and-punctuation"
                          style={[styles.input, styles.pickerTextInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                          testID="gameday-date"
                        />
                        <DateTimePickerButton
                          value={activeMatch.date ? new Date(`${activeMatch.date}T12:00:00`) : new Date()}
                          mode="date"
                          label="Choose match date"
                          onSelect={(selected) => {
                            const isoDate = localDateToIso(selected);
                            setDateDraft(formatIsoDate(isoDate, dateFormat));
                            setDateInputIssue(false);
                            updateCurrentMatch({ date: isoDate });
                          }}
                          testID="gameday-date-picker"
                        />
                      </View>
                    </View>
                    <View testID="gameday-time-column" style={[styles.fieldColumn, styles.timeColumn]}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Time</Text>
                      <View style={styles.pickerInputRow}>
                        <TextInput
                          value={activeMatch.time}
                          onChangeText={(time) => updateCurrentMatch({ time })}
                          placeholder="h:mm AM"
                          placeholderTextColor={colors.mutedForeground}
                          maxLength={12}
                          keyboardType="numbers-and-punctuation"
                          style={[styles.input, styles.pickerTextInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                          testID="gameday-time"
                        />
                        <DateTimePickerButton
                          value={parseMatchTime(activeMatch.time)}
                          mode="time"
                          label="Choose kickoff time"
                          onSelect={(selected) => updateCurrentMatch({ time: formatPickerTime(selected) })}
                          testID="gameday-time-picker"
                        />
                      </View>
                    </View>
                  </View>
                  <View style={styles.matchRoleAndKit}>
                    <View style={styles.sideColumn}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Our team is</Text>
                      <View style={styles.matchRoleOptions}>
                        {(['home', 'away'] as const).map((side) => {
                          const selected = activeMatch.teamSide === side;
                          const palette = submenuChoicePalette(colors, selected);
                          return (
                            <Pressable
                              key={side}
                              accessibilityRole="button"
                              accessibilityLabel={`Our team is ${side}`}
                              accessibilityState={{ selected }}
                              onPress={() => chooseMatchSide(side)}
                              style={[
                                styles.periodOption,
                                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                              ]}
                              testID={`gameday-side-${side}`}
                            >
                              <Text numberOfLines={1} style={[styles.periodOptionText, { color: palette.textColor }]}>
                                {side === 'home' ? 'Home' : 'Away'}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                    <View style={styles.kitColumn}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Kit</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.kitChoiceOptions}>
                        {getFieldKitOptions(kit).map((option) => {
                          const selected = activeMatch.kitChoice === option.id;
                          const palette = submenuChoicePalette(colors, selected);
                          return (
                            <Pressable
                              key={option.id}
                              accessibilityRole="button"
                              accessibilityLabel={`Kit ${option.label}, ${option.abbreviation}`}
                              accessibilityState={{ selected }}
                              onPress={() => updateCurrentMatch({ kitChoice: option.id })}
                              style={[
                                styles.kitChoiceOption,
                                {
                                  backgroundColor: palette.backgroundColor,
                                  borderColor: palette.borderColor,
                                },
                              ]}
                              testID={`gameday-kit-${option.id}`}
                            >
                              <View style={[styles.kitColorDot, { backgroundColor: option.color }]} />
                              <Text style={[styles.periodOptionText, { color: palette.textColor }]}>
                                {option.abbreviation}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                  </View>
                  {dateInputIssue ? (
                    <Text style={[styles.body, { color: colors.destructive }]}>
                      Enter a valid date as {dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'}.
                    </Text>
                  ) : null}
                  <View style={styles.fieldHeadingRow}>
                    <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Location</Text>
                    {activeMatch.location || activeMatch.locationMapsUrl ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Open match location in Maps"
                        onPress={openMatchMap}
                        style={styles.mapLinkButton}
                        testID="gameday-open-map"
                      >
                        <Feather name="map-pin" size={16} color={colors.primary} />
                      </Pressable>
                    ) : null}
                  </View>
                  <View style={styles.locationInputRow}>
                    <TextInput
                      value={activeMatch.location}
                      onChangeText={(location) => updateCurrentMatch({ location, locationMapsUrl: '' })}
                      placeholder="Field or venue"
                      placeholderTextColor={colors.mutedForeground}
                      maxLength={160}
                      style={[styles.input, styles.locationInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                      testID="gameday-location"
                    />
                  </View>
                  </> : null}
                </View>

                {matchDetailsExpanded ? <>
                <View style={[compactCardStyle(styles.card), { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: opponentDetailsExpanded }}
                    onPress={() => setOpponentDetailsExpanded((expanded) => !expanded)}
                    style={[
                      styles.sectionToggle,
                      {
                        backgroundColor: submenuTogglePalette(colors, opponentDetailsExpanded).backgroundColor,
                        borderColor: submenuTogglePalette(colors, opponentDetailsExpanded).borderColor,
                        borderWidth: 1,
                        borderRadius: 10,
                        paddingHorizontal: 10,
                        paddingVertical: 8,
                      },
                    ]}
                    testID="gameday-opponent-details-toggle"
                  >
                    <View style={styles.flex}>
                      <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Opponent details</Text>
                      <Text numberOfLines={1} style={[styles.body, { color: colors.mutedForeground }]}>
                        {activeMatch.opponentFormationId
                          ? formationDisplayName(activeMatch.opponentFormationId)
                          : 'Formation not set'}
                        {' · '}
                        {activeMatch.opponentRoster.length
                          ? `${activeMatch.opponentRoster.length} roster ${activeMatch.opponentRoster.length === 1 ? 'player' : 'players'}`
                          : 'No roster players'}
                      </Text>
                    </View>
                    <Feather
                      name={opponentDetailsExpanded ? 'chevron-up' : 'chevron-down'}
                      size={20}
                      color={submenuTogglePalette(colors, opponentDetailsExpanded).chevronColor}
                    />
                  </Pressable>
                  {opponentDetailsExpanded ? (
                    <>
                    <InsetDivider testID="gameday-opponent-details-divider" />
                    <View style={styles.opponentDetailsContent}>
                      <View style={styles.opponentDetailGroup}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Formation</Text>
                        <View style={styles.formationGrid}>
                          {formationOptions.map((formation) => {
                            const selected = formation.id === activeMatch.opponentFormationId;
                            const palette = submenuChoicePalette(colors, selected);
                            return (
                              <Pressable
                                key={formation.id}
                                accessibilityRole="button"
                                accessibilityState={{ selected }}
                                onPress={() => updateCurrentMatch({ opponentFormationId: formation.id })}
                                style={[
                                  styles.formationOption,
                                  {
                                    backgroundColor: palette.backgroundColor,
                                    borderColor: palette.borderColor,
                                  },
                                ]}
                                testID={`opponent-formation-${formation.id}`}
                              >
                                <Text style={[styles.formationText, { color: palette.textColor }]}>
                                  {formation.name}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>
                      <InsetDivider testID="gameday-opponent-roster-divider" />
                      <View style={[styles.opponentDetailGroup, styles.opponentRosterGroup]}>
                        <Text style={[styles.fieldLabel, { color: colors.foreground }]}>Roster</Text>
                        <Text style={[styles.body, { color: colors.mutedForeground }]}>
                          Optional. Add names or jersey numbers for match notes.
                        </Text>
                        <View style={styles.addRosterRow}>
                          <TextInput
                            value={opponentPlayerDraft}
                            onChangeText={setOpponentPlayerDraft}
                            placeholder="Player name or #"
                            placeholderTextColor={colors.mutedForeground}
                            maxLength={48}
                            returnKeyType="done"
                            onSubmitEditing={addOpponentPlayer}
                            style={[styles.input, styles.flex, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.background }]}
                            testID="opponent-roster-input"
                          />
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Add opponent player"
                            onPress={addOpponentPlayer}
                            style={[styles.addButton, { backgroundColor: colors.secondary }]}
                            testID="opponent-roster-add"
                          >
                            <Feather name="plus" size={20} color={colors.primary} />
                          </Pressable>
                        </View>
                        {activeMatch.opponentRoster.length ? (
                          <View style={styles.rosterChips}>
                            {activeMatch.opponentRoster.map((name) => (
                              <View key={name} style={[styles.rosterChip, { backgroundColor: colors.background, borderColor: colors.border }]}>
                                <Text style={[styles.rosterChipText, { color: colors.foreground }]}>{name}</Text>
                                <Pressable
                                  accessibilityRole="button"
                                  accessibilityLabel={`Remove ${name} from opponent roster`}
                                  onPress={() => removeOpponentPlayer(name)}
                                  hitSlop={7}
                                >
                                  <Feather name="x" size={14} color={colors.mutedForeground} />
                                </Pressable>
                              </View>
                            ))}
                          </View>
                        ) : (
                          <Text style={[styles.emptyRoster, { color: colors.mutedForeground }]}>No opponent players added</Text>
                        )}
                      </View>
                    </View>
                    </>
                  ) : null}
                </View>

                <Pressable
                  accessibilityRole="button"
                  onPress={removeCurrentMatch}
                  style={styles.deleteMatchButton}
                  testID="gameday-delete-match"
                >
                  <Feather name="trash-2" size={16} color={colors.destructive} />
                  <Text style={[styles.deleteText, { color: colors.destructive }]}>Delete match</Text>
                </Pressable>
                <Pressable accessibilityRole="button" testID="gameday-match-details-done" onPress={() => { setMatchDetailsExpanded(false); setManageMatchVisible(false); setIsAddingMatch(false); }} style={[styles.doneButton, { backgroundColor: colors.secondary }]}>
                  <Text style={[styles.actionButtonText, { color: colors.foreground }]}>Done</Text>
                </Pressable>
                </> : null}
                  </KeyboardAwareScrollViewCompat>
                </View>
              </View>
            </Modal>
    </>
  );
}
