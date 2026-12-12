import { useColors } from './useColors';
import { useSquadSelection } from '@/store/SquadContext';
import { fieldAppearanceColors } from '@/data/lineupDisplay';

/** Keep pitch surfaces, markings, labels and overlay controls in sync. */
export function usePitchColors() {
  const colors = useColors();
  const { lineupDisplay } = useSquadSelection(['lineupDisplay'] as const);
  return { ...colors, ...fieldAppearanceColors(lineupDisplay.fieldAppearance, colors) };
}
