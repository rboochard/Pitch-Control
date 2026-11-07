/**
 * Shared content-card spacing roles. Button-spacing preferences still adjust
 * the card's insets through useCompactCardStyle; these values define the
 * baseline hierarchy between normal, dense, and nested cards.
 */
export const CARD_SPACING = {
  standard: { padding: 16, gap: 8 },
  compact: { padding: 12, gap: 6 },
  inset: { padding: 10, gap: 6 },
} as const;
