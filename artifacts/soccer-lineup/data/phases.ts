import type { Formation, FormationSlot, PositionCode } from './squad';
import type { TacticalSettings } from './tactics';
import type { TacticalAgeGroup } from './weightProfiles';
import { getFormationSlotCoordinates, type FormationCoordinate } from './formationLayout';
export type PlayPhase = 'attack' | 'defense';
export interface PhaseSettings {
  attackShape: 'narrow' | 'balanced' | 'wide';
  transition: 'hold-shape' | 'quick-counter';
  defense: 'mid-block' | 'low-block' | 'high-press';
}
export const DEFAULT_PHASES: PhaseSettings = { attackShape: 'balanced', transition: 'hold-shape', defense: 'mid-block' };
export const ATTACK_SHAPES = [
  { id: 'narrow', label: 'Narrow' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'wide', label: 'Wide' },
] as const;
export const TRANSITION_STYLES = [
  { id: 'hold-shape', label: 'Keep shape' },
  { id: 'quick-counter', label: 'Quick counter' },
] as const;
/** @deprecated Kept as an alias for callers that only need the attacking-shape choices. */
export const ATTACK_STYLES = ATTACK_SHAPES;
export const DEFENSE_STYLES = [{ id: 'mid-block', label: 'Mid block' }, { id: 'low-block', label: 'Low block' }, { id: 'high-press', label: 'High press' }] as const;
export function normalizePhases(value: unknown, tactics?: TacticalSettings): PhaseSettings {
  const record = (value && typeof value === 'object' ? value : {}) as Partial<PhaseSettings> & { attack?: unknown };
  const legacyAttack = record.attack;
  return {
    attackShape: ATTACK_SHAPES.some((item) => item.id === record.attackShape)
      ? record.attackShape!
      : legacyAttack === 'wide' ? 'wide' : 'balanced',
    transition: TRANSITION_STYLES.some((item) => item.id === record.transition)
      ? record.transition!
      : legacyAttack === 'counter' ? 'quick-counter' : 'hold-shape',
    defense: tactics?.highPressing ? 'high-press' : record.defense === 'low-block' ? 'low-block' : 'mid-block',
  };
}
export interface PhasePosition {
  slot: FormationSlot;
  longitudinal: number;
  lateral: number;
  instruction: string;
}

const ATTACK_PROGRESS: Record<PositionCode, number> = {
  GK: 12, CB: 30, LB: 47, RB: 47, LWB: 56, RWB: 56,
  CDM: 41, CM: 55, CAM: 70, LM: 60, RM: 60,
  LW: 85, RW: 85, ST: 88, CF: 75,
};
const MID_BLOCK_PROGRESS: Record<PositionCode, number> = {
  GK: 8, CB: 33, LB: 33, RB: 33, LWB: 33, RWB: 33,
  CDM: 39, CM: 42, CAM: 46, LM: 44, RM: 44,
  LW: 46, RW: 46, ST: 55, CF: 51,
};
const LOW_BLOCK_PROGRESS: Record<PositionCode, number> = {
  GK: 7, CB: 18, LB: 18, RB: 18, LWB: 18, RWB: 18,
  CDM: 25, CM: 27, CAM: 31, LM: 25, RM: 25,
  LW: 27, RW: 27, ST: 40, CF: 35,
};
const HIGH_PRESS_PROGRESS: Record<PositionCode, number> = {
  GK: 12, CB: 48, LB: 48, RB: 48, LWB: 51, RWB: 51,
  CDM: 61, CM: 64, CAM: 68, LM: 62, RM: 62,
  LW: 82, RW: 82, ST: 84, CF: 78,
};

/** Per-slot defensive grid for the three 4-3-3 variations, keyed by slot ID.
 * Each block has one point for every role, so players keep their lane and
 * never take a second position table from their position name. */
