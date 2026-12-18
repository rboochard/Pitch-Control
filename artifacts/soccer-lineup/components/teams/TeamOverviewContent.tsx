import React from 'react';
import { Feather } from '@expo/vector-icons';
import { Switch, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { useColors } from '@/hooks/useColors';
import { nestedSubmenuChoicePalette, nestedSubmenuTogglePalette } from '@/components/submenuChoicePalette';
import { AGE_WEIGHT_PROFILE_OPTIONS } from '@/data/ageWeightProfiles';
import { titleCaseHeader } from '@/constants/typography';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { InsetDivider } from '@/components/InsetDivider';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';
import { EmptyStateCard } from '@/components/EmptyStateCard';
import { Jersey, KitColors } from '@/components/KitColors';
import { TeamVenueSettings } from '@/components/TeamVenueSettings';
import type { FieldKitOption, KitColors as KitColorsData } from '@/data/kit';
import { getDefaultHalfLengthMinutes } from '@/data/gameday';
import { TEAM_WARMUP_CATEGORIES, type TeamRecord, type TeamWarmupPlan } from '@/data/organizations';
import type { FootFitPreferences } from '@/data/footFitPreferences';
import type { SavedTeam } from '@/store/squadContextModel';
import { TeamWarmupSettings } from './TeamWarmupSettings';
import { styles } from './teamManagerStyles';
import {
  FOOT_FIT_GROUPS,
  FOOT_FIT_OPTIONS,
  FOOT_FIT_SIDES,
  TEAM_HELP,
  warmupPlanSummary,
  type TeamDetailSection,
  type TeamSettingsSection,
} from './teamManagerModel';


export function TeamOverviewContent({
  colors,
  kit,
  teamKitOptions,
  activeSquad,
  openSettingsSections,
  openTeamDetailSections,
  toggleSettingsSection,
  toggleTeamDetailSection,
  settingsSectionHeader,
  selectedAgeGroupLabel,
  ageGroup,
  setAgeGroup,
  agePickerOpen,
  setAgePickerOpen,
  agePickerPalette,
  selectedAgeProfile,
  setTeamHalfLengthMinutes,
  setTeamRatingsEnabled,
  setTeamFootFitPreferences,
  setTeamWarmupPlan,
  onHelp,
}: {
  colors: ReturnType<typeof useColors>;
  kit: KitColorsData;
  teamKitOptions: FieldKitOption[];
  activeSquad: TeamRecord | undefined;
  openSettingsSections: Set<TeamSettingsSection>;
  toggleSettingsSection: (section: TeamSettingsSection) => void;
  settingsSectionHeader: (section: TeamSettingsSection, title: string, summary: string) => React.ReactElement;
  selectedAgeGroupLabel: string;
  ageGroup: SavedTeam['ageGroup'];
  setAgeGroup: (ageGroup: SavedTeam['ageGroup']) => void;
  agePickerOpen: boolean;
  setAgePickerOpen: React.Dispatch<React.SetStateAction<boolean>>;
  agePickerPalette: ReturnType<typeof nestedSubmenuTogglePalette>;
  selectedAgeProfile: (typeof AGE_WEIGHT_PROFILE_OPTIONS)[number] | undefined;
  setTeamHalfLengthMinutes: (teamId: string, minutes: number | null) => void;
  setTeamRatingsEnabled: (teamId: string, enabled: boolean) => void;
  setTeamFootFitPreferences: (teamId: string, preferences: FootFitPreferences) => void;
  setTeamWarmupPlan: (teamId: string, warmupPlan: TeamWarmupPlan) => void;
  onHelp: (key: keyof typeof TEAM_HELP) => void;
  openTeamDetailSections: Set<TeamDetailSection>;
  toggleTeamDetailSection: (section: TeamDetailSection) => void;
}) {
  return (
        <View style={styles.teamMenuContent} testID="team-settings-container">
          <View
            style={styles.teamDetailDisclosure}
            testID="team-kits-card"
          >
            <RosterDisclosureHeader
              title="Team Kits"
              summary={`${kit.fieldKitCount ?? 3} field kits + goalkeeper`}
              expanded={openTeamDetailSections.has('kits')}
              onPress={() => toggleTeamDetailSection('kits')}
              testID="team-kits-card-toggle"
              accessory={!openTeamDetailSections.has('kits') ? (
                <View style={styles.teamKitPreview} testID="team-kits-jersey-preview">
                  {teamKitOptions.slice(0, 3).map((option) => (
                    <Jersey key={option.id} color={option.color} number={option.abbreviation} size={22} />
                  ))}
                  {teamKitOptions.length > 3 ? (
                    <Text style={[styles.teamKitPreviewMore, { color: colors.mutedForeground }]}>
                      +{teamKitOptions.length - 3}
                    </Text>
                  ) : null}
                  <Jersey color={kit.keeper} number="GK" size={22} />
                </View>
              ) : null}
            />
            {!openTeamDetailSections.has('kits') ? (
              null
            ) : (
              <View style={styles.settingsGroupContent}>
                <View style={styles.settingSection} testID="team-kits-setting">
                  <KitColors collapsible={false} showTitle={false} onHelp={() => onHelp('kit')} />
                </View>
              </View>
            )}
          </View>
          <InsetDivider testID="team-settings-divider-kits-venue" />
          <View
            style={styles.teamDetailDisclosure}
            testID="team-venue-card"
          >
            {activeSquad ? (
              <TeamVenueSettings
                key={activeSquad.id}
                team={activeSquad}
                toggleTestID="team-venue-card-toggle"
              />
            ) : null}
          </View>
          <InsetDivider testID="team-settings-divider-venue-match" />
          <View style={styles.teamSettingsSection}>
          <View style={styles.teamSettingsContent} testID="team-settings">
              <View style={styles.settingsGroup} testID="team-settings-group-match">
                {settingsSectionHeader(
                  'match',
                  'Match timing',
                  `${selectedAgeGroupLabel} · ${activeSquad?.halfLengthMinutes ?? getDefaultHalfLengthMinutes(ageGroup)} min halves`,
                )}
                {openSettingsSections.has('match') ? <View style={styles.settingsGroupContent}>
                  <View style={styles.settingSection} testID="team-age-profile">
                    <View style={styles.agePickerRow} testID="team-age-picker-row">
                      <View style={styles.settingTitleRow}>
                        <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Age Group')}</Text>
                        <HelpTooltip
                          title="Age group"
                          message={`${selectedAgeProfile?.description ?? 'Use the default age profile.'} This profile applies only to this season roster.`}
                          testID="team-age-help"
                        />
                      </View>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Age group: ${selectedAgeGroupLabel}`}
                        accessibilityState={{ expanded: agePickerOpen }}
                        aria-expanded={agePickerOpen}
                        onPress={() => setAgePickerOpen((open) => !open)}
                        style={[
                          styles.agePickerButton,
                          {
                            backgroundColor: agePickerPalette.backgroundColor,
                            borderColor: agePickerPalette.borderColor,
                          },
                        ]}
                        testID="age-group-picker-toggle"
                      >
                        <Text style={[styles.agePickerButtonText, { color: colors.foreground }]}>
                          {selectedAgeGroupLabel}
                        </Text>
                        <Feather name={agePickerOpen ? 'chevron-up' : 'chevron-down'} size={17} color={agePickerPalette.chevronColor} />
                      </Pressable>
                    </View>
                    {agePickerOpen ? (
                      <View style={[styles.agePickerOptions, { backgroundColor: colors.background, borderColor: colors.border }]}>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected: ageGroup === null }}
                          onPress={() => {
                            setAgeGroup(null);
                            setAgePickerOpen(false);
                          }}
                          style={[
                            styles.agePickerOption,
                            {
                              backgroundColor: nestedSubmenuChoicePalette(colors, ageGroup === null).backgroundColor,
                              borderColor: nestedSubmenuChoicePalette(colors, ageGroup === null).borderColor,
                            },
                          ]}
                          testID="age-group-default"
                        >
                          <Text style={[styles.agePickerOptionText, { color: nestedSubmenuChoicePalette(colors, ageGroup === null).textColor }]}>
                            Default
                          </Text>
                          {ageGroup === null ? <Feather name="check" size={16} color={colors.primaryForeground} /> : null}
                        </Pressable>
                        {AGE_WEIGHT_PROFILE_OPTIONS.map((option) => {
                          const selected = ageGroup === option.id;
                          const palette = nestedSubmenuChoicePalette(colors, selected);
                          return (
                            <Pressable
                              key={option.id}
                              accessibilityRole="button"
                              accessibilityLabel={`${option.label}: ${option.description}`}
                              accessibilityState={{ selected }}
                              onPress={() => {
                                setAgeGroup(option.id);
                                setAgePickerOpen(false);
                              }}
                              style={[
                                styles.agePickerOption,
                                { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                              ]}
                              testID={`age-group-${option.id}`}
                            >
                              <Text style={[styles.agePickerOptionText, { color: palette.textColor }]}>{option.label}</Text>
                              {selected ? <Feather name="check" size={16} color={colors.primaryForeground} /> : null}
                            </Pressable>
                          );
                        })}
                      </View>
                    ) : null}
                  </View>
                  {activeSquad ? (
                    <View
                      key={`${activeSquad.id}:${ageGroup ?? 'default'}:${activeSquad.halfLengthMinutes ?? 'age'}`}
                      style={styles.settingSection}
                      testID="team-period-length"
                    >
                      <View style={styles.periodLengthControlRow} testID="team-period-length-row">
                        <View style={styles.settingTitleRow}>
                          <Text style={[styles.title, { color: colors.foreground }]} testID="team-period-length-label">Half length</Text>
                          <HelpTooltip
                            title="Match period length"
                            message="Age group supplies the starting value. Change this team setting to match your competition rules. For quarters, each quarter is half the selected half length."
                            testID="team-period-length-help"
                          />
                        </View>
                        <View style={styles.periodLengthRow}>
                          <TextInput
                            accessibilityLabel="Minutes per half"
                            defaultValue={String(activeSquad.halfLengthMinutes ?? getDefaultHalfLengthMinutes(ageGroup))}
                            keyboardType="number-pad"
                            maxLength={2}
                            onEndEditing={(event) => {
                              const text = event.nativeEvent.text.trim();
                              if (!text) {
                                setTeamHalfLengthMinutes(activeSquad.id, null);
                                return;
                              }
                              const minutes = Number(text);
                              if (Number.isInteger(minutes) && minutes >= 5 && minutes <= 60) {
                                setTeamHalfLengthMinutes(activeSquad.id, minutes);
                              }
                            }}
                            selectTextOnFocus
                            style={[styles.periodLengthInput, { backgroundColor: colors.secondary, borderColor: colors.border, color: colors.foreground }]}
                            testID="team-period-length-input"
                          />
                          <Text style={[styles.hint, { color: colors.mutedForeground, marginTop: 0 }]} testID="team-period-length-unit">min</Text>
                          {activeSquad.halfLengthMinutes != null ? (
                            <Pressable
                              accessibilityRole="button"
                              accessibilityLabel="Use age group default"
                              onPress={() => setTeamHalfLengthMinutes(activeSquad.id, null)}
                              style={[styles.resetPeriodLength, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                              testID="team-period-length-reset"
                            >
                              <Feather name="rotate-ccw" size={14} color={colors.primary} />
                            </Pressable>
                          ) : null}
                        </View>
                        <Text style={[styles.ageDefaultInline, { color: colors.mutedForeground }]} testID="team-period-length-age-default">
                          Age default: {getDefaultHalfLengthMinutes(ageGroup)} min
                        </Text>
                      </View>
                    </View>
                  ) : null}
                </View> : null}
              </View>
              <InsetDivider testID="team-settings-divider-players" />
              <View style={styles.settingsGroup} testID="team-settings-group-players">
                {settingsSectionHeader(
                  'players',
                  'Player evaluation',
                  `Ratings ${activeSquad?.includeRatings ? 'on' : 'off'} · Foot preferences`,
                )}
                {openSettingsSections.has('players') ? <View style={styles.settingsGroupContent}>
                  {activeSquad ? <View style={styles.settingSection} testID="team-rating-setting">
                    <View style={styles.row}>
                      <View style={[styles.copy, styles.settingTitleRow]}>
                        <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Player Ratings')}</Text>
                        <HelpTooltip
                          title="Player ratings"
                          message="Turning ratings off disables rating entry, roster scores, player-fit suggestions, formation rankings, and rating-based auto-fill for this team."
                          testID="team-ratings-help"
                        />
                      </View>
                      <Switch
                        value={activeSquad.includeRatings}
                        onValueChange={(enabled) => setTeamRatingsEnabled(activeSquad.id, enabled)}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        thumbColor={colors.primaryForeground}
                        accessibilityLabel="Include player ratings for this team"
                        testID="team-include-ratings"
                      />
                    </View>
                  </View> : null}
                  {activeSquad ? <InsetDivider testID="team-player-fit-divider" /> : null}
                  {activeSquad ? <View style={styles.settingSection} testID="team-position-fit-preferences">
                    <View style={styles.settingTitleRow}>
                      <Text style={[styles.title, { color: colors.foreground }]}>{titleCaseHeader('Foot Preferences')}</Text>
                      <HelpTooltip
                        title="Position fit preferences"
                        message={TEAM_HELP.autoFill.text}
                        testID="team-auto-fill-help"
                      />
                    </View>
                    {FOOT_FIT_GROUPS.map((group, groupIndex) => (
                      <React.Fragment key={group.id}>
                        {groupIndex > 0 ? <InsetDivider testID={`team-foot-fit-divider-${group.id}`} /> : null}
                        <View style={styles.footFitGroup} testID={`team-foot-fit-${group.id}`}>
                          <Text style={[styles.footFitGroupTitle, { color: colors.foreground }]}>{group.label}</Text>
                          {FOOT_FIT_SIDES.map((side) => (
                            <View key={side.id} style={styles.footFitRow}>
                              <Text style={[styles.footFitSide, { color: colors.mutedForeground }]}>{side.label}</Text>
                              <View style={styles.footFitOptions}>
                                {FOOT_FIT_OPTIONS.map((option) => {
                                  const selected = (activeSquad.footFitPreferences?.[group.id]?.[side.id] ?? 'neutral') === option.id;
                                  const palette = nestedSubmenuChoicePalette(colors, selected);
                                  return (
                                    <Pressable
                                      key={option.id}
                                      accessibilityRole="button"
                                      accessibilityLabel={`${group.label}, ${side.label}: ${option.accessibilityLabel}`}
                                      accessibilityState={{ selected }}
                                      aria-pressed={selected}
                                      onPress={() => {
                                        const currentPreferences: FootFitPreferences = activeSquad.footFitPreferences ?? {
                                          backs: { left: 'neutral', right: 'neutral' },
                                          wideMidfielders: { left: 'neutral', right: 'neutral' },
                                          wingers: { left: 'neutral', right: 'neutral' },
                                        };
                                        const preferences: FootFitPreferences = {
                                          ...currentPreferences,
                                          [group.id]: {
                                            ...currentPreferences[group.id],
                                            [side.id]: option.id,
                                          },
                                        };
                                        setTeamFootFitPreferences(activeSquad.id, preferences);
                                      }}
                                      style={[
                                        styles.footFitOption,
                                        { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
                                      ]}
                                      testID={`team-foot-fit-${group.id}-${side.id}-${option.id}`}
                                    >
                                      <Text style={[styles.footFitOptionText, { color: palette.textColor }]}>{option.label}</Text>
                                    </Pressable>
                                  );
                                })}
                              </View>
                            </View>
                          ))}
                        </View>
                      </React.Fragment>
                    ))}
                  </View> : null}
                </View> : null}
              </View>
              <InsetDivider testID="team-settings-divider-warmups" />
              <View style={styles.settingsGroup} testID="team-settings-group-warmups">
                {settingsSectionHeader(
                  'warmups',
                  'Pregame warmups',
                  warmupPlanSummary(activeSquad),
                )}
                {openSettingsSections.has('warmups') ? (
                  <View style={styles.settingsGroupContent}>
                    <TeamWarmupSettings team={activeSquad} colors={colors} setTeamWarmupPlan={setTeamWarmupPlan} />
                  </View>
                ) : null}
              </View>
          </View>
        </View>
        </View>
  );
}
