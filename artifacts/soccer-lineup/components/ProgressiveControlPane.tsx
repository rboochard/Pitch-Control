import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { MOTION_DURATION } from '@/constants/motion';

type ProgressiveMenuRailProps = React.ComponentProps<typeof ProgressiveMenuRail>;

function collectRailAndOptions(children: ReactNode): {
  rail: ReactElement<ProgressiveMenuRailProps> | null;
  options: ReactNode[];
} {
  let rail: ReactElement<ProgressiveMenuRailProps> | null = null;
  const options: ReactNode[] = [];

  const collect = (nodes: ReactNode) => {
    Children.toArray(nodes).forEach((node) => {
      if (isValidElement(node) && node.type === Fragment) {
        collect((node.props as { children?: ReactNode }).children);
      } else if (isValidElement(node) && node.type === ProgressiveMenuRail && !rail) {
        rail = node as ReactElement<ProgressiveMenuRailProps>;
      } else {
        options.push(isValidElement(node)
          ? cloneElement(node as ReactElement<{ key?: string }>, {
              key: `menu-option-${options.length}`,
            })
          : node);
      }
    });
  };

  collect(children);
  return { rail, options };
}

// Children.toArray gives every child a key. One constant key keeps the rail
// mounted when the menu opens or closes, so its open and close moves keep the
// state and the frozen content they hold.
const RAIL_KEY = 'progressive-menu-rail';

const COLLAPSED_WIDTH = 44;
const MIN_EXPANDED_WIDTH = 320;
const MAX_EXPANDED_WIDTH = 420;
const EXPANDED_WIDTH_RATIO = 0.36;

export function ProgressiveControlPane({
  enabled = true,
  expanded,
  children,
  style,
  testID,
  expansionProgress,
  expandedWidthOverride,
}: {
  enabled?: boolean;
  expanded: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  expansionProgress?: SharedValue<number>;
  expandedWidthOverride?: number;
}) {
  const { width: viewportWidth } = useWindowDimensions();
  const availableWidth = Math.max(0, viewportWidth - 32);
  const expandedWidth = expandedWidthOverride ?? Math.min(
      MAX_EXPANDED_WIDTH,
      Math.max(MIN_EXPANDED_WIDTH, availableWidth * EXPANDED_WIDTH_RATIO),
    );
  // The pane follows the caller's progress when it has one, so the column next
  // to it can read the same number and move at the same speed. Otherwise it
  // animates here with the one shared duration.
  const animatedStyle = useAnimatedStyle(() => {
    if (!enabled) return {};
    return {
      width: expansionProgress
        ? interpolate(expansionProgress.value, [0, 1], [COLLAPSED_WIDTH, expandedWidth])
        : withTiming(expanded ? expandedWidth : COLLAPSED_WIDTH, { duration: MOTION_DURATION }),
    };
  }, [enabled, expanded, expandedWidth, expansionProgress]);
  // Legacy wide panes render menu options beside the rail as siblings.
  // Attach those options to the shared rail so every page uses the same layout.
  const menuParts = enabled ? collectRailAndOptions(children) : null;
  const resolvedChildren = menuParts?.rail
    ? cloneElement(menuParts.rail, {
        key: RAIL_KEY,
        panel: menuParts.rail.props.panel ??
          (expanded && menuParts.options.length > 0 ? <>{menuParts.options}</> : undefined),
        // Tell the rail the width the pane will reach, so the menu content
        // keeps one width and does not re-wrap while the pane grows.
        expandedWidthHint: expanded ? expandedWidth : undefined,
      })
    : children;

  // A narrow screen gets a plain view. The animated view keeps the width it
  // last had, so a fold back to the small screen would leave the menu row in
  // a 44-point slot and stack its buttons.
  if (!enabled) {
    return (
      <View style={style} testID={testID}>
        {resolvedChildren}
      </View>
    );
  }

  return (
    <Animated.View style={[style, animatedStyle]} testID={testID}>
      {resolvedChildren}
    </Animated.View>
  );
}
