import React, { useMemo } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { DisclosureContent } from '@/components/DisclosureContent';
import { DisclosureChevron } from '@/components/DisclosureChevron';
import { TOP_MENU_CONTROL_RADIUS } from '@/components/TopMenuRow';
import { useColors } from '@/hooks/useColors';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { useSquad } from '@/store/SquadContext';
import { suggestFormations, type FormationSuggestion } from '@/data/recommendations';
import { formationDisplayName, type Player } from '@/data/squad';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';

const FORMATION_REASONS: Record<string, string> = {
  '4-3-3': 'Three central midfielders support two wingers and a striker.',
  '4-4-2': 'Two strikers and two wide midfielders support a back four.',
  '4-2-3-1': 'A double pivot supports a central creator and wide attackers.',
  '3-5-2': 'Three center backs and wing-backs support two forwards.',
  '3-4-3': 'Three center backs and a wide midfield support a front three.',
  '4-1-4-1': 'A holding midfielder anchors a four-player midfield.',
  '5-3-2': 'Three center backs and two wing-backs create a deeper base.',
};

function playerName(player: Player) {
  return player.nickname || [player.firstName, player.lastName].filter(Boolean).join(' ') || 'Player';
}

export function RosterFitPanel({
  expanded,
  onExpandedChange,
  selectedFormationId,
  onSelectedFormationChange,
}: {
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  selectedFormationId: string | null;
  onSelectedFormationChange?: (formationId: string) => void;
}) {
  const colors = useColors();
  const {
    players,
    activeTeamId,
    savedTeams,
    teams,
    tactics,
    modelProfile,
  } = useSquad();
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const footFitPreferences = activeTeam?.footFitPreferences;

  const formationFits = useMemo(
    () => includeRatings
      ? suggestFormations(players, tactics, modelProfile, footFitPreferences)
      : [],
    [includeRatings, players, tactics, modelProfile, footFitPreferences],
  );

  const selected = formationFits.find((item) => item.formation.id === selectedFormationId) ?? formationFits[0] ?? null;

  const formationSummary = selected
    ? `Best fit: ${formationDisplayName(selected.formation.id)} · ${Math.round(selected.score)}/100`
    : includeRatings ? 'Rate your roster to see formation fit' : 'Ratings are off for this team';
  const emptyMessage = !includeRatings
    ? 'Player ratings are off for this team. Turn them on in Team settings to compare formation and role fit.'
    : players.length === 0
      ? 'Add players and rate relevant attributes to see roster recommendations.'
      : 'More player ratings are needed before formations can be compared.';

  const darkText = { color: colors.foreground };
  const mutedText = { color: colors.mutedForeground };
  const surface = { backgroundColor: colors.background, borderColor: colors.border };
  const fitContent = !includeRatings || players.length === 0 || formationFits.length === 0 ? (
    <Text style={[styles.notice, mutedText]}>{emptyMessage}</Text>
  ) : (
    <>
      <View style={styles.sectionTitleRow}>
        <Text style={[styles.sectionTitle, darkText]}>{titleCaseHeader('Formation options')}</Text>
        <HelpTooltip
          title="Formation recommendations"
          message="Formation scores compare the best unique player-to-position assignment and account for rated-skill coverage. The score is a coaching aid, not a probability, and choosing a recommendation does not change your lineup."
          testID="lineup-roster-fit-formations-help"
        />
      </View>
      {formationFits.map((suggestion, index) => (
        <FormationOption
          key={suggestion.formation.id}
          suggestion={suggestion}
          rank={index + 1}
          selected={suggestion.formation.id === selected?.formation.id}
          onPress={() => onSelectedFormationChange?.(suggestion.formation.id)}
          darkText={darkText}
          mutedText={mutedText}
          surface={surface}
        />
      ))}
    </>
  );

  return (
    <View style={styles.container}>
      <FitDropdown
        title="Formation fit"
        summary={formationSummary}
        icon={APP_ICON_REGISTRY.rosterPage.formationFit}
        expanded={expanded ?? false}
        onPress={() => onExpandedChange?.(!(expanded ?? false))}
        testID="lineup-roster-fit-formation"
      >
        {fitContent}
      </FitDropdown>
    </View>
  );
}