const DEFENSE_433_GRID: Record<string, Record<PhaseSettings['defense'], Record<string, readonly [number, number]>>> = {
  '4-3-3': {
    'mid-block': {
      gk: [8, 30], lb: [33, 5], lcb: [33, 20], rcb: [33, 40], rb: [33, 55],
      lcm: [44, 20], cm: [44, 30], rcm: [44, 40],
      lw: [48, 8], st: [55, 30], rw: [48, 52],
    },
    'low-block': {
      gk: [7, 30], lb: [18, 10], lcb: [18, 21], rcb: [18, 39], rb: [18, 50],
      lcm: [29, 20], cm: [29, 30], rcm: [29, 40],
      lw: [32, 11], st: [40, 30], rw: [32, 49],
    },
    'high-press': {
      gk: [12, 30], lb: [48, 6], lcb: [48, 20], rcb: [48, 40], rb: [48, 54],
      lcm: [64, 20], cm: [64, 30], rcm: [64, 40],
      lw: [78, 8], st: [84, 30], rw: [78, 52],
    },
  },
  '4-3-3-attack': {
    'mid-block': {
      gk: [8, 30], lb: [33, 5], lcb: [33, 20], rcb: [33, 40], rb: [33, 55],
      lcm: [44, 20], cam: [46, 30], rcm: [44, 40],
      lw: [44, 8], st: [57, 30], rw: [44, 52],
    },
    'low-block': {
      gk: [7, 30], lb: [18, 10], lcb: [18, 21], rcb: [18, 39], rb: [18, 50],
      lcm: [29, 20], cam: [35, 30], rcm: [29, 40],
      lw: [29, 11], st: [46, 30], rw: [29, 49],
    },
    'high-press': {
      gk: [12, 30], lb: [48, 6], lcb: [48, 20], rcb: [48, 40], rb: [48, 54],
      lcm: [62, 20], cam: [72, 30], rcm: [62, 40],
      lw: [78, 8], st: [86, 30], rw: [78, 52],
    },
  },
  '4-3-3-holding': {
    'mid-block': {
      gk: [8, 30], lb: [33, 5], lcb: [33, 20], rcb: [33, 40], rb: [33, 55],
      lcm: [44, 20], cdm: [39, 30], rcm: [44, 40],
      lw: [48, 8], st: [55, 30], rw: [48, 52],
    },
    'low-block': {
      gk: [7, 30], lb: [18, 10], lcb: [18, 21], rcb: [18, 39], rb: [18, 50],
      lcm: [29, 20], cdm: [25, 30], rcm: [29, 40],
      lw: [32, 11], st: [40, 30], rw: [32, 49],
    },
    'high-press': {
      gk: [12, 30], lb: [48, 6], lcb: [48, 20], rcb: [48, 40], rb: [48, 54],
      lcm: [64, 20], cdm: [58, 30], rcm: [64, 40],
      lw: [78, 8], st: [84, 30], rw: [78, 52],
    },
  },
};

/** Built-in attacking lines move with the chosen defensive block. A high press
 * keeps the back line higher in possession; a low block sits deeper. */
const ATTACK_BLOCK_SHIFT: Record<PhaseSettings['defense'], {
  keeper: number; defense: number; midfield: number; attack: number;
}> = {
  'low-block': { keeper: -1, defense: -4, midfield: -3, attack: -1 },
  'mid-block': { keeper: 0, defense: 0, midfield: 0, attack: 0 },
  'high-press': { keeper: 2, defense: 16, midfield: 9, attack: 2 },
};

