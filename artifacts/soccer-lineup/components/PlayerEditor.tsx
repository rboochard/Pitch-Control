import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getPositionFit, getPositionGroupFit, rankPositionFits } from '@/data/recommendations';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { PlayerBadges } from '@/components/PlayerBadges';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { EditorSectionHeader } from '@/components/EditorSectionHeader';
import { useColors } from '@/hooks/useColors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { useSquad } from '@/store/SquadContext';
import { SuitabilityDetails } from '@/components/SuitabilityDetails';
import { getRatingColor, getRatingTrackColor, ratingScale } from '@/constants/ratingScale';
import {
  CATEGORY_LABELS,
  POSITION_OPTIONS,
  POSITION_GROUPS,
  withPositionEligibility,
  RATING_ATTRIBUTES,
  createPlayer,
  getCategoryRatings,
  getOverallRating,
  type AttributeKey,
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
    preferOppositeFootForBacks: activeTeam?.preferOppositeFootForBacks ?? false,
  }), [formation.id, tactics, modelProfile, activeTeam?.preferOppositeFootForBacks]);
  const [allPositionGroupsExpanded, setAllPositionGroupsExpanded] = useState<{ expanded: boolean } | undefined>();
  const [player, setPlayer] = useState<Player>(() => copyPlayer(initialPlayer));
  const [validationMessage, setValidationMessage] = useState<string | null>(
    null,
  );
  const isEditing = initialPlayer !== null;
  const [primaryPositionOpen, setPrimaryPositionOpen] = useState(false);
  const categoryRatings = getCategoryRatings(player.ratings);
  const topPositionFits = useMemo(
    () => includeRatings ? rankPositionFits(player, tacticalContext).slice(0, 5) : [],
    [includeRatings, player, tacticalContext],
  );
  const positionSummary = [
    player.primaryPosition ? `Primary ${player.primaryPosition}` : 'Primary not set',
    `Player ${player.preferredPositions.length} · Coach ${player.coachPositions.length}`,
    includeRatings
      ? topPositionFits.length
        ? `Top: ${topPositionFits.map((fit) => `${fit.code}${fit.coverage < 0.65 ? '~' : ''} ${Math.round(fit.score)}`).join(' · ')}`
        : 'No rated position fit'
      : null,
  ].filter(Boolean).join(' · ');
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close player editor"
            onPress={onClose}
            style={styles.iconButton}
            testID="player-editor-close"
          >
            <Feather name="x" size={21} color={colors.foreground} />
          </Pressable>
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Save player"
            onPress={save}
            style={[styles.saveButton, { backgroundColor: colors.primary }]}
            testID="player-save"
          >
            <Feather name="check" size={16} color={colors.primaryForeground} />
            <Text style={[styles.saveLabel, { color: colors.primaryForeground }]}>
              Save
            </Text>
          </Pressable>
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

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <EditorSectionHeader title="Basic info" summary={`${[player.firstName, player.lastName].filter(Boolean).join(' ') || 'Name not entered'}${player.jerseyNumber ? ` · #${player.jerseyNumber}` : ''}${player.yearsExperience !== null ? ` · ${player.yearsExperience} yrs exp` : ''}${player.leftFoot || player.rightFoot ? ` · ${[player.leftFoot ? 'Left' : '', player.rightFoot ? 'Right' : ''].filter(Boolean).join('/')} foot` : ''}${player.goalkeeper ? ' · Goalkeeper' : ''}`}
              expanded={sections.basic} onPress={() => toggleSection('basic')} testID="editor-section-basic" />
            {sections.basic && <>
            <View style={styles.nameRow}>
              <View style={styles.nameField}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>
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
                      backgroundColor: colors.background,
                      borderColor: colors.input,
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
                      backgroundColor: colors.background,
                      borderColor: colors.input,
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
                      backgroundColor: colors.background,
                      borderColor: colors.input,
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
                      backgroundColor: colors.background,
                      borderColor: colors.input,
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
                      backgroundColor: colors.background,
                      borderColor: colors.input,
                    },
                  ]}
                  testID="player-experience"
                />
              </View>
              <View style={[styles.nameField, styles.footField]}>
                <View style={styles.fieldLabelRow}>
                  <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>PREFERRED FOOT</Text>
                  <InfoTooltip
                    title="Preferred Foot"
                    message="Select either or both feet. This preference can adjust fit for left- and right-sided positions."
                    testID="player-help-foot"
                  />
                </View>
                <View style={styles.footChoices}>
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
                            backgroundColor: checked ? colors.primary : colors.background,
                            borderColor: checked ? colors.primary : colors.input,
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

            </>}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeaderWithHelp}>
              <View style={styles.sectionHeaderMain}>
                <EditorSectionHeader title="Position fit" summary={positionSummary}
                  expanded={sections.positions} onPress={() => toggleSection('positions')} testID="editor-section-positions" />
              </View>
              <InfoTooltip
                title="Position Fit"
                message="Scores are coaching estimates, not probabilities. They use this team's formation, tactics, player ratings, and preferred foot. A ~ marks limited rating coverage; tap a position score for its attribute breakdown."
                testID="player-help-position-fit"
              />
            </View>
            {sections.positions && <>
            <View style={{ gap: 8, marginTop: 12 }}>
              <View style={styles.fieldLabelRow}>
                <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>PRIMARY POSITION · OPTIONAL</Text>
                <InfoTooltip
                  title="Primary Position"
                  message="This sets the player's main position badge. Player-preferred and coach-approved positions remain separate."
                  testID="player-help-primary-position"
                />
              </View>
              <Pressable accessibilityRole="button" aria-expanded={primaryPositionOpen}
                onPress={() => setPrimaryPositionOpen((open) => !open)} testID="primary-position-toggle"
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 10, backgroundColor: colors.secondary }}>
                <Text style={{ flex: 1, color: colors.foreground, fontSize: 13, fontWeight: '700' }}>
                  {player.primaryPosition ? `${player.primaryPosition} · ${POSITION_OPTIONS.find(({ code }) => code === player.primaryPosition)?.label}` : 'Not set'}
                </Text>
                <Feather name={primaryPositionOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.foreground} />
              </Pressable>
              {primaryPositionOpen ? (
                <View style={{ gap: 8 }}>
                  <Pressable accessibilityRole="button" testID="primary-position-clear" onPress={() => {
                    update({ primaryPosition: null, goalkeeper: player.preferredPositions.includes('GK') || player.coachPositions.includes('GK') });
                    setPrimaryPositionOpen(false);
                  }}>
                    <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '700', paddingVertical: 6 }}>Clear primary position</Text>
                  </Pressable>
                  {POSITION_GROUPS.map((group) => (
                    <View key={group.id} style={{ gap: 5 }}>
                      <Text style={{ color: colors.mutedForeground, fontSize: 12, fontWeight: '700' }}>{group.label}</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {group.codes.map((code) => (
                          <Pressable key={code} accessibilityRole="button"
                            accessibilityState={{ selected: player.primaryPosition === code }}
                            accessibilityLabel={`Primary position ${POSITION_OPTIONS.find((option) => option.code === code)?.label}`}
                            testID={`primary-position-${code}`} onPress={() => {
                              update({ primaryPosition: code, goalkeeper: code === 'GK' || player.preferredPositions.includes('GK') || player.coachPositions.includes('GK') });
                              setPrimaryPositionOpen(false);
                            }}
                            style={{ paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, backgroundColor: player.primaryPosition === code ? colors.primary : colors.secondary }}>
                            <Text style={{ fontSize: 13, fontWeight: '700', color: player.primaryPosition === code ? colors.primaryForeground : colors.foreground }}>{code}</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
            <PositionMatrix
              player={player}
              playerSelected={player.preferredPositions}
              coachSelected={player.coachPositions}
              onToggle={togglePosition}
              allExpanded={allPositionGroupsExpanded}
              includeRatings={includeRatings}
              preferOppositeFootForBacks={activeTeam?.preferOppositeFootForBacks ?? false}
            />
            </>}
          </View>

          {includeRatings ? <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeaderWithHelp}>
              <View style={styles.sectionHeaderMain}>
                <EditorSectionHeader title="Player ratings" summary={`Overall ${getOverallRating(player) ?? '—'} · ${Object.values(player.ratings).filter((value) => value !== null).length} skills rated`}
                  expanded={sections.ratings} onPress={() => toggleSection('ratings')} testID="editor-section-ratings" />
              </View>
              <InfoTooltip
                title="Player Ratings"
                message="Use the slider or +/- controls to set a rating from 1–99. Tap the number to enter an exact value. Use ? when a skill is unknown."
                testID="player-help-ratings"
              />
            </View>

            {sections.ratings && (Object.keys(RATING_ATTRIBUTES) as RatingCategory[])
              .filter((category) => category !== 'goalkeeper' || player.goalkeeper)
              .map((category) => (
                <View
                  key={category}
                  nativeID={`rating-category-${category}`}
                  style={[styles.ratingGroup, { borderTopColor: colors.border }]}
                >
                  <Pressable style={styles.categoryHeader} accessibilityRole="button"
                    accessibilityLabel={`${categories[category] ? 'Collapse' : 'Expand'} ${CATEGORY_LABELS[category]}`}
                    accessibilityState={{ expanded: !!categories[category] }}
                    aria-expanded={!!categories[category]}
                    testID={`rating-category-toggle-${category}`}
                    onPress={() => setCategories((previous) => ({ ...previous, [category]: !previous[category] }))}>
                    <Text style={[styles.categoryName, { color: colors.foreground }]}>
                      {CATEGORY_LABELS[category]}
                    </Text>
                    <RatingBadge value={categoryRatings[category]} />
                    <Feather name={categories[category] ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
                  </Pressable>
                  {categories[category] && RATING_ATTRIBUTES[category].map(({ key, label }) => (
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
                            backgroundColor:
                              player.ratings[key] === null
                                ? colors.secondary
                                : colors.background,
                            borderColor: colors.border,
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
                </View>
              ))}
          </View> : null}

          <Pressable
            accessibilityRole="button"
            onPress={save}
            style={[styles.bottomSave, { backgroundColor: colors.primary }]}
            testID="player-save-bottom"
          >
            <Feather name="check" size={17} color={colors.primaryForeground} />
            <Text style={[styles.bottomSaveText, { color: colors.primaryForeground }]}>
              Save player
            </Text>
          </Pressable>
        </KeyboardAwareScrollViewCompat>
      </View>
    </Modal>
  );
}

function RatingSlider({
  ratingKey, label, value, onChange,
}: {
  ratingKey: AttributeKey;
  label: string;
  value: number | null;
  onChange: (value: number) => void;
}) {
  const colors = useColors();
  const width = React.useRef(1);
  const callback = React.useRef(onChange);
  callback.current = onChange;
  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => {
      const score = Math.round(event.nativeEvent.locationX / width.current * 20) * 5;
      callback.current(Math.max(1, Math.min(99, score)));
    },
    onPanResponderMove: (event) => {
      const score = Math.round(event.nativeEvent.locationX / width.current * 20) * 5;
      callback.current(Math.max(1, Math.min(99, score)));
    },
  }), []);
  return (
    <View
      {...responder.panHandlers}
      onLayout={(event) => { width.current = event.nativeEvent.layout.width; }}
      accessibilityRole="adjustable"
      accessibilityLabel={`${label} slider, five-point steps`}
      accessibilityValue={{ min: 1, max: 99, now: value ?? 50 }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => onChange(Math.max(1, Math.min(99,
        (value ?? 50) + (event.nativeEvent.actionName === 'increment' ? 5 : -5),
      )))}
      style={{ height: 32, justifyContent: 'center', marginBottom: 8, marginHorizontal: 16 }}
      testID={`rating-slider-${ratingKey}`}
    >
      <View pointerEvents="none" style={{ height: 8, borderRadius: 5, backgroundColor: colors.secondary }}>
        <LinearGradient
          colors={ratingScale.colors.map((_, index) => getRatingTrackColor(ratingScale.stops[index])) as [string, string, ...string[]]}
          locations={[0, 0.33, 0.66, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 5, opacity: value === null ? 0.4 : 1 }]}
        />
        <View style={{ position: 'absolute', left: `${value ?? 50}%`, marginLeft: -9, top: -5, width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: ratingScale.text, backgroundColor: value === null ? colors.mutedForeground : getRatingColor(value) }} />
      </View>
    </View>
  );
}

function RatingBadge({ value, approximate = false }: { value: number | null; approximate?: boolean }) {
  const colors = useColors();
  return <View style={{ minWidth: 44, height: 30, paddingHorizontal: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: value === null ? colors.secondary : getRatingColor(value) }}>
    <Text style={{ color: ratingScale.text, fontSize: 14, fontWeight: '800' }}>{value === null ? '—' : `${approximate ? '~' : ''}${value}`}</Text>
  </View>;
}

function InfoTooltip({
  title,
  message,
  testID,
}: {
  title: string;
  message: string;
  testID: string;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Help: ${title}`}
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        onPress={() => setOpen((current) => !current)}
        style={[styles.infoTooltipButton, { backgroundColor: open ? colors.secondary : 'transparent' }]}
        testID={testID}
      >
        <Feather name="info" size={15} color={colors.primary} />
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <View style={styles.infoTooltipOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Dismiss help"
            onPress={() => setOpen(false)}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={[
              styles.infoTooltipBubble,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.infoTooltipTitleRow}>
              <Text style={[styles.infoTooltipTitle, { color: colors.foreground }]}>{title}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Close ${title} help`}
                onPress={() => setOpen(false)}
                style={styles.infoTooltipClose}
              >
                <Feather name="x" size={16} color={colors.mutedForeground} />
              </Pressable>
            </View>
            <Text style={[styles.infoTooltipMessage, { color: colors.mutedForeground }]}>{message}</Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function PositionMatrix({
  player,
  playerSelected,
  coachSelected,
  onToggle,
  allExpanded,
  includeRatings = true,
  preferOppositeFootForBacks = false,
}: {
  player: Player;
  playerSelected: PositionCode[];
  coachSelected: PositionCode[];
  onToggle: (list: 'preferredPositions' | 'coachPositions', code: PositionCode) => void;
  allExpanded?: { expanded: boolean };
  includeRatings?: boolean;
  preferOppositeFootForBacks?: boolean;
}) {
  const colors = useColors();
  const { formation, tactics, modelProfile } = useSquad();
  const context = useMemo(() => ({
    formationId: formation.id,
    tactics,
    modelProfile,
    preferOppositeFootForBacks,
  }), [formation.id, tactics, modelProfile, preferOppositeFootForBacks]);
  const [detail, setDetail] = useState<PositionCode | null>(null);
  const [groups, setGroups] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (allExpanded !== undefined) setGroups(Object.fromEntries(POSITION_GROUPS.map((group) => [group.id, allExpanded.expanded])));
  }, [allExpanded]);
  const recommended = useMemo(
    () => new Set(includeRatings ? rankPositionFits(player, context).slice(0, 5).map((fit) => fit.code) : []),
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
        <View style={[styles.legendItem, { flex: 1 }]}>
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>POSITION</Text>
          <InfoTooltip
            title="Position Groups"
            message="Player preferences and coach approvals are independent. The group score averages available position-fit scores; the count shows rated roles. A dash means there is not enough rated evidence. Select goalkeeper here. Top suggestions use this team's current formation and tactics when ratings are enabled."
            testID="player-help-position-groups"
          />
        </View>
        <Text style={[styles.legendLabel, { width: 104, textAlign: 'center', color: colors.mutedForeground }]}>PLAYER / COACH</Text>
        {includeRatings ? <Text style={[styles.legendLabel, { width: 52, textAlign: 'center', color: colors.mutedForeground }]}>ATTR. FIT</Text> : null}
      </View>
      <View style={styles.positionGrid}>
        {POSITION_GROUPS.map((group) => <View key={group.id} style={[styles.positionGroup, { borderTopColor: colors.border }]}>
          <Pressable accessibilityRole="button" aria-expanded={!!groups[group.id]} testID={`position-group-${group.id}`}
            onPress={() => setGroups((previous) => ({ ...previous, [group.id]: !previous[group.id] }))}
            style={styles.positionGroupHeader}>
            <Text style={[styles.positionGroupName, { color: colors.foreground }]}>{group.label}</Text>
            <Text numberOfLines={1} style={[styles.positionGroupSelection, { color: colors.mutedForeground }]}>
              {group.codes.filter((code) => playerSelected.includes(code) || coachSelected.includes(code)).join(', ') || '—'}
            </Text>
            {includeRatings ? <View style={styles.positionGroupScore}>
              <RatingBadge
                value={groupFits[group.id]?.score ?? null}
                approximate={groupFits[group.id]?.limited ?? false}
              />
              <Text style={{ fontSize: 8, lineHeight: 11, color: colors.mutedForeground }}>
                {groupFits[group.id]?.ratedPositions ?? 0}/{group.codes.length}
              </Text>
            </View> : null}
            <Feather name={groups[group.id] ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
          </Pressable>
        {groups[group.id] && POSITION_OPTIONS.filter(({ code }) => group.codes.includes(code)).map(
          ({ code, label }) => {
            const fit = includeRatings ? getPositionFit(player, code, context) : null;
            return (
            <View
              key={code}
              style={[
                styles.positionChip,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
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
              <View style={[styles.positionChoiceRow, { backgroundColor: colors.secondary }]}>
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
                <View
                  style={[styles.positionChoiceDivider, { backgroundColor: colors.border }]}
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
              {includeRatings ? <Pressable style={styles.attributeFitSection} accessibilityRole="button" onPress={() => setDetail(code)}
                testID={`attribute-fit-${code}`} accessibilityLabel={`${label}, attribute fit ${fit ? `${Math.round(fit.score)} out of 100` : 'not enough ratings'}`}>
                  <Text style={{ color: fit ? colors.primary : colors.mutedForeground, fontSize: 12, fontWeight: '800' }}>
                    {fit ? `${Math.round(fit.score)}/100` : '—'}
                  </Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 8, lineHeight: 12, textAlign: 'center' }}>
                  {fit ? `${recommended.has(code) ? 'Top · ' : ''}${fit.known}/${fit.total}${fit.coverage < 0.65 ? ' · Limited' : ''}` : 'Not rated'}
                </Text>
              </Pressable> : null}
            </View>
            );
          },
        )}
        </View>)}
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
        { backgroundColor: selected ? color : 'transparent' },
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

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: 1,
  },
  iconButton: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flex: 1 },
  headerEyebrow: { fontSize: 9, fontWeight: '700', letterSpacing: 1.35 },
  headerName: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 11,
  },
  saveLabel: { fontSize: 13, fontWeight: '700' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 9 },
  intro: { paddingHorizontal: 2, paddingBottom: 2 },
  pageTitle: { fontSize: TEXT_SIZE.page, fontWeight: TEXT_WEIGHT.heavy, letterSpacing: -0.5 },
  sectionActions: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  sectionAction: { fontSize: 13, fontWeight: '700', paddingVertical: 6 },
  card: { borderRadius: 13, borderWidth: 1, padding: 11 },
  sectionHeaderWithHelp: { flexDirection: 'row', alignItems: 'center', gap: 2, overflow: 'visible' },
  sectionHeaderMain: { flex: 1, minWidth: 0 },
  sectionTitle: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 0.2 },
  nameRow: { flexDirection: 'row', gap: 9, marginTop: 10 },
  nameField: { flex: 1 },
  numberField: { flex: 0.56 },
  experienceFootRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, marginTop: 10 },
  experienceField: { flex: 0.62 },
  footField: { flex: 1.38 },
  footChoices: { flexDirection: 'row', gap: 7, marginTop: 6 },
  footChoice: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 11,
  },
  footChoiceText: { fontSize: 12, fontWeight: '700' },
  fieldLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.9 },
  fieldLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  input: {
    height: 46,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    marginTop: 6,
    fontSize: 14,
  },
  goalkeeperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    gap: 11,
  },
  goalkeeperIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goalkeeperCopy: { flex: 1 },
  goalkeeperTitle: { fontSize: 13, fontWeight: '700' },
  goalkeeperHint: { fontSize: 11, marginTop: 3 },
  infoTooltipButton: { width: 26, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: 13 },
  infoTooltipOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  infoTooltipBubble: {
    width: '100%',
    maxWidth: 380,
    padding: 14,
    borderWidth: 1,
    borderRadius: 12,
  },
  infoTooltipTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  infoTooltipTitle: { flex: 1, fontSize: 12, fontWeight: '800' },
  infoTooltipClose: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  infoTooltipMessage: { fontSize: 12, lineHeight: 17 },
  positionSection: { marginTop: 8 },
  positionLegend: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    marginBottom: 3,
    paddingHorizontal: 6,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendLabel: { fontSize: 9, fontWeight: '800', letterSpacing: 0.3 },
  positionGrid: { gap: 5 },
  positionGroup: { gap: 5, borderTopWidth: 1, marginTop: 11, paddingTop: 9 },
  positionGroupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 5,
  },
  positionGroupName: { flex: 1, minWidth: 62, fontSize: 16, fontWeight: '800' },
  positionGroupSelection: { flex: 1, minWidth: 22, fontSize: 10, textAlign: 'right' },
  positionGroupScore: { minWidth: 44, alignItems: 'center', gap: 1 },
  positionChip: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 3,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  positionName: { flex: 1, minWidth: 0 },
  positionCode: { fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  positionLabel: { fontSize: 10, marginTop: 1, lineHeight: 14 },
  attributeFitSection: { width: 52, alignItems: 'center', gap: 1 },
  attributeFitHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  positionChoiceRow: { width: 104, flexShrink: 0, flexDirection: 'row', borderRadius: 6, overflow: 'hidden' },
  positionChoiceDivider: { width: 1, height: 15, alignSelf: 'center' },
  positionToggle: {
    flex: 1,
    minHeight: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 1,
  },
  positionToggleText: { fontSize: 8, fontWeight: '800', letterSpacing: 0.15 },
  ratingHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ratingHeading: { flex: 1 },
  ratingGroup: { borderTopWidth: 1, marginTop: 11, paddingTop: 9 },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 36,
    gap: 8,
  },
  categoryName: { flex: 1, fontSize: 16, fontWeight: '800' },
  categoryAverage: { fontSize: 12, fontWeight: '700' },
  attributeRow: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 9,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  attributeName: { flex: 1, minWidth: 0 },
  attributeLabel: { fontSize: 13, fontWeight: '700', lineHeight: 18 },
  attributeControls: {
    flexDirection: 'row',
    alignItems: 'center',
    flexShrink: 0,
    gap: 4,
    marginRight: 8,
  },
  stepButton: {
    width: 26,
    height: 28,
    flexShrink: 0,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingValue: {
    width: 36,
    minWidth: 36,
    maxWidth: 36,
    flexGrow: 0,
    flexShrink: 0,
    height: 28,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingValueText: { fontSize: 14, fontWeight: '800' },
  unsureButton: {
    width: 32,
    minWidth: 32,
    height: 28,
    flexShrink: 0,
    paddingHorizontal: 3,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unsureText: { fontSize: 16, fontWeight: '800', lineHeight: 19 },
  validation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 11,
  },
  validationText: { flex: 1, fontSize: 12, lineHeight: 17 },
  headerValidation: { marginHorizontal: 17, marginTop: 12 },
  bottomSave: {
    minHeight: 44,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bottomSaveText: { fontSize: 14, fontWeight: '700' },
});