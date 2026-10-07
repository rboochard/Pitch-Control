import { Feather } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { getPositionFit, suggestPositions } from '@/data/recommendations';
import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { useColors } from '@/hooks/useColors';
import { OutlinedText } from '@/components/OutlinedText';
import { getRatingColor, ratingScale } from '@/constants/ratingScale';
import {
  CATEGORY_LABELS,
  POSITION_OPTIONS,
  RATING_ATTRIBUTES,
  createPlayer,
  getCategoryRatings,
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
  return {
    ...player,
    preferredPositions: [...player.preferredPositions],
    coachPositions: [...player.coachPositions],
    ratings: { ...player.ratings },
  };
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
  const [player, setPlayer] = useState<Player>(() => copyPlayer(initialPlayer));
  const [validationMessage, setValidationMessage] = useState<string | null>(
    null,
  );
  const isEditing = initialPlayer !== null;
  const categoryRatings = getCategoryRatings(player.ratings);

  const update = (changes: Partial<Player>) => {
    setPlayer((current) => ({ ...current, ...changes }));
    setValidationMessage(null);
  };

  const togglePosition = (
    list: 'preferredPositions' | 'coachPositions',
    code: PositionCode,
  ) => {
    update({
      [list]: player[list].includes(code)
        ? player[list].filter((item) => item !== code)
        : [...player[list], code],
    });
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

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              BASIC INFO
            </Text>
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

            <View
              style={[
                styles.goalkeeperRow,
                { borderTopColor: colors.border },
              ]}
            >
              <View style={[styles.goalkeeperIcon, { backgroundColor: colors.accent }]}>
                <Feather name="shield" size={17} color={colors.accentForeground} />
              </View>
              <View style={styles.goalkeeperCopy}>
                <Text style={[styles.goalkeeperTitle, { color: colors.foreground }]}>
                  Goalkeeper
                </Text>
                <Text style={[styles.goalkeeperHint, { color: colors.mutedForeground }]}>
                  Include in goalkeeper choices
                </Text>
              </View>
              <Switch
                value={player.goalkeeper}
                onValueChange={(goalkeeper) => update({ goalkeeper })}
                trackColor={{ false: colors.border, true: colors.primary }}
                thumbColor={colors.card}
                testID="player-goalkeeper"
              />
            </View>
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
              POSITION FIT
            </Text>
            <Text style={[styles.helper, { color: colors.mutedForeground }]}>
              Player picks, coach approvals, and attribute fit are separate. Fit updates from ratings below; it never selects a position for you.
            </Text>
            <PositionMatrix
              player={player}
              playerSelected={player.preferredPositions}
              coachSelected={player.coachPositions}
              onToggle={togglePosition}
            />
          </View>

          <View
            style={[
              styles.card,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.ratingHeader}>
              <View style={styles.ratingHeading}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>
                  PLAYER RATINGS
                </Text>
                <Text style={[styles.helper, { color: colors.mutedForeground }]}>
                  Slide in 5-point steps or type an exact rating from 1–99. Use Unsure for unknown skills.
                </Text>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.summaryRow}
            >
              {(Object.keys(RATING_ATTRIBUTES) as RatingCategory[])
                .filter((category) => category !== 'goalkeeper' || player.goalkeeper)
                .map((category) => (
                  <View
                    key={category}
                    style={[
                      styles.summaryCard,
                      { backgroundColor: colors.secondary },
                    ]}
                  >
                    <Text style={[styles.summaryValue, { color: colors.primary }]}>
                      {categoryRatings[category] ?? '—'}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[styles.summaryLabel, { color: colors.mutedForeground }]}
                    >
                      {CATEGORY_LABELS[category]}
                    </Text>
                  </View>
                ))}
            </ScrollView>

            {(Object.keys(RATING_ATTRIBUTES) as RatingCategory[])
              .filter((category) => category !== 'goalkeeper' || player.goalkeeper)
              .map((category) => (
                <View
                  key={category}
                  style={[styles.ratingGroup, { borderTopColor: colors.border }]}
                >
                  <View style={styles.categoryHeader}>
                    <Text style={[styles.categoryName, { color: colors.foreground }]}>
                      {CATEGORY_LABELS[category]}
                    </Text>
                    <Text style={[styles.categoryAverage, { color: colors.primary }]}>
                      {categoryRatings[category] === null
                        ? 'No ratings yet'
                        : `Average ${categoryRatings[category]}`}
                    </Text>
                  </View>
                  {RATING_ATTRIBUTES[category].map(({ key, label }) => (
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

function PositionMatrix({
  player,
  playerSelected,
  coachSelected,
  onToggle,
}: {
  player: Player;
  playerSelected: PositionCode[];
  coachSelected: PositionCode[];
  onToggle: (list: 'preferredPositions' | 'coachPositions', code: PositionCode) => void;
}) {
  const colors = useColors();
  const recommended = new Set(suggestPositions(player).flatMap((fit) => fit.codes));
  return (
    <View style={styles.positionSection}>
      <View style={styles.positionLegend}>
        <View style={styles.legendItem}>
          <Feather name="user" size={10} color={colors.primary} />
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>
            PLAYER PICK
          </Text>
        </View>
        <View style={styles.legendItem}>
          <Feather name="check-square" size={10} color={colors.accentForeground} />
          <Text style={[styles.legendLabel, { color: colors.mutedForeground }]}>
            COACH APPROVED
          </Text>
        </View>
      </View>
      <View style={styles.positionGrid}>
        {POSITION_OPTIONS.filter(({ code }) => code !== 'GK' || player.goalkeeper).map(
          ({ code, label }) => {
            const fit = getPositionFit(player, code);
            return (
            <View
              key={code}
              style={[
                styles.positionChip,
                { backgroundColor: colors.background, borderColor: colors.border },
              ]}
            >
              <Text style={[styles.positionCode, { color: colors.foreground }]}>
                {code}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.positionLabel, { color: colors.mutedForeground }]}
              >
                {label}
              </Text>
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
              <View style={[styles.attributeFitSection, { borderTopColor: colors.border }]}
                testID={`attribute-fit-${code}`} accessibilityLabel={`${label}, attribute fit ${fit ? `${Math.round(fit.score)} out of 100` : 'not enough ratings'}`}>
                <View style={styles.attributeFitHeader}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 9, fontWeight: '800' }}>ATTRIBUTE FIT</Text>
                  <Text style={{ color: fit ? colors.primary : colors.mutedForeground, fontSize: 12, fontWeight: '800' }}>
                    {fit ? `${Math.round(fit.score)}/100` : '—'}
                  </Text>
                </View>
                <Text style={{ color: colors.mutedForeground, fontSize: 10, lineHeight: 15 }}>
                  {fit ? `${recommended.has(code) ? 'Top role · ' : ''}${fit.known}/${fit.total} rated${fit.coverage < 0.65 ? ' · Provisional' : ''}` : 'Rate 3+ key skills'}
                </Text>
              </View>
            </View>
            );
          },
        )}
      </View>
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
  card: { borderRadius: 19, borderWidth: 1, padding: 17 },
  sectionTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 1.15 },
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
  positionSection: { marginTop: 16 },
  positionLegend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 13,
    marginBottom: 8,
    paddingHorizontal: 2,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendLabel: { fontSize: 7, fontWeight: '800', letterSpacing: 0.45 },
  positionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  positionChip: {
    width: '48%',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  positionCode: { fontSize: 13, fontWeight: '800', letterSpacing: 0.2 },
  positionLabel: { fontSize: 9, marginTop: 2, textAlign: 'center' },
  attributeFitSection: { width: '100%', borderTopWidth: 1, marginTop: 8, paddingTop: 7, gap: 3 },
  attributeFitHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 4 },
  positionChoiceRow: { flexDirection: 'row', marginTop: 6, borderRadius: 6, overflow: 'hidden' },
  positionChoiceDivider: { width: 1, height: 15, alignSelf: 'center' },
  positionToggle: {
    flex: 1,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    paddingHorizontal: 1,
  },
  positionToggleText: { fontSize: 8, fontWeight: '800', letterSpacing: 0.15 },
  ratingHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ratingHeading: { flex: 1 },
  summaryRow: { gap: 8, paddingTop: 15, paddingBottom: 3 },
  summaryCard: {
    width: 81,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    alignItems: 'center',
  },
  summaryValue: { fontSize: 20, fontWeight: '800' },
  summaryLabel: { fontSize: 9, marginTop: 3, textTransform: 'uppercase' },
  ratingGroup: { borderTopWidth: 1, marginTop: 16, paddingTop: 14 },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 9,
  },
  categoryName: { fontSize: 14, fontWeight: '700' },
  categoryAverage: { fontSize: 11, fontWeight: '700' },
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