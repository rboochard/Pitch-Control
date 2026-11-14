import React from 'react';
import { Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { CATEGORY_LABELS, FORMATIONS, RATING_ATTRIBUTES, type AttributeKey, type Player, type PositionCode, type RatingCategory } from '@/data/squad';
import { getPositionFit, positionLabel } from '@/data/recommendations';
import { getDynamicWeights, type TacticalContext } from '@/data/tactics';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { HelpTooltip } from '@/components/HelpTooltip';

export function SuitabilityDetails({ player, code, context, onClose }: {
  player: Player; code: PositionCode; context: TacticalContext; onClose: () => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const fit = getPositionFit(player, code, context);
  const profile = getDynamicWeights(code, context);
  const entries = Object.entries(profile.weights) as [AttributeKey, number][];
  const totalWeight = entries.reduce((sum, [, value]) => sum + value, 0);
  const breakdown = entries.map(([key, weight]) => {
    const category = (Object.keys(RATING_ATTRIBUTES) as RatingCategory[]).find((group) => RATING_ATTRIBUTES[group].some((item) => item.key === key))!;
    const label = RATING_ATTRIBUTES[category].find((item) => item.key === key)!.label;
    return { key, label, category, weight: weight / totalWeight, value: player.ratings[key] };
  }).sort((a, b) => b.weight - a.weight);
  const formation = FORMATIONS.find((item) => item.id === context.formationId);
  const text = { color: colors.foreground }, muted = { color: colors.mutedForeground };
  return <Modal visible animationType="slide" onRequestClose={onClose}>
    <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 24 : insets.top }]}>
      <View style={[styles.header, { borderColor: colors.border }]}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, text]}>{titleCaseHeader(`${code} · ${positionLabel(code)}`)}</Text>
          <Text style={[styles.copy, muted]}>{formation?.name ?? 'Balanced position model'}</Text>
        </View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close suitability details" testID="suitability-close" style={styles.close}>
          <Feather name="x" size={23} color={colors.foreground} />
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 40 }} testID="suitability-details">
        <Text style={[styles.title, text]}>{player.nickname || [player.firstName, player.lastName].filter(Boolean).join(' ') || 'Player'}</Text>
        <Text style={[styles.score, { color: colors.primary }]}>{fit ? `${fit.score}/100` : 'More ratings needed'}</Text>
        <Text style={[styles.copy, muted]}>{fit ? `${fit.known}/${fit.total} relevant skills rated · ${Math.round(fit.coverage * 100)}% weighted coverage${fit.coverage < 0.65 ? ' · Provisional' : ''}` : 'At least 3 relevant ratings and 35% weighted coverage are needed; unknown ratings are never assumed average.'}</Text>
        {fit && <Text style={[styles.copy, muted]}>Preferred-foot factor: {fit.footExplanation}</Text>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[styles.heading, text]}>{titleCaseHeader('Tactical requirements')}</Text>
          <HelpTooltip
            title="How the fit score works"
            message="The score starts with the weighted mean of known relevant attributes, then applies the preferred-foot factor for sided roles and stays within 1–100. Percentages show the full role model, including unknown skills. Fit is a coaching heuristic, not a probability. Vision remains in your Mental category; outfield positioning uses Defensive or Attacking positioning, never the goalkeeper Positioning rating."
            testID="suitability-score-help"
          />
        </View>
        {formation && !formation.rows.some((row) => row.slots.some((slot) => slot.code === code)) &&
          <Text style={[styles.copy, muted]}>This formation has no fixed {code} slot. This is a role-adaptation comparison, not an available starting position.</Text>}
        {profile.requirements.map((reason) => <Text key={reason} style={[styles.copy, muted]}>• {reason}</Text>)}
        <Text style={[styles.heading, text]}>{titleCaseHeader('Why this player fits—or struggles')}</Text>
        <Text style={[styles.copy, muted]}>{fit?.strengths.length ? `Supports the role: ${fit.strengths.join(' · ')}.` : fit ? 'No rated key skill currently reaches the strong-fit threshold of 75.' : 'Not enough evidence yet to identify reliable role strengths.'}</Text>
        <Text style={[styles.copy, muted]}>{fit?.weaknesses.length ? `Limits the role: ${fit.weaknesses.join(' · ')}. These highly weighted skills are below 60.` : fit ? 'No rated key skill is below 60. Mid-range ratings can still limit the overall score.' : 'Suitability is withheld until there is enough evidence.'}</Text>
        {fit?.missing.length ? <Text style={[styles.copy, muted]}>Unknown: {fit.missing.join(', ')}. These reduce confidence, not the known-rating average.</Text> : null}
        <Text style={[styles.heading, text]}>{titleCaseHeader('Category emphasis')}</Text>
        {(Object.keys(RATING_ATTRIBUTES) as RatingCategory[]).map((category) => {
          const weight = breakdown.filter((item) => item.category === category).reduce((sum, item) => sum + item.weight, 0);
          return weight ? <Text key={category} style={[styles.copy, muted]}>{CATEGORY_LABELS[category]} · {(weight * 100).toFixed(1)}%</Text> : null;
        })}
        <Text style={[styles.heading, text]}>{titleCaseHeader('Attribute weights')}</Text>
        {breakdown.map((item) => <View key={item.key} style={[styles.weightRow, { borderColor: colors.border }]}>
          <View style={{ flex: 1 }}><Text style={[styles.copy, text]}>{item.label}</Text><Text style={[styles.small, muted]}>{CATEGORY_LABELS[item.category]} · {(item.weight * 100).toFixed(1)}% weight</Text></View>
          <Text style={[styles.value, text]}>{item.value ?? 'Unknown'}</Text>
        </View>)}
      </ScrollView>
    </View>
  </Modal>;
}
const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 18, borderBottomWidth: 1 },
  title: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.bold },
  copy: { fontSize: 13, lineHeight: 20, marginTop: 5 },
  score: { fontSize: 29, fontWeight: '800', marginVertical: 10 },
  heading: {
    fontFamily: TEXT_ROLE_FONT_FAMILY.heading,
    fontSize: TEXT_ROLE_SIZE.subsectionHeading,
    fontWeight: TEXT_WEIGHT.bold,
    marginTop: 22,
    marginBottom: 5,
  },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8, borderBottomWidth: 1 },
  small: { fontSize: 11, lineHeight: 16 },
  value: { fontSize: 13, fontWeight: '700' },
  close: { padding: 10 },
});
