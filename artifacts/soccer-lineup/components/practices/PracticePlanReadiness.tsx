import { Feather } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { TEXT_WEIGHT } from '@/constants/typography';
import type { PracticeSession } from '@/data/practices';
import { useColors } from '@/hooks/useColors';
import { styles } from './practicesStyles';

export function PracticePlanReadiness({
  practicePlanSession,
  onEdit,
}: {
  practicePlanSession: PracticeSession;
  onEdit: (sessionId: string) => void;
}) {
  const colors = useColors();
  return (
    <View
      style={[styles.planReadinessCard, { backgroundColor: colors.card, borderColor: colors.border }]}
      testID="practice-plan-readiness"
    >
      <View style={styles.overviewCardHeading}>
        <View style={styles.overviewSkillCopy}>
          <Text style={[styles.overviewCardLabel, { color: colors.foreground }]}>Practice setup</Text>
          <Text style={[styles.helperText, { color: colors.mutedForeground }]}>
            {practicePlanSession.title.trim() || 'Practice'}
          </Text>
        </View>
        <Text style={[styles.helperText, { color: colors.primary, fontWeight: TEXT_WEIGHT.bold }]}>
          {[practicePlanSession.date, practicePlanSession.attendance.length, practicePlanSession.drills.length]
            .filter(Boolean).length}/3 ready
        </Text>
      </View>
      <View style={styles.planReadinessItems}>
        {[
          { label: 'Scheduled', complete: Boolean(practicePlanSession.date) },
          { label: 'Players on roster', complete: practicePlanSession.attendance.length > 0 },
          { label: 'Drills planned', complete: practicePlanSession.drills.length > 0 },
        ].map((item) => (
          <View key={item.label} style={styles.planReadinessItem}>
            <Feather
              name={item.complete ? 'check-circle' : 'circle'}
              size={15}
              color={item.complete ? colors.primary : colors.mutedForeground}
            />
            <Text style={[styles.overviewMeta, { color: item.complete ? colors.foreground : colors.mutedForeground }]}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => onEdit(practicePlanSession.id)}
        style={[styles.overviewActionButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
        testID="practice-plan-edit"
      >
        <Feather name="edit-2" size={14} color={colors.primary} />
        <Text style={[styles.overviewActionText, { color: colors.foreground }]}>Edit practice setup</Text>
      </Pressable>
    </View>
  );
}
