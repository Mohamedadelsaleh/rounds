import Constants from 'expo-constants';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useSession } from '../../src/lib/session';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space, touchTarget, type as typography } from '../../src/theme/tokens';

export default function ProfileScreen() {
  const { colors, scheme } = useTheme();
  const user = useSession((state) => state.user);
  const signOut = useSession((state) => state.signOut);
  const version = Constants.expoConfig?.version ?? '0.0.0';

  return (
    <ScrollView style={{ backgroundColor: colors.ground }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Text style={[styles.label, { color: colors.muted }]}>Signed in as</Text>
        <Text style={[styles.value, { color: colors.text }]}>{user?.name ?? 'Not signed in'}</Text>
        {user ? <Text style={[styles.meta, { color: colors.muted }]}>{user.email} · {user.role}</Text> : null}
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Text style={[styles.label, { color: colors.muted }]}>Appearance</Text>
        <Text style={[styles.value, { color: colors.text }]}>{scheme === 'dark' ? 'Dark' : 'Light'}</Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Text style={[styles.label, { color: colors.muted }]}>Version</Text>
        <Text style={[styles.value, { color: colors.text, fontFamily: typography.data }]}>{version}</Text>
      </View>

      <Pressable
        onPress={() => void signOut()}
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        style={({ pressed }) => [
          styles.signOut,
          { borderColor: colors.line, backgroundColor: pressed ? colors.raised : colors.surface },
        ]}
      >
        <Text style={[styles.signOutLabel, { color: colors.fail }]}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.lg, gap: space.xs },
  label: { fontFamily: typography.body, fontSize: typography.size.xs, textTransform: 'uppercase', letterSpacing: 0.6 },
  value: { fontFamily: typography.bodyMedium, fontSize: typography.size.md },
  meta: { fontFamily: typography.body, fontSize: typography.size.sm },
  signOut: {
    minHeight: touchTarget + 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: space.sm,
  },
  signOutLabel: { fontFamily: typography.bodySemi, fontSize: typography.size.md },
});
