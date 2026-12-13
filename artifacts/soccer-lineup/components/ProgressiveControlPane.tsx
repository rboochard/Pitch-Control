import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  interpolate,
  type SharedValue,
  useAnimatedStyle,
  withTiming,
} from 'react-native-reanimated';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';

type ProgressiveMenuRailProps = React.ComponentProps<typeof ProgressiveMenuRail>;

function collectRailAndOptions(children: ReactNode): {
  rail: ReactElement<ProgressiveMenuRailProps> | null;
  options: ReactNode[];
  childrenWithoutOptions: ReactNode;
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

  const stripOptions = (nodes: ReactNode): ReactNode => Children.map(nodes, (node) => {
    if (isValidElement(node) && node.type === Fragment) {
      const fragmentChildren = stripOptions((node.props as { children?: ReactNode }).children);
      return Children.count(fragmentChildren) > 0
        ? cloneElement(node as ReactElement<{ children?: ReactNode }>, { children: fragmentChildren })
        : null;
    }
    return isValidElement(node) && node.type === ProgressiveMenuRail ? node : null;
  });

  collect(children);
  return { rail, options, childrenWithoutOptions: stripOptions(children) };
}

const COLLAPSED_WIDTH = 44;
const MIN_EXPANDED_WIDTH = 320;
const MAX_EXPANDED_WIDTH = 420;
const EXPANDED_WIDTH_RATIO = 0.36;
const EXPANSION_DURATION = 220;

export function ProgressiveControlPane({
  enabled = true,
  expanded,
  children,
  style,
  testID,
  expansionProgress,
  expandedWidthOverride,
  animateWidth = true,
}: {
  enabled?: boolean;
  expanded: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
  expansionProgress?: SharedValue<number>;
  expandedWidthOverride?: number;
  /** Set false when the page sizes the next column itself: the pane then
   * changes width in one layout pass, so both columns stay in step. */
  animateWidth?: boolean;
}) {
  const { width: viewportWidth } = useWindowDimensions();
  const availableWidth = Math.max(0, viewportWidth - 32);
  const expandedWidth = expandedWidthOverride ?? Math.min(
      MAX_EXPANDED_WIDTH,
      Math.max(MIN_EXPANDED_WIDTH, availableWidth * EXPANDED_WIDTH_RATIO),
    );
  const animatedStyle = useAnimatedStyle(() => {
    if (!enabled) return {};
    return {
      width: expansionProgress
        ? interpolate(expansionProgress.value, [0, 1], [COLLAPSED_WIDTH, expandedWidth])
        : withTiming(expanded ? expandedWidth : COLLAPSED_WIDTH, { duration: EXPANSION_DURATION }),
    };
  }, [enabled, expanded, expandedWidth, expansionProgress]);
  // Legacy wide panes render menu options beside the rail as siblings.
  // Attach those options to the shared rail so every page uses the same layout.
  const menuParts = enabled && expanded ? collectRailAndOptions(children) : null;
  const resolvedChildren = menuParts?.rail && !menuParts.rail.props.panel &&
    menuParts.options.length > 0
    ? cloneElement(menuParts.rail, {
        panel: <>{menuParts.options}</>,
      })
    : menuParts?.childrenWithoutOptions ?? children;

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

  // A page that measures the row itself needs a plain width, not an animated
  // one: the neighbour column changes in the same pass. The menu panel still
  // slides open inside the pane.
  if (!animateWidth) {
    return (
      <View style={[style, { width: expanded ? expandedWidth : COLLAPSED_WIDTH }]} testID={testID}>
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
