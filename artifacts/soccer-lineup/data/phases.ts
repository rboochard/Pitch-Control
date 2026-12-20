import type { Formation, FormationSlot, PositionCode } from './squad';
import type { TacticalSettings } from './tactics';
import type { TacticalAgeGroup } from './weightProfiles';
import {
  fromLegacyCustomScreenPoint,
  getFormationSlotCoordinates,
  type FormationCoordinate,
} from './formationLayout';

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

/** One line that tells a coach what each choice changes on the pitch. */
export const TACTIC_CHANGE_SUMMARIES: {
  attackShape: Record<PhaseSettings['attackShape'], string>;
  transition: Record<PhaseSettings['transition'], string>;
  defense: Record<PhaseSettings['defense'], string>;
} = {
  attackShape: {
    narrow: 'Narrow: wide players move inside, and center backs and central midfielders stay closer together.',
    balanced: 'Balanced: standard spacing across the pitch.',
    wide: 'Wide: wide players stretch to the touchlines, and center backs and central midfielders spread apart.',
  },
  transition: {
    'hold-shape': 'Keep shape: when the ball is won, players keep their attacking positions.',
    'quick-counter': 'Quick counter: forwards and midfielders push forward, while center backs drop deeper to cover.',
  },
  defense: {
    'mid-block': 'Mid block: the team defends around the halfway line in a compact shape.',
    'low-block': 'Low block: the team drops deep and narrows to protect the penalty area.',
    'high-press': 'High press: the team steps up together to press near the halfway line.',
  },
};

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
    defense: DEFENSE_STYLES.some((item) => item.id === record.defense)
      ? record.defense!
      : tactics?.highPressing ? 'high-press' : 'mid-block',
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
  LW: 27, RW: 27, ST: 46, CF: 40,
};
const HIGH_PRESS_PROGRESS: Record<PositionCode, number> = {
  GK: 12, CB: 48, LB: 48, RB: 48, LWB: 51, RWB: 51,
  CDM: 61, CM: 64, CAM: 68, LM: 62, RM: 62,
  LW: 82, RW: 82, ST: 84, CF: 78,
};

/** Width factor for each defensive block, shared by every built-in formation grid
 * and by custom formations that have no saved block positions. */
export const BLOCK_SQUEEZE: Record<PhaseSettings['defense'], number> = {
  'low-block': 0.68,
  'mid-block': 0.94,
  'high-press': 0.94,
};

type OpenEntry = readonly [longitudinal: number, openLateral: number];
type OpenGrid = Record<string, OpenEntry>;
type DefenseGrid = Record<string, readonly [number, number]>;

const pair = (longitudinal: number, openLateral: number): OpenEntry => [longitudinal, openLateral];
const four = (
  longitudinal: number,
  lanes: readonly [number, number, number, number] = [4, 20, 40, 56],
): OpenGrid => ({
  lb: pair(longitudinal, lanes[0]),
  lcb: pair(longitudinal, lanes[1]),
  rcb: pair(longitudinal, lanes[2]),
  rb: pair(longitudinal, lanes[3]),
});
const three = (
  longitudinal: number,
  lanes: readonly [number, number, number] = [18, 30, 42],
): OpenGrid => ({
  lcb: pair(longitudinal, lanes[0]),
  cb: pair(longitudinal, lanes[1]),
  rcb: pair(longitudinal, lanes[2]),
});
const five = (
  longitudinal: number,
  lanes: readonly [number, number, number, number, number] = [4, 17, 30, 43, 56],
): OpenGrid => ({
  lwb: pair(longitudinal, lanes[0]),
  lcb: pair(longitudinal, lanes[1]),
  cb: pair(longitudinal, lanes[2]),
  rcb: pair(longitudinal, lanes[3]),
  rwb: pair(longitudinal, lanes[4]),
});

const blockLane = (block: PhaseSettings['defense'], openLateral: number) =>
  30 + (openLateral - 30) * BLOCK_SQUEEZE[block];

const buildBlock = (block: PhaseSettings['defense'], open: OpenGrid): DefenseGrid =>
  Object.fromEntries(Object.entries(open).map(([slotId, [longitudinal, openLateral]]) => [
    slotId, [longitudinal, blockLane(block, openLateral)] as const,
  ]));

const makeGrid = (blocks: Record<PhaseSettings['defense'], OpenGrid>) => ({
  'mid-block': buildBlock('mid-block', blocks['mid-block']),
  'low-block': buildBlock('low-block', blocks['low-block']),
  'high-press': buildBlock('high-press', blocks['high-press']),
});

