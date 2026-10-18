import { Feather } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import {
  TypographyPreviewProvider,
  type TypographyPreviewContextValue,
  type TypographyPreviewSize,
  type TypographyPreviewStyle,
  getTypographySignature,
} from '@/components/TypographyPreviewContext';
import StatsScreen from './(tabs)/stats';
import TeamsScreen from './(tabs)/teams';
import RosterScreen from './(tabs)/roster';
import LineupScreen from './(tabs)/index';
import MatchesScreen from './(tabs)/gameday';
import SuggestionsScreen from './(tabs)/suggestions';
import SettingsScreen from './(tabs)/settings';
import { useColors } from '@/hooks/useColors';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type TypeGroup = {
  signature: string;
  defaultId: string;
  label: string;
  count: number;
  uses: string;
  base: number;
  weight: number;
  family: 'System' | 'Inter';
};

type ReviewState = {
  assignments: Record<string, string>;
  types: Record<string, TypographyPreviewStyle>;
};

const STORAGE_KEY = 'pitch-control-typography-review-v1';
const SIZE_FACTORS: Record<TypographyPreviewSize, number> = {
  small: 0.9,
  standard: 1,
  large: 1.15,
};

const TYPE_GROUPS: TypeGroup[] = [
  { signature: '11|800|System', defaultId: '1', label: 'Brand eyebrow', count: 1, uses: 'Pitch Control label', base: 11, weight: 800, family: 'System' },
  { signature: '26|800|System', defaultId: '2', label: 'Page titles', count: 7, uses: 'Stats, Teams, Roster, Lineup, Matches, Suggestions, Settings', base: 26, weight: 800, family: 'System' },
  { signature: '12|600|System', defaultId: '3', label: 'Selected values', count: 7, uses: 'Team context, filters, report details, player names, formation values', base: 12, weight: 600, family: 'System' },
  { signature: '11|700|System', defaultId: '4', label: 'Overlines and control labels', count: 11, uses: 'Team context, stats filters, match labels, toolbar labels', base: 11, weight: 700, family: 'System' },
  { signature: '21|700|System', defaultId: '5', label: 'Team chooser title', count: 1, uses: 'Select A Team', base: 21, weight: 700, family: 'System' },
  { signature: '12|400|System', defaultId: '6', label: 'Supporting text', count: 7, uses: 'Counts, summaries, empty-state copy, report subtitles', base: 12, weight: 400, family: 'System' },
  { signature: '14|700|System', defaultId: '7', label: 'Names and metric values', count: 8, uses: 'Roster/team names, stat values, player summaries', base: 14, weight: 700, family: 'System' },
  { signature: '11|400|System', defaultId: '8', label: 'Captions', count: 5, uses: 'Roster details, stat captions, event detail', base: 11, weight: 400, family: 'System' },
  { signature: '12|700|System', defaultId: '9', label: 'Compact action labels', count: 8, uses: 'Manage Team, Link, settings choices, lineup actions', base: 12, weight: 700, family: 'System' },
  { signature: '10|700|System', defaultId: '10', label: 'Compact badges', count: 2, uses: 'Report scope and roster group badges', base: 10, weight: 700, family: 'System' },
  { signature: '16|700|System', defaultId: '11', label: 'Section headings', count: 6, uses: 'Totals, empty states, team settings, suggestions', base: 16, weight: 700, family: 'System' },
  { signature: '18|700|Inter', defaultId: '12', label: 'Subsection headings', count: 2, uses: 'Stats categories and tactical shape', base: 18, weight: 700, family: 'Inter' },
  { signature: '12|500|System', defaultId: '13', label: 'Stat row labels', count: 1, uses: 'Stat names in totals', base: 12, weight: 500, family: 'System' },
  { signature: '30|700|System', defaultId: '14', label: 'Scoreboard numbers', count: 3, uses: 'Match clock and score', base: 30, weight: 700, family: 'System' },
  { signature: '20|700|System', defaultId: '15', label: 'Roster summary metric', count: 1, uses: 'Team or roster highlight', base: 20, weight: 700, family: 'System' },
  { signature: '13|700|System', defaultId: '16', label: 'Primary action labels', count: 5, uses: 'Add Team, Add Player, setup and backup actions', base: 13, weight: 700, family: 'System' },
  { signature: '14|400|System', defaultId: '17', label: 'Help and guidance', count: 4, uses: 'Tips, help dialogs, explanations', base: 14, weight: 400, family: 'System' },
  { signature: '14|600|System', defaultId: '18', label: 'Setting labels', count: 2, uses: 'Team and app preference names', base: 14, weight: 600, family: 'System' },
  { signature: '19|800|System', defaultId: '19', label: 'Roster player name', count: 1, uses: 'Player identity in roster rows', base: 19, weight: 800, family: 'System' },
  { signature: '24|800|System', defaultId: '20', label: 'Roster main label', count: 1, uses: 'Jersey number or primary position', base: 24, weight: 800, family: 'System' },
  { signature: '16|800|System', defaultId: '21', label: 'Prominent section headings', count: 2, uses: 'Lineup and player-fit sections', base: 16, weight: 800, family: 'System' },
  { signature: '10|600|System', defaultId: '22', label: 'Pitch player labels', count: 2, uses: 'Player name and position on the field', base: 10, weight: 600, family: 'System' },
  { signature: '11|600|System', defaultId: '23', label: 'Period label', count: 1, uses: 'Half or quarter label on the scoreboard', base: 11, weight: 600, family: 'System' },
];

