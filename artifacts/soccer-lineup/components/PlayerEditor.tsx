import { Feather } from '@expo/vector-icons';
import { rankPositionFits } from '@/data/recommendations';
import { useMemo, useRef, useState } from 'react';
import { Alert, Modal, Platform, ScrollView, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { PlayerBadges } from '@/components/PlayerBadges';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { EditorSectionHeader } from '@/components/EditorSectionHeader';
import { HelpTooltip } from '@/components/HelpTooltip';
import { InsetDivider } from '@/components/InsetDivider';
import { useColors } from '@/hooks/useColors';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { useSquad } from '@/store/SquadContext';
import { getRatingColor, getRatingTrackColor, ratingScale } from '@/constants/ratingScale';
import { PositionMatrix } from '@/components/playerEditor/PlayerEditorPositionMatrix';
import { RatingBadge, RatingSlider } from '@/components/playerEditor/PlayerEditorRatingControls';
import { styles } from '@/components/playerEditor/playerEditorStyles';
import {
  CATEGORY_LABELS,
  withPositionEligibility,
  RATING_ATTRIBUTES,
  createPlayer,
  getCategoryRatings,
  getOverallRating,
  type Player,
  type PositionCode,
  type RatingCategory,
} from '@/data/squad';

interface PlayerEditorProps {
  initialPlayer: Player | null;
  players: Player[];
  includeRatings?: boolean;
  onClose: () => void;
  onSave: (player: Player) => void;
  onDelete?: (playerId: string) => void;
}

const FOOT_OPTIONS = [
  { field: 'leftFoot', label: 'Left' },
  { field: 'rightFoot', label: 'Right' },
] as const;

const POSITION_LINEUP_ORDER: PositionCode[] = [
  'GK',
  'LWB', 'LB', 'CB', 'RB', 'RWB',
  'LM', 'CDM', 'CM', 'CAM', 'RM',
  'LW', 'CF', 'ST', 'RW',
];

function copyPlayer(player: Player | null): Player {
  if (!player) return createPlayer();
  return withPositionEligibility({
    ...player,
    preferredPositions: [...player.preferredPositions],
    coachPositions: [...player.coachPositions],
    ratings: { ...player.ratings },
  });
}

export function PlayerEditor({
  initialPlayer,
  players,
  includeRatings = true,
  onClose,
  onSave,
  onDelete,
}: PlayerEditorProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { formation, tactics, modelProfile, savedTeams, activeTeamId, teams } = useSquad();
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const tacticalContext = useMemo(() => ({
    formationId: formation.id,
    tactics,
    modelProfile,
    footFitPreferences: activeTeam?.footFitPreferences,
  }), [formation.id, tactics, modelProfile, activeTeam?.footFitPreferences]);
  const [allPositionGroupsExpanded, setAllPositionGroupsExpanded] = useState<{ expanded: boolean } | undefined>();
  const [player, setPlayer] = useState<Player>(() => copyPlayer(initialPlayer));
  const [validationMessage, setValidationMessage] = useState<string | null>(
    null,
  );
  const isEditing = initialPlayer !== null;
  const categoryRatings = getCategoryRatings(player.ratings);
  const topPositionFits = useMemo(
    () => {
      if (!includeRatings) return [];
      const lineupOrder = new Map<PositionCode, number>();
      let slotIndex = 0;
      formation.rows.forEach((row) => row.slots.forEach(({ code }) => {
        if (!lineupOrder.has(code)) lineupOrder.set(code, slotIndex);
        slotIndex += 1;
      }));
      return rankPositionFits(player, tacticalContext)
        .slice(0, 3)
        .map((fit, rank) => ({ fit, rank: rank + 1 }))
        .sort((first, second) =>
          (lineupOrder.get(first.fit.code) ?? Number.POSITIVE_INFINITY)
          - (lineupOrder.get(second.fit.code) ?? Number.POSITIVE_INFINITY));
    },
    [includeRatings, player, tacticalContext, formation.rows],
  );
  const positionSummary = [
    `${player.primaryPosition ? `Primary ${player.primaryPosition}` : 'Primary not set'} · Player ${player.preferredPositions.length} · Coach ${player.coachPositions.length}`,
    includeRatings
      ? topPositionFits.length
        ? `Top fits: ${topPositionFits.map(({ fit, rank }) => `#${rank} ${fit.code}${fit.coverage < 0.65 ? '~' : ''} ${Math.round(fit.score)}`).join(' · ')}`
        : 'No rated position fit'
      : null,
  ].filter(Boolean).join('\n');
  const [sections, setSections] = useState({ basic: !isEditing, positions: false, ratings: true });
  const [categories, setCategories] = useState<Partial<Record<RatingCategory, boolean>>>({});
  const scrollRef = useRef<ScrollView>(null);
  const toggleSection = (section: keyof typeof sections) =>
    setSections((previous) => ({ ...previous, [section]: !previous[section] }));

  const update = (changes: Partial<Player>) => {
    setPlayer((current) => ({ ...current, ...changes }));
    setValidationMessage(null);
  };

  const togglePosition = (
    list: 'preferredPositions' | 'coachPositions',
    code: PositionCode,
  ) => {
    setPlayer((current) => {
      const next = { ...current, [list]: current[list].includes(code)
        ? current[list].filter((item) => item !== code) : [...current[list], code] };
      return { ...next, goalkeeper: next.primaryPosition === 'GK' || next.preferredPositions.includes('GK') || next.coachPositions.includes('GK') };
    });
    setValidationMessage(null);
  };

  const togglePrimaryPosition = (code: PositionCode) => {
    setPlayer((current) => {
      const primaryPosition = current.primaryPosition === code ? null : code;
      return {
        ...current,
        primaryPosition,
        goalkeeper: primaryPosition === 'GK'
          || current.preferredPositions.includes('GK')
          || current.coachPositions.includes('GK'),
      };
    });
    setValidationMessage(null);
  };

  const changeRating = (
    key: keyof Player['ratings'],
    direction: -1 | 1,
  ) => {
    const current = player.ratings[key];
    const next = current === null ? 50 : current + direction * 5;
    setPlayer((previous) => ({
      ...previous,
      ratings: {
        ...previous.ratings,
        [key]: Math.min(99, Math.max(1, next)),
      },
    }));
  };

  const markUnsure = (key: keyof Player['ratings']) => {
    setPlayer((previous) => ({
      ...previous,
      ratings: { ...previous.ratings, [key]: null },
    }));
  };

  const save = () => {
    const firstName = player.firstName.trim();
    const jerseyNumber = player.jerseyNumber.trim();
    const showSaveError = (message: string) => {
      setSections((previous) => ({ ...previous, basic: true }));
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      setValidationMessage(message);
    };
    if (!firstName) {
      showSaveError('Add a first name before saving this player.');
      return;
    }
    if (jerseyNumber && !/^\d{1,2}$/.test(jerseyNumber)) {
      showSaveError('Jersey number must be between 0 and 99.');
      return;
    }
    if (
      jerseyNumber &&
      players.some(
        (other) =>
          other.id !== player.id &&
          other.jerseyNumber.trim() === jerseyNumber,
      )
    ) {
      showSaveError(`Jersey number ${jerseyNumber} is already in use.`);
      return;
    }
    onSave({
      ...player,
      firstName,
      lastName: player.lastName.trim(),
      nickname: player.nickname.trim(),
      jerseyNumber,
    });
  };

  const confirmDelete = () => {
    if (!onDelete) return;
    if (Platform.OS === 'web') {
      if (window.confirm(
        `Remove player?\n${player.nickname || player.firstName} will be removed from this roster and all its saved lineups.`,
      )) onDelete(player.id);
      return;
    }
    Alert.alert(
      'Remove player?',
      `${player.nickname || player.firstName} will be removed from this roster and all its saved lineups.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove player',
          style: 'destructive',
          onPress: () => onDelete(player.id),
        },
      ],
    );
  };

  const topInset = Platform.OS === 'web' ? 16 : insets.top;
  const bottomInset = Platform.OS === 'web' ? 34 : insets.bottom;
  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View
          style={[
            styles.header,
            {
              paddingTop: topInset + 8,
              borderBottomColor: colors.border,
              backgroundColor: colors.background,
            },
          ]}
        >
          <View style={styles.headerTitle}>
            <Text style={[styles.headerEyebrow, { color: colors.mutedForeground }]}>
              {isEditing ? 'PLAYER PROFILE' : 'NEW PLAYER'}
            </Text>
            <Text style={[styles.headerName, { color: colors.foreground }]}>
              {isEditing
                ? player.nickname || player.firstName || 'Edit player'
                : 'Add to roster'}
            </Text>
          </View>
          {isEditing && onDelete ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Delete player"
              onPress={confirmDelete}
              style={styles.iconButton}
              testID="player-delete"
            >
              <Feather name="trash-2" size={18} color={colors.destructive} />
            </Pressable>
          ) : (
            <View style={styles.iconButton} />
          )}
        </View>

        {validationMessage ? (
          <View
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
            testID="player-save-error"
            style={[
              styles.validation,
              styles.headerValidation,
              { backgroundColor: colors.warningSurface },
            ]}
          >
            <Feather name="alert-circle" size={16} color={colors.destructive} />
            <Text style={[styles.validationText, { color: colors.foreground }]}>
              {validationMessage}
            </Text>
          </View>
        ) : null}

        <KeyboardAwareScrollViewCompat
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(bottomInset + 30, 46) },
          ]}
          bottomOffset={24}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.intro}>
            <Text style={[styles.pageTitle, { color: colors.foreground }]}>
              Player details
            </Text>
          </View>
          <View style={styles.sectionActions}>
            <Pressable accessibilityRole="button" testID="editor-collapse-all" onPress={() => {
              setSections({ basic: false, positions: false, ratings: false });
              setCategories({});
              setAllPositionGroupsExpanded({ expanded: false });
            }}>
              <Text style={[styles.sectionAction, { color: colors.primary }]}>Collapse all</Text>
            </Pressable>
            <Pressable accessibilityRole="button" testID="editor-expand-all" onPress={() => {
              setSections({ basic: true, positions: true, ratings: true });
              setCategories(Object.fromEntries(Object.keys(RATING_ATTRIBUTES).map((key) => [key, true])));
              setAllPositionGroupsExpanded({ expanded: true });
            }}>
              <Text style={[styles.sectionAction, { color: colors.primary }]}>Expand all</Text>
            </Pressable>
          </View>

          <View style={styles.editorSection}>
            <EditorSectionHeader title="Basic info" summary={`${[player.firstName, player.lastName].filter(Boolean).join(' ') || 'Name not entered'}${player.jerseyNumber ? ` · #${player.jerseyNumber}` : ''}${player.yearsExperience !== null ? ` · ${player.yearsExperience} yrs exp` : ''}${player.leftFoot || player.rightFoot ? ` · ${[player.leftFoot ? 'Left' : '', player.rightFoot ? 'Right' : ''].filter(Boolean).join('/')} foot` : ''}${player.goalkeeper ? ' · Goalkeeper' : ''}`}
              expanded={sections.basic} onPress={() => toggleSection('basic')} testID="editor-section-basic" />
            {sections.basic && <View style={styles.sectionPanel} testID="player-section-basic-content">
            <View style={styles.nameRow}>
              <View style={styles.nameField}>
                <Text testID="player-first-name-label" style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
                  FIRST NAME
                </Text>
                <TextInput
                  value={player.firstName}
                  onChangeText={(firstName) => update({ firstName })}
                  placeholder="First name"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="words"
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                    },
                  ]}
                  testID="player-first-name"
                />
              </View>
              <View style={styles.nameField}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
                  LAST NAME
                </Text>
                <TextInput
                  value={player.lastName}
                  onChangeText={(lastName) => update({ lastName })}
                  placeholder="Last name"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="words"
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                    },
                  ]}
                  testID="player-last-name"
                />
              </View>
            </View>
            <View style={styles.nameRow}>
              <View style={styles.nameField}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
                  NICKNAME
                </Text>
                <TextInput
                  value={player.nickname}
                  onChangeText={(nickname) => update({ nickname })}
                  placeholder="Optional"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="words"
                  returnKeyType="next"
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                    },
                  ]}
                  testID="player-nickname"
                />
              </View>
              <View style={[styles.nameField, styles.numberField]}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
                  JERSEY #
                </Text>
                <TextInput
                  value={player.jerseyNumber}
                  onChangeText={(jerseyNumber) =>
                    update({ jerseyNumber: jerseyNumber.replace(/\D/g, '').slice(0, 2) })
                  }
                  placeholder="—"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="number-pad"
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                    },
                  ]}
                  testID="player-number"
                />
              </View>
            </View>
            <View style={styles.experienceFootRow}>
              <View style={[styles.nameField, styles.experienceField]}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
                  YEARS EXPERIENCE
                </Text>
                <TextInput
                  accessibilityLabel="Years of experience"
                  value={player.yearsExperience === null ? '' : String(player.yearsExperience)}
                  onChangeText={(value) => {
                    if (!/^\d{0,2}$/.test(value)) return;
                    update({ yearsExperience: value ? Number(value) : null });
                  }}
                  placeholder="—"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="number-pad"
                  maxLength={2}
                  style={[
                    styles.input,
                    {
                      color: colors.foreground,
                      backgroundColor: colors.secondary,
                      borderColor: colors.border,
                    },
                  ]}
                  testID="player-experience"
                />
              </View>
              <View style={[styles.nameField, styles.footField]}>
                <View style={styles.fieldLabelRow}>
                  <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>PREFERRED FOOT</Text>
                  <HelpTooltip
                    title="Preferred foot"
                    message="Select either or both feet. This preference can adjust fit for left- and right-sided positions."
                    testID="player-help-foot"
                  />
                </View>
                <View style={styles.footChoices} testID="player-foot-choices">
                  {FOOT_OPTIONS.map(({ field, label }) => {
                    const checked = player[field];
                    return (
                      <Pressable
                        key={field}
                        accessibilityRole="checkbox"
                        accessibilityLabel={`${label} foot preference`}
                        accessibilityHint="Adjusts suitability for left- or right-side positions."
                        accessibilityState={{ checked }}
                        onPress={() => update({ [field]: !checked })}
                        style={[
                          styles.footChoice,
                          {
                            backgroundColor: checked ? colors.primary : colors.secondary,
                            borderColor: checked ? colors.primary : colors.border,
                          },
                        ]}
                        testID={`player-foot-${field}`}
                      >
                        <Feather
                          name={checked ? 'check-square' : 'square'}
                          size={15}
                          color={checked ? colors.primaryForeground : colors.mutedForeground}
                        />
                        <Text
                          style={[
                            styles.footChoiceText,
                            { color: checked ? colors.primaryForeground : colors.foreground },
                          ]}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            </View>
            <PlayerBadges leftFoot={player.leftFoot} rightFoot={player.rightFoot} />

            </View>}
          </View>
          <InsetDivider testID="player-section-divider-basic" style={styles.playerSectionDivider} />

          <View style={styles.editorSection}>
            <EditorSectionHeader title="Position fit" summary={positionSummary} summaryTestID="player-position-fit-summary"
              expanded={sections.positions} onPress={() => toggleSection('positions')} testID="editor-section-positions"
              help={{
                title: 'Position fit',
                message: "Scores are coaching estimates, not probabilities. They use this team's formation, tactics, player ratings, and preferred foot. A ~ marks limited rating coverage; tap a position score for its attribute breakdown. Tap a star to set the player's primary position.",
                testID: 'player-help-position-fit',
              }} />
            {sections.positions && <View style={styles.sectionPanel} testID="player-section-position-content">
            <PositionMatrix
              player={player}
              primaryPosition={player.primaryPosition}
              playerSelected={player.preferredPositions}
              coachSelected={player.coachPositions}
              onToggle={togglePosition}
              onPrimaryToggle={togglePrimaryPosition}
              allExpanded={allPositionGroupsExpanded}
              includeRatings={includeRatings}
              footFitPreferences={activeTeam?.footFitPreferences}
            />
            </View>}
          </View>
          <InsetDivider testID="player-section-divider-positions" style={styles.playerSectionDivider} />

          {includeRatings ? <View style={styles.editorSection}>
            <EditorSectionHeader title="Player ratings" summary={`Overall ${getOverallRating(player) ?? '—'} · ${Object.values(player.ratings).filter((value) => value !== null).length} skills rated`}
              expanded={sections.ratings} onPress={() => toggleSection('ratings')} testID="editor-section-ratings"
              help={{
                title: 'Player ratings',
                message: 'Use the slider or +/- controls to set a rating from 1–99. Tap the number to enter an exact value. Use ? when a skill is unknown.',
                testID: 'player-help-ratings',
              }} />

            {sections.ratings ? <View style={[styles.sectionPanel, styles.ratingSectionPanel]} testID="player-section-ratings-content">
              {(Object.keys(RATING_ATTRIBUTES) as RatingCategory[])
              .filter((category) => category !== 'goalkeeper' || player.goalkeeper)
              .map((category) => {
                const expanded = !!categories[category];
                const palette = submenuTogglePalette(colors, expanded);
                return (
                <View
                  key={category}
                  nativeID={`rating-category-${category}`}
                  testID={`rating-category-group-${category}`}
                  style={styles.ratingGroup}
                >
                  <Pressable
                    style={[
                      styles.categoryHeader,
                      {
                        backgroundColor: palette.backgroundColor,
                        borderColor: palette.borderColor,
                        borderWidth: 1,
                        borderRadius: 9,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${expanded ? 'Collapse' : 'Expand'} ${CATEGORY_LABELS[category]}`}
                    accessibilityState={{ expanded }}
                    aria-expanded={expanded}
                    testID={`rating-category-toggle-${category}`}
                    onPress={() => setCategories((previous) => ({ ...previous, [category]: !previous[category] }))}
                  >
                    <Text style={[styles.categoryName, { color: palette.textColor }]}>
                      {CATEGORY_LABELS[category]}
                    </Text>
                    <RatingBadge
                      value={categoryRatings[category]}
                      prominent
                      frameColor={palette.backgroundColor}
                      testID={`rating-category-score-${category}`}
                    />
                    <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={palette.chevronColor} />
                  </Pressable>
                  {expanded ? <View style={styles.attributeList} testID={`rating-category-content-${category}`}>
                    {RATING_ATTRIBUTES[category].map(({ key, label }) => (
                    <View key={key}>
                    <View style={[styles.attributeRow, {
                      backgroundColor: player.ratings[key] === null
                        ? colors.card
                        : getRatingTrackColor(player.ratings[key]!),
                    }]} testID={`rating-bar-${key}`}>
                      <View style={styles.attributeName}>
                        <Text style={[styles.attributeLabel, { color: colors.foreground }]}>{label}</Text>
                      </View>
                      <View style={styles.attributeControls}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Lower ${label} rating`}
                        hitSlop={{ top: 8, bottom: 8 }}
                        onPress={() => changeRating(key, -1)}
                        style={[
                          styles.stepButton,
                          {
                            backgroundColor: colors.secondary,
                            opacity: player.ratings[key] === 1 ? 0.45 : 1,
                          },
                        ]}
                        disabled={player.ratings[key] === 1}
                        testID={`rating-minus-${key}`}
                      >
                        <Feather name="minus" size={14} color={colors.foreground} />
                      </Pressable>
                      <TextInput
                        accessibilityLabel={`${label} rating`}
                        keyboardType="number-pad"
                        maxLength={2}
                        value={player.ratings[key] === null ? '' : String(player.ratings[key])}
                        placeholder="?"
                        placeholderTextColor={ratingScale.text}
                        onChangeText={(text) => {
                          if (!/^\d{0,2}$/.test(text)) return;
                          const value = text ? Number(text) : null;
                          if (value === 0) return;
                          setPlayer((previous) => ({
                            ...previous,
                            ratings: { ...previous.ratings, [key]: value },
                          }));
                        }}
                        testID={`rating-input-${key}`}
                        style={[
                          styles.ratingValue,
                          styles.ratingValueText,
                          {
                            textAlign: 'center',
                            color: ratingScale.text,
                            backgroundColor: player.ratings[key] === null
                              ? colors.secondary
                              : getRatingColor(player.ratings[key]!),
                            borderWidth: 1,
                            borderColor: ratingScale.text,
                          },
                        ]}
                      />
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Raise ${label} rating`}
                        hitSlop={{ top: 8, bottom: 8 }}
                        onPress={() => changeRating(key, 1)}
                        style={[
                          styles.stepButton,
                          {
                            backgroundColor: colors.secondary,
                            opacity: player.ratings[key] === 99 ? 0.45 : 1,
                          },
                        ]}
                        disabled={player.ratings[key] === 99}
                        testID={`rating-plus-${key}`}
                      >
                        <Feather name="plus" size={14} color={colors.foreground} />
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Set ${label} rating to unknown`}
                        hitSlop={{ top: 8, bottom: 8 }}
                        onPress={() => markUnsure(key)}
                        style={[
                          styles.unsureButton,
                          {
                              backgroundColor: player.ratings[key] === null
                                ? colors.primarySoft
                                : colors.secondary,
                              borderColor: player.ratings[key] === null
                                ? colors.primary
                                : colors.border,
                          },
                        ]}
                        testID={`rating-unsure-${key}`}
                      >
                        <Text style={[styles.unsureText, { color: colors.foreground }]}>?</Text>
                      </Pressable>
                      </View>
                    </View>
                    <RatingSlider
                      ratingKey={key}
                      label={label}
                      value={player.ratings[key]}
                      onChange={(value) => setPlayer((previous) => ({
                        ...previous,
                        ratings: { ...previous.ratings, [key]: value },
                      }))}
                    />
                    </View>
                    ))}
                  </View> : null}
                </View>
              );
              })}
            </View> : null}
          </View> : null}
          {includeRatings ? <InsetDivider testID="player-section-divider-ratings" style={styles.playerSectionDivider} /> : null}

          <View style={styles.bottomActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel player edits"
              onPress={onClose}
              style={[styles.bottomActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
              testID="player-editor-cancel"
            >
              <Feather name="x" size={16} color={colors.foreground} />
              <Text style={[styles.bottomActionText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save player"
              onPress={save}
              style={[styles.bottomActionButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
              testID="player-save"
            >
              <Feather name="check" size={17} color={colors.primaryForeground} />
              <Text style={[styles.bottomActionText, { color: colors.primaryForeground }]}>Save</Text>
            </Pressable>
          </View>
        </KeyboardAwareScrollViewCompat>
      </View>
    </Modal>
  );
}
