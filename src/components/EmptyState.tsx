import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme/ThemeProvider';
import { radius, space, type as typography } from '../theme/tokens';

type Props = {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
};

/** A designed empty state. Every screen has one; none of them is a blank page. */
export function EmptyState({ icon, title, body }: Props) {
  const { colors } = useTheme();
  return (
    <View style={[styles.wrap, { backgroundColor: colors.ground }]}>
      <View style={[styles.badge, { backgroundColor: colors.raised }]}>
        <Ionicons name={icon} size={26} color={colors.muted} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.body, { color: colors.muted }]}>{body}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.sm },
  badge: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  title: { fontFamily: typography.bodySemi, fontSize: typography.size.lg, textAlign: 'center' },
  body: { fontFamily: typography.body, fontSize: typography.size.sm, textAlign: 'center', lineHeight: 20 },
});
