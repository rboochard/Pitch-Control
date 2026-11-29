import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from 'react-native-reanimated';
import { ProgressiveMenuRail } from '@/components/ProgressiveMenuRail';
import { MOTION_DURATION, MOTION_EASING } from '@/components/motion';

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
const EXPANDED_RAIL_GAP = 8;
const MIN_EXPANDED_WIDTH = 228;
const MAX_EXPANDED_WIDTH = 328;
export function ProgressiveControlPane({
  enabled = true,
  expanded,
  children,
  style,
  testID,
}: {
  enabled?: boolean;
  expanded: boolean;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const { width: viewportWidth } = useWindowDimensions();
  const reduceMotion = useReducedMotion();
  const expandedWidth = Math.min(
    MAX_EXPANDED_WIDTH,
    Math.max(MIN_EXPANDED_WIDTH, (viewportWidth - 32) * 0.29 + EXPANDED_RAIL_GAP),
  );
  const animatedStyle = useAnimatedStyle(() => enabled
    ? {
        width: withTiming(expanded ? expandedWidth : COLLAPSED_WIDTH, {
          duration: reduceMotion ? 0 : MOTION_DURATION.menuExpand,
          easing: expanded ? MOTION_EASING.enter : MOTION_EASING.settle,
        }),
      }
    : {}, [enabled, expanded, expandedWidth, reduceMotion]);
  // Legacy wide panes render menu options beside the rail as siblings.
  // Attach those options to the shared rail so every page uses the same layout.
  const menuParts = enabled && expanded ? collectRailAndOptions(children) : null;
  const resolvedChildren = menuParts?.rail && !menuParts.rail.props.panel &&
    menuParts.options.length > 0
    ? cloneElement(menuParts.rail, {
        panel: <>{menuParts.options}</>,
      })
    : menuParts?.childrenWithoutOptions ?? children;

  return (
    <Animated.View style={[style, animatedStyle]} testID={testID}>
      {resolvedChildren}
    </Animated.View>
  );
}
