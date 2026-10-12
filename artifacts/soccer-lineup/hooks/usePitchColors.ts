import { useColors } from './useColors';
import { useSquad } from '@/store/SquadContext';
import { fieldAppearanceColors } from '@/data/lineupDisplay';

/** Keep pitch surfaces, markings, labels and overlay controls in sync. */
export function usePitchColors() {
  const colors = useColors();
  const { lineupDisplay } = useSquad();
  return { ...colors, ...fieldAppearanceColors(lineupDisplay.fieldAppearance, colors) };
}
