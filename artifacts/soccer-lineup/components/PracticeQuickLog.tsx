import { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { Modal, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';
import { MODAL_SCRIM_COLOR } from '@/constants/colors';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import {
  CATEGORY_LABELS,
  RATING_ATTRIBUTES,
  type AttributeKey,
  type RatingCategory,
} from '@/data/squad';
import {
  PRACTICE_SKILL_RATINGS,
  createPracticeId,
  skillLabelForPractice,
  type PracticeSession,
  type PracticeSkillObservation,
} from '@/data/practices';
import { formatIsoDate } from '@/data/dateFormat';
import { isWideWorkspace } from '@/constants/responsive';
import { useColors } from '@/hooks/useColors';

const RATING_CATEGORIES = Object.keys(RATING_ATTRIBUTES) as RatingCategory[];

function ratingCategoryForSkill(skillKey: AttributeKey | null): RatingCategory {
  if (!skillKey) return 'technical';
  return RATING_CATEGORIES.find((category) =>
    RATING_ATTRIBUTES[category].some((attribute) => attribute.key === skillKey),
  ) ?? 'technical';
}

function formatRecordedTime(recordedAt: string): string {
  const date = new Date(recordedAt);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function ChoiceChip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[
        styles.choiceChip,
        {
          backgroundColor: selected ? colors.primary : colors.secondary,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
      testID={testID}
    >
      <Text
        numberOfLines={1}
        style={[styles.choiceChipText, { color: selected ? colors.primaryForeground : colors.foreground }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function PracticeQuickLog({
  session,
  dateFormat,
  onClose,
  onSave,
}: {
  session: PracticeSession;
  dateFormat: 'MDY' | 'DMY';
  onClose: () => void;
  onSave: (observation: PracticeSkillObservation) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const isWide = isWideWorkspace(width, height);
  const recentObservations = [...session.observations]
    .sort((first, second) => second.recordedAt.localeCompare(first.recordedAt));
  const players = new Map<string, string>();
  session.attendance.forEach((entry) => players.set(entry.playerId, entry.playerName || 'Former player'));
  session.observations.forEach((entry) => {
    if (!players.has(entry.playerId)) players.set(entry.playerId, entry.playerName || 'Former player');
  });
  const playerChoices = [...players.entries()];
  const practiceSkills = [...new Set([
    ...session.drills.flatMap((drill) => drill.skillKeys),
    ...session.observations.flatMap((observation) => observation.skillKey ? [observation.skillKey] : []),
  ])];
  const initialPlayerId = recentObservations[0]?.playerId ?? playerChoices[0]?.[0] ?? '';
  const initialSkillKey = recentObservations.find((entry) => entry.skillKey)?.skillKey
    ?? practiceSkills[0]
    ?? null;
  const [selectedPlayerId, setSelectedPlayerId] = useState(initialPlayerId);
  const [selectedSkillKey, setSelectedSkillKey] = useState<AttributeKey | null>(initialSkillKey);
  const [skillCategory, setSkillCategory] = useState<RatingCategory>(() => ratingCategoryForSkill(initialSkillKey));
  const [showAllSkills, setShowAllSkills] = useState(false);
  const [selectedRating, setSelectedRating] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const canSave = Boolean(selectedPlayerId) && (selectedSkillKey
    ? selectedRating !== null || Boolean(note.trim())
    : Boolean(note.trim()));

  const saveEntry = () => {
    if (!canSave) return;
    const playerName = players.get(selectedPlayerId) ?? 'Former player';
    const recordedAt = new Date().toISOString();
    const drill = selectedSkillKey
      ? session.drills.find((candidate) => candidate.skillKeys.includes(selectedSkillKey))
      : undefined;
    const observation: PracticeSkillObservation = {
      id: createPracticeId('progress'),
      playerId: selectedPlayerId,
      playerName,
      skillKey: selectedSkillKey,
      rating: selectedSkillKey ? selectedRating : null,
      notes: note.trim(),
      drillId: drill?.id ?? null,
      recordedAt,
    };
    onSave(observation);
    setLastSavedAt(recordedAt);
    setSelectedRating(null);
    setNote('');
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.scrim, { backgroundColor: MODAL_SCRIM_COLOR }]}>
        <View
          style={[
            styles.dialog,
            {
              backgroundColor: colors.background,
              borderColor: colors.border,
              maxWidth: isWide ? 620 : 520,
              maxHeight: Math.max(360, height - insets.top - insets.bottom - 24),
              marginTop: Math.max(insets.top, 12),
              marginBottom: Math.max(insets.bottom, 12),
            },
          ]}
          testID="practice-quick-log-modal"
        >
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={[styles.eyebrow, { color: colors.primary }]}>PRACTICE LOG</Text>
              <Text style={[styles.title, { color: colors.foreground }]}>Log a moment</Text>
              <Text numberOfLines={1} style={[styles.subtitle, { color: colors.mutedForeground }]}>
                {formatIsoDate(session.date, dateFormat)} · {session.title.trim() || 'Practice'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close practice log"
              onPress={onClose}
              style={styles.closeButton}
              testID="practice-quick-log-close"
            >
              <Feather name="x" size={19} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <KeyboardAwareScrollViewCompat
            style={styles.scroll}
            contentContainerStyle={styles.form}
            keyboardShouldPersistTaps="handled"
            bottomOffset={16}
          >
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Who?</Text>
              {playerChoices.length ? (
                <View style={styles.choiceGrid}>
                  {playerChoices.map(([playerId, playerName]) => (
                    <ChoiceChip
                      key={playerId}
                      label={playerName}
                      selected={selectedPlayerId === playerId}
                      onPress={() => setSelectedPlayerId(playerId)}
                      testID={`practice-quick-player-${playerId}`}
                    />
                  ))}
                </View>
              ) : (
                <Text style={[styles.helpText, { color: colors.mutedForeground }]}>
                  This practice has no saved roster. Add players before logging an activity.
                </Text>
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeading}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>What happened?</Text>
                <Text style={[styles.optional, { color: colors.mutedForeground }]}>OPTIONAL SKILL</Text>
              </View>
              <View style={styles.choiceGrid}>
                <ChoiceChip
                  label="General note"
                  selected={selectedSkillKey === null}
                  onPress={() => {
                    setSelectedSkillKey(null);
                    setSelectedRating(null);
                  }}
                  testID="practice-quick-skill-general"
                />
                {practiceSkills.slice(0, 8).map((skillKey) => (
                  <ChoiceChip
                    key={skillKey}
                    label={skillLabelForPractice(skillKey)}
                    selected={selectedSkillKey === skillKey}
                    onPress={() => {
                      setSelectedSkillKey(skillKey);
                      setSkillCategory(ratingCategoryForSkill(skillKey));
                    }}
                  testID={`practice-quick-target-skill-${skillKey}`}
                  />
                ))}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: showAllSkills }}
                aria-expanded={showAllSkills}
                onPress={() => setShowAllSkills((current) => !current)}
                style={[styles.allSkillsToggle, { borderBottomColor: colors.border }]}
                testID="practice-quick-all-skills-toggle"
              >
                <Text style={[styles.allSkillsText, { color: colors.primary }]}>
                  {showAllSkills ? 'Hide other skills' : 'Choose another skill'}
                </Text>
                <Feather name={showAllSkills ? 'chevron-up' : 'chevron-down'} size={15} color={colors.primary} />
              </Pressable>
              {showAllSkills ? (
                <View style={styles.allSkillsPanel} testID="practice-quick-all-skills">
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
                    {RATING_CATEGORIES.map((category) => (
                      <ChoiceChip
                        key={category}
                        label={CATEGORY_LABELS[category]}
                        selected={skillCategory === category}
                        onPress={() => setSkillCategory(category)}
                        testID={`practice-quick-category-${category}`}
                      />
                    ))}
                  </ScrollView>
                  <View style={styles.choiceGrid}>
                    {RATING_ATTRIBUTES[skillCategory].map(({ key, label }) => (
                      <ChoiceChip
                        key={key}
                        label={label}
                        selected={selectedSkillKey === key}
                        onPress={() => setSelectedSkillKey(key)}
                        testID={`practice-quick-skill-${key}`}
                      />
                    ))}
                  </View>
                </View>
              ) : null}
            </View>

            {selectedSkillKey ? (
              <View style={styles.section}>
                <View style={styles.sectionHeading}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Progress rating</Text>
                  <Text style={[styles.optional, { color: colors.mutedForeground }]}>OPTIONAL · 1–5</Text>
                </View>
                <View style={styles.ratingRow}>
                  {PRACTICE_SKILL_RATINGS.map((option) => {
                    const selected = selectedRating === option.value;
                    return (
                      <Pressable
                        key={option.value}
                        accessibilityRole="button"
                        accessibilityLabel={`${option.value}, ${option.label}`}
                        accessibilityState={{ selected }}
                        onPress={() => setSelectedRating((current) => current === option.value ? null : option.value)}
                        style={[
                          styles.ratingChoice,
                          {
                            backgroundColor: selected ? colors.primary : colors.secondary,
                            borderColor: selected ? colors.primary : colors.border,
                          },
                        ]}
                        testID={`practice-quick-rating-${option.value}`}
                      >
                        <Text style={[styles.ratingValue, { color: selected ? colors.primaryForeground : colors.foreground }]}>
                          {option.value}
                        </Text>
                        <Text style={[styles.ratingLabel, { color: selected ? colors.primaryForeground : colors.mutedForeground }]}>
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}

            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Quick note</Text>
              <TextInput
                value={note}
                onChangeText={setNote}
                maxLength={500}
                multiline
                placeholder={selectedSkillKey
                  ? 'What did this player do?'
                  : 'Add a quick note about this player'}
                placeholderTextColor={colors.mutedForeground}
                style={[
                  styles.noteInput,
                  { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground },
                ]}
                testID="practice-quick-note-input"
              />
              {lastSavedAt ? (
                <Text style={[styles.savedText, { color: colors.primary }]} testID="practice-quick-saved-status">
                  Saved at {formatRecordedTime(lastSavedAt)}. Add another moment or close this log.
                </Text>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              disabled={!canSave}
              onPress={saveEntry}
              style={[
                styles.saveButton,
                { backgroundColor: colors.primary, opacity: canSave ? 1 : 0.5 },
              ]}
              testID="practice-quick-save"
            >
              <Feather name="plus" size={17} color={colors.primaryForeground} />
              <Text style={[styles.saveText, { color: colors.primaryForeground }]}>Save to practice</Text>
            </Pressable>

            <View style={styles.recentSection}>
              <View style={styles.sectionHeading}>
                <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Recent moments</Text>
                <Text style={[styles.optional, { color: colors.mutedForeground }]}>{session.observations.length}</Text>
              </View>
              {recentObservations.length ? recentObservations.slice(0, 5).map((entry) => (
                <View
                  key={entry.id}
                  style={[styles.recentRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                  testID={`practice-quick-entry-${entry.id}`}
                >
                  <View style={styles.recentCopy}>
                    <Text numberOfLines={1} style={[styles.recentTitle, { color: colors.foreground }]}>
                      {entry.playerName} · {entry.skillKey ? skillLabelForPractice(entry.skillKey) : 'Practice note'}
                    </Text>
                    <Text style={[styles.helpText, { color: colors.mutedForeground }]}>
                      {formatRecordedTime(entry.recordedAt)}
                      {entry.rating !== null ? ` · ${entry.rating}/5` : ''}
                      {entry.notes ? ` · ${entry.notes}` : ''}
                    </Text>
                  </View>
                </View>
              )) : (
                <Text style={[styles.helpText, { color: colors.mutedForeground }]}>
                  Entries will appear here as you log them.
                </Text>
              )}
            </View>
          </KeyboardAwareScrollViewCompat>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  dialog: { width: '100%', borderWidth: 1, borderRadius: 20, overflow: 'hidden' },
  header: { minHeight: 76, paddingTop: 14, paddingHorizontal: 16, paddingBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  headerCopy: { flex: 1, minWidth: 0, gap: 2 },
  eyebrow: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, letterSpacing: 1.2 },
  title: { fontSize: TEXT_SIZE.dialog, fontWeight: TEXT_WEIGHT.bold },
  subtitle: { fontSize: TEXT_SIZE.caption },
  closeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  scroll: { flexGrow: 0 },
  form: { paddingHorizontal: 14, paddingBottom: 16, gap: 14 },
  section: { gap: 8 },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  optional: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold, letterSpacing: 0.5 },
  choiceGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  choiceChip: { minHeight: 38, maxWidth: '100%', borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, justifyContent: 'center' },
  choiceChipText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.medium },
  allSkillsToggle: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  allSkillsText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  allSkillsPanel: { gap: 8 },
  categoryRow: { gap: 7, paddingRight: 8 },
  ratingRow: { flexDirection: 'row', gap: 7 },
  ratingChoice: { flex: 1, minWidth: 0, minHeight: 54, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', gap: 1 },
  ratingValue: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  ratingLabel: { fontSize: TEXT_SIZE.caption, textAlign: 'center' },
  noteInput: { minHeight: 76, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, textAlignVertical: 'top', fontSize: TEXT_SIZE.body },
  savedText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.medium },
  saveButton: { minHeight: 44, borderRadius: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 12 },
  saveText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  recentSection: { gap: 8 },
  recentRow: { minHeight: 52, borderWidth: 1, borderRadius: 10, paddingHorizontal: 9, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 8 },
  recentCopy: { flex: 1, minWidth: 0, gap: 2 },
  recentTitle: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.semibold },
  helpText: { fontSize: TEXT_SIZE.caption },
});