function FitDropdown({
  title,
  summary,
  icon,
  expanded,
  onPress,
  testID,
  children,
}: {
  title: string;
  summary: string;
  icon: React.ComponentProps<typeof Feather>['name'];
  expanded: boolean;
  onPress: () => void;
  testID: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  const palette = submenuTogglePalette(colors, expanded);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${title} recommendations`}
        accessibilityState={{ expanded }}
        aria-expanded={expanded}
        onPress={onPress}
        style={[
          styles.header,
          {
            backgroundColor: palette.backgroundColor,
            borderColor: palette.borderColor,
          },
        ]}
        testID={`${testID}-toggle`}
      >
        <Feather name={icon} size={17} color={palette.iconColor} />
        <View style={styles.headerCopy}>
          <Text style={[styles.headerTitle, { color: palette.textColor }]}>{titleCaseHeader(title)}</Text>
          <Text
            numberOfLines={1}
            style={[styles.headerSummary, { color: colors.mutedForeground }]}
          >
            {summary}
          </Text>
        </View>
        <DisclosureChevron expanded={expanded} size={17} color={palette.chevronColor} />
      </Pressable>
      <DisclosureContent expanded={expanded}>
        <ExpandedMenuContent testID={`${testID}-options`}>
          {children}
        </ExpandedMenuContent>
      </DisclosureContent>
    </>
  );
}

function FormationOption({
  suggestion,
  rank,
  selected,
  onPress,
  darkText,
  mutedText,
  surface,
}: {
  suggestion: FormationSuggestion;
  rank: number;
  selected: boolean;
  onPress: () => void;
  darkText: { color: string };
  mutedText: { color: string };
  surface: { backgroundColor: string; borderColor: string };
}) {
  const colors = useColors();
  const strongest = [...suggestion.placements]
    .filter((placement) => placement.player && placement.fit)
    .sort((a, b) => (b.fit?.score ?? 0) - (a.fit?.score ?? 0))
    .slice(0, 2);
  const noRatedRoles = suggestion.placements.filter((placement) => !placement.fit).map((placement) => placement.code);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${rank === 1 ? 'Top recommendation, ' : ''}${formationDisplayName(suggestion.formation.id)}, ${Math.round(suggestion.score)} out of 100`}
      accessibilityState={{ selected }}
      aria-pressed={selected}
      onPress={onPress}
      style={[
        styles.formationOption,
        {
          backgroundColor: selected ? colors.secondary : surface.backgroundColor,
          borderColor: selected ? colors.primary : surface.borderColor,
        },
      ]}
      testID={`lineup-roster-fit-formation-${suggestion.formation.id}`}
    >
      <View style={styles.optionTitleRow}>
        <View style={styles.optionTitleCopy}>
          <Text style={[styles.optionTitle, darkText]}>
            {rank === 1 ? 'Recommended · ' : ''}{formationDisplayName(suggestion.formation.id)}
          </Text>
          <Text style={[styles.optionReason, mutedText]}>
            {FORMATION_REASONS[suggestion.formation.id] ?? 'Tactical shape scored against this roster.'}
          </Text>
        </View>
        <Text style={[styles.optionScore, { color: selected ? colors.primary : colors.foreground }]}>
          {Math.round(suggestion.score)}<Text style={[styles.scoreDenominator, mutedText]}>/100</Text>
        </Text>
      </View>
      <Text style={[styles.meta, mutedText]}>
        {suggestion.filled}/11 rated role matches · {Math.round(suggestion.coverage * 100)}% skill coverage
      </Text>
      {strongest.length ? (
        <Text style={[styles.meta, mutedText]}>
          Strong fits: {strongest.map(({ player, code, fit }) => `${playerName(player!)} · ${code} ${Math.round(fit!.score)}`).join('  •  ')}
        </Text>
      ) : null}
      {noRatedRoles.length ? (
        <Text style={[styles.meta, mutedText]}>No rated match: {noRatedRoles.join(', ')}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  header: {
    width: '100%',
    minHeight: 50,
    paddingHorizontal: 12,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: TOP_MENU_CONTROL_RADIUS,
  },
  headerCopy: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: TEXT_ROLE_SIZE.cardHeading, fontWeight: TEXT_WEIGHT.bold },
  headerSummary: { fontSize: TEXT_SIZE.small, lineHeight: 15, marginTop: 1 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  sectionTitle: {
    fontFamily: TEXT_ROLE_FONT_FAMILY.heading,
    fontSize: TEXT_ROLE_SIZE.subsectionHeading,
    fontWeight: TEXT_WEIGHT.bold,
  },
  meta: { fontSize: TEXT_SIZE.caption, lineHeight: 15, paddingHorizontal: 10 },
  notice: { padding: 12, fontSize: TEXT_SIZE.small, lineHeight: 17 },
  formationOption: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, gap: 5 },
  optionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionTitleCopy: { flex: 1, minWidth: 0 },
  optionTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  optionReason: { fontSize: TEXT_SIZE.caption, lineHeight: 15, marginTop: 1 },
  optionScore: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  scoreDenominator: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.normal },
});
