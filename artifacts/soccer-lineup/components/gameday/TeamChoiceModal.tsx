import { Feather } from '@expo/vector-icons';
import { Modal, View } from 'react-native';
import { AppPressable as Pressable, AppText as Text } from '@/components/AppControls';
import type { useColors } from '@/hooks/useColors';
import { styles } from './gamedayStyles';

export function TeamChoiceModal({
  visible,
  colors,
  pendingActionType,
  sides,
  onClose,
  onChooseSide,
}: {
  visible: boolean;
  colors: ReturnType<typeof useColors>;
  pendingActionType: 'shot' | 'foul' | 'interception' | 'good-save' | 'good-tackle' | 'card' | undefined;
  sides: { side: 'us' | 'them'; label: string }[];
  onClose: () => void;
  onChooseSide: (side: 'us' | 'them') => void;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.quickChoiceOverlay}>
        <View style={[styles.quickChoiceCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              {pendingActionType === 'shot' ? 'Which team took the shot?' : 'Which team made this play?'}
            </Text>
            <Pressable accessibilityLabel="Close team selection" onPress={onClose} hitSlop={8}>
              <Feather name="x" size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <View style={styles.goalSideOptions}>
            {sides.map(({ side, label }) => (
              <Pressable
                key={side}
                accessibilityRole="button"
                onPress={() => onChooseSide(side)}
                style={[styles.shotAnswerButton, { backgroundColor: colors.secondary, borderColor: colors.border }]}
                testID={`gameday-action-team-${side}`}
              >
                <Text style={[styles.actionButtonText, { color: colors.foreground }]}>{label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}
