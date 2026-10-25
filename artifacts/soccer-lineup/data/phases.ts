import type { Formation, FormationSlot, PositionCode } from './squad';
import type { TacticalSettings } from './tactics';
import type { TacticalAgeGroup } from './weightProfiles';
import { getFormationSlotCoordinates } from './formationLayout';
export type PlayPhase = 'attack' | 'defense';
export interface PhaseSettings { attack: 'balanced' | 'wide' | 'counter'; defense: 'mid-block' | 'low-block' | 'high-press' }
export const DEFAULT_PHASES: PhaseSettings = { attack: 'balanced', defense: 'mid-block' };
export const ATTACK_STYLES = [{ id: 'balanced', label: 'Balanced' }, { id: 'wide', label: 'Use width' }, { id: 'counter', label: 'Quick counter' }] as const;
export const DEFENSE_STYLES = [{ id: 'mid-block', label: 'Mid block' }, { id: 'low-block', label: 'Low block' }, { id: 'high-press', label: 'High press' }] as const;
export function normalizePhases(value: unknown, tactics?: TacticalSettings): PhaseSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<PhaseSettings>;
  return {
    attack: ATTACK_STYLES.some((item) => item.id === record.attack) ? record.attack! : 'balanced',
    defense: tactics?.highPressing ? 'high-press' : record.defense === 'low-block' ? 'low-block' : 'mid-block',
  };
}
export interface PhasePosition { slot: FormationSlot; x: number; y: number; instruction: string }
export function getPhasePositions(
  formation: Formation,
  phase: PlayPhase,
  settings: PhaseSettings,
  tactics: TacticalSettings,
  keeperAtTop: boolean,
  ageGroup: TacticalAgeGroup | null = null,
): PhasePosition[] {
  const attackY: Record<PositionCode, number> = { GK: 88, CB: 70, LB: 53, RB: 53, LWB: 44, RWB: 44, CDM: 59, CM: 45, CAM: 30, LM: 40, RM: 40, LW: 15, RW: 15, ST: 12, CF: 25 };
  const midY: Record<PositionCode, number> = { GK: 92, CB: 75, LB: 75, RB: 75, LWB: 75, RWB: 75, CDM: 60, CM: 55, CAM: 39, LM: 55, RM: 55, LW: 37, RW: 37, ST: 23, CF: 33 };
  const lowY: Record<PositionCode, number> = { GK: 92, CB: 77, LB: 77, RB: 77, LWB: 77, RWB: 77, CDM: 65, CM: 54, CAM: 42, LM: 54, RM: 54, LW: 41, RW: 41, ST: 27, CF: 38 };
  const pressY: Record<PositionCode, number> = { GK: 88, CB: 68, LB: 57, RB: 57, LWB: 49, RWB: 49, CDM: 52, CM: 40, CAM: 27, LM: 40, RM: 40, LW: 17, RW: 17, ST: 12, CF: 24 };
  const yValues = phase === 'attack' ? attackY : settings.defense === 'low-block' ? lowY : settings.defense === 'high-press' ? pressY : midY;
  const basePositions = getFormationSlotCoordinates(formation);
  const coordinatesBySlot = new Map(basePositions.map(({ slot, x, y }) => [slot.id, { x, y }]));
  return formation.rows.flatMap((row) => row.slots.map((slot, index) => {
    const code = slot.code;
    const base = coordinatesBySlot.get(slot.id) ?? { x: (index + 1) * 100 / (row.slots.length + 1), y: attackY[code] };
    let x = base.x;
    let y = base.y;
    if (formation.custom && phase === 'defense') {
      y += yValues[code] - attackY[code];
    } else if (phase === 'defense') {
      y = yValues[code];
    }
    const left = ['LB', 'LWB', 'LM', 'LW'].includes(code);
    const right = ['RB', 'RWB', 'RM', 'RW'].includes(code);
    const inverted = phase === 'attack' && tactics.invertedFullbacks && ['LB', 'RB', 'LWB', 'RWB'].includes(code);
    const block = phase === 'defense' && settings.defense !== 'high-press';
    if (!formation.custom && block && formation.id.startsWith('4-3-3')) {
      if (['LW', 'RW'].includes(code)) y = yValues.CM;
      if (code === 'CM') {
        const cms = row.slots.filter((item) => item.code === 'CM');
        x = cms.length === 3 ? [31, 50, 69][cms.indexOf(slot)] : cms.indexOf(slot) === 0 ? 40 : 60;
      }
    }
    if (!formation.custom && block && formation.id.startsWith('4-2-3-1')) {
      if (['LW', 'RW'].includes(code) ||
        (formation.id === '4-2-3-1-narrow' && ['lcam', 'rcam'].includes(slot.id))) {
        y = yValues.CDM;
      }
      if (code === 'CDM') x = slot.id === 'ldm' ? 40 : 60;
    }
    if (!formation.custom && phase === 'defense' && (formation.id === '3-5-2' || (formation.id === '3-4-3' && block))) {
      if (code === 'CB') x = [30, 50, 70][index];
      if (formation.id === '3-4-3' && ['LM', 'RM'].includes(code)) y = yValues.CB;
    }
    if (!formation.custom && phase === 'defense' && formation.id === '3-4-3' && settings.defense === 'low-block' &&
      ['LW', 'RW'].includes(code)) {
      y = yValues.LM;
    }
    if (inverted) { x = left ? 32 : 68; y = formation.custom ? Math.max(10, Math.min(90, y + 10)) : 56; }
    if (phase === 'defense') {
      x = 50 + (x - 50) * (settings.defense === 'low-block' ? 0.82 : 0.94);
    } else if (settings.attack === 'wide' && (left || right) && !inverted) {
      x = left ? 8 : 92;
      if (['LB', 'RB', 'LWB', 'RWB'].includes(code)) y = Math.max(12, y - 5);
    } else if (phase === 'attack' && settings.attack === 'wide' && formation.id === '4-2-3-1-narrow' &&
      ['lcam', 'rcam'].includes(slot.id)) {
      x = slot.id === 'lcam' ? 24 : 76;
    } else if (phase === 'attack' && settings.attack === 'counter') {
      if (['LW', 'RW', 'ST', 'CF'].includes(code)) y = Math.max(10, y - 6);
      if (['CM', 'CAM'].includes(code)) y += 5;
      if (['LB', 'RB', 'LWB', 'RWB'].includes(code) && !inverted) y += 8;
    }
    // An inverted fullback shares the pivot line; spread a double pivot around them.
    if (!formation.custom && phase === 'attack' && tactics.invertedFullbacks && code === 'CDM' && row.slots.filter((item) => item.code === 'CDM').length === 2) {
      x = index === 0 ? 43 : 57; y = 65;
    }
    const instruction = ageAwareInstruction(
      positionInstruction(code, phase, settings, inverted, formation.id),
      code,
      phase,
      settings,
      inverted,
      formation.id,
      ageGroup,
    );
    return { slot, x, y: keeperAtTop ? 100 - y : y, instruction };
  }));
}