function initialReviewState(): ReviewState {
  const assignments: Record<string, string> = {};
  const types: Record<string, TypographyPreviewStyle> = {};
  for (const group of TYPE_GROUPS) {
    assignments[group.signature] = group.defaultId;
    types[group.defaultId] = {
      sizes: {
        small: Math.round(group.base * SIZE_FACTORS.small),
        standard: group.base,
        large: Math.round(group.base * SIZE_FACTORS.large),
      },
      weight: group.weight,
      family: group.family,
    };
  }
  return { assignments, types };
}

function loadReviewState(): ReviewState {
  const initial = initialReviewState();
  if (Platform.OS !== 'web' || typeof window === 'undefined') return initial;
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null') as Partial<ReviewState> | null;
    if (!saved?.assignments || !saved.types) return initial;
    return {
      assignments: { ...initial.assignments, ...saved.assignments },
      types: { ...initial.types, ...saved.types },
    };
  } catch {
    return initial;
  }
}

const PREVIEW_SCREENS = [
  { label: 'Stats', component: StatsScreen, tabBar: true },
  { label: 'Teams', component: TeamsScreen, tabBar: true },
  { label: 'Roster', component: RosterScreen, tabBar: true },
  { label: 'Lineup', component: LineupScreen, tabBar: true, wide: true },
  { label: 'Matches', component: MatchesScreen, tabBar: true },
  { label: 'Suggestions', component: SuggestionsScreen, tabBar: false },
  { label: 'Settings', component: SettingsScreen, tabBar: true },
];

const NAV_ITEMS = [
  { label: 'Stats', icon: 'bar-chart-2', signature: '12|700|System' },
  { label: 'Teams', icon: 'folder', signature: '12|700|System' },
  { label: 'Roster', icon: 'users', signature: '12|700|System' },
  { label: 'Lineup', icon: 'layout', signature: '12|700|System' },
  { label: 'Matches', icon: 'calendar', signature: '12|700|System' },
] as const;

