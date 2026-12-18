import React, { useState } from 'react';
import { View } from 'react-native';
import { AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { useColors } from '@/hooks/useColors';
import { TEAM_WARMUP_CATEGORIES } from '@/data/organizations';
import { styles } from './teamManagerStyles';

export function TeamWarmupCategoryInput({
  teamId,
  category,
  activities,
  onSave,
}: {
  teamId: string;
  category: (typeof TEAM_WARMUP_CATEGORIES)[number];
  activities: string[];
  onSave: (teamId: string, category: (typeof TEAM_WARMUP_CATEGORIES)[number]['id'], text: string) => void;
}) {
  const colors = useColors();
  const [draft, setDraft] = useState(activities.join('\n'));
  return (
    <View style={styles.warmupCategory}>
      <Text style={[styles.warmupCategoryLabel, { color: colors.foreground }]}>
        {category.label}
      </Text>
      <TextInput
        accessibilityLabel={`Default ${category.label.toLowerCase()}, one activity per line`}
        value={draft}
        multiline
        numberOfLines={3}
        maxLength={2000}
        onChangeText={setDraft}
        onBlur={() => onSave(teamId, category.id, draft)}
        placeholder="One activity per line"
        placeholderTextColor={colors.mutedForeground}
        selectTextOnFocus={false}
        style={[
          styles.warmupInput,
          {
            backgroundColor: colors.secondary,
            borderColor: colors.border,
            color: colors.foreground,
          },
        ]}
        testID={`team-warmup-${category.id}`}
      />
    </View>
  );
}