function positionInstruction(
  code: PositionCode,
  phase: PlayPhase,
  settings: PhaseSettings,
  inverted: boolean,
  formationId: string,
): string {
  if (phase === 'attack') {
    const instructions: Record<PositionCode, string> = {
      GK: 'Offer a safe passing option behind the center backs. Scan before distributing and stay ready to cover a turnover.',
      CB: 'Spread to support the build-up. Keep cover behind the midfield and move the ball forward when a passing lane opens.',
      LB: 'Support the left flank and overlap only when a teammate covers your space.',
      RB: 'Support the right flank and overlap only when a teammate covers your space.',
      LWB: 'Provide width on the left, receive facing forward, and recover quickly if possession is lost.',
      RWB: 'Provide width on the right, receive facing forward, and recover quickly if possession is lost.',
      CDM: 'Stay behind the ball as a central passing option. Screen against counters and switch play when space opens.',
      CM: 'Offer passing angles between the pivot and forwards. Stagger with other midfielders rather than standing on the same line.',
      CAM: 'Find space between the opposition midfield and defense. Receive on the half-turn and connect with the striker.',
      LM: 'Offer a left-sided passing lane. Combine with the outside defender and arrive in support of the forwards.',
      RM: 'Offer a right-sided passing lane. Combine with the outside defender and arrive in support of the forwards.',
      LW: 'Stretch the left side, then attack the gap behind the defense when the passer can look forward.',
      RW: 'Stretch the right side, then attack the gap behind the defense when the passer can look forward.',
      ST: 'Occupy the last defender, vary runs into depth, and give teammates a central target in the box.',
      CF: 'Drop between the lines to link play, then support the striker rather than occupying the same space.',
    };
    if (formationId === '3-4-3' && ['LM', 'RM'].includes(code)) {
      return 'Hold the flank to stretch the defense. Combine with a nearby midfielder or forward, and time your runs so a teammate can cover your lane.' +
        (settings.attack === 'wide' ? ' Team focus: stretch the pitch and keep clear passing lanes.' : settings.attack === 'counter' ? ' Team focus: look forward quickly after winning the ball, without sending everyone ahead of it.' : ' Team focus: maintain a balanced shape with cover behind the attack.');
    }
    return (inverted ? 'Move inside alongside midfield. Offer short passing angles and protect the central channel when possession is lost.' : instructions[code]) +
      (settings.attack === 'wide' ? ' Team focus: stretch the pitch and keep clear passing lanes.' : settings.attack === 'counter' ? ' Team focus: look forward quickly after winning the ball, without sending everyone ahead of it.' : ' Team focus: maintain a balanced shape with cover behind the attack.');
  }
  if (formationId === '3-4-3' && ['LM', 'RM'].includes(code)) {
    return settings.defense === 'high-press'
      ? 'Stay high enough to close the opposing wide defender when a pass travels there. The nearest central midfielder covers inside; recover into your midfield line if the press is beaten.'
      : 'Drop alongside the outside center back to help form a five-player back line. Track the wide runner and shift inward when the ball is on the opposite side.';
  }
  if (settings.defense === 'high-press' && ['LWB', 'RWB'].includes(code)) {
    return 'Press the opposing wide player when the ball enters your lane, with a teammate covering inside. Recover toward the back line if the press is beaten.';
  }
  const instructions: Record<PositionCode, string> = {
    GK: 'Stay connected to the defensive line. Communicate cover and judge whether to claim, hold position, or sweep behind the defenders.',
    CB: 'Stay goal-side of danger, protect central space, and coordinate cover before stepping toward the ball.',
    LB: 'Protect the left channel. Close down with cover and tuck in when the ball is on the opposite side.',
    RB: 'Protect the right channel. Close down with cover and tuck in when the ball is on the opposite side.',
    LWB: 'Recover into the back line on the left. Track wide runners and keep contact with the nearest center back.',
    RWB: 'Recover into the back line on the right. Track wide runners and keep contact with the nearest center back.',
    CDM: 'Screen passes into the forwards, track central runners, and stay connected to the center backs.',
    CM: 'Protect the central passing lanes, shift with the ball, and cover a teammate who steps out.',
    CAM: 'Screen the opposition pivot and help the forwards press without leaving central midfield open.',
    LM: 'Recover into the left midfield lane and help protect the fullback. Stay compact with the central midfielders.',
    RM: 'Recover into the right midfield lane and help protect the fullback. Stay compact with the central midfielders.',
    LW: 'Recover toward the left midfield channel. Close the outside passing lane and help the striker direct play.',
    RW: 'Recover toward the right midfield channel. Close the outside passing lane and help the striker direct play.',
    ST: 'Lead the first defensive action. Curve the approach to screen a passing lane and stay connected to midfield.',
    CF: 'Screen the pivot and support the striker’s pressure. Do not let an easy central pass split the front line.',
  };
  return instructions[code] + (settings.defense === 'high-press' ? ' Team focus: press together on a bad touch, backward pass, or isolated receiver; recover if the press is beaten.' : settings.defense === 'low-block' ? ' Team focus: protect the box, keep short distances, and avoid chasing the ball out of the block.' : ' Team focus: hold a compact mid block and engage when the opponent enters your zone.');
}

