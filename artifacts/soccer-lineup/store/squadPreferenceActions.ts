import { Appearance, Platform } from 'react-native';
import { normalizeColorTheme, type ColorThemeId } from '@/constants/colors';
import {
  normalizeAppButtonOutline,
  normalizeAppButtonShape,
  normalizeAppButtonSpacing,
  normalizeAppButtonTexture,
  normalizeAppTextSize,
  normalizeInterfaceScale,
  normalizeTabBarSpacing,
  type AppButtonOutline,
  type AppButtonShape,
  type AppButtonSpacing,
  type AppButtonTexture,
  type AppTextSize,
  type InterfaceScale,
  type TabBarSpacing,
} from '@/constants/uiPreferences';
import { normalizeDateFormat, type AppDateFormat } from '@/data/dateFormat';
import { normalizeEventPlayerView, type EventPlayerView } from '@/data/eventPlayerView';
import { normalizeOtherEventsHeaderMode, type OtherEventsHeaderMode } from '@/data/otherEventsHeader';
import { normalizeClubRestartRules, type RestartRuleMap } from '@/data/restartRules';
import {
  normalizeOurScoreSide,
  normalizeScoreboardLabelMode,
  normalizeScoreboardLayout,
  normalizeScoreboardQuickStats,
  type OurScoreSide,
  type ScoreboardLabelMode,
  type ScoreboardLayout,
  type ScoreboardQuickStat,
} from '@/data/scoreboardDisplay';
import { normalizeWearableLayout, type WearableLayout } from '@/data/wearableLayout';
import { getAgeWeightProfile } from '@/data/ageWeightProfiles';
import {
  DEFAULT_WEIGHT_PROFILE,
  normalizeTacticalWeightProfile,
  type TacticalAgeGroup,
  type TacticalWeightProfile,
} from '@/data/weightProfiles';
import type { SquadData } from '@/store/squadContextModel';

type PreferenceActionContext = {
  beginEdit: () => void;
  setData: (update: (previous: SquadData) => SquadData) => void;
  updateSquad: (update: (previous: SquadData) => SquadData) => void;
};

