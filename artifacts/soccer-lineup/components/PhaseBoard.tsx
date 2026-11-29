import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, PanResponder, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { HelpTooltip } from '@/components/HelpTooltip';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePitchColors } from '@/hooks/usePitchColors';
import { useSquad } from '@/store/SquadContext';
import {
  ATTACK_SHAPES,
  TRANSITION_STYLES,
  DEFENSE_STYLES,
  getPhasePositions,
  type PlayPhase,
  type PhaseSettings,
  type PhasePosition,
} from '@/data/phases';
import type { Formation } from '@/data/squad';
import type { TacticalSettings } from '@/data/tactics';
import { PlayerMarker } from './KitColors';
import { positionLabel } from '@/data/recommendations';
import { lineupPlayerName } from '@/data/lineupDisplay';
import { formationDisplayName } from '@/data/squad';
import { toPitchScreenPoint } from '@/data/formationLayout';
import { TEXT_ROLE_SIZE, TEXT_SIZE, TEXT_WEIGHT, titleCaseHeader } from '@/constants/typography';
import { PITCH_ASPECT_RATIO, PitchMarkings, type PitchSize } from './PitchMarkings';

export function PhaseToggle({
  phase,
  onPhaseChange,
  compact = false,
  orientation = 'horizontal',
  verticalHeight = 360,
}: {
  phase: PlayPhase;
  onPhaseChange: (phase: PlayPhase) => void;
  compact?: boolean;
  orientation?: 'horizontal' | 'vertical';
  verticalHeight?: number;
}) {
  const colors = usePitchColors();
  if (orientation === 'vertical') {
    return (
      <PhaseBallSlider
        phase={phase}
        onPhaseChange={onPhaseChange}
        height={verticalHeight}
      />
    );
  }

  return (
    <View
      accessibilityRole="tablist"
      testID="phase-toggle-control"
      style={[
        styles.options,
        compact && styles.compactOptions,
        { backgroundColor: colors.secondary, borderColor: colors.border },
      ]}
    >
      {([
        { id: 'attack' as const, label: 'Offense' },
        { id: 'defense' as const, label: 'Defense' },
      ]).map((item) => (
        <Pressable
          key={item.id}
          accessibilityRole="button"
          accessibilityLabel={`Show ${item.id === 'attack' ? 'offensive' : 'defensive'} positioning`}
          aria-pressed={phase === item.id}
          accessibilityState={{ selected: phase === item.id }}
          testID={`tactical-preview-${item.id}`}
          onPress={() => onPhaseChange(item.id)}
          style={[
            styles.option,
            compact && styles.compactOption,
            { backgroundColor: phase === item.id ? colors.primary : 'transparent' },
          ]}
        >
          <Text style={[
            styles.optionText,
            compact && styles.compactOptionText,
            { color: phase === item.id ? colors.primaryForeground : colors.foreground },
          ]}>
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function PhaseBallSlider({
  phase,
  onPhaseChange,
  height,
}: {
  phase: PlayPhase;
  onPhaseChange: (phase: PlayPhase) => void;
  height: number;
}) {
  const colors = usePitchColors();
  const progress = useRef(new Animated.Value(phase === 'attack' ? 0.35 : 0.65)).current;
  const phaseRef = useRef(phase);
  const onPhaseChangeRef = useRef(onPhaseChange);
  const heightRef = useRef(height);
  const positionRef = useRef(phase === 'attack' ? 0.35 : 0.65);
  const dragOffsetRef = useRef(0);
  const isDraggingRef = useRef(false);
  const sliderRef = useRef<View>(null);
  const sliderTop = useRef(0);
  onPhaseChangeRef.current = onPhaseChange;
  heightRef.current = height;

  const animateToPhase = useRef<(nextPhase: PlayPhase) => void>(() => {});
  animateToPhase.current = (nextPhase) => {
    const target = nextPhase === 'attack' ? 0.35 : 0.65;
    positionRef.current = target;
    Animated.spring(progress, {
      toValue: target,
      useNativeDriver: true,
      damping: 18,
      stiffness: 220,
      mass: 0.6,
    }).start();
  };

  const selectPhase = useRef<(nextPhase: PlayPhase) => void>(() => {});
  selectPhase.current = (nextPhase) => {
    isDraggingRef.current = false;
    phaseRef.current = nextPhase;
    animateToPhase.current(nextPhase);
    onPhaseChangeRef.current(nextPhase);
  };

  const updateBallFromY = useRef<(y: number) => void>(() => {});
  updateBallFromY.current = (y) => {
    const heightInPixels = Math.max(1, heightRef.current);
    const nextPosition = Math.max(0.35, Math.min(0.65, y / heightInPixels));
    positionRef.current = nextPosition;
    progress.setValue(nextPosition);
  };

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onStartShouldSetPanResponderCapture: (event) => {
      const touchY = event.nativeEvent.pageY - sliderTop.current;
      const ballCenterY = positionRef.current * heightRef.current;
      return Math.abs(touchY - ballCenterY) <= 26;
    },
    onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dy) > 4,
    onMoveShouldSetPanResponder: (_event, gesture) => Math.abs(gesture.dy) > 4,
    onPanResponderGrant: (event) => {
      const localY = event.nativeEvent.pageY - sliderTop.current;
      isDraggingRef.current = true;
      progress.stopAnimation((currentPosition) => {
        positionRef.current = currentPosition;
        dragOffsetRef.current = currentPosition * heightRef.current - localY;
        updateBallFromY.current(localY + dragOffsetRef.current);
      });
    },
    onPanResponderMove: (_event, gesture) => {
      updateBallFromY.current(gesture.moveY - sliderTop.current + dragOffsetRef.current);
    },
    onPanResponderRelease: () => {
      const nextPhase = positionRef.current < 0.5 ? 'attack' : 'defense';
      selectPhase.current(nextPhase);
    },
    onPanResponderTerminate: () => {
      const nextPhase = positionRef.current < 0.5 ? 'attack' : 'defense';
      selectPhase.current(nextPhase);
    },
  }), []);

  useEffect(() => {
    if (phaseRef.current === phase) return;
    phaseRef.current = phase;
    animateToPhase.current(phase);
  }, [phase, progress]);

  const accessiblePhase = phase === 'attack' ? 'Offense' : 'Defense';
  return (
    <View
      {...responder.panHandlers}
      ref={sliderRef}
      accessibilityRole="tablist"
      accessibilityLabel={`Field phase: ${accessiblePhase}`}
      onLayout={() => sliderRef.current?.measureInWindow((_x, top) => { sliderTop.current = top; })}
      style={[styles.phaseSlider, { height }]}
      testID="phase-toggle-control"
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Show Offense"
        accessibilityState={{ selected: phase === 'attack' }}
        aria-pressed={phase === 'attack'}
        onPress={() => selectPhase.current('attack')}
        style={[styles.phaseSliderZone, styles.phaseSliderOffenseZone]}
        testID="tactical-preview-attack"
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Show Defense"
        accessibilityState={{ selected: phase === 'defense' }}
        aria-pressed={phase === 'defense'}
        onPress={() => selectPhase.current('defense')}
        style={[styles.phaseSliderZone, styles.phaseSliderDefenseZone]}
        testID="tactical-preview-defense"
      />
      <View
        pointerEvents="none"
        style={[styles.phaseSliderTrack, { backgroundColor: colors.border }]}
        testID="phase-slider-track"
      />
      <Animated.View
        pointerEvents="none"
        style={[
          styles.phaseSliderBall,
          {
            backgroundColor: colors.muted,
            borderColor: colors.border,
            transform: [{
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [-height * 0.5, height * 0.5],
              }),
            }],
          },
        ]}
        testID="phase-slider-ball"
      >
        <MaterialCommunityIcons name="soccer" size={24} color={colors.foreground} />
      </Animated.View>
    </View>
  );
}