export default function TypographyReviewScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const [reviewState, setReviewState] = useState<ReviewState>(loadReviewState);
  const [previewSize, setPreviewSize] = useState<TypographyPreviewSize>('standard');
  const [editorOpen, setEditorOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reviewState));
    } catch {
      // The current preview session still works if browser storage is unavailable.
    }
  }, [reviewState]);

  const previewValue = useMemo<TypographyPreviewContextValue>(() => {
    const stylesBySignature: TypographyPreviewContextValue['stylesBySignature'] = {};
    for (const group of TYPE_GROUPS) {
      const typeId = reviewState.assignments[group.signature] ?? group.defaultId;
      const style = reviewState.types[typeId];
      if (style) stylesBySignature[group.signature] = style;
    }
    return { size: previewSize, stylesBySignature };
  }, [previewSize, reviewState]);

  const updateTypeId = (signature: string, nextTypeId: string) => {
    const id = nextTypeId.trim();
    setReviewState((current) => {
      const previousId = current.assignments[signature];
      const types = { ...current.types };
      if (id && !types[id] && types[previousId]) types[id] = { ...types[previousId] };
      return {
        ...current,
        assignments: { ...current.assignments, [signature]: id },
        types,
      };
    });
  };

  const updateTypeStyle = (
    typeId: string,
    key: 'small' | 'standard' | 'large',
    text: string,
  ) => {
    const value = Number(text);
    if (!Number.isFinite(value) || value < 6 || value > 64) return;
    setReviewState((current) => {
      const existing = current.types[typeId];
      if (!existing) return current;
      return {
        ...current,
        types: {
          ...current.types,
          [typeId]: { ...existing, sizes: { ...existing.sizes, [key]: value } },
        },
      };
    });
  };

  const exportCsv = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const rows = [
      ['Type ID', 'Style Group', 'Base Signature', 'Small', 'Standard', 'Large', 'Weight', 'Font'],
      ...TYPE_GROUPS.map((group) => {
        const typeId = reviewState.assignments[group.signature] ?? group.defaultId;
        const style = reviewState.types[typeId] ?? initialReviewState().types[group.defaultId];
        return [
          typeId,
          group.label,
          group.signature,
          style.sizes.small,
          style.sizes.standard,
          style.sizes.large,
          style.weight,
          style.family,
        ];
      }),
    ];
    const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pitch-control-live-typography.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const reset = () => setReviewState(initialReviewState());
  const columns = width >= 1180 ? 3 : width >= 800 ? 2 : 1;
  const cardWidth = columns === 1
    ? Math.max(0, width - 32)
    : Math.floor((width - 32 - 12 * (columns - 1)) / columns);
  const totalPreviewTypes = new Set(Object.values(reviewState.assignments).filter(Boolean)).size;

  return (
    <View style={[styles.page, { backgroundColor: colors.background, paddingTop: Math.max(insets.top, Platform.OS === 'web' ? 12 : 0) }]}>
      <ScrollView contentContainerStyle={styles.pageContent} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <View style={styles.titleBlock}>
            <Text style={[styles.eyebrow, { color: colors.primary }]}>PITCH CONTROL</Text>
            <Text style={[styles.pageTitle, { color: colors.foreground }]}>Typography Review</Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
              Read-only previews use the selected team and local app data. Changes below update every page.
            </Text>
          </View>
          <Pressable
            accessibilityLabel="Exit typography review"
            onPress={() => router.back()}
            style={[styles.iconButton, { borderColor: colors.border, backgroundColor: colors.card }]}
          >
            <Feather name="x" size={18} color={colors.foreground} />
          </Pressable>
        </View>

        <View style={[styles.panel, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.panelHeader}>
            <View style={styles.panelHeading}>
              <Text style={[styles.panelTitle, { color: colors.foreground }]}>Preview size</Text>
              <Text style={[styles.panelHint, { color: colors.mutedForeground }]}>
                Select the size being shown on all actual pages.
              </Text>
            </View>
          </View>
          <View style={styles.segmentRow}>
            {(['small', 'standard', 'large'] as const).map((size) => {
              const selected = previewSize === size;
              return (
                <Pressable
                  key={size}
                  onPress={() => setPreviewSize(size)}
                  style={[
                    styles.segment,
                    {
                      backgroundColor: selected ? colors.primary : colors.background,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Text style={{ color: selected ? colors.primaryForeground : colors.foreground, fontSize: 13, fontWeight: '700' }}>
                    {size[0].toUpperCase() + size.slice(1)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            onPress={() => setEditorOpen((value) => !value)}
            style={[styles.editorToggle, { borderTopColor: colors.border }]}
          >
            <View style={styles.editorToggleText}>
              <Text style={[styles.editorToggleTitle, { color: colors.foreground }]}>
                Type Groups · {totalPreviewTypes} linked
              </Text>
              <Text style={[styles.panelHint, { color: colors.mutedForeground }]}>
                Assign Type IDs and set Small, Standard, and Large sizes.
              </Text>
            </View>
            <Feather name={editorOpen ? 'chevron-up' : 'chevron-down'} size={18} color={colors.mutedForeground} />
          </Pressable>
          {editorOpen ? (
            <View style={styles.typeList}>
              <View style={styles.editorActions}>
                <Pressable onPress={exportCsv} style={[styles.smallAction, { borderColor: colors.border, backgroundColor: colors.background }]}>
                  <Feather name="download" size={14} color={colors.foreground} />
                  <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: '700' }}>Export CSV</Text>
                </Pressable>
                <Pressable onPress={reset} style={[styles.smallAction, { borderColor: colors.border, backgroundColor: colors.background }]}>
                  <Feather name="rotate-ccw" size={14} color={colors.foreground} />
                  <Text style={{ color: colors.foreground, fontSize: 12, fontWeight: '700' }}>Reset</Text>
                </Pressable>
              </View>
              {TYPE_GROUPS.map((group) => {
                const typeId = reviewState.assignments[group.signature] ?? group.defaultId;
                const typeStyle = reviewState.types[typeId] ?? reviewState.types[group.defaultId];
                return (
                  <View key={group.signature} style={[styles.typeCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    <View style={styles.typeHeading}>
                      <View style={styles.typeText}>
                        <Text style={[styles.typeTitle, { color: colors.foreground }]}>{group.label}</Text>
                        <Text style={[styles.typeMeta, { color: colors.mutedForeground }]}>
                          {group.count} elements · {group.uses}
                        </Text>
                      </View>
                      <View style={styles.typeIdField}>
                        <Text style={[styles.typeMeta, { color: colors.mutedForeground }]}>Type ID</Text>
                        <TextInput
                          accessibilityLabel={`${group.label} Type ID`}
                          keyboardType="number-pad"
                          value={typeId}
                          onChangeText={(value) => updateTypeId(group.signature, value)}
                          style={[styles.typeIdInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
                        />
                      </View>
                    </View>
                    <View style={styles.sizeFields}>
                      {(['small', 'standard', 'large'] as const).map((size) => (
                        <View key={size} style={styles.sizeField}>
                          <Text style={[styles.typeMeta, { color: colors.mutedForeground }]}>{size}</Text>
                          <TextInput
                            accessibilityLabel={`${group.label} ${size} font size`}
                            keyboardType="number-pad"
                            value={String(typeStyle?.sizes[size] ?? group.base)}
                            onChangeText={(value) => updateTypeStyle(typeId, size, value)}
                            style={[styles.sizeInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
                          />
                        </View>
                      ))}
                      <View style={styles.sampleBox}>
                        <Text style={{
                          color: colors.foreground,
                          fontSize: typeStyle?.sizes[previewSize] ?? group.base,
                          fontWeight: String(typeStyle?.weight ?? group.weight) as '400',
                          fontFamily: typeStyle?.family === 'Inter' ? 'Inter_700Bold' : undefined,
                        }}>
                          Aa {group.base}px
                        </Text>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ) : null}
        </View>

        <View style={styles.previewHeading}>
          <Text style={[styles.previewTitle, { color: colors.foreground }]}>Actual Pages</Text>
          <Text style={[styles.panelHint, { color: colors.mutedForeground }]}>
            Every panel below renders the real Pitch Control screen, not a specimen card.
          </Text>
        </View>
        <View style={styles.previewGrid}>
          {PREVIEW_SCREENS.map(({ label, component: Screen, tabBar, wide }) => (
            <View
              key={label}
              style={[
                styles.previewCell,
                {
                  width: wide ? Math.max(0, width - 32) : cardWidth,
                  maxWidth: wide || columns === 1 ? undefined : 430,
                  borderColor: colors.border,
                  backgroundColor: colors.card,
                },
              ]}
            >
              <View style={[styles.previewCellHeader, { borderBottomColor: colors.border }]}>
                <Text style={[styles.previewCellTitle, { color: colors.foreground }]}>{label}</Text>
                <Text style={[styles.previewCellTag, { color: colors.primary }]}>LIVE SCREEN</Text>
              </View>
              <TypographyPreviewProvider value={previewValue}>
                <View style={styles.screenViewport}>
                  <Screen />
                </View>
                {tabBar ? <PreviewTabBar colors={colors} /> : null}
              </TypographyPreviewProvider>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

function PreviewTabBar({ colors }: { colors: ReturnType<typeof useColors> }) {
  return (
    <View style={[styles.tabBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
      {NAV_ITEMS.map((item) => (
        <View key={item.label} style={styles.tabItem}>
          <Feather name={item.icon as never} size={18} color={colors.mutedForeground} />
          <Text style={{ color: colors.mutedForeground, fontSize: 12, lineHeight: 18, fontWeight: '700', marginTop: 2 }}>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  pageContent: { paddingHorizontal: 16, paddingBottom: 48, gap: 16, alignItems: 'stretch' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, paddingTop: 6 },
  titleBlock: { flex: 1, gap: 2 },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  pageTitle: { fontSize: 26, fontWeight: '800' },
  subtitle: { fontSize: 13, lineHeight: 18, maxWidth: 720, marginTop: 2 },
  iconButton: { height: 40, width: 40, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  panel: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 10 },
  panelHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  panelHeading: { gap: 2 },
  panelTitle: { fontSize: 16, fontWeight: '700' },
  panelHint: { fontSize: 12, lineHeight: 17 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segment: { flex: 1, minHeight: 38, borderWidth: 1, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  editorToggle: { borderTopWidth: 1, paddingTop: 10, marginTop: 2, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  editorToggleText: { gap: 2, flex: 1 },
  editorToggleTitle: { fontSize: 14, fontWeight: '700' },
  typeList: { gap: 8 },
  editorActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end', paddingBottom: 2 },
  smallAction: { minHeight: 34, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  typeCard: { borderWidth: 1, borderRadius: 12, padding: 10, gap: 10 },
  typeHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  typeText: { flex: 1, gap: 3 },
  typeTitle: { fontSize: 14, fontWeight: '700' },
  typeMeta: { fontSize: 11, lineHeight: 15 },
  typeIdField: { width: 72, gap: 3 },
  typeIdInput: { height: 34, borderWidth: 1, borderRadius: 8, textAlign: 'center', paddingHorizontal: 4, fontSize: 14, fontWeight: '700' },
  sizeFields: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  sizeField: { flex: 1, gap: 3 },
  sizeInput: { height: 34, borderWidth: 1, borderRadius: 8, textAlign: 'center', paddingHorizontal: 4, fontSize: 14 },
  sampleBox: { minWidth: 80, minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  previewHeading: { gap: 2, marginTop: 2 },
  previewTitle: { fontSize: 20, fontWeight: '800' },
  previewGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', gap: 12 },
  previewCell: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', height: 860 },
  previewCellHeader: { minHeight: 38, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  previewCellTitle: { fontSize: 14, fontWeight: '700' },
  previewCellTag: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  screenViewport: { flex: 1, overflow: 'hidden' },
  tabBar: { height: 74, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingHorizontal: 4 },
  tabItem: { flex: 1, height: 68, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