const clampLateral = (value: number) => Math.max(3, Math.min(57, value));
const clampLongitudinal = (value: number) => Math.max(4, Math.min(96, value));
const isWideDefender = (code: PositionCode) => ['LB', 'RB', 'LWB', 'RWB'].includes(code);
const isWingback = (code: PositionCode) => code === 'LWB' || code === 'RWB';
export function getPhasePositions(
  formation: Formation,
  phase: PlayPhase,
  settings: PhaseSettings,
  _tactics: TacticalSettings,
  _keeperAtTop: boolean,
  ageGroup: TacticalAgeGroup | null = null,
): PhasePosition[] {
  settings = normalizePhases(settings, _tactics);
  const progressByCode = phase === 'attack'
    ? ATTACK_PROGRESS
    : settings.defense === 'low-block'
      ? LOW_BLOCK_PROGRESS
      : settings.defense === 'high-press'
        ? HIGH_PRESS_PROGRESS
        : MID_BLOCK_PROGRESS;
  const basePositions = getFormationSlotCoordinates(formation);
  const coordinatesBySlot = new Map(basePositions.map(({ slot, longitudinal, lateral }) => [
    slot.id,
    { longitudinal, lateral },
  ]));
  const defenseGrid = !formation.custom && phase === 'defense'
    ? DEFENSE_433_GRID[formation.id]?.[settings.defense]
    : undefined;
  return formation.rows.flatMap((row) => row.slots.map((slot, index) => {
    const code = slot.code;
    const slotId = slot.id;
    const base: Pick<FormationCoordinate, 'longitudinal' | 'lateral'> = coordinatesBySlot.get(slot.id) ?? {
      longitudinal: ATTACK_PROGRESS[code],
      lateral: ((index + 1) / (row.slots.length + 1)) * 60,
    };
    let longitudinal = base.longitudinal;
    let lateral = base.lateral;
    const gridPoint = defenseGrid?.[slotId];
    if (gridPoint) {
      [longitudinal, lateral] = gridPoint;
    } else {
      if (formation.custom && phase === 'defense') {
        longitudinal += progressByCode[code] - ATTACK_PROGRESS[code];
      } else if (phase === 'defense') {
        longitudinal = progressByCode[code];
      }
      const left = ['LB', 'LWB', 'LM', 'LW'].includes(code);
      const right = ['RB', 'RWB', 'RM', 'RW'].includes(code);
      const block = phase === 'defense' && settings.defense !== 'high-press';
      if (!formation.custom && block && formation.id.startsWith('4-2-3-1')) {
        if (['LW', 'RW'].includes(code) ||
          (formation.id === '4-2-3-1-narrow' && ['lcam', 'rcam'].includes(slot.id))) {
          longitudinal = progressByCode.CDM;
        }
        if (code === 'LW') lateral = 12;
        if (code === 'RW') lateral = 48;
        if (code === 'CDM') lateral = slot.id === 'ldm' ? 24 : 36;
        // The narrow attacking midfielders must fan out to protect the flanks
        // once the team is defending; their attacking starting positions stay narrow.
        if (formation.id === '4-2-3-1-narrow' && slotId === 'lcam') lateral = 8;
        if (formation.id === '4-2-3-1-narrow' && slotId === 'rcam') lateral = 52;
      }
      if (!formation.custom && phase === 'defense' && (formation.id === '3-5-2' || (formation.id === '3-4-3' && block))) {
        if (code === 'CB') lateral = [18, 30, 42][index];
        if (formation.id === '3-4-3' && ['LM', 'RM'].includes(code)) {
          longitudinal = progressByCode.CB;
        }
        if (formation.id === '3-5-2' && code === 'LWB') lateral = 4;
        if (formation.id === '3-5-2' && code === 'RWB') lateral = 56;
      }
      if (!formation.custom && phase === 'defense' && formation.id === '3-4-3' && block) {
        // Shape settles into a 5-4-1: wide midfielders form the back five while
        // the front wingers recover to the midfield four in both compact blocks.
        if (code === 'LW') {
          longitudinal = progressByCode.CM;
          lateral = 8;
        }
        if (code === 'RW') {
          longitudinal = progressByCode.CM;
          lateral = 52;
        }
      }
      if (!formation.custom && formation.id === '4-4-2-diamond' && slotId === 'cam' && block) {
        // Keep the diamond tip between the central midfielders and the strikers.
        longitudinal = settings.defense === 'low-block' ? 32 : 49;
      }
      if (phase === 'defense') {
        lateral = 30 + (lateral - 30) * (settings.defense === 'low-block' ? 0.68 : 0.94);
      } else if (phase === 'attack') {
        if (!formation.custom) {
          const shift = ATTACK_BLOCK_SHIFT[settings.defense];
          if (code === 'GK') longitudinal += shift.keeper;
          else if (code === 'CB' || isWideDefender(code)) longitudinal += shift.defense;
          else if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(code)) longitudinal += shift.midfield;
          else longitudinal += shift.attack;
        }
        if (settings.attackShape === 'wide' && isWideDefender(code)) {
          // Wide defenders are already the team's natural touchline outlets.
          // Advance them to support the wider attacking lanes without placing
          // them on the exact same lateral track as the wide attacker.
          longitudinal += 5;
        } else if (settings.attackShape === 'wide' && (left || right)) {
          // Stretch toward the touchline, but never pull a wide player inward.
          lateral = left ? Math.min(lateral, 4.8) : Math.max(lateral, 55.2);
        } else if (settings.attackShape === 'wide' && formation.id === '4-2-3-1-narrow' &&
          ['lcam', 'rcam'].includes(slot.id)) {
          lateral = slot.id === 'lcam' ? 10 : 50;
        } else if (settings.attackShape === 'narrow' && isWideDefender(code)) {
          // Narrow combinations rely on the outside defenders to preserve width.
          longitudinal += 3;
        } else if (settings.attackShape === 'narrow' && (left || right)) {
          lateral = 30 + (lateral - 30) * 0.72;
        } else if (settings.attackShape === 'narrow' && formation.id === '4-2-3-1-narrow' &&
          ['lcam', 'rcam'].includes(slot.id)) {
          lateral = 30 + (lateral - 30) * 0.8;
        }
        if (settings.transition === 'quick-counter') {
          if (['LW', 'RW', 'ST', 'CF'].includes(code)) longitudinal += 6;
          else if (['CM', 'CAM', 'LM', 'RM'].includes(code)) longitudinal += 4;
          else if (isWingback(code)) longitudinal += 3;
          // Keep the holding midfielder and back line available as cover rather
          // than pulling every supporting player away from the counter.
        }
      }
    }
    longitudinal = clampLongitudinal(longitudinal);
    lateral = clampLateral(lateral);
    const instruction = ageAwareInstruction(
      positionInstruction(code, phase, settings, false, formation.id, slotId),
      code,
      phase,
      settings,
      false,
      formation.id,
      ageGroup,
      slotId,
    );
    return { slot, longitudinal, lateral, instruction };
  }));
}

