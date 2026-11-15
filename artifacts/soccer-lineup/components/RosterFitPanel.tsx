import React, { useMemo, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { SuitabilityDetails } from '@/components/SuitabilityDetails';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { TOP_MENU_CONTROL_RADIUS, TOP_MENU_CONTROL_MIN_HEIGHT } from '@/components/TopMenuRow';
import { useColors } from '@/hooks/useColors';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { useSquad } from '@/store/SquadContext';
import { suggestFormations, suggestPositions, type FormationSuggestion, type PositionFit, type PositionSuggestion } from '@/data/recommendations';
import { formationDisplayName, type Player, type PositionCode } from '@/data/squad';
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

function FitScore({ value }: { value: number }) {
  const colors = useColors();
  return (
    <View style={[styles.scoreBadge, { backgroundColor: colors.secondary }]}>
      <Text style={[styles.scoreText, { color: colors.primary }]}>{Math.round(value)}<Text style={styles.scoreDenominator}>/100</Text></Text>
    </View>
  );
}

function fitSummary(fit: PositionFit) {
  const parts = [
    fit.strengths.length ? `Supports: ${fit.strengths.slice(0, 2).join(' · ')}` : 'No standout skill rated yet.',
    fit.weaknesses.length ? `Limits: ${fit.weaknesses[0]}` : null,
    `${fit.known}/${fit.total} key skills rated${fit.coverage < 0.65 ? ' · Provisional' : ''}`,
  ].filter(Boolean);
  return parts as string[];
}

export function RosterFitPanel({
  section,
  expanded,
  onExpandedChange,
  selectedFormationId,
  onSelectedFormationChange,
}: {
  section: 'formation' | 'position';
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
    formation,
    tactics,
    modelProfile,
  } = useSquad();
  const activeRoster = savedTeams.find((roster) => roster.id === activeTeamId);
  const activeTeam = teams.find((team) => team.id === activeRoster?.teamId);
  const includeRatings = activeTeam?.includeRatings ?? true;
  const footFitPreferences = activeTeam?.footFitPreferences;
  const [detail, setDetail] = useState<{ player: Player; code: PositionCode } | null>(null);

  const formationFits = useMemo(
    () => includeRatings
      ? suggestFormations(players, tactics, modelProfile, footFitPreferences)
      : [],
    [includeRatings, players, tactics, modelProfile, footFitPreferences],
  );

  const selected = formationFits.find((item) => item.formation.id === selectedFormationId) ?? formationFits[0] ?? null;
  const analysisContext = useMemo(() => ({
    formationId: selected?.formation.id ?? formation.id,
    tactics,
    modelProfile,
    footFitPreferences,
  }), [selected?.formation.id, formation.id, tactics, modelProfile, footFitPreferences]);

  const positionFitsByPlayer = useMemo(() => {
    const fitsByPlayer = new Map<string, PositionSuggestion[]>();
    for (const player of players) {
      fitsByPlayer.set(player.id, suggestPositions(player, analysisContext));
    }
    return fitsByPlayer;
  }, [players, analysisContext]);

  const unassignedPlayers = useMemo(() => {
    if (!selected) return [];
    const assignedIds = new Set(selected.placements.flatMap(({ player }) => player ? [player.id] : []));
    return players
      .filter((player) => !assignedIds.has(player.id))
      .map((player) => {
        const fits = positionFitsByPlayer.get(player.id) ?? [];
        return { player, fit: fits[0] ?? null, alternativeFits: fits.slice(1, 3) };
      })
      .sort((a, b) => (b.fit?.score ?? 0) - (a.fit?.score ?? 0));
  }, [players, selected, positionFitsByPlayer]);

  const formationSummary = selected
    ? `Best fit: ${formationDisplayName(selected.formation.id)} · ${Math.round(selected.score)}/100`
    : includeRatings ? 'Rate your roster to see formation fit' : 'Ratings are off for this team';
  const positionSummary = selected
    ? `${selected.filled}/11 rated roles · ${formationDisplayName(selected.formation.id)}`
    : !includeRatings ? 'Ratings are off for this team'
      : players.length === 0 ? 'Add and rate players'
        : 'More ratings needed';
  const emptyMessage = !includeRatings
    ? 'Player ratings are off for this team. Turn them on in Team settings to compare formation and role fit.'
    : players.length === 0
      ? 'Add players and rate relevant attributes to see roster recommendations.'
      : 'More player ratings are needed before formations can be compared.';
  const positionEmptyMessage = !includeRatings
    ? emptyMessage
    : players.length === 0
      ? 'Add players and rate relevant attributes to compare recommended positions.'
      : 'More player ratings are needed before positions can be compared for this formation.';

  const darkText = { color: colors.foreground };
  const mutedText = { color: colors.mutedForeground };
  const surface = { backgroundColor: colors.background, borderColor: colors.border };
  const isFormationFit = section === 'formation';
  const fitContent = isFormationFit ? (
    !includeRatings || players.length === 0 || formationFits.length === 0 ? (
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
    )
  ) : !includeRatings || players.length === 0 || !selected ? (
    <Text style={[styles.notice, mutedText]}>{positionEmptyMessage}</Text>
  ) : (
    <>
      <View style={styles.sectionTitleRow}>
        <Text style={[styles.sectionTitle, darkText]}>
          {titleCaseHeader(`Player roles · ${formationDisplayName(selected.formation.id)}`)}
        </Text>
        <HelpTooltip
          title="Recommended player roles"
          message="These assignments use each player no more than once. Supports and limits summarize the rated skills that contributed most to the role fit. Tap a score for the full breakdown."
          testID="lineup-roster-fit-players-help"
        />
      </View>
      <Text style={[styles.explanation, mutedText]}>
        {FORMATION_REASONS[selected.formation.id] ?? 'A tactical shape selected by the roster’s weighted role fit.'}
      </Text>
      <Text style={[styles.meta, mutedText]}>
        {selected.filled}/11 roles have rated matches · {Math.round(selected.coverage * 100)}% average key-skill coverage
        {selected.filled < 11 || selected.coverage < 0.65 ? ' · Provisional' : ''}
      </Text>
      {selected.placements.map(({ slotId, code, player, fit }) => (
        <RoleRecommendation
            key={`${selected.formation.id}:${slotId}:${player?.id ?? 'empty'}`}
          code={code}
          player={player}
          fit={fit}
            alternativeFits={player
              ? (positionFitsByPlayer.get(player.id) ?? [])
                  .filter((alternative) => !alternative.codes.includes(code))
                  .slice(0, 3)
              : []}
            onDetails={(detailCode) => player && setDetail({ player, code: detailCode })}
          darkText={darkText}
          mutedText={mutedText}
          surface={surface}
        />
      ))}
      {unassignedPlayers.length > 0 ? (
        <>
          <Text style={[styles.subheading, darkText]}>Other roster options</Text>
          <Text style={[styles.meta, mutedText]}>Not used in the best one-to-one starting assignment.</Text>
            {unassignedPlayers.map(({ player, fit, alternativeFits }) => (
            <RoleRecommendation
                key={`${selected.formation.id}:other:${player.id}`}
                code={fit?.code ?? null}
                player={player}
                fit={fit}
                alternativeFits={alternativeFits}
                onDetails={(detailCode) => setDetail({ player, code: detailCode })}
                darkText={darkText}
                mutedText={mutedText}
                surface={surface}
            />
          ))}
        </>
      ) : null}
    </>
  );

  return (
    <View style={styles.container}>
      {isFormationFit ? (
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
      ) : (
        <FitDropdown
          title="Position fit"
          summary={positionSummary}
          icon={APP_ICON_REGISTRY.rosterPage.positionFit}
          expanded={expanded ?? false}
          onPress={() => onExpandedChange?.(!(expanded ?? false))}
          testID="lineup-roster-fit-position"
        >
          {fitContent}
        </FitDropdown>
      )}

      {!isFormationFit && detail ? (
        <SuitabilityDetails
          player={detail.player}
          code={detail.code}
          context={analysisContext}
          onClose={() => setDetail(null)}
        />
      ) : null}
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
        <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={palette.chevronColor} />
      </Pressable>
      {expanded ? (
        <ExpandedMenuContent testID={`${testID}-options`}>
          {children}
        </ExpandedMenuContent>
      ) : null}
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

function RoleRecommendation({
  code,
  player,
  fit,
  alternativeFits = [],
  onDetails,
  darkText,
  mutedText,
  surface,
}: {
  code: PositionCode | null;
  player: Player | null;
  fit: PositionFit | null;
  alternativeFits?: PositionSuggestion[];
  onDetails: (code: PositionCode) => void;
  darkText: { color: string };
  mutedText: { color: string };
  surface: { backgroundColor: string; borderColor: string };
}) {
  const colors = useColors();
  const [alternativesExpanded, setAlternativesExpanded] = useState(false);
  return (
    <View style={styles.roleRecommendation}>
      <View style={[styles.roleRow, surface]}>
        <Text style={[styles.roleCode, { color: colors.primary }]}>{code ?? '—'}</Text>
        <View style={styles.roleCopy}>
          <Text style={[styles.roleName, player ? darkText : mutedText]} numberOfLines={1}>
            {player ? playerName(player) : 'No rated match'}
          </Text>
          {fit ? (
            <>
              {fitSummary(fit).map((summary, index) => (
                <Text key={`${index}-${summary}`} style={[styles.roleReason, mutedText]}>{summary}</Text>
              ))}
            </>
          ) : (
            <Text style={[styles.roleReason, mutedText]}>
              {player ? 'Not enough relevant attributes are rated for a role recommendation.' : 'No player had enough relevant ratings for this role.'}
            </Text>
          )}
        </View>
        {fit && player ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Explain ${code} fit for ${playerName(player)}, ${Math.round(fit.score)} out of 100`}
            onPress={() => onDetails(code!)}
            hitSlop={5}
            testID={`lineup-roster-fit-detail-${player.id}-${code}`}
          >
            <FitScore value={fit.score} />
          </Pressable>
        ) : null}
      </View>
      {player && fit && alternativeFits.length ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Other position fits for ${playerName(player)}`}
            accessibilityState={{ expanded: alternativesExpanded }}
            aria-expanded={alternativesExpanded}
            onPress={() => setAlternativesExpanded((current) => !current)}
            style={styles.alternativeToggle}
            testID={`position-fit-alternatives-toggle-${player.id}-${code}`}
          >
            <Text style={[styles.alternativeToggleText, { color: colors.primary }]}>
              Other position fits
            </Text>
            <Text style={[styles.alternativeCount, mutedText]}>{alternativeFits.length}</Text>
            <Feather
              name={alternativesExpanded ? 'chevron-up' : 'chevron-down'}
              size={15}
              color={colors.mutedForeground}
            />
          </Pressable>
          {alternativesExpanded ? (
            <View style={styles.alternativeList} testID={`position-fit-alternatives-${player.id}-${code}`}>
              {alternativeFits.map((alternative) => (
                <Pressable
                  key={alternative.code}
                  accessibilityRole="button"
                  accessibilityLabel={`${alternative.label}, ${alternative.codes.join('/')} fit for ${playerName(player)}, ${Math.round(alternative.score)} out of 100`}
                  onPress={() => onDetails(alternative.code)}
                  style={styles.alternativeRow}
                  testID={`position-fit-alternative-${player.id}-${alternative.code}`}
                >
                  <Text numberOfLines={1} style={[styles.alternativeName, darkText]}>
                    {alternative.codes.join('/')} · {alternative.label}
                  </Text>
                  <Text style={[styles.alternativeScore, { color: colors.primary }]}>
                    {Math.round(alternative.score)}<Text style={[styles.alternativeDenominator, mutedText]}>/100</Text>
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { width: '100%', gap: 8 },
  header: {
    width: '100%',
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT,
    paddingHorizontal: 12,
    paddingVertical: 6,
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
  explanation: { fontSize: TEXT_SIZE.small, lineHeight: 17, paddingHorizontal: 10 },
  meta: { fontSize: TEXT_SIZE.caption, lineHeight: 15, paddingHorizontal: 10 },
  notice: { padding: 12, fontSize: TEXT_SIZE.small, lineHeight: 17 },
  formationOption: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, gap: 5 },
  optionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionTitleCopy: { flex: 1, minWidth: 0 },
  optionTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  optionReason: { fontSize: TEXT_SIZE.caption, lineHeight: 15, marginTop: 1 },
  optionScore: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  scoreBadge: { minWidth: 42, paddingHorizontal: 5, paddingVertical: 3, borderRadius: 7, alignItems: 'center' },
  scoreText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  scoreDenominator: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.normal },
  roleRow: { flexDirection: 'row', alignItems: 'flex-start', borderWidth: 1, borderRadius: 9, paddingHorizontal: 14, paddingVertical: 8, gap: 8 },
  roleRecommendation: { gap: 2 },
  roleCode: { width: 34, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.heavy, paddingTop: 1 },
  roleCopy: { flex: 1, minWidth: 0, gap: 2 },
  roleName: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, lineHeight: 17 },
  roleReason: { fontSize: TEXT_SIZE.caption, lineHeight: 14 },
  alternativeToggle: { minHeight: 32, flexDirection: 'row', alignItems: 'center', paddingLeft: 56, paddingRight: 14, gap: 6 },
  alternativeToggleText: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  alternativeCount: { fontSize: TEXT_SIZE.caption },
  alternativeList: { paddingLeft: 56, paddingRight: 14, gap: 2 },
  alternativeRow: { minHeight: 32, flexDirection: 'row', alignItems: 'center', gap: 8 },
  alternativeName: { flex: 1, minWidth: 0, fontSize: TEXT_SIZE.caption },
  alternativeScore: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  alternativeDenominator: { fontWeight: TEXT_WEIGHT.normal },
  subheading: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, marginTop: 4, paddingHorizontal: 10 },
});
