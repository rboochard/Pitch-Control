export const WATCH_LAYOUT_SECTIONS = [
  { id: 'match', label: 'Match picker' },
  { id: 'scoreboard', label: 'Scoreboard' },
  { id: 'clock', label: 'Clock' },
  { id: 'match-controls', label: 'Substitution and clock controls' },
  { id: 'us-actions', label: 'Us events' },
  { id: 'them-actions', label: 'Them events' },
  { id: 'quick-actions', label: 'Key pass, foul, and interception' },
  { id: 'sync-status', label: 'Sync status' },
  { id: 'button-mapping', label: 'Button mapping' },
] as const;

export type WatchLayoutSectionId = (typeof WATCH_LAYOUT_SECTIONS)[number]['id'];
export type WatchActionKind = 'goal' | 'shot' | 'save' | 'tackle';
export type WatchActionSide = 'us' | 'them';
export type WatchActionButtonId = `${WatchActionSide}_${WatchActionKind}`;
export type WatchScreenMode = 'round' | 'scroll';
export type WatchButtonId =
  | WatchActionButtonId
  | 'match_picker'
  | 'clock_toggle'
  | 'button_mapping';
export type WatchButtonShape = 'rounded' | 'pill' | 'square';
export type WatchButtonSize = 'compact' | 'standard' | 'large';

export interface WatchButtonStyle {
  shape: WatchButtonShape;
  size: WatchButtonSize;
}

export interface WearableLayout {
  screenMode: WatchScreenMode;
  sectionOrder: WatchLayoutSectionId[];
  hiddenSections: WatchLayoutSectionId[];
  actionOrder: Record<WatchActionSide, WatchActionKind[]>;
  buttonStyles: Partial<Record<WatchButtonId, WatchButtonStyle>>;
}

export const WATCH_ACTION_KINDS: WatchActionKind[] = [
  'goal',
  'shot',
  'save',
  'tackle',
];

export const DEFAULT_WATCH_BUTTON_STYLE: WatchButtonStyle = {
  shape: 'rounded',
  size: 'standard',
};

export const DEFAULT_WEARABLE_LAYOUT: WearableLayout = {
  screenMode: 'round',
  sectionOrder: WATCH_LAYOUT_SECTIONS.map(({ id }) => id),
  hiddenSections: [],
  actionOrder: {
    us: [...WATCH_ACTION_KINDS],
    them: [...WATCH_ACTION_KINDS],
  },
  buttonStyles: {},
};

const validSectionIds = new Set<string>(WATCH_LAYOUT_SECTIONS.map(({ id }) => id));
const validActionKinds = new Set<string>(WATCH_ACTION_KINDS);
const validShapes = new Set<WatchButtonShape>(['rounded', 'pill', 'square']);
const validSizes = new Set<WatchButtonSize>(['compact', 'standard', 'large']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function normalizeActionOrder(value: unknown, side: WatchActionSide): WatchActionKind[] {
  const source = isRecord(value) && Array.isArray(value[side]) ? value[side] : [];
  const ordered = source.filter(
    (item): item is WatchActionKind => typeof item === 'string' && validActionKinds.has(item),
  );
  return [...new Set(ordered), ...WATCH_ACTION_KINDS.filter((item) => !ordered.includes(item))];
}

export function normalizeWearableLayout(value: unknown): WearableLayout {
  if (!isRecord(value)) {
    return {
      screenMode: 'round',
      sectionOrder: [...DEFAULT_WEARABLE_LAYOUT.sectionOrder],
      hiddenSections: [],
      actionOrder: {
        us: [...WATCH_ACTION_KINDS],
        them: [...WATCH_ACTION_KINDS],
      },
      buttonStyles: {},
    };
  }

  const rawOrder = Array.isArray(value.sectionOrder) ? value.sectionOrder : [];
  const acceptedOrder = rawOrder.filter(
    (item): item is WatchLayoutSectionId => typeof item === 'string' && validSectionIds.has(item),
  );
  const sectionOrder = [
    ...new Set(acceptedOrder),
    ...DEFAULT_WEARABLE_LAYOUT.sectionOrder.filter((item) => !acceptedOrder.includes(item)),
  ];

  const hiddenSections = Array.isArray(value.hiddenSections)
    ? [...new Set(value.hiddenSections.filter(
        (item): item is WatchLayoutSectionId =>
          typeof item === 'string' &&
          (item === 'sync-status' || item === 'button-mapping') &&
          validSectionIds.has(item),
      ))]
    : [];

  const buttonStyles: WearableLayout['buttonStyles'] = {};
  if (isRecord(value.buttonStyles)) {
    for (const id of ['match_picker', 'clock_toggle', 'button_mapping'] as const) {
      const rawStyle = value.buttonStyles[id];
      if (!isRecord(rawStyle)) continue;
      buttonStyles[id] = {
        shape: validShapes.has(rawStyle.shape as WatchButtonShape)
          ? rawStyle.shape as WatchButtonShape
          : DEFAULT_WATCH_BUTTON_STYLE.shape,
        size: validSizes.has(rawStyle.size as WatchButtonSize)
          ? rawStyle.size as WatchButtonSize
          : DEFAULT_WATCH_BUTTON_STYLE.size,
      };
    }
    for (const side of ['us', 'them'] as const) {
      for (const kind of WATCH_ACTION_KINDS) {
        const id = `${side}_${kind}` as WatchActionButtonId;
        const rawStyle = value.buttonStyles[id];
        if (!isRecord(rawStyle)) continue;
        buttonStyles[id] = {
          shape: validShapes.has(rawStyle.shape as WatchButtonShape)
            ? rawStyle.shape as WatchButtonShape
            : DEFAULT_WATCH_BUTTON_STYLE.shape,
          size: validSizes.has(rawStyle.size as WatchButtonSize)
            ? rawStyle.size as WatchButtonSize
            : DEFAULT_WATCH_BUTTON_STYLE.size,
        };
      }
    }
  }

  return {
    screenMode: value.screenMode === 'scroll' ? 'scroll' : 'round',
    sectionOrder,
    hiddenSections,
    actionOrder: {
      us: normalizeActionOrder(value.actionOrder, 'us'),
      them: normalizeActionOrder(value.actionOrder, 'them'),
    },
    buttonStyles,
  };
}

export function getWatchButtonStyle(
  layout: WearableLayout,
  id: WatchButtonId,
): WatchButtonStyle {
  return layout.buttonStyles[id] ?? DEFAULT_WATCH_BUTTON_STYLE;
}