export function createPreferenceActions({ beginEdit, setData, updateSquad }: PreferenceActionContext) {
  const setDarkMode = (darkMode: boolean) => {
    beginEdit();
    if (Platform.OS !== 'web') Appearance.setColorScheme(darkMode ? 'dark' : 'light');
    setData((previous) => ({ ...previous, darkMode }));
  };
  const setColorTheme = (colorTheme: ColorThemeId) => {
    beginEdit();
    setData((previous) => ({ ...previous, colorTheme: normalizeColorTheme(colorTheme) }));
  };
  const setTextSize = (textSize: AppTextSize) => {
    beginEdit();
    setData((previous) => ({ ...previous, textSize: normalizeAppTextSize(textSize) }));
  };
  const setButtonSpacing = (buttonSpacing: AppButtonSpacing) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      buttonSpacing: normalizeAppButtonSpacing(buttonSpacing),
    }));
  };
  const setButtonShape = (buttonShape: AppButtonShape) => {
    beginEdit();
    setData((previous) => ({ ...previous, buttonShape: normalizeAppButtonShape(buttonShape) }));
  };
  const setButtonTexture = (buttonTexture: AppButtonTexture) => {
    beginEdit();
    setData((previous) => ({ ...previous, buttonTexture: normalizeAppButtonTexture(buttonTexture) }));
  };
  const setButtonOutline = (buttonOutline: AppButtonOutline) => {
    beginEdit();
    setData((previous) => ({ ...previous, buttonOutline: normalizeAppButtonOutline(buttonOutline) }));
  };
  const setInterfaceScale = (interfaceScale: InterfaceScale) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      interfaceScale: normalizeInterfaceScale(interfaceScale),
    }));
  };
  const setTabBarSpacing = (tabBarSpacing: TabBarSpacing) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      tabBarSpacing: normalizeTabBarSpacing(tabBarSpacing),
    }));
  };
  const setDateFormat = (dateFormat: AppDateFormat) => {
    beginEdit();
    setData((previous) => ({ ...previous, dateFormat: normalizeDateFormat(dateFormat) }));
  };
  const setScoreboardLabelMode = (scoreboardLabelMode: ScoreboardLabelMode) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      scoreboardLabelMode: normalizeScoreboardLabelMode(scoreboardLabelMode),
    }));
  };
  const setOurScoreSide = (ourScoreSide: OurScoreSide) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      ourScoreSide: normalizeOurScoreSide(ourScoreSide),
    }));
  };
  const setScoreboardLayout = (scoreboardLayout: ScoreboardLayout) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      scoreboardLayout: normalizeScoreboardLayout(scoreboardLayout),
    }));
  };
  const setScoreboardShowPeriod = (scoreboardShowPeriod: boolean) => {
    beginEdit();
    setData((previous) => ({ ...previous, scoreboardShowPeriod: !!scoreboardShowPeriod }));
  };
  const setScoreboardQuickStats = (scoreboardQuickStats: ScoreboardQuickStat[]) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      scoreboardQuickStats: normalizeScoreboardQuickStats(scoreboardQuickStats),
    }));
  };
  const setShowMinuteSubstitutionPlanning = (showMinuteSubstitutionPlanning: boolean) => {
    beginEdit();
    setData((previous) => ({ ...previous, showMinuteSubstitutionPlanning: !!showMinuteSubstitutionPlanning }));
  };
  const setShowEventTrackingHeader = (showEventTrackingHeader: boolean) => {
    beginEdit();
    setData((previous) => ({ ...previous, showEventTrackingHeader: !!showEventTrackingHeader }));
  };
  const setCenterEventTeamLabels = (centerEventTeamLabels: boolean) => {
    beginEdit();
    setData((previous) => ({ ...previous, centerEventTeamLabels: !!centerEventTeamLabels }));
  };
  const setOtherEventsHeaderMode = (otherEventsHeaderMode: OtherEventsHeaderMode) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      otherEventsHeaderMode: normalizeOtherEventsHeaderMode(otherEventsHeaderMode),
    }));
  };
  const setEventPlayerView = (eventPlayerView: EventPlayerView) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      eventPlayerView: normalizeEventPlayerView(eventPlayerView),
    }));
  };
  const setWearableLayout = (wearableLayout: WearableLayout) => {
    beginEdit();
    setData((previous) => ({
      ...previous,
      wearableLayout: normalizeWearableLayout(wearableLayout),
    }));
  };
  const saveClubRestartRules = (clubId: string, ageGroups: TacticalAgeGroup[], rules: RestartRuleMap) => {
    if (!clubId || !ageGroups.length) return;
    beginEdit();
    setData((previous) => {
      const next = { ...normalizeClubRestartRules(previous.clubRestartRules) };
      const clubRules = { ...(next[clubId] ?? {}) };
      for (const ageGroup of ageGroups) {
        clubRules[ageGroup] = { ...(clubRules[ageGroup] ?? {}), ...rules };
      }
      next[clubId] = clubRules;
      return { ...previous, clubRestartRules: next };
    });
  };
  const setModelProfile = (profile: TacticalWeightProfile) => {
    const normalizedProfile = normalizeTacticalWeightProfile(profile);
    updateSquad((previous) => ({
      ...previous,
      ageGroup: normalizedProfile.ageGroup ?? null,
      modelProfile: normalizedProfile,
    }));
  };
  const setAgeGroup = (ageGroup: TacticalAgeGroup | null) => {
    const modelProfile = ageGroup ? getAgeWeightProfile(ageGroup) : DEFAULT_WEIGHT_PROFILE;
    updateSquad((previous) => ({ ...previous, ageGroup, modelProfile }));
  };

  return {
    setDarkMode,
    setColorTheme,
    setTextSize,
    setButtonSpacing,
    setButtonShape,
    setButtonTexture,
    setButtonOutline,
    setInterfaceScale,
    setTabBarSpacing,
    setDateFormat,
    setScoreboardLabelMode,
    setOurScoreSide,
    setScoreboardLayout,
    setScoreboardShowPeriod,
    setScoreboardQuickStats,
    setShowMinuteSubstitutionPlanning,
    setShowEventTrackingHeader,
    setCenterEventTeamLabels,
    setOtherEventsHeaderMode,
    setEventPlayerView,
    setWearableLayout,
    saveClubRestartRules,
    setModelProfile,
    setAgeGroup,
  };
}