export function PhaseBoard({
  phase,
  onPhaseChange,
  compact = false,
  landscape = false,
  pitchSize,
  onPitchLayout,
  phaseTogglePlacement = 'top',
  showSummary = true,
  pitchActions,
  previewModel,
}: {
  phase: PlayPhase;
  onPhaseChange: (phase: PlayPhase) => void;
  compact?: boolean;
  landscape?: boolean;
  pitchSize?: PitchSize;
  onPitchLayout?: (top: number) => void;
  phaseTogglePlacement?: 'top' | 'right';
  showSummary?: boolean;
  pitchActions?: React.ReactNode;
  previewModel?: {
    formation: Formation;
    phases: PhaseSettings;
    tactics: TacticalSettings;
    assignments: Record<string, string | null>;
  };
}) {
  const colors = usePitchColors();
  const insets = useSafeAreaInsets();
  const squad = useSquad();
  const formation = previewModel?.formation ?? squad.formation;
  const phases = previewModel?.phases ?? squad.phases;
  const tactics = previewModel?.tactics ?? squad.tactics;
  const assignments = previewModel?.assignments ?? squad.assignments;
  const { keeperAtTop, players, displayKit, lineupDisplay, ageGroup } = squad;
  const [detail, setDetail] = useState<PhasePosition | null>(null);
  const pitchRef = useRef<View>(null);
  const positions = getPhasePositions(formation, phase, phases, tactics, keeperAtTop, ageGroup);
  const displayedDetail = detail
    ? positions.find((item) => item.slot.id === detail.slot.id) ?? detail
    : null;
  const attackLabel = ATTACK_SHAPES.find((item) => item.id === phases.attackShape)?.label ?? 'Balanced';
  const transitionLabel = TRANSITION_STYLES.find((item) => item.id === phases.transition)?.label ?? 'Keep shape';
  const defenseLabel = DEFENSE_STYLES.find((item) => item.id === phases.defense)?.label ?? 'Mid block';
  const phaseStyle = phase === 'attack' ? attackLabel : defenseLabel;
  const tacticalSummary = [
    `${attackLabel} · ${transitionLabel}`,
    defenseLabel,
    formationDisplayName(formation.id),
  ].filter(Boolean).join(' · ');
  const summaryText = compact
    ? `${phase === 'attack' ? 'Attacking shape' : 'Defensive shape'} · ${tacticalSummary}`
    : `${phase === 'attack' ? `With the ball · ${phaseStyle} · ${transitionLabel}` : `Without the ball · ${phaseStyle}`} · ${formationDisplayName(formation.id)}. Tap a player marker for their positioning guide.`;
  const name = (item: PhasePosition) => {
    const player = players.find((player) => player.id === assignments[item.slot.id]);
    return player
      ? player.nickname || player.firstName || 'Player'
      : item.slot.displayName || positionLabel(item.slot.code);
  };
  const pitchField = (
    <View
      style={[
        styles.pitch,
        landscape && styles.pitchLandscape,
        pitchSize ? { width: pitchSize.width, height: pitchSize.height, alignSelf: 'center' } : null,
      ]}
      ref={pitchRef}
      onLayout={() => {
        pitchRef.current?.measureInWindow((_x, top) => onPitchLayout?.(top));
      }}
      testID={`phase-pitch-${phase}`}
    >
      <PitchMarkings
        color={colors.pitchLine}
        backgroundColor={colors.pitch}
        landscape={landscape}
        testID={`phase-pitch-${phase}-markings`}
      />
      <Text style={[
        styles.direction,
        landscape && styles.landscapeDirection,
        {
          color: colors.pitchText,
          top: landscape ? '50%' : keeperAtTop ? undefined : 8,
          bottom: landscape ? undefined : keeperAtTop ? 8 : undefined,
          left: landscape && !keeperAtTop ? 8 : undefined,
          right: landscape && keeperAtTop ? 8 : undefined,
        },
      ]}>
        {landscape
          ? keeperAtTop ? 'ATTACKING GOAL →' : '← ATTACKING GOAL'
          : `${keeperAtTop ? '↓' : '↑'} ATTACKING GOAL`}
      </Text>
      {positions.map((item) => {
        const player = players.find((player) => player.id === assignments[item.slot.id]);
        const label = player ? lineupPlayerName(player, lineupDisplay) : item.slot.displayName || positionLabel(item.slot.code);
        const point = toPitchScreenPoint(item, keeperAtTop);
        const screenPoint = landscape
          ? { left: point.top, top: point.left }
          : point;
        const markerSize = pitchSize
          ? Math.max(18, Math.min(34, pitchSize.width * 0.1))
          : 34;
        const markerInsetPercent = pitchSize
          ? ((markerSize / 2 + 1) / pitchSize.width) * 100
          : 0;
        const markerLeft = Math.max(
          markerInsetPercent,
          Math.min(100 - markerInsetPercent, screenPoint.left),
        );
        return <Pressable key={item.slot.id} accessibilityRole="button" accessibilityLabel={`${name(item)}, ${item.slot.code}, ${phase === 'attack' ? 'attacking' : 'defending'} positioning`}
          onPress={() => setDetail(item)} testID={`phase-player-${item.slot.id}`}
          style={[styles.player, { left: `${markerLeft}%`, top: `${screenPoint.top}%` }]}>
          <PlayerMarker shape={lineupDisplay.markerShape} color={item.slot.code === 'GK' ? displayKit.keeper : displayKit.outfield}
            number={lineupDisplay.number ? player?.jerseyNumber : ''} size={markerSize} />
          {!!label && <Text numberOfLines={1} style={[styles.name, { color: colors.pitchText }]}>{label}</Text>}
          {(lineupDisplay.position || !player) && <Text style={[styles.role, { color: colors.pitchText }]}>{item.slot.displayName || item.slot.code}</Text>}
        </Pressable>;
      })}
      {pitchActions ? <View style={styles.pitchActions}>{pitchActions}</View> : null}
    </View>
  );
  return <View style={{ width: '100%' }}>
    {phaseTogglePlacement === 'top' ? (
      <PhaseToggle phase={phase} onPhaseChange={onPhaseChange} compact={compact} />
    ) : null}
    {showSummary ? phaseTogglePlacement === 'right' && pitchSize ? (
      <View
        style={[styles.pitchSummaryRow, { width: pitchSize.width + 56 }]}
        testID="phase-board-summary-row"
      >
        <Text
          numberOfLines={compact ? 2 : undefined}
          style={[
            compact ? styles.compactSummary : styles.copy,
            styles.pitchSummaryText,
            { width: pitchSize.width, color: colors.mutedForeground },
          ]}
          testID="phase-board-summary"
        >
          {summaryText}
        </Text>
        <View style={styles.phaseRailSummarySpacer} />
      </View>
    ) : (
      <Text
        numberOfLines={compact ? 2 : undefined}
        style={[
          compact ? styles.compactSummary : styles.copy,
          styles.centeredSummary,
          { color: colors.mutedForeground },
        ]}
        testID="phase-board-summary"
      >
        {summaryText}
      </Text>
    ) : null}
    {phaseTogglePlacement === 'right' ? (
      <View style={styles.pitchToggleRow} testID="lineup-pitch-phase-row">
        {pitchField}
        <PhaseToggle
          phase={phase}
          onPhaseChange={onPhaseChange}
          orientation="vertical"
          verticalHeight={pitchSize?.height ?? 360}
        />
      </View>
    ) : pitchField}
    {displayedDetail && <Modal visible animationType="slide" onRequestClose={() => setDetail(null)}>
      <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 24 : insets.top }}>
        <View style={styles.modalHeader}>
          <Text style={[styles.heading, { flex: 1, color: colors.foreground }]}>{titleCaseHeader('Player positioning')}</Text>
          {!compact ? <HelpTooltip
            title="Tactical positioning guides"
            message="These are reference zones—not live tracking or fixed instructions for every match. Shift with the ball and teammates. Attacking shape and transition change the attacking guide; the defensive block changes the defending guide. High press also affects suitability analysis. Save or update a named lineup to keep its phase plan."
            testID="phase-board-help"
          /> : null}
          <Pressable onPress={() => setDetail(null)} accessibilityRole="button" accessibilityLabel="Close positioning guide" testID="phase-detail-close" style={{ padding: 12 }}>
            <Feather name="x" size={24} color={colors.foreground} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 22, paddingBottom: insets.bottom + 40 }} testID="phase-player-guide">
          <View
            accessibilityRole="tablist"
            style={[styles.detailPhaseToggle, { backgroundColor: colors.secondary, borderColor: colors.border }]}
          >
            {([
              { id: 'attack' as const, label: 'Offense' },
              { id: 'defense' as const, label: 'Defense' },
            ]).map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                accessibilityLabel={`Show ${item.label.toLowerCase()} instructions`}
                accessibilityState={{ selected: phase === item.id }}
                aria-pressed={phase === item.id}
                onPress={() => onPhaseChange(item.id)}
                style={[
                  styles.detailPhaseButton,
                  { backgroundColor: phase === item.id ? colors.primary : 'transparent' },
                ]}
                testID={`player-guide-phase-${item.id}`}
              >
                <Text style={[
                  styles.optionText,
                  { color: phase === item.id ? colors.primaryForeground : colors.foreground },
                ]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>
          <PlayerMarker shape={lineupDisplay.markerShape} color={displayedDetail.slot.code === 'GK' ? displayKit.keeper : displayKit.outfield}
            number={players.find((player) => player.id === assignments[displayedDetail.slot.id])?.jerseyNumber || displayedDetail.slot.code} size={72} />
          <Text style={[styles.heading, { color: colors.foreground, marginTop: 14 }]}>{name(displayedDetail)}</Text>
          <Text style={[styles.copy, { color: colors.primary }]}>{displayedDetail.slot.displayName || displayedDetail.slot.code} · {positionLabel(displayedDetail.slot.code)}</Text>
          <Text style={[styles.copy, { color: colors.mutedForeground }]}>{ageGroup ? `${ageGroup} · ` : ''}{formationDisplayName(formation.id)} · {phase === 'attack' ? `With the ball · ${attackLabel} · ${transitionLabel}` : `Without the ball · ${defenseLabel}`}</Text>
          <Text style={[styles.instructions, { color: colors.foreground }]}>{displayedDetail.instruction}</Text>
          <Text style={[styles.copy, { color: colors.mutedForeground }]}>A coaching reference for sharing with players. Adapt to the ball, opposition and coach’s instructions.</Text>
        </ScrollView>
      </View>
    </Modal>}
  </View>;
}
const styles = StyleSheet.create({
  options: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, borderWidth: 1, marginTop: 8 },
  compactOptions: { marginTop: 0, padding: 3 },
  option: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  compactOption: { minHeight: 32, paddingVertical: 3 },
  phaseSlider: { width: 48, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginTop: 6, position: 'relative' },
  phaseSliderZone: { position: 'absolute', left: 0, right: 0, backgroundColor: 'transparent' },
  phaseSliderOffenseZone: { top: 0, height: '50%' },
  phaseSliderDefenseZone: { bottom: 0, height: '50%' },
  phaseSliderTrack: { position: 'absolute', top: '35%', bottom: '35%', width: 19, borderRadius: 10 },
  phaseSliderBall: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 38,
    height: 38,
    marginLeft: -19,
    marginTop: -19,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pitchToggleRow: { width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  optionText: { fontSize: TEXT_ROLE_SIZE.choiceLabel, fontWeight: TEXT_WEIGHT.bold },
  compactOptionText: { fontSize: TEXT_ROLE_SIZE.choiceLabel },
  copy: { fontSize: TEXT_SIZE.small, lineHeight: 18, marginVertical: 8 },
  compactSummary: { fontSize: 10, lineHeight: 14, marginVertical: 5 },
  centeredSummary: { textAlign: 'center' },
  pitchSummaryRow: { alignSelf: 'center', flexDirection: 'row' },
  pitchSummaryText: { textAlign: 'center' },
  phaseRailSummarySpacer: { width: 56 },
  pitch: { width: '100%', aspectRatio: PITCH_ASPECT_RATIO, borderRadius: 18, position: 'relative', overflow: 'hidden', marginTop: 6 },
  pitchLandscape: { aspectRatio: 1 / PITCH_ASPECT_RATIO },
  pitchActions: { position: 'absolute', top: 6, left: 7, right: 7, zIndex: 10, elevation: 4, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  player: { position: 'absolute', width: 68, marginLeft: -34, marginTop: -27, alignItems: 'center', minHeight: 54 },
  name: { fontSize: 10, fontWeight: '800', lineHeight: 13, maxWidth: 52 },
  role: { fontSize: 9, fontWeight: '600', lineHeight: 12 },
  direction: { position: 'absolute', alignSelf: 'center', fontSize: 8, fontWeight: '800', opacity: 0.7 },
  landscapeDirection: { transform: [{ translateY: -5 }], alignSelf: undefined },
  modalHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  detailPhaseToggle: { flexDirection: 'row', gap: 4, padding: 4, borderRadius: 12, borderWidth: 1, marginBottom: 16 },
  detailPhaseButton: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 9 },
  heading: { fontSize: TEXT_SIZE.page - 4, fontWeight: TEXT_WEIGHT.heavy },
  instructions: { fontSize: TEXT_SIZE.body, lineHeight: 23, marginVertical: 18 },
});