const AGE_FOCUS: Record<TacticalAgeGroup, string> = {
  '8U': '8U focus: keep the job simple—help a teammate and find open space.',
  '10U': '10U focus: practice the main role action, then move to offer the next pass.',
  '12U': '12U focus: scan before receiving and support the nearest teammate.',
  '14U': '14U focus: coordinate with your unit and react when possession changes.',
  '16U': '16U focus: manage line spacing, support angles, and transitions.',
  '18U': '18U focus: coordinate this role with the selected phase and team structure.',
  '20U': '20U focus: adapt timing to the match while keeping the team shape connected.',
};

function simpleRoleCue(code: PositionCode, phase: PlayPhase, inverted: boolean, formationId: string, settings: PhaseSettings): string {
  if (phase === 'attack') {
    if (inverted && ['LB', 'RB', 'LWB', 'RWB'].includes(code)) {
      return 'Move inside to offer a short pass, while a teammate covers the space behind you.';
    }
    if (formationId === '3-4-3' && ['LM', 'RM'].includes(code)) {
      return `Stay wide on the ${code === 'LM' ? 'left' : 'right'} to stretch the defense and combine with a nearby midfielder or forward.`;
    }
    const cues: Record<PositionCode, string> = {
      GK: 'Stay near your goal and offer a safe pass to start play.',
      CB: 'Stay behind the ball and offer a safe pass to help your team move forward.',
      LB: 'Stay wide on the left to offer a pass; go forward only when a teammate can cover you.',
      RB: 'Stay wide on the right to offer a pass; go forward only when a teammate can cover you.',
      LWB: 'Use the left side as a passing option and be ready to run back when the ball is lost.',
      RWB: 'Use the right side as a passing option and be ready to run back when the ball is lost.',
      CDM: 'Offer a pass in the middle and stay ready to help defend.',
      CM: 'Move into open space to give a teammate a passing option.',
      CAM: 'Find open space near the forwards and help connect the next pass.',
      LM: 'Stay wide on the left and give teammates a passing option.',
      RM: 'Stay wide on the right and give teammates a passing option.',
      LW: 'Use the left-side space, then move toward goal when a teammate can pass.',
      RW: 'Use the right-side space, then move toward goal when a teammate can pass.',
      ST: 'Stay near the middle and move into space when a teammate can pass forward.',
      CF: 'Come toward the ball to help connect a pass, then move forward again.',
    };
    return cues[code];
  }
  if (formationId === '3-4-3' && ['LM', 'RM'].includes(code)) {
    return settings.defense === 'high-press'
      ? `When the ball goes to your ${code === 'LM' ? 'left' : 'right'}, close down the opposing wide defender; recover to midfield if they get past you.`
      : `Drop beside the outside center back on your ${code === 'LM' ? 'left' : 'right'} and track wide runners.`;
  }
  if (settings.defense === 'high-press' && ['LWB', 'RWB'].includes(code)) {
    return 'Press the wide player when the ball enters your side, then recover with your teammates if the press is beaten.';
  }
  const cues: Record<PositionCode, string> = {
    GK: 'Stay between the ball and your goal; keep watching the ball and your teammates.',
    CB: 'Protect the middle and stay between the ball and your goal.',
    LB: 'Protect the left side and stay close enough to help a teammate.',
    RB: 'Protect the right side and stay close enough to help a teammate.',
    LWB: 'Recover on the left and stay near the center backs.',
    RWB: 'Recover on the right and stay near the center backs.',
    CDM: 'Protect the space in front of the defenders and watch the middle.',
    CM: 'Stay connected to your midfield teammates and help protect the middle.',
    CAM: 'Help the forwards pressure the ball and protect the middle.',
    LM: 'Recover on the left and help protect your team’s wide space.',
    RM: 'Recover on the right and help protect your team’s wide space.',
    LW: 'Recover on the left and help your team protect the middle.',
    RW: 'Recover on the right and help your team protect the middle.',
    ST: 'Help pressure the ball when it is near; otherwise stay connected to the team.',
    CF: 'Help pressure the ball when it is near; otherwise stay connected to the team.',
  };
  return cues[code];
}