function positionInstruction(
  code: PositionCode,
  phase: PlayPhase,
  settings: PhaseSettings,
  inverted: boolean,
  formationId: string,
  slotId: string,
): string {
  const narrowWideAttacker = formationId === '4-2-3-1-narrow' && ['lcam', 'rcam'].includes(slotId);
  const shapeFocus = settings.attackShape === 'wide'
    ? ' Team focus: stretch the pitch and keep clear passing lanes.'
    : settings.attackShape === 'narrow'
      ? ' Team focus: combine through central lanes and leave clear cover behind the ball.'
      : ' Team focus: maintain balanced spacing and cover behind the attack.';
  const transitionFocus = settings.transition === 'quick-counter'
    ? ' When possession is won, look forward quickly without sending everyone ahead of the ball.'
    : ' When possession is won, keep useful passing options around the ball.';
  if (phase === 'attack') {
    if (narrowWideAttacker) {
      return `Start in the ${slotId === 'lcam' ? 'left' : 'right'} inside channel, combine with the central attacking midfielder, and make a forward run when the striker creates space.` +
        shapeFocus + transitionFocus;
    }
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
        shapeFocus + transitionFocus;
    }
    return (inverted ? 'Move inside alongside midfield. Offer short passing angles and protect the central channel when possession is lost.' : instructions[code]) +
      shapeFocus + transitionFocus;
  }
  if (narrowWideAttacker) {
    return settings.defense === 'high-press'
      ? `Press the nearest wide defender from the ${slotId === 'lcam' ? 'left' : 'right'} side and recover toward midfield if the press is beaten.`
      : `Recover into the ${slotId === 'lcam' ? 'left' : 'right'} midfield lane to help protect the flank and stay connected to the double pivot.`;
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

function simpleRoleCue(code: PositionCode, phase: PlayPhase, inverted: boolean, formationId: string, settings: PhaseSettings, slotId: string): string {
  const narrowWideAttacker = formationId === '4-2-3-1-narrow' && ['lcam', 'rcam'].includes(slotId);
  if (phase === 'attack') {
    if (narrowWideAttacker) {
      return `Start in the ${slotId === 'lcam' ? 'left' : 'right'} inside channel, connect with the middle attacker, and run forward when space opens.`;
    }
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
  if (narrowWideAttacker) {
    return settings.defense === 'high-press'
      ? `Press the wide defender on your ${slotId === 'lcam' ? 'left' : 'right'}; recover to midfield if they get past you.`
      : `Recover to the ${slotId === 'lcam' ? 'left' : 'right'} midfield lane and help protect the flank.`;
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
    const shapeCues: Record<PhaseSettings['attackShape'], string> = {
      narrow: 'Team focus: stay connected in the middle and help a teammate with a short pass.',
      balanced: 'Team focus: spread out and keep a teammate available for a pass.',
      wide: 'Team focus: use the outside space and keep a teammate nearby to help.',
    };
    const transitionCue = settings.transition === 'quick-counter'
      ? 'When space opens, move forward together and leave support behind.'
      : 'When you win the ball, keep a nearby passing option.';
    return `${shapeCues[settings.attackShape]} ${transitionCue}`;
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
  slotId: string,
): string {
  if (!ageGroup) return instruction;
  if (ageGroup === '8U') {
    return `${simpleRoleCue(code, phase, inverted, formationId, settings, slotId)} ${simpleTeamFocus(phase, settings)} ${AGE_FOCUS[ageGroup]}`;
  }
  if (ageGroup === '10U') {
    const nextAction = phase === 'attack'
      ? 'Before the ball arrives, look for a teammate or open space.'
      : 'Stay close enough to help the teammate nearest you.';
    return `${simpleRoleCue(code, phase, inverted, formationId, settings, slotId)} ${nextAction} ${simpleTeamFocus(phase, settings)} ${AGE_FOCUS[ageGroup]}`;
  }
  return `${instruction} ${AGE_FOCUS[ageGroup]}`;
}
