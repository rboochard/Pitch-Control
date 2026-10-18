import { Feather } from '@expo/vector-icons';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  TextInput as NativeTextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import {
  TypographyPreviewProvider,
  type TypographyPreviewContextValue,
  type TypographyPreviewElement,
  type TypographyPreviewSize,
  type TypographyPreviewStyle,
  getTypographySignature,
  getTypographyTextKey,
} from '@/components/TypographyPreviewContext';
import typographyElements from '@/data/typographyReviewElements.json';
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
  elementAssignments: Record<string, string>;
  types: Record<string, TypographyPreviewStyle>;
};

type TypographyElement = Omit<TypographyPreviewElement, 'base' | 'screen'> & {
  base: number | null;
  screen?: string;
};

const staticElementFields = new Set((typographyElements as unknown as TypographyElement[]).map((element) => element.field));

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
  const elementAssignments: Record<string, string> = {};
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
  for (const element of typographyElements) {
    if (element.base === null) continue;
    const signature = getTypographySignature(element.base, element.weight, element.family);
    if (signature) elementAssignments[element.field] = assignments[signature] ?? '';
  }
  return { assignments, elementAssignments, types };
}

function loadReviewState(): ReviewState {
  const initial = initialReviewState();
  if (Platform.OS !== 'web' || typeof window === 'undefined') return initial;
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || 'null') as Partial<ReviewState> | null;
    if (!saved?.assignments || !saved.types) return initial;
    return {
      assignments: { ...initial.assignments, ...saved.assignments },
      elementAssignments: {
        ...initial.elementAssignments,
        ...(saved.elementAssignments ?? {}),
      },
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

function getElementScreen(field: string) {
  if (field === 'screen_brand' || field === 'shared_tab_label' || field.startsWith('team_context_')) return 'Shared UI';
  if (field.startsWith('teams_')) return 'Teams';
  if (field.startsWith('roster_')) return 'Roster';
  if (field.startsWith('lineup_')) return 'Lineup';
  if (field.startsWith('matches_')) return 'Matches';
  if (field.startsWith('suggestions_')) return 'Suggestions';
  if (field.startsWith('settings_')) return 'Settings';
  return 'Stats';
}

function getElementSignature(element: TypographyElement) {
  return element.base === null
    ? null
    : getTypographySignature(element.base, element.weight, element.family);
}

export default function TypographyReviewScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const pageViewportRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  const scrollOffset = useRef(0);
  const elementRefs = useRef<Record<string, View | null>>({});
  const registeredElementsRef = useRef<Record<string, TypographyElement>>({});
  const pendingRegisteredElementsRef = useRef<Record<string, TypographyElement>>({});
  const registrationFrameRef = useRef<number | null>(null);
  const [reviewState, setReviewState] = useState<ReviewState>(loadReviewState);
  const [registeredElements, setRegisteredElements] = useState<Record<string, TypographyElement>>({});
  const [sizeDrafts, setSizeDrafts] = useState<Record<string, string>>({});
  const [previewSize, setPreviewSize] = useState<TypographyPreviewSize>('standard');
  const [elementSearch, setElementSearch] = useState('');
  const [linkingElement, setLinkingElement] = useState<string | null>(null);
  const [expandedElements, setExpandedElements] = useState<Record<string, boolean>>({});
  const [collapsedElementGroups, setCollapsedElementGroups] = useState<Record<string, boolean>>({});
  const [pendingElementField, setPendingElementField] = useState<string | null>(null);
  const [focusedElementField, setFocusedElementField] = useState<string | null>(null);
  registeredElementsRef.current = registeredElements;

  const registerPreviewElement = useCallback((element: TypographyPreviewElement) => {
    if (staticElementFields.has(element.field)) return;
    const signature = getTypographySignature(element.base, element.weight, element.family);
    if (signature) {
      setReviewState((current) => {
        if (current.assignments[signature]) return current;
        const nextId = String(
          Math.max(0, ...Object.keys(current.types).map((value) => Number(value)).filter(Number.isFinite)) + 1,
        );
        return {
          ...current,
          assignments: { ...current.assignments, [signature]: nextId },
          types: {
            ...current.types,
            [nextId]: {
              sizes: {
                small: Math.max(6, Math.round(element.base * SIZE_FACTORS.small)),
                standard: element.base,
                large: Math.round(element.base * SIZE_FACTORS.large),
              },
              weight: element.weight,
              family: element.family,
            },
          },
        };
      });
    }
    pendingRegisteredElementsRef.current[element.field] = element;
    if (registrationFrameRef.current !== null) return;
    registrationFrameRef.current = requestAnimationFrame(() => {
      const pending = pendingRegisteredElementsRef.current;
      pendingRegisteredElementsRef.current = {};
      registrationFrameRef.current = null;
      setRegisteredElements((current) => {
        let changed = false;
        const next = { ...current };
        for (const [field, value] of Object.entries(pending)) {
          const previous = current[field];
          if (
            previous?.label === value.label &&
            previous.screen === value.screen &&
            previous.sample === value.sample &&
            previous.base === value.base &&
            previous.weight === value.weight &&
            previous.family === value.family
          ) continue;
          next[field] = value;
          changed = true;
        }
        return changed ? next : current;
      });
    });
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reviewState));
    } catch {
      // The current preview session still works if browser storage is unavailable.
    }
  }, [reviewState]);

  const focusElement = useCallback((field: string) => {
    const screen = registeredElementsRef.current[field]?.screen ?? getElementScreen(field);
    setCollapsedElementGroups((current) => ({ ...current, [screen]: false }));
    setExpandedElements((current) => ({ ...current, [field]: true }));
    setElementSearch('');
    setPendingElementField(field);
    setFocusedElementField(field);
  }, []);

  useEffect(() => {
    if (!pendingElementField) return;
    const field = pendingElementField;
    const frame = requestAnimationFrame(() => {
      const element = elementRefs.current[field];
      const scroll = scrollRef.current;
      const viewport = pageViewportRef.current;
      if (element && scroll && viewport) {
        element.measureInWindow((_x, elementY) => {
          viewport.measureInWindow((_viewportX, viewportY) => {
            const target = Math.max(0, scrollOffset.current + elementY - viewportY - 70);
            scroll.scrollTo({ y: target, animated: true });
          });
        });
      }
      setPendingElementField(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [pendingElementField]);

  useEffect(() => {
    if (!focusedElementField) return;
    const timeout = setTimeout(() => setFocusedElementField(null), 1600);
    return () => clearTimeout(timeout);
  }, [focusedElementField]);

  const allElements = useMemo<TypographyElement[]>(() => [
    ...(typographyElements as unknown as TypographyElement[]),
    ...Object.values(registeredElements),
  ], [registeredElements]);

  const previewValue = useMemo<TypographyPreviewContextValue>(() => {
    const stylesBySignature: TypographyPreviewContextValue['stylesBySignature'] = {};
    const typeIdsByElementField: TypographyPreviewContextValue['typeIdsByElementField'] = {};
    const typeIdsByTextAndSignature: TypographyPreviewContextValue['typeIdsByTextAndSignature'] = {};
    const fieldsByTextAndSignature: TypographyPreviewContextValue['fieldsByTextAndSignature'] = {};
    const fieldsBySignature: Record<string, Set<string>> = {};
    const assignedIdsBySignature: Record<string, string[]> = {};
    for (const group of TYPE_GROUPS) {
      fieldsBySignature[group.signature] = new Set();
      assignedIdsBySignature[group.signature] = [];
    }
    for (const element of allElements) {
      const signature = getElementSignature(element);
      if (!signature) continue;
      const typeId =
        reviewState.elementAssignments[element.field] ??
        reviewState.assignments[signature];
      if (typeId) typeIdsByElementField[element.field] = typeId;
      fieldsBySignature[signature] ??= new Set();
      fieldsBySignature[signature].add(element.field);
      if (typeId) assignedIdsBySignature[signature]?.push(typeId);
      const textKey = getTypographyTextKey(signature, element.sample);
      if (textKey && typeId && staticElementFields.has(element.field)) {
        const screenKey = `${element.screen ?? getElementScreen(element.field)}::${textKey}`;
        typeIdsByTextAndSignature[screenKey] = typeId;
        const candidates = fieldsByTextAndSignature[screenKey] ??= [];
        if (staticElementFields.has(element.field) && !candidates.includes(element.field)) {
          candidates.push(element.field);
        }
      }
    }
    const uniqueFieldBySignature: TypographyPreviewContextValue['uniqueFieldBySignature'] = {};
    for (const [signature, fields] of Object.entries(fieldsBySignature)) {
      const fieldList = [...fields];
      const ids = assignedIdsBySignature[signature] ?? [];
      const groupFallback = reviewState.assignments[signature] ?? TYPE_GROUPS.find((group) => group.signature === signature)?.defaultId;
      const typeId = ids.length > 0 && ids.every((id) => id === ids[0]) ? ids[0] : groupFallback;
      const style = typeId ? reviewState.types[typeId] : undefined;
      if (style) stylesBySignature[signature] = style;
      if (fieldList.length === 1) uniqueFieldBySignature[signature] = fieldList[0];
    }
    return {
      size: previewSize,
      stylesBySignature,
      stylesByTypeId: reviewState.types,
      typeIdsByElementField,
      typeIdsByTextAndSignature,
      fieldsByTextAndSignature,
      uniqueFieldBySignature,
      onSelectElement: focusElement,
      registerElement: registerPreviewElement,
    };
  }, [previewSize, reviewState, allElements, focusElement, registerPreviewElement]);

  const updateElementId = (element: TypographyElement, nextTypeId: string) => {
    const id = nextTypeId.trim();
    if (!id) return;
    const signature = getElementSignature(element);
    const textKey = signature && getTypographyTextKey(signature, element.sample);
    setReviewState((current) => {
      const currentId = current.elementAssignments[element.field] ?? (signature ? current.assignments[signature] : '');
      const types = { ...current.types };
      if (!types[id] && types[currentId]) types[id] = { ...types[currentId] };
      const elementAssignments = { ...current.elementAssignments, [element.field]: id };
      if (textKey) {
        for (const duplicate of allElements) {
          if (duplicate.field === element.field) continue;
          const duplicateSignature = getElementSignature(duplicate);
          if (!duplicateSignature || getTypographyTextKey(duplicateSignature, duplicate.sample) !== textKey) continue;
          elementAssignments[duplicate.field] = id;
        }
      }
      return { ...current, elementAssignments, types };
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

  const commitSizeDraft = (typeId: string, size: TypographyPreviewSize) => {
    const draftKey = `${typeId}:${size}`;
    const draft = sizeDrafts[draftKey];
    const value = Number(draft);
    if (Number.isFinite(value) && value >= 6 && value <= 64) {
      updateTypeStyle(typeId, size, draft);
    }
    setSizeDrafts((current) => {
      const next = { ...current };
      delete next[draftKey];
      return next;
    });
  };

  const exportCsv = () => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const rows = [
      ['Element', 'Screen', 'Text Type', 'Example', 'Element ID', 'Small', 'Standard', 'Large', 'Weight', 'Font'],
      ...allElements.map((element) => {
        const signature = getElementSignature(element);
        const typeId = reviewState.elementAssignments[element.field] ??
          (signature ? reviewState.assignments[signature] : '');
        const style = reviewState.types[typeId];
        return [
          element.label,
          element.screen ?? getElementScreen(element.field),
          element.textType,
          element.sample ?? '',
          typeId,
          style?.sizes.small ?? '',
          style?.sizes.standard ?? '',
          style?.sizes.large ?? '',
          style?.weight ?? element.weight,
          style?.family ?? element.family,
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
  const availableTypeIds = [...new Set([
    ...Object.values(reviewState.assignments),
    ...Object.values(reviewState.elementAssignments),
    ...Object.keys(reviewState.types),
  ].filter(Boolean))].sort((left, right) => Number(left) - Number(right));
  const getElementsForScreen = (screen: string) => allElements.filter((element) => {
    if (element.base === null || (element.screen ?? getElementScreen(element.field)) !== screen) return false;
    const query = elementSearch.trim().toLocaleLowerCase();
    return !query || `${element.label} ${element.textType} ${element.sample ?? ''} ${screen}`
      .toLocaleLowerCase()
      .includes(query);
  });
  const totalElementCount = allElements.filter((element) => element.base !== null).length;
  const renderElementGroup = (screen: string) => {
    const elements = getElementsForScreen(screen);
    const collapsed = Boolean(collapsedElementGroups[screen]);
    return (
      <View style={[styles.pageElements, { borderTopColor: colors.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: !collapsed }}
          onPress={() => setCollapsedElementGroups((current) => ({ ...current, [screen]: !current[screen] }))}
          style={styles.pageElementsToggle}
        >
          <View style={styles.editorToggleText}>
            <Text style={[styles.pageElementsTitle, { color: colors.foreground }]}>
              {screen} Elements · {elements.length}
            </Text>
            <Text style={[styles.panelHint, { color: colors.mutedForeground }]}>
              Tap an element to edit or link its ID.
            </Text>
          </View>
          <Feather name={collapsed ? 'chevron-down' : 'chevron-up'} size={18} color={colors.mutedForeground} />
        </Pressable>
        {!collapsed ? (
          <View style={styles.elementRows}>
            {elements.map((element) => {
              const signature = getElementSignature(element);
              const elementId = reviewState.elementAssignments[element.field] ??
                (signature ? reviewState.assignments[signature] : '');
              const elementStyle = reviewState.types[elementId] ??
                (signature ? reviewState.types[reviewState.assignments[signature]] : undefined);
              const expanded = Boolean(expandedElements[element.field]);
              const isLinking = linkingElement === element.field;
              return (
                <View
                  key={element.field}
                  ref={(node) => { elementRefs.current[element.field] = node; }}
                  style={[
                    styles.elementRow,
                    {
                      backgroundColor: colors.background,
                      borderColor: focusedElementField === element.field ? colors.primary : colors.border,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded }}
                    onPress={() => setExpandedElements((current) => ({ ...current, [element.field]: !current[element.field] }))}
                    style={styles.elementSummary}
                  >
                    <View style={styles.elementSummaryText}>
                      <Text style={[styles.elementTitle, { color: colors.foreground }]} numberOfLines={1}>
                        {element.label}
                      </Text>
                      <Text style={[styles.elementDetail, { color: colors.mutedForeground }]} numberOfLines={1}>
                        {element.textType}
                      </Text>
                    </View>
                    <Text style={[styles.elementIdBadge, { color: colors.primary, backgroundColor: colors.card }]}>
                      ID {elementId}
                    </Text>
                    <Feather name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={colors.mutedForeground} />
                  </Pressable>
                  {expanded ? (
                    <View style={[styles.elementDetails, { borderTopColor: colors.border }]}>
                      <Text style={[styles.elementDetail, { color: colors.mutedForeground }]}>
                        Example: {element.sample || 'Platform default'}
                      </Text>
                      <View style={styles.elementEditRow}>
                        <View style={styles.elementIdControl}>
                          <Text style={[styles.typeMeta, { color: colors.mutedForeground }]}>Element ID</Text>
                          <View style={styles.elementIdRow}>
                            <TextInput
                              accessibilityLabel={`${element.label} Element ID`}
                              keyboardType="number-pad"
                              value={elementId}
                              onChangeText={(value) => updateElementId(element, value)}
                              style={[styles.elementIdInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
                            />
                            <Pressable
                              accessibilityLabel={`Choose a shared ID for ${element.label}`}
                              onPress={() => setLinkingElement(isLinking ? null : element.field)}
                              style={[styles.chooseIdButton, { borderColor: colors.border, backgroundColor: colors.card }]}
                            >
                              <Feather name={isLinking ? 'chevron-up' : 'link-2'} size={14} color={colors.foreground} />
                            </Pressable>
                          </View>
                        </View>
                        <Text style={[styles.elementDetail, styles.linkHint, { color: colors.mutedForeground }]}>
                          Same ID = same font sizes.
                        </Text>
                      </View>
                      {isLinking ? (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.idChoices}>
                          {availableTypeIds.map((id) => {
                            const selected = id === elementId;
                            const owner = TYPE_GROUPS.find((group) => reviewState.assignments[group.signature] === id)?.label;
                            return (
                              <Pressable
                                key={`${element.field}-${id}`}
                                onPress={() => {
                                  updateElementId(element, id);
                                  setLinkingElement(null);
                                }}
                                style={[
                                  styles.idChoice,
                                  {
                                    backgroundColor: selected ? colors.primary : colors.card,
                                    borderColor: selected ? colors.primary : colors.border,
                                  },
                                ]}
                              >
                                <Text style={{ color: selected ? colors.primaryForeground : colors.foreground, fontSize: 11, fontWeight: '700' }}>
                                  ID {id}{owner ? ` · ${owner}` : ''}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </ScrollView>
                      ) : null}
                      <View style={styles.elementSizeHeader}>
                        <Text style={[styles.typeMeta, { color: colors.mutedForeground }]}>
                          Font Sizes · ID {elementId} · 6–64
                        </Text>
                      </View>
                      <View style={styles.sizeFields}>
                        {(['small', 'standard', 'large'] as const).map((size) => {
                          const draftKey = `${elementId}:${size}`;
                          return (
                            <View key={size} style={styles.sizeField}>
                              <Text style={[styles.typeMeta, { color: colors.mutedForeground }]}>{size}</Text>
                              <NativeTextInput
                                accessibilityLabel={`${element.label} ${size} font size`}
                                keyboardType="number-pad"
                                selectTextOnFocus
                                value={sizeDrafts[draftKey] ?? String(elementStyle?.sizes[size] ?? element.base ?? 12)}
                                onChangeText={(value) => setSizeDrafts((current) => ({ ...current, [draftKey]: value }))}
                                onBlur={() => commitSizeDraft(elementId, size)}
                                onSubmitEditing={() => commitSizeDraft(elementId, size)}
                                style={[styles.sizeInput, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
                              />
                            </View>
                          );
                        })}
                        <View style={styles.sampleBox}>
                          <Text style={{
                            color: colors.foreground,
                            fontSize: elementStyle?.sizes[previewSize] ?? element.base ?? 12,
                            fontWeight: String(elementStyle?.weight ?? element.weight) as '400',
                            fontFamily: elementStyle?.family === 'Inter' ? 'Inter_700Bold' : undefined,
                          }}>
                            Aa
                          </Text>
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })}
            {elements.length === 0 ? (
              <Text style={[styles.panelHint, { color: colors.mutedForeground }]}>No matching elements for this page.</Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View
      ref={pageViewportRef}
      style={[styles.page, { backgroundColor: colors.background, paddingTop: Math.max(insets.top, Platform.OS === 'web' ? 12 : 0) }]}
    >
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.pageContent}
        keyboardShouldPersistTaps="handled"
        onScroll={(event) => { scrollOffset.current = event.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={16}
      >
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
          <Text style={[styles.panelHint, { color: colors.mutedForeground }]}>
            Tap text in a page preview to jump to its Element ID and font sizes.
          </Text>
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
        </View>

        <View style={styles.previewHeading}>
          <Text style={[styles.previewTitle, { color: colors.foreground }]}>Actual Pages</Text>
          <Text style={[styles.panelHint, { color: colors.mutedForeground }]}>
            Each page has its own element list directly below its live preview.
          </Text>
        </View>
        <TextInput
          accessibilityLabel="Search typography elements"
          placeholder={`Search ${totalElementCount} page elements`}
          placeholderTextColor={colors.mutedForeground}
          value={elementSearch}
          onChangeText={setElementSearch}
          style={[styles.elementSearch, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
        />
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
              <TypographyPreviewProvider value={{ ...previewValue, screen: label }}>
                <View style={styles.screenViewport}>
                  <Screen />
                </View>
                {tabBar ? <PreviewTabBar colors={colors} /> : null}
              </TypographyPreviewProvider>
              {renderElementGroup(label)}
            </View>
          ))}
        </View>
        <View style={[styles.sharedElementsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.previewCellTitle, { color: colors.foreground }]}>Shared Across Pages</Text>
          <Text style={[styles.panelHint, { color: colors.mutedForeground }]}>
            Brand, team selector, and navigation text used on multiple screens.
          </Text>
          {renderElementGroup('Shared UI')}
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
  editorActions: { flexDirection: 'row', gap: 8, justifyContent: 'flex-end', paddingBottom: 2 },
  smallAction: { minHeight: 34, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 6 },
  typeMeta: { fontSize: 11, lineHeight: 15 },
  sizeFields: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  sizeField: { flex: 1, gap: 3 },
  sizeInput: { height: 34, borderWidth: 1, borderRadius: 8, textAlign: 'center', paddingHorizontal: 4, fontSize: 14 },
  sampleBox: { minWidth: 80, minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  elementSearch: { height: 38, borderWidth: 1, borderRadius: 9, paddingHorizontal: 10, fontSize: 13 },
  sharedElementsCard: { borderWidth: 1, borderRadius: 16, padding: 12, gap: 4 },
  pageElements: { borderTopWidth: 1, padding: 10, gap: 8 },
  pageElementsToggle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pageElementsTitle: { fontSize: 14, fontWeight: '700' },
  elementRows: { gap: 6 },
  elementRow: { borderWidth: 1, borderRadius: 10, overflow: 'hidden' },
  elementSummary: { minHeight: 44, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  elementSummaryText: { flex: 1, gap: 1 },
  elementTitle: { fontSize: 13, fontWeight: '700' },
  elementDetail: { fontSize: 11, lineHeight: 15 },
  elementIdBadge: { overflow: 'hidden', borderRadius: 7, paddingHorizontal: 7, paddingVertical: 4, fontSize: 10, fontWeight: '800' },
  elementDetails: { borderTopWidth: 1, padding: 8, gap: 8 },
  elementEditRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  elementSizeHeader: { marginTop: 2 },
  elementIdControl: { width: 102, gap: 3 },
  linkHint: { flex: 1 },
  elementIdRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  elementIdInput: { height: 34, minWidth: 0, flex: 1, borderWidth: 1, borderRadius: 8, textAlign: 'center', paddingHorizontal: 4, fontSize: 14, fontWeight: '700' },
  chooseIdButton: { height: 34, width: 34, borderWidth: 1, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  idChoices: { flexDirection: 'row', flexWrap: 'nowrap', gap: 6, paddingTop: 1, paddingBottom: 2 },
  idChoice: { minHeight: 30, borderWidth: 1, borderRadius: 9, paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center' },
  previewHeading: { gap: 2, marginTop: 2 },
  previewTitle: { fontSize: 20, fontWeight: '800' },
  previewGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', gap: 12 },
  previewCell: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  previewCellHeader: { minHeight: 38, borderBottomWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  previewCellTitle: { fontSize: 14, fontWeight: '700' },
  previewCellTag: { fontSize: 9, fontWeight: '800', letterSpacing: 0.8 },
  screenViewport: { height: 560, overflow: 'hidden' },
  tabBar: { height: 74, borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingHorizontal: 4 },
  tabItem: { flex: 1, height: 68, alignItems: 'center', justifyContent: 'center', gap: 2 },
});
