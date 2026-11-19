import React, { useMemo, useState } from 'react';
import { Feather } from '@expo/vector-icons';
import { StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { HelpTooltip } from '@/components/HelpTooltip';
import { SuitabilityDetails } from '@/components/SuitabilityDetails';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { TOP_MENU_CONTROL_RADIUS } from '@/components/TopMenuRow';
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
    <View style={[styles.scoreBadge, { backgroundColor: colors.card }]}>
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
  const [otherRosterOptionsExpanded, setOtherRosterOptionsExpanded] = useState(false);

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
    ? expanded
      ? `${formationDisplayName(selected.formation.id)}${selected.filled < 11 || selected.coverage < 0.65 ? ' · Provisional' : ''}`
      : `${selected.filled}/11 rated roles · ${formationDisplayName(selected.formation.id)}`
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
  const positionSurface = { backgroundColor: colors.secondary, borderColor: colors.border };
  const isFormationFit = section === 'formation';
  const positionFitContent = !includeRatings || players.length === 0 || !selected ? (
    <View
      style={[
        styles.positionFitSurface,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID="position-fit-content-surface"
    >
      <Text style={[styles.notice, mutedText]}>{positionEmptyMessage}</Text>
    </View>
  ) : (
    <View
      style={[
        styles.positionFitSurface,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
      testID="position-fit-content-surface"
    >
      <View style={styles.positionSummaryRow}>
        <View style={styles.positionSummaryCopy}>
          <View style={styles.positionSummaryHeading}>
            <Text style={[styles.positionEyebrow, mutedText]}>Top role matches</Text>
            <HelpTooltip
              title="Recommended player roles"
              message="These assignments use each player no more than once. Supports and limits summarize the rated skills that contributed most to the role fit. Tap a score for the full breakdown."
              testID="lineup-roster-fit-players-help"
            />
          </View>
          <Text style={[styles.positionFormation, darkText]}>
            {formationDisplayName(selected.formation.id)}
          </Text>
        </View>
        <View style={styles.coverageBadge}>
          <Text style={[styles.coverageValue, { color: colors.primary }]}>
            {Math.round(selected.coverage * 100)}%
          </Text>
          <Text style={[styles.coverageLabel, mutedText]}>skill coverage</Text>
        </View>
      </View>

      <Text style={[styles.positionReason, mutedText]}>
        {FORMATION_REASONS[selected.formation.id] ?? 'A tactical shape selected by the roster’s weighted role fit.'}
      </Text>

      <View style={styles.positionCoverageRow}>
        <View style={[styles.positionCoverageTrack, { backgroundColor: colors.secondary }]}>
          <View
            style={[
              styles.positionCoverageFill,
              {
                backgroundColor: colors.primary,
                width: `${Math.round(Math.max(0, Math.min(1, selected.coverage)) * 100)}%`,
              },
            ]}
          />
        </View>
        <Text style={[styles.positionCoverageMeta, mutedText]}>
          {selected.filled}/11 roles matched
        </Text>
      </View>

      <View style={styles.positionRoleList}>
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
            surface={positionSurface}
          />
        ))}
      </View>

      {unassignedPlayers.length > 0 ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Other roster options, ${unassignedPlayers.length} players`}
            accessibilityState={{ expanded: otherRosterOptionsExpanded }}
            aria-expanded={otherRosterOptionsExpanded}
            onPress={() => setOtherRosterOptionsExpanded((current) => !current)}
            style={[
              styles.otherRosterHeader,
              { borderTopColor: colors.border },
            ]}
            testID="position-fit-other-roster-options-toggle"
          >
            <Text style={[styles.otherRosterTitle, darkText]}>Other roster options</Text>
            <Text style={[styles.otherRosterCount, mutedText]}>{unassignedPlayers.length}</Text>
            <Feather
              name={otherRosterOptionsExpanded ? 'chevron-up' : 'chevron-down'}
              size={15}
              color={colors.mutedForeground}
            />
          </Pressable>
          {otherRosterOptionsExpanded ? (
            <>
              <Text style={[styles.otherRosterDescription, mutedText]}>
                Not used in the best one-to-one starting assignment.
              </Text>
              <View style={styles.positionRoleList} testID="position-fit-other-roster-options">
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
                    surface={positionSurface}
                  />
                ))}
              </View>
            </>
          ) : null}
        </>
      ) : null}
    </View>
  );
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
  ) : positionFitContent;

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
      <View
        style={[styles.roleRow, surface]}
        testID={`position-fit-role-row-${player?.id ?? 'unassigned'}-${code ?? 'none'}`}
      >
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
            style={[
              styles.alternativeToggle,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            testID={`position-fit-alternatives-toggle-${player.id}-${code}`}
          >
            <Text style={[styles.alternativeToggleText, { color: colors.foreground }]}>
              Other position fits
            </Text>
            <Text style={[styles.alternativeCount, mutedText]}>
              {alternativeFits.length} {alternativeFits.length === 1 ? 'option' : 'options'}
            </Text>
            <Feather
              name={alternativesExpanded ? 'chevron-up' : 'chevron-down'}
              size={15}
              color={colors.mutedForeground}
            />
          </Pressable>
          {alternativesExpanded ? (
            <View style={styles.alternativeList} testID={`position-fit-alternatives-${player.id}-${code}`}>
              {alternativeFits.map((alternative, index) => (
                <Pressable
                  key={alternative.code}
                  accessibilityRole="button"
                  accessibilityLabel={`Rank ${index + 1}, ${alternative.label}, ${alternative.codes.join('/')} fit for ${playerName(player)}, ${Math.round(alternative.score)} out of 100`}
                  onPress={() => onDetails(alternative.code)}
                  style={[
                    styles.alternativeRow,
                    { backgroundColor: colors.secondary, borderColor: colors.border },
                  ]}
                  testID={`position-fit-alternative-${player.id}-${alternative.code}`}
                >
                  <View style={[styles.alternativeRankBadge, { backgroundColor: colors.background }]}>
                    <Text
                      style={[styles.alternativeRank, { color: colors.mutedForeground }]}
                      testID={`position-fit-alternative-rank-${player.id}-${code}-${alternative.code}`}
                    >
                      {index + 1}
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.alternativeCode, { color: colors.primary }]}
                    testID={`position-fit-alternative-code-${player.id}-${code}-${alternative.code}`}
                  >
                    {alternative.codes.join('/')}
                  </Text>
                  <Text
                    style={[styles.alternativeScore, { color: colors.foreground }]}
                    testID={`position-fit-alternative-score-${player.id}-${code}-${alternative.code}`}
                  >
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
  positionFitSurface: {
    width: '100%',
    borderWidth: 1,
    borderRadius: TOP_MENU_CONTROL_RADIUS,
    padding: 12,
    gap: 10,
  },
  positionSummaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  positionSummaryCopy: { flex: 1, minWidth: 0 },
  positionSummaryHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  positionEyebrow: {
    fontSize: TEXT_SIZE.caption,
    fontWeight: TEXT_WEIGHT.bold,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  positionFormation: {
    fontSize: TEXT_ROLE_SIZE.cardHeading,
    fontWeight: TEXT_WEIGHT.bold,
    lineHeight: 21,
    marginTop: 1,
  },
  coverageBadge: { alignItems: 'flex-end', minWidth: 62 },
  coverageValue: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy, lineHeight: 21 },
  coverageLabel: { fontSize: TEXT_SIZE.caption, lineHeight: 14 },
  positionReason: { fontSize: TEXT_SIZE.small, lineHeight: 16 },
  positionCoverageRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  positionCoverageTrack: { flex: 1, height: 6, borderRadius: 6, overflow: 'hidden' },
  positionCoverageFill: { height: 6, borderRadius: 6 },
  positionCoverageMeta: { fontSize: TEXT_SIZE.caption, lineHeight: 14 },
  positionRoleList: { gap: 6 },
  otherRosterHeader: {
    minHeight: 36,
    marginTop: 2,
    paddingTop: 8,
    paddingHorizontal: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderTopWidth: 1,
  },
  otherRosterTitle: { flex: 1, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  otherRosterCount: { fontSize: TEXT_SIZE.caption },
  otherRosterDescription: { fontSize: TEXT_SIZE.caption, lineHeight: 15, marginTop: -4 },
  formationOption: { borderWidth: 1, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 14, gap: 5 },
  optionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optionTitleCopy: { flex: 1, minWidth: 0 },
  optionTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  optionReason: { fontSize: TEXT_SIZE.caption, lineHeight: 15, marginTop: 1 },
  optionScore: { fontSize: TEXT_SIZE.section, fontWeight: TEXT_WEIGHT.heavy },
  scoreBadge: { minWidth: 42, paddingHorizontal: 5, paddingVertical: 3, borderRadius: 7, alignItems: 'center' },
  scoreText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold },
  scoreDenominator: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.normal },
  roleRow: { flexDirection: 'row', alignItems: 'flex-start', borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, paddingVertical: 8, gap: 8 },
  roleRecommendation: { gap: 2 },
  roleCode: { width: 34, fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.heavy, paddingTop: 1 },
  roleCopy: { flex: 1, minWidth: 0, gap: 2 },
  roleName: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.bold, lineHeight: 17 },
  roleReason: { fontSize: TEXT_SIZE.caption, lineHeight: 14 },
  alternativeToggle: {
    minHeight: 36,
    marginTop: 2,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    gap: 7,
  },
  alternativeToggleText: { flex: 1, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.semibold },
  alternativeCount: { fontSize: TEXT_SIZE.caption },
  alternativeList: { flexDirection: 'row', gap: 5 },
  alternativeRow: {
    flex: 1,
    minWidth: 0,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    borderWidth: 1,
    borderRadius: 9,
    gap: 4,
  },
  alternativeRankBadge: { width: 16, height: 16, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  alternativeRank: { fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold, lineHeight: 14 },
  alternativeCode: { flexShrink: 1, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.heavy },
  alternativeScore: { flexShrink: 0, fontSize: TEXT_SIZE.caption, fontWeight: TEXT_WEIGHT.bold },
  alternativeDenominator: { fontWeight: TEXT_WEIGHT.normal },
});
