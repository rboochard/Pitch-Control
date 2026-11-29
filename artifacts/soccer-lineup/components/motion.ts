import { Easing } from 'react-native-reanimated';

export const MOTION_DURATION = {
  pressIn: 90,
  pressOut: 130,
  disclosure: 190,
  menuExpand: 220,
  menuSwitch: 180,
  pickerStep: 160,
  valueChange: 190,
} as const;

export const MOTION_EASING = {
  enter: Easing.out(Easing.cubic),
  settle: Easing.inOut(Easing.cubic),
} as const;

export const PRESS_FEEDBACK = {
  scale: 0.985,
  opacity: 0.96,
} as const;