/** Per-slot defensive grids for every built-in formation, keyed by slot ID.
 * Each table stores an open-field lateral lane; the shared BLOCK_SQUEEZE value
 * turns it into the compact width for that block, so every formation narrows
 * from the same rule. High-press tables hold the pressing shapes (for example
 * a split 4-4-2 front two and advanced 3-5-2 wingbacks). */
export const DEFENSE_GRID: Record<string, ReturnType<typeof makeGrid>> = {
  '4-3-3': makeGrid({
    'mid-block': { gk: pair(8, 30), ...four(33), lcm: pair(44, 20), cm: pair(44, 30), rcm: pair(44, 40), lw: pair(48, 8), st: pair(55, 30), rw: pair(48, 52) },
    'low-block': { gk: pair(7, 30), ...four(18), lcm: pair(28, 17), cm: pair(28, 30), rcm: pair(28, 43), lw: pair(32, 4), st: pair(46, 30), rw: pair(32, 56) },
    'high-press': { gk: pair(12, 30), ...four(48), lcm: pair(64, 20), cm: pair(64, 30), rcm: pair(64, 40), lw: pair(78, 8), st: pair(84, 30), rw: pair(78, 52) },
  }),
  '4-3-3-attack': makeGrid({
    'mid-block': { gk: pair(8, 30), ...four(33), lcm: pair(44, 20), cam: pair(46, 30), rcm: pair(44, 40), lw: pair(44, 8), st: pair(56, 30), rw: pair(44, 52) },
    'low-block': { gk: pair(7, 30), ...four(18), lcm: pair(28, 17), cam: pair(38, 30), rcm: pair(28, 43), lw: pair(28, 4), st: pair(48, 30), rw: pair(28, 56) },
    'high-press': { gk: pair(12, 30), ...four(48), lcm: pair(62, 20), cam: pair(72, 30), rcm: pair(62, 40), lw: pair(78, 8), st: pair(86, 30), rw: pair(78, 52) },
  }),
  '4-3-3-holding': makeGrid({
    'mid-block': { gk: pair(8, 30), ...four(33), lcm: pair(44, 20), cdm: pair(39, 30), rcm: pair(44, 40), lw: pair(48, 8), st: pair(55, 30), rw: pair(48, 52) },
    'low-block': { gk: pair(7, 30), ...four(18), lcm: pair(29, 17), cdm: pair(28, 30), rcm: pair(29, 43), lw: pair(32, 4), st: pair(46, 30), rw: pair(32, 56) },
    'high-press': { gk: pair(12, 30), ...four(48), lcm: pair(64, 20), cdm: pair(58, 30), rcm: pair(64, 40), lw: pair(78, 8), st: pair(84, 30), rw: pair(78, 52) },
  }),
  '4-4-2': makeGrid({
    'mid-block': { gk: pair(8, 30), ...four(33), lm: pair(44, 4), lcm: pair(44, 20), rcm: pair(44, 40), rm: pair(44, 56), lst: pair(55, 24), rst: pair(55, 36) },
    'low-block': { gk: pair(7, 30), ...four(18), lm: pair(28, 4), lcm: pair(28, 17), rcm: pair(28, 43), rm: pair(28, 56), lst: pair(46, 22), rst: pair(46, 38) },
    'high-press': { gk: pair(12, 30), ...four(48), lm: pair(62, 4), lcm: pair(64, 20), rcm: pair(64, 40), rm: pair(62, 56), lst: pair(84, 12), rst: pair(84, 48) },
  }),
  '4-4-2-diamond': makeGrid({
    'mid-block': { gk: pair(8, 30), ...four(33), cdm: pair(39, 30), lcm: pair(44, 20), rcm: pair(44, 40), cam: pair(49, 30), lst: pair(55, 20), rst: pair(55, 40) },
    'low-block': { gk: pair(7, 30), ...four(18), cdm: pair(28, 30), lcm: pair(29, 17), rcm: pair(29, 43), cam: pair(38, 30), lst: pair(48, 22), rst: pair(48, 38) },
    'high-press': { gk: pair(12, 30), ...four(48), cdm: pair(61, 30), lcm: pair(64, 20), rcm: pair(64, 40), cam: pair(71, 30), lst: pair(84, 24), rst: pair(84, 36) },
  }),
  '4-2-3-1': makeGrid({
    'mid-block': { gk: pair(8, 30), ...four(33), ldm: pair(43, 20), rdm: pair(43, 40), lw: pair(43, 4), cam: pair(45, 30), rw: pair(43, 56), st: pair(55, 30) },
    'low-block': { gk: pair(7, 30), ...four(18), ldm: pair(28, 22), rdm: pair(28, 38), lw: pair(28, 4), cam: pair(38, 30), rw: pair(28, 56), st: pair(48, 30) },
    'high-press': { gk: pair(12, 30), ...four(48), ldm: pair(61, 24), rdm: pair(61, 36), lw: pair(82, 4), cam: pair(71, 30), rw: pair(82, 56), st: pair(84, 30) },
  }),
  '4-2-3-1-narrow': makeGrid({
    'mid-block': { gk: pair(8, 30), ...four(33), ldm: pair(43, 20), rdm: pair(43, 40), lcam: pair(43, 8), cam: pair(46, 30), rcam: pair(43, 52), st: pair(56, 30) },
    'low-block': { gk: pair(7, 30), ...four(18), ldm: pair(28, 22), rdm: pair(28, 38), lcam: pair(28, 8), cam: pair(38, 30), rcam: pair(28, 52), st: pair(48, 30) },
    'high-press': { gk: pair(12, 30), ...four(48), ldm: pair(61, 22), rdm: pair(61, 38), lcam: pair(71, 8), cam: pair(71, 30), rcam: pair(71, 52), st: pair(84, 30) },
  }),
  '3-5-2': makeGrid({
    'mid-block': { gk: pair(8, 30), ...three(33), lwb: pair(33, 4), lcm: pair(43, 20), cdm: pair(43, 30), rcm: pair(43, 40), rwb: pair(33, 56), lst: pair(55, 24), rst: pair(55, 36) },
    'low-block': { gk: pair(7, 30), ...three(18, [17, 30, 43]), lwb: pair(18, 4), lcm: pair(29, 17), cdm: pair(28, 30), rcm: pair(29, 43), rwb: pair(18, 56), lst: pair(46, 22), rst: pair(46, 38) },
    'high-press': { gk: pair(12, 30), ...three(48), lwb: pair(58, 4), lcm: pair(64, 20), cdm: pair(61, 30), rcm: pair(64, 40), rwb: pair(58, 56), lst: pair(84, 24), rst: pair(84, 36) },
  }),
  '3-4-3': makeGrid({
    'mid-block': { gk: pair(8, 30), ...three(33), lm: pair(33, 4), lcm: pair(43, 22), rcm: pair(43, 38), rm: pair(33, 56), lw: pair(43, 7), st: pair(55, 30), rw: pair(43, 53) },
    'low-block': { gk: pair(7, 30), ...three(18, [17, 30, 43]), lm: pair(18, 4), lcm: pair(29, 22), rcm: pair(29, 38), rm: pair(18, 56), lw: pair(29, 7), st: pair(46, 30), rw: pair(29, 53) },
    'high-press': { gk: pair(12, 30), ...three(48), lm: pair(62, 4), lcm: pair(64, 22), rcm: pair(64, 38), rm: pair(62, 56), lw: pair(82, 7), st: pair(84, 30), rw: pair(82, 53) },
  }),
  '5-3-2': makeGrid({
    'mid-block': { gk: pair(8, 30), ...five(33), lcm: pair(43, 20), cm: pair(43, 30), rcm: pair(43, 40), lst: pair(55, 24), rst: pair(55, 36) },
    'low-block': { gk: pair(7, 30), ...five(18), lcm: pair(29, 17), cm: pair(29, 30), rcm: pair(29, 43), lst: pair(46, 22), rst: pair(46, 38) },
    'high-press': { gk: pair(12, 30), ...five(48), lwb: pair(51, 4), rwb: pair(51, 56), lcm: pair(64, 20), cm: pair(64, 30), rcm: pair(64, 40), lst: pair(84, 24), rst: pair(84, 36) },
  }),
  '5-4-1': makeGrid({
    'mid-block': { gk: pair(8, 30), ...five(33), lm: pair(44, 5), lcm: pair(43, 20), rcm: pair(43, 40), rm: pair(44, 55), st: pair(55, 30) },
    'low-block': { gk: pair(7, 30), ...five(18), lm: pair(28, 4), lcm: pair(29, 17), rcm: pair(29, 43), rm: pair(28, 56), st: pair(46, 30) },
    'high-press': { gk: pair(12, 30), ...five(48), lwb: pair(51, 4), rwb: pair(51, 56), lm: pair(62, 5), lcm: pair(64, 20), rcm: pair(64, 40), rm: pair(62, 55), st: pair(84, 30) },
  }),
  '4-1-4-1': makeGrid({
    'mid-block': { gk: pair(8, 30), ...four(33), cdm: pair(39, 30), lm: pair(44, 5), lcm: pair(43, 20), rcm: pair(43, 40), rm: pair(44, 55), st: pair(55, 30) },
    'low-block': { gk: pair(7, 30), ...four(18), cdm: pair(28, 30), lm: pair(28, 4), lcm: pair(29, 17), rcm: pair(29, 43), rm: pair(28, 56), st: pair(46, 30) },
    'high-press': { gk: pair(12, 30), ...four(48), cdm: pair(61, 30), lm: pair(62, 5), lcm: pair(64, 20), rcm: pair(64, 40), rm: pair(62, 55), st: pair(84, 30) },
  }),
};

