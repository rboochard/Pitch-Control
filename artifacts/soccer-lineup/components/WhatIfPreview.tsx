import React, { useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { FormationSelector } from '@/components/FormationSelector';
import { InsetDivider } from '@/components/InsetDivider';
import { TacticalControls } from '@/components/TacticalControls';
import { TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT } from '@/constants/typography';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { formationDisplayName } from '@/data/squad';
import type { PhaseSettings } from '@/data/phases';
import type { TacticalSettings } from '@/data/tactics';
import { useColors } from '@/hooks/useColors';

type PreviewModel = {
  formationId: string;
  tactics: TacticalSettings;
  phases: PhaseSettings;
};

export function WhatIfPreview({
  formationId,
  tactics,
  phases,
}: PreviewModel) {
  const colors = useColors();
  const [expanded, setExpanded] = useState(false);
  const [model, setModel] = useState<PreviewModel>(() => ({ formationId, tactics, phases }));
  const palette = submenuTogglePalette(colors, expanded);

  return (
    <View style={styles.container} testID="lineup-what-if-preview">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="What-if preview. Changes here do not change the active lineup or saved tactics."
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={() => setExpanded((current) => !current)}
        style={[
          styles.header,
          { backgroundColor: palette.backgroundColor, borderColor: palette.borderColor },
        ]}
        testID="lineup-what-if-preview-toggle"
      >
        <Feather name="eye" size={17} color={palette.iconColor} />
        <View style={styles.headerCopy}>
          <Text style={[styles.headerTitle, { color: palette.textColor }]}>What-if preview</Text>
          <Text numberOfLines={1} style={[styles.headerSummary, { color: colors.mutedForeground }]}>
            {formationDisplayName(model.formationId)} · Preview only
          </Text>
        </View>
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={palette.chevronColor} />
      </Pressable>
      {expanded ? (
        <View style={styles.content} testID="lineup-what-if-preview-content">
          <Text style={[styles.note, { color: colors.mutedForeground }]}>
            Try a different setup here. These changes do not affect the active lineup or saved team tactics.
          </Text>
          <FormationSelector
            formationId={model.formationId}
            onChange={(nextFormationId) => setModel((current) => ({
              ...current,
              formationId: nextFormationId,
            }))}
            testPrefix="lineup-preview-formation"
          />
          <InsetDivider testID="lineup-what-if-preview-divider-tactics" />
          <TacticalControls
            embedded
            model={model}
            onModelChange={(next) => setModel((current) => ({
              formationId: next.formationId,
              tactics: next.tactics,
              phases: next.phases ?? current.phases,
            }))}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  header: {
    width: '100%',
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 11,
  },
  headerCopy: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: TEXT_ROLE_SIZE.cardHeading, fontWeight: TEXT_WEIGHT.bold },
  headerSummary: { fontSize: TEXT_SIZE.small, lineHeight: 15, marginTop: 1 },
  content: { gap: 8 },
  note: { fontSize: TEXT_SIZE.small, lineHeight: 17 },
});
