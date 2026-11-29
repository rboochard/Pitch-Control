import { Feather } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { skillLabelForPractice } from '@/data/practices';
import type { AttributeKey } from '@/data/squad';
import { useColors } from '@/hooks/useColors';

export type RatedPracticeHistoryEntry = {
  sessionId: string;
  observationId: string;
  date: string;
  recordedAt: string;
  drillName: string;
  rating: number;
  notes: string;
  ratingSuggestionAppliedAt?: string;
};

export function PracticeRatingSuggestion({
  playerName,
  skillKey,
  currentRating,
  history,
  includeRatings,
  canUpdate,
  applied,
  onApply,
}: {
  playerName: string;
  skillKey: AttributeKey;
  currentRating: number | null;
  history: RatedPracticeHistoryEntry[];
  includeRatings: boolean;
  canUpdate: boolean;
  applied: boolean;
  onApply: (rating: number) => void;
}) {
  const colors = useColors();
  const [editing, setEditing] = useState(false);
  const [draftRating, setDraftRating] = useState(1);
  const latest = history[0] ?? null;
  const previous = history[1] ?? null;
  const trend = latest && previous ? latest.rating - previous.rating : null;
  const suggestedRating = currentRating !== null && trend !== null
    ? Math.min(99, Math.max(1, currentRating + trend * 5))
    : null;
  const skillLabel = skillLabelForPractice(skillKey);

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]} testID="practice-rating-suggestion">
      <View style={styles.heading}>
        <Feather name="trending-up" size={15} color={colors.primary} />
        <View style={styles.copy}>
          <Text style={[styles.title, { color: colors.foreground }]}>Player rating suggestion</Text>
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>{playerName} · {skillLabel}</Text>
        </View>
      </View>
      {!includeRatings ? (
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          Player ratings are disabled for this team. Check-ins remain in Progress history.
        </Text>
      ) : !canUpdate ? (
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          This player is not on the current roster, so their attribute rating cannot be updated here.
        </Text>
      ) : !latest || !previous || trend === null ? (
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          Save a rated check-in for this skill in two different practices to see a trend and get an update suggestion.
        </Text>
      ) : currentRating === null ? (
        <>
          <Text style={[styles.trend, { color: colors.foreground }]}>
            {previous.rating}/5 → {latest.rating}/5
          </Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            No Player Rating is set for this skill yet. Add a baseline in Roster before applying a trend-based change.
          </Text>
        </>
      ) : suggestedRating === null ? (
        <Text style={[styles.meta, { color: colors.mutedForeground }]}>
          A Player Rating suggestion is not available yet.
        </Text>
      ) : trend === 0 ? (
        <>
          <Text style={[styles.trend, { color: colors.foreground }]}>
            Recent check-ins are steady at {latest.rating}/5.
          </Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            No attribute change is suggested. Current Player Rating: {currentRating}/99.
          </Text>
        </>
      ) : suggestedRating === currentRating ? (
        <>
          <Text style={[styles.trend, { color: colors.foreground }]}>
            {previous.rating}/5 → {latest.rating}/5 ({trend > 0 ? '+' : ''}{trend})
          </Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            The suggested change is limited by the {currentRating === 99 ? 'maximum' : 'minimum'} Player Rating.
          </Text>
        </>
      ) : applied ? (
        <>
          <Text style={[styles.trend, { color: colors.foreground }]}>
            {previous.rating}/5 → {latest.rating}/5 ({trend > 0 ? '+' : ''}{trend})
          </Text>
          <Text style={[styles.meta, { color: colors.primary }]}>
            Player Rating saved at {currentRating}/99.
          </Text>
        </>
      ) : (
        <>
          <Text style={[styles.trend, { color: colors.foreground }]}>
            Recent check-ins: {previous.rating}/5 → {latest.rating}/5 ({trend > 0 ? '+' : ''}{trend})
          </Text>
          <Text style={[styles.meta, { color: colors.mutedForeground }]}>
            Current Player Rating: {currentRating}/99 · Suggested: {suggestedRating}/99 ({suggestedRating > currentRating ? '+' : ''}{suggestedRating - currentRating})
          </Text>
          <Text style={[styles.helper, { color: colors.mutedForeground }]}>
            Each 1-step check-in trend suggests 5 attribute points. Review and adjust before saving.
          </Text>
          {editing ? (
            <>
              <View style={styles.editor}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Lower suggested ${skillLabel} rating`}
                  disabled={draftRating <= 1}
                  onPress={() => setDraftRating((current) => Math.max(1, current - 1))}
                  style={[
                    styles.step,
                    { backgroundColor: colors.secondary, borderColor: colors.border, opacity: draftRating <= 1 ? 0.5 : 1 },
                  ]}
                  testID="practice-rating-suggestion-decrease"
                >
                  <Feather name="minus" size={16} color={colors.foreground} />
                </Pressable>
                <Text style={[styles.value, { color: colors.foreground }]} testID="practice-rating-suggestion-value">
                  {draftRating}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Raise suggested ${skillLabel} rating`}
                  disabled={draftRating >= 99}
                  onPress={() => setDraftRating((current) => Math.min(99, current + 1))}
                  style={[
                    styles.step,
                    { backgroundColor: colors.secondary, borderColor: colors.border, opacity: draftRating >= 99 ? 0.5 : 1 },
                  ]}
                  testID="practice-rating-suggestion-increase"
                >
                  <Feather name="plus" size={16} color={colors.foreground} />
                </Pressable>
              </View>
              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setEditing(false)}
                  style={[styles.secondaryButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                  testID="practice-rating-suggestion-cancel"
                >
                  <Text style={[styles.buttonText, { color: colors.foreground }]}>Not now</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  disabled={draftRating === currentRating}
                  onPress={() => {
                    onApply(draftRating);
                    setEditing(false);
                  }}
                  style={[
                    styles.primaryButton,
                    { backgroundColor: colors.primary, opacity: draftRating === currentRating ? 0.55 : 1 },
                  ]}
                  testID="practice-rating-suggestion-apply"
                >
                  <Feather name="check" size={15} color={colors.primaryForeground} />
                  <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Save rating</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDraftRating(suggestedRating);
                setEditing(true);
              }}
              style={[styles.primaryButton, { backgroundColor: colors.primary }]}
              testID="practice-rating-suggestion-review"
            >
              <Feather name="edit-2" size={15} color={colors.primaryForeground} />
              <Text style={[styles.buttonText, { color: colors.primaryForeground }]}>Review suggested change</Text>
            </Pressable>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', borderWidth: 1, borderRadius: 14, padding: CARD_SPACING.compact.padding, gap: 9 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  copy: { flex: 1, minWidth: 0, gap: 1 },
  title: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  helper: { fontSize: TEXT_SIZE.caption },
  meta: { fontSize: TEXT_SIZE.small },
  trend: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  editor: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  step: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 10 },
  value: { minWidth: 52, textAlign: 'center', fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  secondaryButton: { minHeight: 38, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: 9, paddingHorizontal: 11 },
  primaryButton: { minHeight: 38, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, borderRadius: 9, paddingHorizontal: 11 },
  buttonText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
});
