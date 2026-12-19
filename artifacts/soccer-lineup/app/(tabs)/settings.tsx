import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import React, { useEffect, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Switch, View, Platform, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppPressable as Pressable, AppText as Text, AppTextInput as TextInput } from '@/components/AppControls';
import { HelpQuestionMark } from '@/components/HelpTooltip';
import { Feather } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { insetSurfacePalette } from '@/components/surfacePalette';
import { COLOR_THEME_OPTIONS, getThemePalette, MODAL_SCRIM_COLOR } from '@/constants/colors';
import { getScreenContentBottomPadding, MAX_SCREEN_CONTENT_WIDTH, SETTINGS_SPLIT_LAYOUT_MIN_WIDTH } from '@/constants/responsive';
import { APP_ICON_REGISTRY } from '@/constants/iconRegistry';
import { TEXT_ROLE_FONT_FAMILY, TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { useSquadSelection } from '@/store/SquadContext';
import { formatSeasonRosterPath } from '@/data/organizations';
import { parseTacticalWeightProfile, type TacticalWeightProfile } from '@/data/weightProfiles';
import { AGE_WEIGHT_PROFILE_OPTIONS, getAgeWeightProfile } from '@/data/ageWeightProfiles';
import { SettingsBackButton } from '@/components/SettingsShortcut';
import {
  BUTTON_OUTLINE_OPTIONS,
  BUTTON_SHAPE_OPTIONS,
  BUTTON_SPACING_OPTIONS,
  BUTTON_TEXTURE_OPTIONS,
  INTERFACE_SCALE_OPTIONS,
  TAB_BAR_SPACING_OPTIONS,
  UI_TEXT_SIZE_OPTIONS,
} from '@/constants/uiPreferences';
import { DATE_FORMAT_OPTIONS } from '@/data/dateFormat';
import { SCOREBOARD_LABEL_OPTIONS, SCOREBOARD_SIDE_OPTIONS } from '@/data/scoreboardDisplay';
import { EVENT_PLAYER_VIEW_OPTIONS } from '@/data/eventPlayerView';
import { ScreenHeader, screenHeaderTopPadding } from '@/components/ScreenHeader';
import {
  TOP_MENU_CONTROL_MIN_HEIGHT,
  TOP_MENU_CONTROL_MIN_WIDTH,
  TOP_MENU_CONTROL_RADIUS,
  TopMenuButton,
} from '@/components/TopMenuRow';
import { ExpandedMenuContent } from '@/components/ExpandedMenuContent';
import { RosterDisclosureHeader } from '@/components/RosterDisclosureHeader';
import { router, useLocalSearchParams } from 'expo-router';
import DataTransferScreen from '../data-transfer';
import { RestartRuleSettings } from '@/components/RestartRuleSettings';
import { WearLayoutEditor } from '@/components/WearLayoutEditor';
import { InsetDivider } from '@/components/InsetDivider';
import DiagnosticsScreen from '../diagnostics';
import { APP_UPDATE_INSTALLED_VERSION, AppUpdateSettings } from '@/components/AppUpdateSettings';

const MAX_WEIGHT_PROFILE_BYTES = 1_000_000;

async function readWeightProfileFile(asset: {
  uri: string;
  size?: number | null;
  file?: Blob | null;
}): Promise<string> {
  let size = asset.size ?? asset.file?.size ?? null;
  if (size === null && Platform.OS !== 'web') {
    const info = await FileSystem.getInfoAsync(asset.uri);
    size = info.exists && 'size' in info ? info.size ?? null : null;
  }
  if (size === null || !Number.isFinite(size)) {
    throw new Error('The file size could not be verified, so it was not imported.');
  }
  if (size > MAX_WEIGHT_PROFILE_BYTES) {
    throw new Error('The weight profile is too large (maximum 1 MB).');
  }
  const text = Platform.OS === 'web' && asset.file
    ? await asset.file.text()
    : await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' });
  if (text.length > MAX_WEIGHT_PROFILE_BYTES) {
    throw new Error('The weight profile is too large (maximum 1 MB).');
  }
  return text;
}

async function readResponseTextLimited(response: Response, maxBytes: number): Promise<string> {
  const declaredLength = response.headers.get('content-length');
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);
    if (!Number.isFinite(parsedLength) || parsedLength < 0) {
      throw new Error('The remote source returned an invalid file size.');
    }
    if (parsedLength > maxBytes) throw new Error('The weight profile is too large (maximum 1 MB).');
  }

  const reader = response.body?.getReader();
  if (!reader) {
    if (declaredLength === null) {
      throw new Error('The remote source did not provide a verifiable file size.');
    }
    const text = await response.text();
    if (text.length > maxBytes) throw new Error('The weight profile is too large (maximum 1 MB).');
    return text;
  }

  const decoder = new TextDecoder('utf-8', { fatal: true });
  let totalBytes = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error('The weight profile is too large (maximum 1 MB).');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return text;
  } finally {
    reader.releaseLock();
  }
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.entries(value)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([key, child]) => `${JSON.stringify(key)}:${stableJson(child)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'undefined';
}

const CATEGORY_GAP = 7;

/** Split the category buttons into rows of equal size, so the last row keeps
 * the same button width as the rows above it. When the last row would hold
 * only one button, share the last two rows evenly so no button sits alone. */
function splitRows<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    rows.push(items.slice(index, index + size));
  }
  const lastRow = rows[rows.length - 1];
  const previousRow = rows[rows.length - 2];
  if (lastRow && previousRow && lastRow.length === 1) {
    const combined = [...previousRow, ...lastRow];
    const firstSize = Math.ceil(combined.length / 2);
    rows.splice(rows.length - 2, 2, combined.slice(0, firstSize), combined.slice(firstSize));
  }
  return rows;
}

/** Phone rows: four short labels on the first row, three on the second row.
 * Very narrow screens keep the plain wrapped grid. */
function buildPhoneCategoryRows<T>(items: readonly T[], columns: number, viewportWidth: number): T[][] {
  if (viewportWidth < 360) return splitRows(items, columns);
  if (items.length === 7) return [items.slice(0, 4), items.slice(4)];
  return splitRows(items, columns);
}

const SETTINGS_CATEGORIES = [
  { id: 'theme', label: 'Theme', icon: APP_ICON_REGISTRY.settingsCategories.theme },
  { id: 'layout', label: 'Layout', icon: APP_ICON_REGISTRY.settingsCategories.layout },
  { id: 'match', label: 'Match', icon: APP_ICON_REGISTRY.settingsCategories.match },
  { id: 'team', label: 'Team', icon: APP_ICON_REGISTRY.settingsCategories.team },
  { id: 'data', label: 'Data', icon: APP_ICON_REGISTRY.settingsCategories.data },
  { id: 'app', label: 'App', icon: APP_ICON_REGISTRY.settingsCategories.app },
  { id: 'diagnostics', label: 'Diagnostics', icon: APP_ICON_REGISTRY.settingsCategories.diagnostics },
] as const;
type SettingsCategory = (typeof SETTINGS_CATEGORIES)[number]['id'];

function compareProfiles(current: TacticalWeightProfile, next: TacticalWeightProfile) {
  const changedPositions = Object.keys(current.positions).filter((position) =>
    stableJson(current.positions[position as keyof TacticalWeightProfile['positions']]) !==
    stableJson(next.positions[position as keyof TacticalWeightProfile['positions']]),
  ).length;
  const formationIds = new Set([
    ...Object.keys(current.formationModifiers),
    ...Object.keys(next.formationModifiers),
  ]);
  const changedFormations = [...formationIds].filter((id) =>
    stableJson(current.formationModifiers[id]) !== stableJson(next.formationModifiers[id]),
  ).length;
  const changedTactics = ['highPressing'].filter((key) =>
    stableJson(current.tacticalModifiers[key as keyof TacticalWeightProfile['tacticalModifiers']]) !==
    stableJson(next.tacticalModifiers[key as keyof TacticalWeightProfile['tacticalModifiers']]),
  ).length;
  return { changedPositions, changedFormations, changedTactics };
}

export default function SettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width: viewportWidth } = useWindowDimensions();
  const narrowScreen = viewportWidth < 360;
  const wideSettings = viewportWidth >= SETTINGS_SPLIT_LAYOUT_MIN_WIDTH;
  // How many 112px menu buttons fit across the screen. Wider screens use
  // that many columns; phones split the categories into 4 + 3 rows.
  const categoryColumns = Math.max(1, Math.min(5, Math.floor(
    (viewportWidth - 32 + CATEGORY_GAP) / (TOP_MENU_CONTROL_MIN_WIDTH + CATEGORY_GAP),
  )));
  // Five columns fit on wider screens. Phones use a 4 + 3 split that fills
  // both rows. Very narrow screens keep the plain wrapped grid.
  const categoryRows = categoryColumns >= 5
    ? splitRows(SETTINGS_CATEGORIES, categoryColumns)
    : buildPhoneCategoryRows(SETTINGS_CATEGORIES, categoryColumns, viewportWidth);
  const { expand, returnTo } = useLocalSearchParams<{ expand?: string; returnTo?: string }>();
  const shouldExpandData = expand === 'data';
  const {
    darkMode,
    setDarkMode,
    colorTheme,
    setColorTheme,
    textSize,
    setTextSize,
    buttonSpacing,
    setButtonSpacing,
    buttonShape,
    setButtonShape,
    buttonTexture,
    setButtonTexture,
    buttonOutline,
    setButtonOutline,
    interfaceScale,
    setInterfaceScale,
    tabBarSpacing,
    setTabBarSpacing,
    dateFormat,
    setDateFormat,
    scoreboardLabelMode,
    setScoreboardLabelMode,
    ourScoreSide,
    setOurScoreSide,
    eventPlayerView,
    setEventPlayerView,
    wearableLayout,
    setWearableLayout,
    modelProfile,
    setModelProfile,
    keeperAtTop,
    setKeeperAtTop,
    activeTeamId,
    savedTeams,
    clubs,
    teams,
    seasons,
  } = useSquadSelection([
    'darkMode',
    'setDarkMode',
    'colorTheme',
    'setColorTheme',
    'textSize',
    'setTextSize',
    'buttonSpacing',
    'setButtonSpacing',
    'buttonShape',
    'setButtonShape',
    'buttonTexture',
    'setButtonTexture',
    'buttonOutline',
    'setButtonOutline',
    'interfaceScale',
    'setInterfaceScale',
    'tabBarSpacing',
    'setTabBarSpacing',
    'dateFormat',
    'setDateFormat',
    'scoreboardLabelMode',
    'setScoreboardLabelMode',
    'ourScoreSide',
    'setOurScoreSide',
    'eventPlayerView',
    'setEventPlayerView',
    'wearableLayout',
    'setWearableLayout',
    'modelProfile',
    'setModelProfile',
    'keeperAtTop',
    'setKeeperAtTop',
    'activeTeamId',
    'savedTeams',
    'clubs',
    'teams',
    'seasons',
  ] as const);
  const activeTeam = savedTeams.find((team) => team.id === activeTeamId);
  const activeTeamLabel = activeTeam
    ? formatSeasonRosterPath(activeTeam, clubs, teams, seasons)
    : 'the current roster';
  const [help, setHelp] = useState<{ title: string; text: string } | null>(null);
  const showHelp = (title: string, text: string) => setHelp({ title, text });
  const [remoteUrl, setRemoteUrl] = useState('');
  const [pendingProfile, setPendingProfile] = useState<TacticalWeightProfile | null>(null);
  const [profileBusy, setProfileBusy] = useState<'export' | 'import' | 'remote' | null>(null);
  const [profileNotice, setProfileNotice] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [activeSettingsCategory, setActiveSettingsCategory] = useState<SettingsCategory | null>(
    expand === 'diagnostics'
      ? 'diagnostics'
      : expand === 'app'
        ? 'app'
        : shouldExpandData ? 'data' : 'theme',
  );
  const [expandedSections, setExpandedSections] = useState({
    appUpdate: true,
    appearance: true,
    buttonAppearance: true,
    layout: true,
    matchDisplay: true,
    lineup: false,
    restartRules: false,
    weights: false,
    wearLayout: false,
  });
  const settingsScrollRef = useRef<ScrollView>(null);
  const dataSectionY = useRef<number | null>(null);
  const dataSectionScrollStarted = useRef(false);
  const profileDiff = pendingProfile ? compareProfiles(modelProfile, pendingProfile) : null;
  const colorThemeLabel = COLOR_THEME_OPTIONS.find((option) => option.id === colorTheme)?.label ?? 'Field Green';
  const textSizeLabel = UI_TEXT_SIZE_OPTIONS.find((option) => option.id === textSize)?.label ?? 'Standard';
  const buttonSpacingLabel = BUTTON_SPACING_OPTIONS.find((option) => option.id === buttonSpacing)?.label ?? 'Standard';
  const buttonShapeLabel = BUTTON_SHAPE_OPTIONS.find((option) => option.id === buttonShape)?.label ?? 'Default';
  const buttonTextureLabel = BUTTON_TEXTURE_OPTIONS.find((option) => option.id === buttonTexture)?.label ?? 'Flat';
  const buttonOutlineLabel = BUTTON_OUTLINE_OPTIONS.find((option) => option.id === buttonOutline)?.label ?? 'Default';
  const interfaceScaleLabel = INTERFACE_SCALE_OPTIONS.find((option) => option.id === interfaceScale)?.label ?? '100%';
  const scoreboardLabelSummary = `${
    scoreboardLabelMode === 'home-away'
      ? 'Home / Away'
      : scoreboardLabelMode === 'us-them' ? 'Us / Them' : 'Team codes'
  } · Us ${ourScoreSide}`;
  const matchDisplaySummary = `${scoreboardLabelSummary} · ${eventPlayerView === 'formation' ? 'Formation' : 'List'} · ${dateFormat === 'MDY' ? 'MM/DD/YYYY' : 'DD/MM/YYYY'}`;
  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((current) => ({ ...current, [section]: !current[section] }));
  };
  useEffect(() => {
    if (shouldExpandData) {
      dataSectionScrollStarted.current = false;
      setActiveSettingsCategory('data');
      requestAnimationFrame(() => {
        const offset = dataSectionY.current;
        if (offset !== null && settingsScrollRef.current && !dataSectionScrollStarted.current) {
          dataSectionScrollStarted.current = true;
          settingsScrollRef.current.scrollTo({ y: Math.max(0, offset - 12), animated: true });
        }
      });
    }
  }, [shouldExpandData]);

  const exportModelProfile = async (profileToExport: TacticalWeightProfile = modelProfile) => {
    setProfileBusy('export');
    setProfileNotice(null);
    try {
      const json = JSON.stringify(profileToExport, null, 2);
      const safeName = profileToExport.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tactical-weights';
      const filename = `${safeName}.json`;
      if (Platform.OS === 'web') {
        const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const directory = FileSystem.cacheDirectory;
        if (!directory) throw new Error('This device does not have a writable file location.');
        const uri = `${directory}${filename}`;
        await FileSystem.writeAsStringAsync(uri, json, { encoding: 'utf8' });
        if (!(await Sharing.isAvailableAsync())) {
          throw new Error('File sharing is unavailable on this device.');
        }
        await Sharing.shareAsync(uri, {
          mimeType: 'application/json',
          dialogTitle: 'Export tactical weights',
          UTI: 'public.json',
        });
      }
      setProfileNotice({ kind: 'success', text: `${profileToExport.name} exported as JSON.` });
    } catch (error) {
      setProfileNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not export the weight profile.',
      });
    } finally {
      setProfileBusy(null);
    }
  };

  const importModelProfile = async () => {
    setProfileBusy('import');
    setProfileNotice(null);
    setPendingProfile(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/json'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      const json = await readWeightProfileFile(asset);
      const profile = parseTacticalWeightProfile(json);
      setPendingProfile(profile);
      setProfileNotice({ kind: 'success', text: `Validated ${profile.name} · v${profile.modelVersion}. Review it below before applying.` });
    } catch (error) {
      setProfileNotice({
        kind: 'error',
        text: error instanceof Error ? error.message : 'Could not read that weight profile.',
      });
    } finally {
      setProfileBusy(null);
    }
  };

  const fetchRemoteProfile = async () => {
    setProfileBusy('remote');
    setProfileNotice(null);
    setPendingProfile(null);
    try {
      let url: URL;
      try {
        url = new URL(remoteUrl.trim());
      } catch {
        throw new Error('Enter a valid HTTPS URL to a JSON weight profile.');
      }
      if (url.protocol !== 'https:') throw new Error('Remote profiles must use HTTPS.');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      let response: Response;
      let json: string;
      try {
        response = await fetch(url.toString(), { signal: controller.signal });
        if (!response.ok) throw new Error(`The remote source returned HTTP ${response.status}.`);
        json = await readResponseTextLimited(response, MAX_WEIGHT_PROFILE_BYTES);
      } finally {
        clearTimeout(timeout);
      }
      const profile = parseTacticalWeightProfile(json);
      setPendingProfile(profile);
      setProfileNotice({ kind: 'success', text: `Validated ${profile.name} · v${profile.modelVersion}. Review it below before applying.` });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not load the remote profile.';
      setProfileNotice({
        kind: 'error',
        text: /failed to fetch|network request failed/i.test(message)
          ? 'Could not fetch that URL. The host may block browser requests; use a public HTTPS URL with CORS enabled or import the JSON file.'
          : message,
      });
    } finally {
      setProfileBusy(null);
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
    <ScrollView
      ref={settingsScrollRef}
      style={styles.scroll}
      contentContainerStyle={[
        styles.content,
        { maxWidth: MAX_SCREEN_CONTENT_WIDTH },
        {
          paddingTop: screenHeaderTopPadding(insets.top),
          paddingBottom: getScreenContentBottomPadding(Platform.OS === 'web', insets.bottom),
        },
      ]}
      testID="settings-screen"
    >
      <ScreenHeader
        title="Settings"
        leftAction={<SettingsBackButton returnTo={returnTo} />}
        rightAction={<InfoButton label="About settings" onPress={() => showHelp(
          'Settings',
          'Choose Theme, Layout, Match, Team, Data, or Diagnostics. Each section contains related app settings.',
        )} testID="settings-help" />}
      />

      <View style={[styles.settingsWorkspace, wideSettings && styles.settingsWorkspaceWide]} testID="settings-workspace">
        {wideSettings ? (
          <View style={styles.categoryRail} testID="settings-categories">
            {SETTINGS_CATEGORIES.map((category) => {
              const expanded = activeSettingsCategory === category.id;
              const palette = submenuTogglePalette(colors, expanded);
              return (
                <TopMenuButton
                  key={category.id}
                  label={category.label}
                  icon={category.icon}
                  expanded={expanded}
                  selected={expanded}
                  palette={palette}
                  onPress={() => setActiveSettingsCategory((current) =>
                    current === category.id ? null : category.id,
                  )}
                  style={styles.categoryRailButton}
                  accessibilityLabel={`${category.label} settings`}
                  controls="settings-category-content"
                  titleGroupTestID={`settings-category-${category.id}-title-group`}
                  testID={`settings-category-${category.id}`}
                />
              );
            })}
          </View>
        ) : (
          // Wrap the categories onto more rows instead of scrolling sideways,
          // so every category stays visible on a narrow screen.
          <View style={styles.categoryToolbar} testID="settings-categories">
            {categoryRows.map((row, rowIndex) => {
              const categoryRowWidth = Math.min(viewportWidth, MAX_SCREEN_CONTENT_WIDTH) - 32;
              const categoryButtonWidth = Math.floor(
                (categoryRowWidth - (row.length - 1) * CATEGORY_GAP) / row.length,
              );
              return (
              <View key={`settings-category-row-${rowIndex}`} style={styles.categoryRow}>
                {row.map((category) => {
                  const expanded = activeSettingsCategory === category.id;
                  const palette = submenuTogglePalette(colors, expanded);
                  return (
                    <View
                      key={category.id}
                      style={[styles.categoryCell, { width: categoryButtonWidth }]}
                    >
                    <TopMenuButton
                      label={category.label}
                      icon={category.icon}
                      expanded={expanded}
                      selected={expanded}
                      compact
                      palette={palette}
                      onPress={() => setActiveSettingsCategory((current) =>
                        current === category.id ? null : category.id,
                      )}
                      style={styles.categoryRowButton}
                      accessibilityLabel={`${category.label} settings`}
                      controls="settings-category-content"
                      titleGroupTestID={`settings-category-${category.id}-title-group`}
                      testID={`settings-category-${category.id}`}
                    />
                    </View>
                  );
                })}
              </View>
              );
            })}
          </View>
        )}

        <View
          style={[styles.settingsCategoryContent, wideSettings && styles.settingsCategoryContentWide]}
          testID="settings-category-content"
        >
      {activeSettingsCategory === 'theme' ? (
      <ExpandedMenuContent insetContent style={styles.settingsMenuContent} testID="settings-theme-content">
      <View style={styles.settingsSectionStack}>
      <SettingsSection
          title="Color & theme"
          summary={`Dark mode ${darkMode ? 'on' : 'off'} · ${colorThemeLabel}`}
        expanded={expandedSections.appearance}
        onToggle={() => toggleSection('appearance')}
        testID="appearance-settings"
      >
        <View style={styles.settingRow}>
          <View style={styles.settingCopy}>
            <View style={styles.settingTitleRow}>
              <Text style={[styles.settingTitle, { color: colors.foreground }]}>Dark mode</Text>
              <InfoButton label="About dark mode" onPress={() => showHelp(
                'Dark mode',
                'Use a dark color scheme throughout the app.',
              )} testID="dark-mode-help" />
            </View>
          </View>
          <Switch
            accessibilityLabel="Dark mode"
            testID="dark-mode-toggle"
            value={darkMode}
            onValueChange={setDarkMode}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.foreground}
          />
        </View>
        <InsetDivider
          testID="settings-theme-divider-color"
          style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]}
        />
        <View style={styles.themeBlock}>
          <View style={[styles.themeOptionsRow, wideSettings && styles.themeOptionsRowWide]} testID="color-theme-setting">
            <View
              style={[styles.settingTitleRow, wideSettings && styles.preferenceMetaWide]}
              testID="color-theme-row-label"
            >
              <Text style={[styles.settingTitle, { color: colors.foreground }]}>Color theme</Text>
              <InfoButton label="About color themes" onPress={() => showHelp(
                'Color theme',
                'Themes set app-wide accents and status colors. Team jersey colors are set separately for each team.',
              )} testID="color-theme-help" />
            </View>
            <View
              style={[styles.themeOptions, wideSettings && styles.themeOptionsWide, narrowScreen && styles.themeOptionsNarrow]}
              testID="color-theme-options"
            >
              {COLOR_THEME_OPTIONS.map((option) => {
                const selected = colorTheme === option.id;
                const preview = getThemePalette(option.id, darkMode);
                return (
                  <Pressable
                    key={option.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${option.label} color theme`}
                    accessibilityState={{ selected }}
                    aria-pressed={selected}
                    onPress={() => setColorTheme(option.id)}
                    style={[
                      styles.themeOption,
                      narrowScreen && styles.themeOptionNarrow,
                      {
                        backgroundColor: selected ? colors.primarySoft : colors.background,
                        borderColor: selected ? colors.primary : colors.border,
                      },
                    ]}
                    testID={`color-theme-${option.id}`}
                  >
                    <View style={styles.themeSwatches}>
                      {[preview.background, preview.primarySoft, preview.primary, preview.accent].map((swatch, index) => (
                        <View
                          key={`${option.id}-${index}`}
                          style={[styles.themeSwatch, { backgroundColor: swatch, borderColor: preview.border }]}
                        />
                      ))}
                    </View>
                    <Text numberOfLines={1} style={[styles.themeLabel, { color: colors.foreground }]}>
                      {option.label}
                    </Text>
                    {selected ? <Feather name="check-circle" size={13} color={colors.primary} /> : null}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </SettingsSection>
      <InsetDivider testID="settings-theme-divider-button-appearance" style={styles.settingsInsetDivider} />
      <SettingsSection
        title="Button appearance"
        summary={`${buttonShapeLabel} · ${buttonTextureLabel} · ${buttonOutlineLabel} outline`}
        expanded={expandedSections.buttonAppearance}
        onToggle={() => toggleSection('buttonAppearance')}
        testID="button-appearance-settings"
      >
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Shape"
          description="Theme keeps each control's designed corners. Rounded standardizes corners, Pill makes capsules, and Angular uses tighter corners."
          onHelp={showHelp}
          selected={buttonShape}
          options={BUTTON_SHAPE_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setButtonShape}
          testID="button-shape"
        />
        <InsetDivider testID="settings-button-divider-texture" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Texture"
          description="Flat has no depth, Soft Lift adds a light shadow, and Bubble adds a glossy top highlight and lower edge so buttons look physically raised."
          onHelp={showHelp}
          selected={buttonTexture}
          options={BUTTON_TEXTURE_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setButtonTexture}
          testID="button-texture"
        />
        <InsetDivider testID="settings-button-divider-outline" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Outline"
          description="Choose the theme default, a subtle edge, a bold contrasting edge, or no outline."
          onHelp={showHelp}
          selected={buttonOutline}
          options={BUTTON_OUTLINE_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setButtonOutline}
          testID="button-outline"
        />
        <InsetDivider testID="settings-button-divider-preview" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <View style={[styles.preferencePreview, wideSettings && styles.preferencePreviewWide, insetSurfacePalette(colors)]}>
          <Text style={[styles.preferencePreviewText, { color: colors.foreground }]}>
            Live preview · {buttonShapeLabel} · {buttonTextureLabel} · {buttonOutlineLabel} outline
          </Text>
          <Pressable
            accessibilityRole="button"
            style={[styles.preferencePreviewButton, { backgroundColor: colors.primary }]}
            testID="button-appearance-preview"
          >
            <Text style={[styles.profileButtonText, { color: colors.primaryForeground }]}>Button preview</Text>
          </Pressable>
        </View>
      </SettingsSection>
      </View>
      </ExpandedMenuContent>
      ) : null}

      {activeSettingsCategory === 'layout' ? (
      <ExpandedMenuContent insetContent style={styles.settingsMenuContent} testID="settings-layout-content">
      <View style={styles.settingsSectionStack}>
      <SettingsSection
        title="Text & controls"
        summary={`${textSizeLabel} text · ${buttonSpacingLabel} spacing · ${interfaceScaleLabel} scale`}
        expanded={expandedSections.layout}
        onToggle={() => toggleSection('layout')}
        testID="layout-settings"
      >
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Text size"
          description="Adjust text throughout the app."
          onHelp={showHelp}
          selected={textSize}
          options={UI_TEXT_SIZE_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setTextSize}
          testID="text-size"
        />
        <InsetDivider testID="settings-layout-divider-scale" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Interface scale"
          description="Scale controls, icons, player displays, and text throughout the app. Text size remains a separate setting."
          onHelp={showHelp}
          selected={interfaceScale}
          options={INTERFACE_SCALE_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setInterfaceScale}
          testID="interface-scale"
        />
        <InsetDivider testID="settings-layout-divider-button-size" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Button size"
          description="Compact is tighter than before. Standard matches the old Compact size; Spacious matches the old Standard size."
          onHelp={showHelp}
          selected={buttonSpacing}
          options={BUTTON_SPACING_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setButtonSpacing}
          testID="button-spacing"
        />
        <InsetDivider testID="settings-layout-divider-navigation" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Bottom navigation spacing"
          description="Adjust the space below the tab icons on every screen. Device navigation safe areas stay protected."
          onHelp={showHelp}
          selected={tabBarSpacing}
          options={TAB_BAR_SPACING_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setTabBarSpacing}
          testID="tab-bar-spacing"
        />
        <InsetDivider testID="settings-layout-divider-preview" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <View style={[styles.preferencePreview, wideSettings && styles.preferencePreviewWide, insetSurfacePalette(colors)]}>
          <Text style={[styles.preferencePreviewText, { color: colors.foreground }]}>
            Preview · {textSizeLabel} text · {buttonSpacingLabel} spacing · {interfaceScaleLabel} scale
          </Text>
          <Pressable
            accessibilityRole="button"
            style={[styles.preferencePreviewButton, { backgroundColor: colors.primary }]}
            testID="button-size-preview"
          >
            <Text style={[styles.profileButtonText, { color: colors.primaryForeground }]}>Button preview</Text>
          </Pressable>
        </View>
      </SettingsSection>
      <InsetDivider testID="settings-layout-divider-wear" style={styles.settingsInsetDivider} />
      <SettingsSection
        title="Wear OS Layout"
        summary="Arrange watch controls"
        expanded={expandedSections.wearLayout}
        onToggle={() => toggleSection('wearLayout')}
        testID="wear-layout-settings"
      >
        <WearLayoutEditor
          value={wearableLayout}
          onChange={setWearableLayout}
          wideLayout={wideSettings}
          scoreboardLabelMode={scoreboardLabelMode}
          ourScoreSide={ourScoreSide}
          teamAbbreviation={teams.find((team) => team.id === activeTeamId)?.abbreviation ?? ''}
        />
      </SettingsSection>
      </View>
      </ExpandedMenuContent>
      ) : null}

      {activeSettingsCategory === 'data' ? (
      <ExpandedMenuContent insetContent style={styles.settingsMenuContent} testID="settings-data-content">
        <View
        style={styles.settingsSectionStack}
        onLayout={(event) => {
          const offset = event.nativeEvent.layout.y;
          dataSectionY.current = offset;
          if (shouldExpandData && !dataSectionScrollStarted.current) {
            dataSectionScrollStarted.current = true;
            requestAnimationFrame(() => {
              settingsScrollRef.current?.scrollTo({ y: Math.max(0, offset - 12), animated: true });
            });
          }
        }}
      >
        <DataTransferScreen embedded />
        </View>
      </ExpandedMenuContent>
      ) : null}

      {activeSettingsCategory === 'app' ? (
      <ExpandedMenuContent insetContent style={styles.settingsMenuContent} testID="settings-app-content">
        <View style={styles.settingsSectionStack}>
          <SettingsSection
            title="App update"
            summary={`Installed ${APP_UPDATE_INSTALLED_VERSION}`}
            expanded={expandedSections.appUpdate}
            onToggle={() => toggleSection('appUpdate')}
            testID="app-update-settings"
          >
            <AppUpdateSettings wideLayout={wideSettings} onHelp={showHelp} />
          </SettingsSection>
        </View>
      </ExpandedMenuContent>
      ) : null}

      {activeSettingsCategory === 'diagnostics' ? (
      <ExpandedMenuContent insetContent style={styles.settingsMenuContent} testID="settings-diagnostics-content">
        <DiagnosticsScreen embedded />
      </ExpandedMenuContent>
      ) : null}

      {activeSettingsCategory === 'match' ? (
      <ExpandedMenuContent
        insetContent
        style={[styles.settingsMenuContent, wideSettings && styles.settingsMatchMenuContentWide]}
        testID="settings-match-content"
      >
      <View style={styles.settingsSectionStack}>
      <SettingsSection
        title="Match display"
        summary={matchDisplaySummary}
        expanded={expandedSections.matchDisplay}
        onToggle={() => toggleSection('matchDisplay')}
        testID="match-display-settings"
      >
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Scoreboard labels"
          description="Use venue labels, Us / Them, or short team codes on the score and event buttons."
          onHelp={showHelp}
          selected={scoreboardLabelMode}
          options={SCOREBOARD_LABEL_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setScoreboardLabelMode}
          testID="scoreboard-label-mode"
        />
        <InsetDivider testID="settings-match-divider-side" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Your team’s side"
          description="Keep your score and event buttons together on this side; the other team goes opposite."
          onHelp={showHelp}
          selected={ourScoreSide}
          options={SCOREBOARD_SIDE_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setOurScoreSide}
          testID="scoreboard-our-side"
        />
        <InsetDivider testID="settings-match-divider-player-view" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Event View Type"
          description="Choose whether event player selection opens as a list or the match formation."
          onHelp={showHelp}
          selected={eventPlayerView}
          options={EVENT_PLAYER_VIEW_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setEventPlayerView}
          testID="event-player-view"
        />
        <InsetDivider testID="settings-match-divider-date" style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]} />
        <PreferenceOptions
          inlineLabel={wideSettings}
          title="Date format"
          description="Choose how match, season, and other dates appear and how you enter them."
          onHelp={showHelp}
          selected={dateFormat}
          options={DATE_FORMAT_OPTIONS.map(({ id, label }) => ({ value: id, label }))}
          onChange={setDateFormat}
          testID="date-format"
        />
      </SettingsSection>
      </View>
      </ExpandedMenuContent>
      ) : null}

      {activeSettingsCategory === 'team' ? (
      <ExpandedMenuContent insetContent style={styles.settingsMenuContent} testID="settings-team-content">
      <View style={styles.settingsSectionStack}>
      <SettingsSection
        title="Lineup"
        summary={`Keeper at ${keeperAtTop ? 'top' : 'bottom'}`}
        expanded={expandedSections.lineup}
        onToggle={() => toggleSection('lineup')}
        testID="lineup-settings"
      >
        <View style={styles.settingTitleRow}>
          <Text numberOfLines={1} style={[styles.description, { color: colors.mutedForeground }]}>
            {activeTeam ? activeTeamLabel : 'No team selected'}
          </Text>
          <InfoButton label="About lineup settings" onPress={() => showHelp(
            'Lineup settings',
            'Field orientation and saved lineups belong to the selected team. Flipping the field changes which end the goalkeeper appears at.',
          )} testID="lineup-settings-help" />
        </View>
        <View style={styles.orientationRow}>
          <View style={styles.settingCopy}>
            <View style={styles.settingTitleRow}>
              <Text style={[styles.settingTitle, { color: colors.foreground }]}>Goalkeeper at top</Text>
              <InfoButton label="About field orientation" onPress={() => showHelp(
                'Field orientation',
                'When on, the goalkeeper appears at the top of the pitch. Turn it off to place the goalkeeper at the bottom.',
              )} testID="field-orientation-help" />
            </View>
          </View>
          <Switch
            accessibilityLabel="Goalkeeper at top"
            accessibilityHint="Turn on to place the goalkeeper at the top of the pitch."
            testID="keeper-at-top-toggle"
            value={keeperAtTop}
            onValueChange={setKeeperAtTop}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.foreground}
          />
        </View>
      </SettingsSection>

      <InsetDivider testID="settings-team-divider-restarts" style={styles.settingsInsetDivider} />
      <SettingsSection
        title="Restart rules"
        summary="Club-specific · by age level"
        expanded={expandedSections.restartRules}
        onToggle={() => toggleSection('restartRules')}
        testID="restart-rule-settings"
      >
        <RestartRuleSettings wideLayout={wideSettings} onHelp={() => showHelp(
          'Restart rules',
          'Choose a club and one or more age levels, then set the restart awarded for each foul or infraction. Defaults can differ between clubs and age groups.',
        )} />
      </SettingsSection>

      <InsetDivider testID="settings-team-divider-weights" style={styles.settingsInsetDivider} />
      <SettingsSection
        title="Position & formation weights"
        summary={`${modelProfile.name} · v${modelProfile.modelVersion}`}
        expanded={expandedSections.weights}
        onToggle={() => toggleSection('weights')}
        testID="tactical-weight-settings"
      >
        <View style={[styles.profileHeaderRow, wideSettings && styles.profileHeaderRowWide]}>
          <View
            style={[styles.settingTitleRow, wideSettings && styles.profileLabelWide]}
            testID="scoring-profile-label"
          >
            <Text style={[styles.settingTitle, { color: colors.foreground }]}>Scoring profile</Text>
            <InfoButton label="About position and formation weights" onPress={() => showHelp(
              'Position & formation weights',
              `Profiles adjust player-position fit and formation suggestions for ${activeTeamLabel}. Import, export, or check a public HTTPS JSON profile; review its differences before applying.`,
            )} testID="weight-profile-help" />
          </View>
          <View
            style={[styles.profileActions, wideSettings && styles.profileActionsWide]}
            testID="scoring-profile-actions"
          >
          <Pressable
            accessibilityRole="button"
            onPress={() => exportModelProfile()}
            disabled={!!profileBusy}
            style={[styles.profileButton, { backgroundColor: colors.secondary, borderColor: colors.border, opacity: profileBusy ? 0.6 : 1 }]}
            testID="export-weight-profile"
          >
            <Text style={[styles.profileButtonText, { color: colors.foreground }]}>
              {profileBusy === 'export' ? 'Exporting…' : 'Export JSON'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={importModelProfile}
            disabled={!!profileBusy}
            style={[styles.profileButton, { backgroundColor: colors.secondary, borderColor: colors.border, opacity: profileBusy ? 0.6 : 1 }]}
            testID="import-weight-profile"
          >
            <Text style={[styles.profileButtonText, { color: colors.foreground }]}>
              {profileBusy === 'import' ? 'Opening…' : 'Import JSON'}
            </Text>
          </Pressable>
          </View>
        </View>
        <InsetDivider
          testID="age-profile-exports-divider"
          style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]}
        />
        <View style={[styles.ageProfiles, wideSettings && styles.ageProfilesWide]} testID="age-profile-exports">
          <View
            style={[styles.settingTitleRow, wideSettings && styles.ageProfilesHeadingWide]}
            testID="age-profile-heading"
          >
            <Text style={[styles.settingTitle, { color: colors.foreground }]}>Age-range JSON files</Text>
            <InfoButton label="About age-range JSON files" onPress={() => showHelp(
              'Age-range JSON files',
              'These versioned profiles are coach-adjustable starting points for each age group, not validated performance predictions.',
            )} testID="age-profile-help" />
          </View>
          <View style={wideSettings && styles.ageProfileRowsWide} testID="age-profile-rows">
            {AGE_WEIGHT_PROFILE_OPTIONS.map((option, index) => (
              <React.Fragment key={option.id}>
                {index > 0 ? (
                  <InsetDivider
                    testID={`age-profile-divider-${option.id}`}
                    style={[styles.settingsInsetDivider, wideSettings && styles.preferenceDividerWide]}
                  />
                ) : null}
                <View style={styles.ageProfileRow}>
                  <View style={styles.ageProfileLabel}>
                    <Text style={[styles.settingTitle, { color: colors.foreground }]}>{option.label}</Text>
                    <InfoButton label={`About ${option.label} profile`}
                      onPress={() => showHelp(`${option.label} profile`, option.description)}
                      testID={`age-profile-${option.id}-help`} />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Export ${option.label} weight profile JSON`}
                    onPress={() => exportModelProfile(getAgeWeightProfile(option.id))}
                    disabled={!!profileBusy}
                    style={[
                      styles.profileButton,
                      {
                        backgroundColor: colors.secondary,
                        borderColor: colors.border,
                        opacity: profileBusy ? 0.6 : 1,
                      },
                    ]}
                    testID={`export-age-profile-${option.id}`}
                  >
                    <Text style={[styles.profileButtonText, { color: colors.foreground }]}>Export JSON</Text>
                  </Pressable>
                </View>
              </React.Fragment>
            ))}
          </View>
        </View>
        <View style={styles.remoteProfile}>
          <TextInput
            value={remoteUrl}
            onChangeText={setRemoteUrl}
            placeholder="https://example.com/weights.json"
            placeholderTextColor={colors.mutedForeground}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            accessibilityLabel="Remote JSON profile URL"
            style={[styles.urlInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.input }]}
            testID="weight-profile-url"
          />
          <Pressable
            accessibilityRole="button"
            onPress={fetchRemoteProfile}
            disabled={!!profileBusy || !remoteUrl.trim()}
            style={[styles.profileButton, styles.remoteButton, { backgroundColor: colors.primary, borderColor: colors.primary, opacity: profileBusy || !remoteUrl.trim() ? 0.55 : 1 }]}
            testID="fetch-weight-profile"
          >
            <Text style={[styles.profileButtonText, { color: colors.primaryForeground }]}>
              {profileBusy === 'remote' ? 'Checking…' : 'Check URL'}
            </Text>
          </Pressable>
        </View>
        {profileNotice ? (
          <Text
            accessibilityRole={profileNotice.kind === 'error' ? 'alert' : undefined}
            style={[styles.profileNotice, { color: profileNotice.kind === 'error' ? colors.destructive : colors.primary }]}
            testID="weight-profile-notice"
          >
            {profileNotice.text}
          </Text>
        ) : null}
        {pendingProfile ? (
          <View style={[styles.pendingProfile, { backgroundColor: colors.background, borderColor: colors.border }]} testID="pending-weight-profile">
            <Text style={[styles.pendingTitle, { color: colors.foreground }]}>
              {pendingProfile.name} · v{pendingProfile.modelVersion}
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              Changes scoring for {activeTeamLabel} only; player ratings and saved lineups stay unchanged.
            </Text>
            <Text style={[styles.description, { color: colors.mutedForeground }]}>
              {profileDiff && profileDiff.changedPositions + profileDiff.changedFormations + profileDiff.changedTactics === 0
                ? 'No scoring weights differ from the active profile; only the profile name or version changes.'
                : `Changes · ${profileDiff?.changedPositions ?? 0} position weight sets · ${profileDiff?.changedFormations ?? 0} formation modifier sets · ${profileDiff?.changedTactics ?? 0} tactical modifier groups.`}
            </Text>
            <View style={styles.profileActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setModelProfile(pendingProfile);
                  setPendingProfile(null);
                  setProfileNotice({ kind: 'success', text: `${pendingProfile.name} is now active.` });
                }}
                style={[styles.profileButton, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                testID="apply-weight-profile"
              >
                <Text style={[styles.profileButtonText, { color: colors.primaryForeground }]}>Apply profile</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setPendingProfile(null)}
                style={[styles.profileButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID="cancel-weight-profile"
              >
                <Text style={[styles.profileButtonText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </SettingsSection>
      </View>
      </ExpandedMenuContent>
      ) : null}
        </View>
      </View>
    </ScrollView>
    <Modal visible={help !== null} transparent animationType="fade" onRequestClose={() => setHelp(null)}>
      <View style={styles.helpOverlay}>
        <Pressable accessibilityRole="button" accessibilityLabel="Dismiss help"
          onPress={() => setHelp(null)} style={StyleSheet.absoluteFill} testID="settings-help-backdrop" />
        <View accessibilityViewIsModal
          style={[styles.helpCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.helpHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>{help ? titleCaseHeader(help.title) : ''}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close help"
              onPress={() => setHelp(null)} hitSlop={8} style={styles.helpClose}
              testID="settings-help-close">
              <Feather name="x" size={20} color={colors.foreground} />
            </Pressable>
          </View>
          <Text style={[styles.helpText, { color: colors.foreground }]}>{help?.text}</Text>
        </View>
      </View>
    </Modal>
    </View>
  );
}

function InfoButton({ label, onPress, testID }: { label: string; onPress: () => void; testID: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress} hitSlop={6} style={styles.helpButton} testID={testID}>
      <HelpQuestionMark />
    </Pressable>
  );
}

function PreferenceOptions<T extends string>({
  title,
  description,
  inlineLabel,
  selected,
  options,
  onChange,
  onHelp,
  testID,
}: {
  title: string;
  description: string;
  inlineLabel: boolean;
  selected: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  onHelp: (title: string, text: string) => void;
  testID: string;
}) {
  const colors = useColors();
  return (
    <View
      style={[styles.preferenceBlock, inlineLabel && styles.preferenceBlockWide]}
      testID={`${testID}-setting`}
    >
      <View
        style={[styles.settingTitleRow, inlineLabel && styles.preferenceMetaWide]}
        testID={`${testID}-label`}
      >
        <Text style={[styles.settingTitle, { color: colors.foreground }]}>{title}</Text>
        <InfoButton label={`About ${title}`} onPress={() => onHelp(title, description)} testID={`${testID}-help`} />
      </View>
      <View
        style={[styles.preferenceChoices, inlineLabel && styles.preferenceChoicesWide]}
        testID={`${testID}-choices`}
      >
        {options.map((option) => {
          const isSelected = option.value === selected;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityLabel={`${title}: ${option.label}`}
              accessibilityState={{ selected: isSelected }}
              aria-pressed={isSelected}
              onPress={() => onChange(option.value)}
              style={[
                styles.preferenceOption,
                {
                  backgroundColor: isSelected ? colors.primary : colors.secondary,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
              testID={`${testID}-${option.value}`}
            >
              <Text style={[styles.preferenceOptionText, { color: isSelected ? colors.primaryForeground : colors.foreground }]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SettingsSection({
  title,
  summary,
  expanded,
  onToggle,
  testID,
  children,
}: {
  title: string;
  summary: string;
  expanded: boolean;
  onToggle: () => void;
  testID: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.settingsSubsection} testID={testID}>
      <RosterDisclosureHeader
        title={title}
        summary={summary}
        expanded={expanded}
        onPress={onToggle}
        testID={`${testID}-toggle`}
      />
      {expanded ? <View style={styles.sectionContent}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 16, paddingBottom: 112, gap: 12 },
  settingsWorkspace: { width: '100%', gap: 10 },
  settingsWorkspaceWide: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-start', gap: 14 },
  categoryRail: { width: 176, gap: 7 },
  categoryRailButton: { flexGrow: 0, flexShrink: 0, flexBasis: 'auto', width: '100%', minHeight: TOP_MENU_CONTROL_MIN_HEIGHT },
  categoryToolbar: { width: '100%', gap: CATEGORY_GAP },
  // Shorter rows stay centered, so the grid has no empty side on the last row.
  categoryRow: { flexDirection: 'row', justifyContent: 'center', gap: CATEGORY_GAP },
  // The cell holds the exact width. The button fills it, so a scaled or
  // padded button cannot grow past its column.
  categoryCell: { minWidth: 0 },
  categoryRowButton: {
    width: '100%',
    flexGrow: 0,
    flexBasis: 'auto',
    minWidth: 0,
    minHeight: TOP_MENU_CONTROL_MIN_HEIGHT,
  },
  settingsCategoryContent: { width: '100%', minWidth: 0 },
  settingsCategoryContentWide: { flex: 1, maxWidth: 760 },
  settingsMenuContent: { gap: 12 },
  settingsMatchMenuContentWide: { gap: 6 },
  settingsSectionStack: { gap: 6 },
  settingsSubsection: { gap: 0 },
  settingsInsetDivider: { marginVertical: 0 },
  sectionTitle: { fontFamily: TEXT_ROLE_FONT_FAMILY.heading, fontSize: TEXT_ROLE_SIZE.sectionHeading, fontWeight: TEXT_WEIGHT.bold },
  sectionContent: { paddingTop: 6, paddingBottom: 6, gap: 6 },
  themeBlock: { gap: 6 },
  themeOptionsRow: { gap: 6 },
  themeOptionsRowWide: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  themeOptionsWide: { flex: 1, minWidth: 0 },
  themeOptions: { flexDirection: 'row', gap: 7 },
  themeOptionsNarrow: { flexWrap: 'wrap' },
  themeOption: { flex: 1, minWidth: 0, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 4, paddingVertical: 3, borderWidth: 1, borderRadius: TOP_MENU_CONTROL_RADIUS },
  themeOptionNarrow: { flexBasis: '48%', maxWidth: '49%' },
  themeSwatches: { flexDirection: 'row', gap: 4 },
  themeSwatch: { width: 14, height: 14, borderRadius: 7, borderWidth: 1 },
  themeLabel: { fontSize: 10, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  preferenceBlock: { gap: 6 },
  preferenceBlockWide: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  preferenceMetaWide: { width: 160, flexShrink: 0 },
  preferenceChoices: { flexDirection: 'row', gap: 7 },
  preferenceChoicesWide: { flex: 1, minWidth: 0 },
  preferenceDividerWide: { width: '100%', alignSelf: 'stretch' },
  preferenceOption: { flex: 1, minHeight: TOP_MENU_CONTROL_MIN_HEIGHT, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 7, borderWidth: 1, borderRadius: TOP_MENU_CONTROL_RADIUS },
  preferenceOptionText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold, textAlign: 'center' },
  profileHeaderRow: { gap: 6 },
  profileHeaderRowWide: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  profileLabelWide: { width: 160, flexShrink: 0 },
  profileActionsWide: { flex: 1, minWidth: 0 },
  preferencePreview: { borderWidth: 1, borderRadius: 12, padding: 9, gap: 8 },
  preferencePreviewWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  preferencePreviewText: { fontSize: TEXT_SIZE.small, fontWeight: TEXT_WEIGHT.semibold },
  preferencePreviewButton: { minHeight: TOP_MENU_CONTROL_MIN_HEIGHT, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: TOP_MENU_CONTROL_RADIUS },
  settingRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  orientationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  settingCopy: { flex: 1, gap: 4 },
  settingTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  settingTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.semibold },
  description: { fontSize: TEXT_SIZE.small, lineHeight: 19 },
  helpButton: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  profileActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  profileButton: { minHeight: TOP_MENU_CONTROL_MIN_HEIGHT, paddingHorizontal: 13, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: TOP_MENU_CONTROL_RADIUS },
  profileButtonText: { fontSize: TEXT_SIZE.button, fontWeight: TEXT_WEIGHT.bold },
  remoteProfile: { gap: 6 },
  ageProfiles: { gap: 6 },
  ageProfilesWide: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  ageProfilesHeadingWide: { width: 160, flexShrink: 0 },
  ageProfileRowsWide: { flex: 1, minWidth: 0 },
  ageProfileRow: { minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 8 },
  ageProfileLabel: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 },
  urlInput: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderRadius: 10, fontSize: TEXT_SIZE.small },
  remoteButton: { alignSelf: 'flex-start' },
  profileNotice: { fontSize: TEXT_SIZE.small, lineHeight: 18, fontWeight: TEXT_WEIGHT.semibold },
  pendingProfile: { padding: 9, borderWidth: 1, borderRadius: 12, gap: 8 },
  pendingTitle: { fontSize: TEXT_SIZE.body, fontWeight: TEXT_WEIGHT.bold },
  helpOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, backgroundColor: MODAL_SCRIM_COLOR },
  helpCard: { width: '100%', maxWidth: 440, borderWidth: 1, borderRadius: 16, padding: 16, gap: 10 },
  helpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  helpClose: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  helpText: { fontSize: TEXT_SIZE.body, lineHeight: 22 },
});