function simpleTeamFocus(phase: PlayPhase, settings: PhaseSettings): string {
  if (phase === 'attack') {
    const cues: Record<PhaseSettings['attack'], string> = {
      balanced: 'Team focus: spread out and keep a teammate available for a pass.',
      wide: 'Team focus: use the outside space and keep a teammate nearby to help.',
      counter: 'Team focus: when space opens, move forward together and leave support behind.',
    };
    return cues[settings.attack];
  }
  const cues: Record<PhaseSettings['defense'], string> = {
    'mid-block': 'Team focus: stay connected and protect the middle.',
    'low-block': 'Team focus: stay close together near goal and protect the space in front.',
    'high-press': 'Team focus: close down together near the ball and recover together if it gets past you.',
  };
  return cues[settings.defense];
}

function ageAwareInstruction(
  instruction: string,
  code: PositionCode,
  phase: PlayPhase,
  settings: PhaseSettings,
  inverted: boolean,
  formationId: string,
  ageGroup: TacticalAgeGroup | null,
): string {
  if (!ageGroup) return instruction;
  if (ageGroup === '8U') {
    return `${simpleRoleCue(code, phase, inverted, formationId, settings)} ${simpleTeamFocus(phase, settings)} ${AGE_FOCUS[ageGroup]}`;
  }
  if (ageGroup === '10U') {
    const nextAction = phase === 'attack'
      ? 'Before the ball arrives, look for a teammate or open space.'
      : 'Stay close enough to help the teammate nearest you.';
    return `${simpleRoleCue(code, phase, inverted, formationId, settings)} ${nextAction} ${simpleTeamFocus(phase, settings)} ${AGE_FOCUS[ageGroup]}`;
  }
  return `${instruction} ${AGE_FOCUS[ageGroup]}`;
}
