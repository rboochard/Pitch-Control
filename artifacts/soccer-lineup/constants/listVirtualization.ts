import { Platform } from 'react-native';

/**
 * Shared FlatList windowing settings for long screens. Render only the rows
 * near the viewport, and keep clipped views attached on web where detached
 * DOM nodes break focus and browser tests.
 */
export const VIRTUALIZED_LIST_PROPS = {
  initialNumToRender: 10,
  maxToRenderPerBatch: 6,
  windowSize: 7,
  updateCellsBatchingPeriod: 50,
  removeClippedSubviews: Platform.OS === 'android',
} as const;
