import type { Formation, FormationSlot, PositionCode } from './squad';
import type { TacticalSettings } from './tactics';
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
export function getPhasePositions(formation: Formation, phase: PlayPhase, settings: PhaseSettings, tactics: TacticalSettings, keeperAtTop: boolean): PhasePosition[] {
  const attackY: Record<PositionCode, number> = { GK: 88, CB: 70, LB: 53, RB: 53, LWB: 44, RWB: 44, CDM: 59, CM: 45, CAM: 30, LM: 40, RM: 40, LW: 15, RW: 15, ST: 12, CF: 25 };
  const midY: Record<PositionCode, number> = { GK: 92, CB: 75, LB: 75, RB: 75, LWB: 75, RWB: 75, CDM: 60, CM: 55, CAM: 39, LM: 55, RM: 55, LW: 37, RW: 37, ST: 23, CF: 33 };
  const lowY: Record<PositionCode, number> = { GK: 92, CB: 77, LB: 77, RB: 77, LWB: 77, RWB: 77, CDM: 65, CM: 54, CAM: 42, LM: 54, RM: 54, LW: 41, RW: 41, ST: 27, CF: 38 };
  const pressY: Record<PositionCode, number> = { GK: 88, CB: 68, LB: 57, RB: 57, LWB: 49, RWB: 49, CDM: 52, CM: 40, CAM: 27, LM: 40, RM: 40, LW: 17, RW: 17, ST: 12, CF: 24 };
  const yValues = phase === 'attack' ? attackY : settings.defense === 'low-block' ? lowY : settings.defense === 'high-press' ? pressY : midY;
  return formation.rows.flatMap((row) => row.slots.map((slot, index) => {
    const code = slot.code;
    let x = (index + 1) * 100 / (row.slots.length + 1);
    let y = yValues[code];
    const left = ['LB', 'LWB', 'LM', 'LW'].includes(code);
    const right = ['RB', 'RWB', 'RM', 'RW'].includes(code);
    const inverted = phase === 'attack' && tactics.invertedFullbacks && ['LB', 'RB', 'LWB', 'RWB'].includes(code);
    if (left || right) x = left ? 13 : 87;
    const block = phase === 'defense' && settings.defense !== 'high-press';
    if (block && formation.id.startsWith('4-3-3')) {
      if (['LW', 'RW'].includes(code)) y = yValues.CM;
      if (code === 'CM') {
        const cms = row.slots.filter((item) => item.code === 'CM');
        x = cms.length === 3 ? [31, 50, 69][cms.indexOf(slot)] : cms.indexOf(slot) === 0 ? 37 : 63;
      }
    }
    if (block && formation.id === '4-2-3-1') {
      if (['LW', 'RW'].includes(code)) y = yValues.CDM;
      if (code === 'CDM') x = index === 0 ? 37 : 63;
    }
    if (phase === 'defense' && (formation.id === '3-5-2' || (formation.id === '3-4-3' && block))) {
      if (code === 'CB') x = [30, 50, 70][index];
      if (formation.id === '3-4-3' && ['LM', 'RM'].includes(code)) y = yValues.CB;
    }
    if (phase === 'attack' && formation.id === '5-4-1' && ['LM', 'RM'].includes(code)) { x = code === 'LM' ? 26 : 74; y = 35; }
    if (phase === 'attack' && formation.id === '5-3-2' && ['LWB', 'RWB'].includes(code)) y = 36;
    if (inverted) { x = left ? 32 : 68; y = 56; }
    if (phase === 'defense') {
      x = 50 + (x - 50) * (settings.defense === 'low-block' ? 0.82 : 0.94);
    } else if (settings.attack === 'wide' && (left || right) && !inverted) {
      x = left ? 10 : 90;
    } else if (settings.attack === 'counter') {
      if (['LW', 'RW', 'ST', 'CF'].includes(code)) y = Math.max(10, y - 4);
      if (['CM', 'CAM'].includes(code)) y += 4;
      if (['LB', 'RB', 'LWB', 'RWB'].includes(code) && !inverted) y += 6;
    }
    // An inverted fullback shares the pivot line; spread a double pivot around them.
    if (phase === 'attack' && tactics.invertedFullbacks && code === 'CDM' && row.slots.filter((item) => item.code === 'CDM').length === 2) {
      x = index === 0 ? 43 : 57; y = 65;
    }
    let instruction = positionInstruction(code, phase, settings, inverted);
    if (formation.id === '3-4-3' && ['LM', 'RM'].includes(code) && phase === 'defense') {
      instruction = 'Recover along your flank beside the nearest center back. In a mid or low block, help form a five-player back line; in a high press, engage the wide receiver with cover behind you. Shift inward when the ball is on the opposite side.';
    }
    return { slot, x: keeperAtTop ? 100 - x : x, y: keeperAtTop ? 100 - y : y, instruction };
  }));
}
function positionInstruction(code: PositionCode, phase: PlayPhase, settings: PhaseSettings, inverted: boolean): string {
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
      LM: 'Offer a left-sided passing lane. Combine with the fullback and arrive in support of the forwards.',
      RM: 'Offer a right-sided passing lane. Combine with the fullback and arrive in support of the forwards.',
      LW: 'Stretch the left side, then attack the gap behind the defense when the passer can look forward.',
      RW: 'Stretch the right side, then attack the gap behind the defense when the passer can look forward.',
      ST: 'Occupy the last defender, vary runs into depth, and give teammates a central target in the box.',
      CF: 'Drop between the lines to link play, then support the striker rather than occupying the same space.',
    };
    return (inverted ? 'Move inside alongside midfield. Offer short passing angles and protect the central channel when possession is lost.' : instructions[code]) +
      (settings.attack === 'wide' ? ' Team focus: stretch the pitch and keep clear passing lanes.' : settings.attack === 'counter' ? ' Team focus: look forward quickly after winning the ball, without sending everyone ahead of it.' : ' Team focus: maintain a balanced shape with cover behind the attack.');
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
