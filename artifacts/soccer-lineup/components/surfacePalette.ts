type SurfaceColors = {
  background: string;
  card: string;
  border: string;
};

/** Standard surface for a top-level grouped content card. */
export function contentCardPalette(colors: SurfaceColors) {
  return {
    backgroundColor: colors.card,
    borderColor: colors.border,
  };
}

/**
 * Quiet inset surface for content nested inside a card.
 * Matching the border to the fill preserves existing geometry without drawing
 * another competing outline around every subgroup.
 */
export function insetSurfacePalette(colors: SurfaceColors) {
  return {
    backgroundColor: colors.background,
    borderColor: colors.background,
  };
}
