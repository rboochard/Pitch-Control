import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getPositionFit, suggestPositions } from '@/data/recommendations';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { EditorSectionHeader } from '@/components/EditorSectionHeader';
import { useColors } from '@/hooks/useColors';
import { useSquad } from '@/store/SquadContext';
import { SuitabilityDetails } from '@/components/SuitabilityDetails';
import { OutlinedText } from '@/components/OutlinedText';
import { getRatingColor, ratingScale } from '@/constants/ratingScale';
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
  onClose: () => void;
  onSave: (player: Player) => void;
  onDelete?: (playerId: string) => void;
}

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
  onClose,
  onSave,
  onDelete,
}: PlayerEditorProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { formation, tactics } = useSquad();
  const tacticalContext = { formationId: formation.id, tactics };
  const [allPositionGroupsExpanded, setAllPositionGroupsExpanded] = useState<{ expanded: boolean } | undefined>();
  const [player, setPlayer] = useState<Player>(() => copyPlayer(initialPlayer));
  const [validationMessage, setValidationMessage] = useState<string | null>(
    null,
  );
  const isEditing = initialPlayer !== null;
  const categoryRatings = getCategoryRatings(player.ratings);
  const [sections, setSections] = useState({ basic: !isEditing, positions: false, ratings: true });
  const [categories, setCategories] = useState<Partial<Record<RatingCategory, boolean>>>({});
  const [jumpCategory, setJumpCategory] = useState<RatingCategory | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const categoryRefs = useRef<Partial<Record<RatingCategory, View>>>({});
  const toggleSection = (section: keyof typeof sections) =>
    setSections((previous) => ({ ...previous, [section]: !previous[section] }));
  const openCategory = (category: RatingCategory) => {
    setSections((previous) => ({ ...previous, ratings: true }));
    setCategories((previous) => ({ ...previous, [category]: true }));
    setJumpCategory(category);
  };
  useEffect(() => {
    if (!jumpCategory) return;
    const frame = requestAnimationFrame(() => {
      if (Platform.OS === 'web') {
        document.getElementById(`rating-category-${jumpCategory}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else {
        const inner = scrollRef.current?.getInnerViewNode();
        if (inner) categoryRefs.current[jumpCategory]?.measureLayout(inner, (_x, y) =>
          scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }));
      }
      setJumpCategory(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [jumpCategory]);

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
      return { ...next, goalkeeper: next.preferredPositions.includes('GK') || next.coachPositions.includes('GK') };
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
    if (!firstName) {
      setSections((previous) => ({ ...previous, basic: true }));
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      setValidationMessage('Add a first name before saving this player.');
      return;
    }
    if (jerseyNumber && !/^\d{1,2}$/.test(jerseyNumber)) {
      setValidationMessage('Jersey number must be between 0 and 99.');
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
      setValidationMessage(`Jersey number ${jerseyNumber} is already in use.`);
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

  const topInset = Platform.OS === 'web' ? 67 : insets.top;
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
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Keep your roster and evaluations on this device.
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
            <EditorSectionHeader title="Basic info" summary={`${[player.firstName, player.lastName].filter(Boolean).join(' ') || 'Name not entered'}${player.jerseyNumber ? ` · #${player.jerseyNumber}` : ''}${player.goalkeeper ? ' · Goalkeeper' : ''}`}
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

            </>}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <EditorSectionHeader title="Position fit"
              summary={`Player: ${player.preferredPositions.join(', ') || 'none'} · Coach: ${player.coachPositions.join(', ') || 'none'}${suggestPositions(player, tacticalContext)[0] ? ` · Best fit: ${suggestPositions(player, tacticalContext)[0].codes.join('/')}` : ''}`}
              expanded={sections.positions} onPress={() => toggleSection('positions')} testID="editor-section-positions" />
            {sections.positions && <>
            <Text style={[styles.helper, { color: colors.mutedForeground }]}>
              Model: {formation.name}. Player picks, coach approvals, and tactical fit are separate. Tap a fit score for its weights and explanation.
            </Text>
            <PositionMatrix
              player={player}
              playerSelected={player.preferredPositions}
              coachSelected={player.coachPositions}
              onToggle={togglePosition}
              allExpanded={allPositionGroupsExpanded}
            />
            </>}
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <EditorSectionHeader title="Player ratings" summary={`Overall ${getOverallRating(player) ?? '—'} · ${Object.values(player.ratings).filter((value) => value !== null).length} skills rated`}
              expanded={sections.ratings} onPress={() => toggleSection('ratings')} testID="editor-section-ratings" />
            {sections.ratings && (
                <Text style={[styles.helper, { color: colors.mutedForeground }]}>
                  Slide in 5-point steps or type an exact rating from 1–99. Use Unsure for unknown skills.
                </Text>
            )}

            <View style={styles.summaryRow}>
              {(Object.keys(RATING_ATTRIBUTES) as RatingCategory[])
                .filter((category) => category !== 'goalkeeper' || player.goalkeeper)
                .map((category) => (
                  <Pressable
                    key={category}
                    accessibilityRole="button"
                    accessibilityLabel={`Open ${CATEGORY_LABELS[category]} ratings, ${categoryRatings[category] ?? 'not rated'}`}
                    onPress={() => openCategory(category)}
                    testID={`rating-summary-${category}`}
                    style={[
                      styles.summaryCard,
                      { backgroundColor: colors.secondary },
                    ]}
                  >
                    <RatingBadge value={categoryRatings[category]} />
                    <Text
                      numberOfLines={1}
                      style={[styles.summaryLabel, { color: colors.mutedForeground }]}
                    >
                      {CATEGORY_LABELS[category]}
                    </Text>
                  </Pressable>
                ))}
            </View>

            {sections.ratings && (Object.keys(RATING_ATTRIBUTES) as RatingCategory[])
              .filter((category) => category !== 'goalkeeper' || player.goalkeeper)
              .map((category) => (
                <View
                  key={category}
                  nativeID={`rating-category-${category}`}
                  ref={(node) => { categoryRefs.current[category] = node ?? undefined; }}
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
                        ? colors.muted
                        : getRatingColor(player.ratings[key]!),
                    }]} testID={`rating-bar-${key}`}>
                      <View style={styles.attributeName}>
                        <OutlinedText style={styles.attributeLabel} numberOfLines={0}>{label}</OutlinedText>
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
                        placeholderTextColor={ratingScale.outline}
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
                            color: ratingScale.outline,
                            backgroundColor: 'transparent',
                            textShadowColor: ratingScale.text,
                            textShadowOffset: { width: 0, height: 0 },
                            textShadowRadius: 2,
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
                        accessibilityLabel={`Mark ${label} as unsure`}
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
                        <OutlinedText style={styles.unsureText}>Unsure</OutlinedText>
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
          </View>

          {validationMessage ? (
            <View
              style={[
                styles.validation,
                { backgroundColor: colors.warningSurface },
              ]}
            >
              <Feather name="alert-circle" size={16} color={colors.destructive} />
              <Text style={[styles.validationText, { color: colors.foreground }]}>
                {validationMessage}
              </Text>
            </View>
          ) : null}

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
      style={{ height: 32, justifyContent: 'center', marginBottom: 8 }}
      testID={`rating-slider-${ratingKey}`}
    >
      <View pointerEvents="none" style={{ height: 8, borderRadius: 5, backgroundColor: colors.secondary }}>
        <LinearGradient
          colors={ratingScale.colors}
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

function RatingBadge({ value }: { value: number | null }) {
  const colors = useColors();
  return <View style={{ minWidth: 44, height: 30, paddingHorizontal: 8, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: value === null ? colors.secondary : getRatingColor(value) }}>
    <OutlinedText style={{ fontSize: 14, fontWeight: '800' }}>{value === null ? '—' : String(value)}</OutlinedText>
  </View>;
}

function PositionMatrix({
  player,
  playerSelected,
  coachSelected,
  onToggle,
  allExpanded,
}: {
  player: Player;
  playerSelected: PositionCode[];
  coachSelected: PositionCode[];
  onToggle: (list: 'preferredPositions' | 'coachPositions', code: PositionCode) => void;
  allExpanded?: { expanded: boolean };
}) {
  const colors = useColors();
  const { formation, tactics } = useSquad();
  const context = { formationId: formation.id, tactics };
  const [detail, setDetail] = useState<PositionCode | null>(null);
  const [groups, setGroups] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (allExpanded !== undefined) setGroups(Object.fromEntries(POSITION_GROUPS.map((group) => [group.id, allExpanded.expanded])));
  }, [allExpanded]);
  const recommended = new Set(suggestPositions(player, context).flatMap((fit) => fit.codes));
  return (
    <View style={styles.positionSection}>
      <View style={styles.positionLegend}>
        <Text style={[styles.legendLabel, { flex: 1, color: colors.mutedForeground }]}>POSITION</Text>
        <Text style={[styles.legendLabel, { width: 104, textAlign: 'center', color: colors.mutedForeground }]}>PLAYER / COACH</Text>
        <Text style={[styles.legendLabel, { width: 52, textAlign: 'center', color: colors.mutedForeground }]}>ATTR. FIT</Text>
      </View>
      <Text style={[styles.helper, { color: colors.mutedForeground, marginBottom: 8 }]}>
        Select GK under Player or Coach to include a goalkeeper. Fit uses rated skills; — means more ratings are needed. Open a group to choose its positions.
      </Text>
      <View style={styles.positionGrid}>
        {POSITION_GROUPS.map((group) => <View key={group.id} style={{ gap: 6 }}>
          <Pressable accessibilityRole="button" aria-expanded={!!groups[group.id]} testID={`position-group-${group.id}`}
            onPress={() => setGroups((previous) => ({ ...previous, [group.id]: !previous[group.id] }))}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11 }}>
            <Text style={{ flex: 1, fontSize: 16, fontWeight: '800', color: colors.foreground }}>{group.label}</Text>
            <Text style={{ fontSize: 10, color: colors.mutedForeground }}>
              {group.codes.filter((code) => playerSelected.includes(code) || coachSelected.includes(code)).join(', ') || 'None selected'}
            </Text>
            <Feather name={groups[group.id] ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
          </Pressable>
        {groups[group.id] && POSITION_OPTIONS.filter(({ code }) => group.codes.includes(code)).map(
          ({ code, label }) => {
            const fit = getPositionFit(player, code, context);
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
              <Pressable style={styles.attributeFitSection} accessibilityRole="button" onPress={() => setDetail(code)}
                testID={`attribute-fit-${code}`} accessibilityLabel={`${label}, attribute fit ${fit ? `${Math.round(fit.score)} out of 100` : 'not enough ratings'}`}>
                  <Text style={{ color: fit ? colors.primary : colors.mutedForeground, fontSize: 12, fontWeight: '800' }}>
                    {fit ? `${Math.round(fit.score)}/100` : '—'}
                  </Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 8, lineHeight: 12, textAlign: 'center' }}>
                  {fit ? `${recommended.has(code) ? 'Top · ' : ''}${fit.known}/${fit.total}${fit.coverage < 0.65 ? ' · Limited' : ''}` : 'Not rated'}
                </Text>
              </Pressable>
            </View>
            );
          },
        )}
        </View>)}
      </View>
      {detail && <SuitabilityDetails player={player} code={detail} context={context} onClose={() => setDetail(null)} />}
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
    paddingVertical: 9,
    borderRadius: 11,
  },
  saveLabel: { fontSize: 13, fontWeight: '700' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 17, paddingTop: 22, gap: 14 },
  intro: { paddingHorizontal: 2, paddingBottom: 2 },
  pageTitle: { fontSize: 25, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, marginTop: 5 },
  sectionActions: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  sectionAction: { fontSize: 13, fontWeight: '700', paddingVertical: 6 },
  card: { borderRadius: 19, borderWidth: 1, padding: 17 },
  sectionTitle: { fontSize: 17, fontWeight: '800', letterSpacing: 0.3 },
  nameRow: { flexDirection: 'row', gap: 11, marginTop: 15 },
  nameField: { flex: 1 },
  numberField: { flex: 0.56 },
  fieldLabel: { fontSize: 9, fontWeight: '700', letterSpacing: 0.9 },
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
    marginTop: 16,
    paddingTop: 14,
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
  helper: { fontSize: 12, lineHeight: 17, marginTop: 5 },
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
  positionChip: {
    width: '100%',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 5,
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
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingTop: 12, paddingBottom: 3 },
  summaryCard: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 70,
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 12,
    alignItems: 'center',
  },
  summaryValue: { fontSize: 20, fontWeight: '800' },
  summaryLabel: { fontSize: 10, fontWeight: '700', marginTop: 3 },
  ratingGroup: { borderTopWidth: 1, marginTop: 16, paddingTop: 14 },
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
    width: 46,
    minWidth: 46,
    height: 28,
    flexShrink: 0,
    paddingHorizontal: 3,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unsureText: { fontSize: 9, fontWeight: '700' },
  validation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 11,
  },
  validationText: { flex: 1, fontSize: 12, lineHeight: 17 },
  bottomSave: {
    minHeight: 50,
    borderRadius: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bottomSaveText: { fontSize: 14, fontWeight: '700' },
});