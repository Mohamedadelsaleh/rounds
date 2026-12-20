import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { radius, touchTarget } from '../theme/tokens';

/**
 * The light/dark control: a real button with a sun or moon icon, top right,
 * level with the tabs. The icon shows the mode the app is in.
 */
export function ThemeToggle() {
  const { scheme, toggle, colors } = useTheme();
  const goingTo = scheme === 'dark' ? 'light' : 'dark';

  return (
    <Pressable
      onPress={toggle}
      accessibilityRole="button"
      accessibilityLabel={`Switch to ${goingTo} mode`}
      hitSlop={8}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: pressed ? colors.raised : colors.surface, borderColor: colors.line },
      ]}
    >
      <Ionicons
        name={scheme === 'dark' ? 'moon' : 'sunny'}
        size={20}
        color={colors.text}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
});