/** Built-in attacking lines move with the chosen defensive block. A high press
 * keeps the back line higher in possession; a low block sits deeper. */
const ATTACK_BLOCK_SHIFT: Record<PhaseSettings['defense'], {
  keeper: number; defense: number; midfield: number; attack: number;
}> = {
  'low-block': { keeper: -1, defense: -4, midfield: -3, attack: -1 },
  'mid-block': { keeper: 0, defense: 0, midfield: 0, attack: 0 },
  'high-press': { keeper: 2, defense: 16, midfield: 13, attack: 5 },
};

const clampLateral = (value: number) => Math.max(3, Math.min(57, value));
const clampLongitudinal = (value: number) => Math.max(4, Math.min(96, value));
const isWideDefender = (code: PositionCode) => ['LB', 'RB', 'LWB', 'RWB'].includes(code);
const isWingback = (code: PositionCode) => code === 'LWB' || code === 'RWB';
const isCentralOutfield = (code: PositionCode) => ['CB', 'CDM', 'CM', 'CAM', 'ST', 'CF'].includes(code);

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
    ? DEFENSE_GRID[formation.id]?.[settings.defense]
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
    const customBlockPoint = formation.custom && phase === 'defense' ? slot.defense?.[settings.defense] : undefined;
    if (customBlockPoint) {
      const point = fromLegacyCustomScreenPoint(customBlockPoint.x, customBlockPoint.y);
      longitudinal = point.longitudinal;
      lateral = point.lateral;
    } else if (gridPoint) {
      [longitudinal, lateral] = gridPoint;
    } else {
      if (phase === 'defense') {
        // Built-in shapes read their exact slot point above. Custom shapes use a
        // saved block point above, or fall back to the block line for the role
        // with the same shared squeeze as the built-in grids.
        longitudinal = formation.custom
          ? progressByCode[code]
          : base.longitudinal + (progressByCode[code] - ATTACK_PROGRESS[code]);
        lateral = 30 + (lateral - 30) * BLOCK_SQUEEZE[settings.defense];
        if (!formation.custom) {
          longitudinal = progressByCode[code];
        }
      } else {
        if (!formation.custom) {
          const shift = ATTACK_BLOCK_SHIFT[settings.defense];
          if (code === 'GK') longitudinal += shift.keeper;
          else if (code === 'CB' || isWideDefender(code)) longitudinal += shift.defense;
          else if (['CDM', 'CM', 'CAM', 'LM', 'RM'].includes(code)) longitudinal += shift.midfield;
          else longitudinal += shift.attack;
        }
        const left = ['LB', 'LWB', 'LM', 'LW'].includes(code);
        const right = ['RB', 'RWB', 'RM', 'RW'].includes(code);
        const narrowWideAttacker = formation.id === '4-2-3-1-narrow' && ['lcam', 'rcam'].includes(slotId);
        const central = isCentralOutfield(code) && !narrowWideAttacker;
        if (settings.attackShape === 'wide') {
          if (isWideDefender(code)) {
            // Wide defenders are already the team's natural touchline outlets.
            // No longitudinal change: the shape only widens the block.
          } else if (left || right) {
            // Stretch toward the touchline, but never pull a wide player inward.
            lateral = left ? Math.min(lateral, 4.8) : Math.max(lateral, 55.2);
          } else if (narrowWideAttacker) {
            lateral = slotId === 'lcam' ? 10 : 50;
          } else if (central) {
            lateral = 30 + (lateral - 30) * 1.2;
          }
        } else if (settings.attackShape === 'narrow') {
          if (isWideDefender(code)) {
            // Narrow combinations rely on the outside defenders to preserve width.
            // No longitudinal change: the shape only narrows the block.
          } else if (left || right) {
            lateral = 30 + (lateral - 30) * 0.72;
          } else if (narrowWideAttacker) {
            lateral = 30 + (lateral - 30) * 0.8;
          } else if (central) {
            lateral = 30 + (lateral - 30) * 0.9;
          }
        }
        if (settings.transition === 'quick-counter') {
          if (['LW', 'RW', 'ST', 'CF'].includes(code)) longitudinal += 6;
          else if (['CM', 'CAM', 'LM', 'RM'].includes(code)) longitudinal += 4;
          else if (isWingback(code)) longitudinal += 3;
          else if (code === 'CB') longitudinal -= 3;
          // Fullbacks, the holding midfielder and the deeper center backs stay
          // available as cover instead of joining the counter.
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
