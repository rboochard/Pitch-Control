import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useCompactCardStyle } from '@/hooks/useCompactCardStyle';
import { useSquad } from '@/store/SquadContext';
import { suggestFormations, suggestPositions } from '@/data/recommendations';
import type { Player } from '@/data/squad';
import { TacticalControls } from '@/components/TacticalControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { SuitabilityDetails } from '@/components/SuitabilityDetails';
import { SettingsShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { SCREEN_STACK_GAP, ScreenContextRow, ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import type { PositionCode } from '@/data/squad';
import { formationDisplayName } from '@/data/squad';
import type { TacticalSettings } from '@/data/tactics';
import type { PhaseSettings } from '@/data/phases';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { contentCardPalette } from '@/components/surfacePalette';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { CARD_SPACING } from '@/constants/cardSpacing';
import { InsetDivider } from '@/components/InsetDivider';

const nameOf = (player: Player) => player.nickname || [player.firstName, player.lastName].filter(Boolean).join(' ') || 'Player';
const formationReasons: Record<string, string> = {
  '4-3-3': 'Three central midfielders support two wingers and a striker.',
  '4-4-2': 'Two strikers, two wide midfielders, and a back four.',
  '4-2-3-1': 'Two holding midfielders support a creator and wide attackers.',
  '3-5-2': 'Three center backs and hard-working wing backs support two strikers.',
  '3-4-3': 'Three center backs, wide midfielders, and a three-player attack.',
  '4-1-4-1': 'A holding midfielder anchors a four-player midfield.',
  '5-3-2': 'Three center backs and two wing backs give a defensive foundation.',
};

export default function SuggestionsScreen() {
  const colors = useColors();
  const compactCardStyle = useCompactCardStyle();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { view, from } = useLocalSearchParams<{ view?: string; from?: string }>();
  const { players, activeTeamId, ready, formation, tactics, phases, modelProfile, savedTeams, teams } = useSquad();
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const [detail, setDetail] = useState<{ player: Player; code: PositionCode } | null>(null);
  const [analysis, setAnalysis] = useState<{ formationId: string; tactics: TacticalSettings; phases: PhaseSettings } | null>(null);
  useEffect(() => { setAnalysis(null); setDetail(null); }, [activeTeamId, formation.id, tactics, phases]);
  const context = {
    ...(analysis ?? { formationId: formation.id, tactics, phases }),
    modelProfile,
    footFitPreferences: activeTeam?.footFitPreferences,
  };
  const [expanded, setExpanded] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'analysis' | 'formations' | 'players' | null>(
    view === 'players' ? 'players' : 'formations',
  );
  useEffect(() => {
    if (view === 'players' || view === 'formations') setActiveSection(view);
  }, [view]);
  const formations = useMemo(
    () => includeRatings ? suggestFormations(players, context.tactics, modelProfile, context.footFitPreferences) : [],
    [players, context.tactics, context.footFitPreferences, modelProfile, includeRatings],
  );
  const positionSuggestions = useMemo(
    () => includeRatings ? players.map((player) => ({ player, fits: suggestPositions(player, context) })) : [],
    [players, context.formationId, context.tactics, context.footFitPreferences, modelProfile, includeRatings],
  );
  const text = { color: colors.foreground }, muted = { color: colors.mutedForeground };
  const card = contentCardPalette(colors);
  if (!ready) return <View style={[styles.loading, { backgroundColor: colors.background }]}><ActivityIndicator color={colors.primary} /></View>;
  return (
    <>
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[
        styles.content,
        {
          paddingTop: screenHeaderTopPadding(insets.top),
          paddingBottom: 32 + insets.bottom,
        },
      ]}
    >
      <ScreenHeader
        title={activeSection === 'players' ? 'Player suggestions' : activeSection === 'formations' ? 'Lineup suggestions' : 'Suggestions'}
        leftAction={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Back to the previous section"
            onPress={() => {
              if (from === 'roster') router.replace('/roster');
              else if (from === 'lineup') router.replace('/');
              else router.back();
            }}
            style={styles.backButton}
            testID="suggestions-back"
          >
            <Feather name="arrow-left" size={20} color={colors.foreground} />
          </Pressable>
        }
        rightAction={<SettingsShortcut />}
      />
      <ScreenContextRow>
        <TeamContextSwitcher />
      </ScreenContextRow>
      <View style={styles.controlToolbar}>
        {([
          { id: 'analysis', label: 'Analysis', icon: 'sliders' },
          { id: 'formations', label: 'Lineup', icon: 'git-commit' },
          { id: 'players', label: 'Players', icon: 'users' },
        ] as const).map((section) => {
          const selected = activeSection === section.id;
          const palette = submenuTogglePalette(colors, selected);
          return (
            <Pressable
              key={section.id}
              accessibilityRole="button"
              accessibilityLabel={`${section.label} section`}
              accessibilityState={{ expanded: selected }}
              aria-expanded={selected}
              onPress={() => setActiveSection((current) => current === section.id ? null : section.id)}
                style={[
                  styles.controlButton,
                  {
                  backgroundColor: palette.backgroundColor,
                  borderColor: palette.borderColor,
                },
              ]}
              testID={`suggestions-section-${section.id}`}
            >
                <View style={styles.controlButtonContent}>
                  <View style={styles.controlButtonTitleSlot}>
                    <View style={styles.controlButtonTitleGroup} testID={`suggestions-section-${section.id}-title-group`}>
                      <Feather name={section.icon} size={15} color={palette.iconColor} />
                      <Text numberOfLines={1} style={[styles.controlButtonText, text, { color: palette.textColor }]}>
                        {section.label}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.controlButtonChevron}>
                    <Feather name={selected ? 'chevron-up' : 'chevron-down'} size={13} color={palette.chevronColor} />
                  </View>
                </View>
            </Pressable>
          );
        })}
      </View>

      {!includeRatings && activeSection !== 'analysis' ? (
        <View style={[compactCardStyle(styles.card), card]} testID="ratings-disabled-suggestion">
          <Text style={[styles.cardTitle, text]}>Player ratings are off for this team</Text>
          <Text style={[styles.copy, muted]}>
            Player-fit and formation rankings need attribute ratings. You can still set the lineup manually and use the analysis section for tactics.
          </Text>
        </View>
      ) : null}

      {activeSection === 'analysis' ? (
        <TacticalControls initiallyOpen model={context} onModelChange={setAnalysis} />
      ) : null}

      {includeRatings && activeSection === 'formations' ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[styles.heading, text]}>{titleCaseHeader('Formation fit')}</Text>
            <HelpTooltip
              title="Formation fit"
              message="Each player is matched to at most one position. Empty slots lower the score, and limited rating coverage lowers confidence. These are coaching heuristics, not probabilities, and do not replace your working or saved lineup."
              testID="formation-fit-help"
            />
          </View>
          {formations.length === 0 ? (
            <View style={[compactCardStyle(styles.card), card]}>
              <Text style={[styles.cardTitle, text]}>More ratings needed</Text>
              <Text style={[styles.copy, muted]}>Add players and rate at least three relevant skills per role in Roster. Unknown ratings stay unknown.</Text>
            </View>
          ) : formations.map((suggestion, index) => {
            const open = expanded === suggestion.formation.id;
            const palette = submenuTogglePalette(colors, open);
            const missing = suggestion.placements.filter((placement) => !placement.player);
            return (
              <View
                key={suggestion.formation.id}
                style={[
                  compactCardStyle(styles.card),
                  {
                    backgroundColor: palette.backgroundColor,
                    borderColor: palette.borderColor,
                  },
                ]}
              >
                <Pressable accessibilityRole="button" accessibilityLabel={`View ${suggestion.formation.name} suggested placements`}
                  accessibilityState={{ expanded: open }} onPress={() => setExpanded(open ? null : suggestion.formation.id)}
                  testID={`formation-suggestion-${suggestion.formation.id}`} style={styles.row}>
                  <View style={styles.flex}>
                    <Text style={[styles.cardTitle, text]}>{index + 1}. {formationDisplayName(suggestion.formation.id)}</Text>
                    <Text style={[styles.small, { color: colors.primary }]}>{index === 0 ? 'Best rated fit · ' : ''}{suggestion.filled}/11 evaluated</Text>
                  </View>
                  <Text style={[styles.score, { color: colors.primary }]}>{Math.round(suggestion.score)}<Text style={styles.small}>/100</Text></Text>
                  <Feather name={open ? 'chevron-up' : 'chevron-down'} size={18} color={palette.chevronColor} />
                </Pressable>
                <Text style={[styles.copy, muted]}>{formationReasons[suggestion.formation.id] ?? `Tactical role model for ${formationDisplayName(suggestion.formation.id)}.`}</Text>
                {(suggestion.filled < 11 || suggestion.coverage < 0.65) && <Text style={[styles.small, muted]}>Provisional: {suggestion.filled < 11 ? 'incomplete rated squad' : 'limited relevant ratings'}.</Text>}
                {missing.length > 0 && <Text style={[styles.small, muted]}>Needs rated coverage: {missing.map((slot) => slot.code).join(', ')}.</Text>}
                {open && <>
                  <InsetDivider testID={`formation-suggestion-divider-${suggestion.formation.id}`} />
                  <View style={styles.placements}>
                  {suggestion.placements.map(({ slotId, code, player, fit }) => (
                    <View key={slotId} style={styles.row}>
                      <Text style={[styles.slot, { color: colors.primary }]}>{code}</Text>
                      <Text style={[styles.flex, styles.copy, player ? text : muted]}>{player ? nameOf(player) : 'No rated match'}</Text>
                      <Text style={[styles.small, muted]}>{fit ? `${Math.round(fit.score)}/100` : '—'}</Text>
                    </View>
                  ))}
                  <Text style={[styles.small, muted]}>Suggested placements only. Keep your coach-approved lineup or try these roles in the Lineup tab.</Text>
                  </View>
                </>}
              </View>
            );
          })}
        </>
      ) : null}

      {includeRatings && activeSection === 'players' ? (
        <>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[styles.heading, text]}>{titleCaseHeader('Player position fit')}</Text>
            <HelpTooltip
              title="Player position fit"
              message="Shows each player's top three role types used in this formation. Preferred foot adjusts left/right fit; if no foot is selected, the score stays neutral. Tap a score for its full breakdown. Fit is a coaching heuristic, not a probability."
              testID="player-position-fit-help"
            />
          </View>
          <Text style={[styles.small, muted]}>Model: {formationDisplayName(context.formationId)}</Text>
          {players.length === 0 && <Text style={[styles.copy, muted]}>Your team is empty. Add players in Roster to see their recommended roles.</Text>}
          {positionSuggestions.map(({ player, fits }) => (
            <View key={player.id} style={[compactCardStyle(styles.card), card]} testID={`player-suggestions-${player.id}`}>
              <Text style={[styles.cardTitle, text]}>{player.jerseyNumber ? `#${player.jerseyNumber} · ` : ''}{nameOf(player)}</Text>
              {!fits.length && <Text style={[styles.copy, muted]}>Not enough relevant ratings yet. Rate at least three key skills for a role.</Text>}
              {fits.map((fit, index) => (
                <React.Fragment key={fit.code}>
                  {index > 0 ? <InsetDivider testID={`player-suggestion-divider-${player.id}-${fit.code}`} /> : null}
                  <View style={styles.fit}>
                    <View style={styles.row}>
                      <Text style={[styles.flex, styles.role, text]}>{fit.codes.join('/')} · {fit.label}</Text>
                      <Pressable onPress={() => setDetail({ player, code: fit.code })} accessibilityRole="button"
                        accessibilityLabel={`Explain ${fit.codes.join('/')} suitability for ${nameOf(player)}`} testID={`explain-fit-${player.id}-${fit.code}`}>
                        <Text style={[styles.role, { color: colors.primary, textDecorationLine: 'underline' }]}>{fit.score}/100</Text>
                      </Pressable>
                    </View>
                    <Text style={[styles.small, muted]}>{fit.strengths.length ? `Supports: ${fit.strengths.join(' · ')}` : 'No key skill rated 75+ yet.'}</Text>
                    {fit.weaknesses.length > 0 && <Text style={[styles.small, muted]}>Limits: {fit.weaknesses.join(' · ')}</Text>}
                    <Text style={[styles.small, muted]}>{fit.known}/{fit.total} key skills rated{fit.coverage < 0.65 ? ' · Provisional' : ''}</Text>
                  </View>
                </React.Fragment>
              ))}
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
    {detail && <SuitabilityDetails player={detail.player} code={detail.code} context={context} onClose={() => setDetail(null)} />}
    </>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, gap: SCREEN_STACK_GAP },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', gap: 10, marginTop: 12, padding: 14, borderWidth: 1, borderRadius: 16 },
  noteText: { flex: 1, fontSize: 12, lineHeight: 18 },
  controlToolbar: { flexDirection: 'row', gap: 7 },
  controlButton: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6, borderWidth: 1, borderRadius: 11 },
  controlButtonContent: { width: '100%', flexDirection: 'row', alignItems: 'center' },
  controlButtonTitleSlot: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'center' },
  controlButtonTitleGroup: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  controlButtonText: { fontSize: TEXT_ROLE_SIZE.controlLabel, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  controlButtonChevron: { width: 16, alignItems: 'flex-end', justifyContent: 'center' },
  backButton: { width: 36, height: 40, alignItems: 'center', justifyContent: 'center' },
  heading: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  copy: { fontSize: TEXT_SIZE.body, lineHeight: 20 },
  card: { borderWidth: 1, borderRadius: 16, padding: CARD_SPACING.standard.padding, gap: CARD_SPACING.standard.gap },
  cardTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.heavy },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 36 },
  flex: { flex: 1 },
  small: { fontSize: TEXT_SIZE.small, lineHeight: 17 },
  score: { fontSize: 25, fontWeight: '800' },
  placements: { gap: 3 },
  slot: { width: 36, fontWeight: '800', fontSize: 12 },
  fit: { gap: 4 },
  role: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
});
