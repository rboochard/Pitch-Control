import { Feather } from '@expo/vector-icons';
import React from 'react';
import { View } from 'react-native';
import { AppText as Text } from '@/components/AppControls';
import { CalendarShortcut } from '@/components/SettingsShortcut';
import { TeamContextSwitcher } from '@/components/TeamContextSwitcher';
import { TopMenuButton, TopMenuRow } from '@/components/TopMenuRow';
import { ScreenContextRow, ScreenHeader, ScreenHeaderActionButton, ScreenHeaderContextGroup } from '@/components/ScreenHeader';
import { submenuTogglePalette } from '@/components/submenuChoicePalette';
import { PracticeSelector } from './PracticeSelector';
import { PRACTICE_VIEWS, type PracticeView, type ProgressFilter } from './practicesModel';
import { styles } from './practicesStyles';

type Colors = ReturnType<typeof import('@/hooks/useColors').useColors>;
type DateFormat = ReturnType<typeof import('@/store/SquadContext').useSquad>['dateFormat'];
type PracticeSession = import('@/data/practices').PracticeSession;

export function PracticesHeader({
  ready,
  activeTeamId,
  onAddPractice,
  practicePickerRequest,
  practiceContextLabel,
  practiceSelectorOpen,
  setPracticeSelectorOpen,
  practiceSessions,
  selectedPractice,
  dateFormat,
  wideLayout,
  setSelectedPracticeId,
  setFocusedPracticeId,
  setSelectedHistoryKey,
  setSelectedDrillId,
  setIsChoosingProgressPractice,
}: {
  ready: boolean;
  activeTeamId: string | null;
  onAddPractice: () => void;
  practicePickerRequest: number;
  practiceContextLabel: string;
  practiceSelectorOpen: boolean;
  setPracticeSelectorOpen: (value: boolean) => void;
  practiceSessions: PracticeSession[];
  selectedPractice: PracticeSession | null;
  dateFormat: DateFormat;
  wideLayout: boolean;
  setSelectedPracticeId: (sessionId: string | null) => void;
  setFocusedPracticeId: (sessionId: string | null) => void;
  setSelectedHistoryKey: (key: string | null) => void;
  setSelectedDrillId: (drillId: string | null) => void;
  setIsChoosingProgressPractice: (value: boolean) => void;
}) {
  return (
<ScreenHeaderContextGroup>
      <ScreenHeader
        title="Practices"
        rightAction={
          <View style={styles.headerActions}>
            <ScreenHeaderActionButton
              label="Add practice"
              disabled={!ready || !activeTeamId}
              onPress={onAddPractice}
              testID="practice-new"
            />
            <CalendarShortcut />
          </View>
        }
        context={<ScreenContextRow>
          <TeamContextSwitcher
            openContextPickerRequest={practicePickerRequest}
            contextSegments={ready && activeTeamId ? [{
              id: 'practice',
              label: practiceContextLabel,
              accessibilityLabel: `Choose practice. Current: ${practiceContextLabel}`,
              expanded: practiceSelectorOpen,
              onPress: () => setPracticeSelectorOpen(true),
              testID: 'practice-selector-toggle',
              picker: {
                stepLabel: 'Practice',
                title: 'Choose a practice',
                summary: practiceContextLabel,
                hint: 'Choose a practice to focus the page.',
                onClose: () => setPracticeSelectorOpen(false),
                renderContent: (onComplete) => (
                  <PracticeSelector
                    sessions={practiceSessions}
                    selectedSessionId={selectedPractice?.id ?? null}
                    dateFormat={dateFormat}
                    wideLayout={wideLayout}
                    expanded={practiceSelectorOpen}
                    onExpandedChange={setPracticeSelectorOpen}
                    showTrigger={false}
                    inlinePicker
                    onComplete={onComplete}
                    onSelect={(sessionId) => {
                      setSelectedPracticeId(sessionId);
                      setFocusedPracticeId(null);
                      setSelectedHistoryKey(null);
                      setSelectedDrillId(null);
                      setIsChoosingProgressPractice(false);
                    }}
                  />
                ),
              },
            }] : []}
          />
        </ScreenContextRow>}
      />
    </ScreenHeaderContextGroup>
  );
}

export function PracticeViewMenu({
  colors,
  view,
  setView,
  setOpenProgressFilter,
  setIsChoosingProgressPractice,
}: {
  colors: Colors;
  view: PracticeView | null;
  setView: React.Dispatch<React.SetStateAction<PracticeView | null>>;
  setOpenProgressFilter: React.Dispatch<React.SetStateAction<ProgressFilter | null>>;
  setIsChoosingProgressPractice: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  return (
<View style={styles.viewMenuRail} testID="practice-view-rail">
      <TopMenuRow testID="practice-view-controls">
        {PRACTICE_VIEWS.map((option) => {
          const expanded = view === option.id;
          const palette = submenuTogglePalette(colors, expanded);
          return (
            <TopMenuButton
              key={option.id}
              label={option.label}
              accessibilityLabel={option.accessibilityLabel}
              icon={option.icon}
              style={styles.practiceFocusButton}
              expanded={expanded}
              palette={palette}
              controls="practice-view-content"
              onPress={() => {
                setView((current) => current === option.id ? null : option.id);
                setOpenProgressFilter(null);
                setIsChoosingProgressPractice(false);
              }}
              testID={`practice-view-${option.id}`}
              titleGroupTestID={`practice-view-label-group-${option.id}`}
              iconTestID={`practice-view-icon-${option.id}`}
              labelTestID={`practice-view-label-${option.id}`}
            />
          );
        })}
      </TopMenuRow>
    </View>
  );
}
