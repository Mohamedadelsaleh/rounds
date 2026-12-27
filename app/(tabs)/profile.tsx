import Constants from 'expo-constants';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useSession } from '../../src/lib/session';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space, touchTarget, type as typography } from '../../src/theme/tokens';

export default function ProfileScreen() {
  const { colors, scheme } = useTheme();
  const user = useSession((state) => state.user);
  const signOut = useSession((state) => state.signOut);
  const deleteAccount = useSession((state) => state.deleteAccount);
  const version = Constants.expoConfig?.version ?? '0.0.0';

  // Two steps on purpose: opening the panel is one tap, deleting needs the password typed. A
  // stray tap cannot send a password it does not have.
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirmDelete() {
    if (busy || password.length === 0) return;
    setBusy(true);
    setError(null);
    const result = await deleteAccount(password);
    setBusy(false);
    if (!result.ok) setError(result.message ?? 'Could not delete the account.');
  }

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

      {confirming ? (
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.fail, borderWidth: StyleSheet.hairlineWidth }]}>
          <Text style={[styles.label, { color: colors.fail }]}>Delete this account</Text>
          <Text style={[styles.body, { color: colors.text }]}>
            Your account goes, and with it your inspections, their photos, and every site that belongs only to you. A
            site shared with another inspector stays, without you in it. This cannot be undone.
          </Text>
          <TextInput
            value={password}
            onChangeText={setPassword}
            placeholder="Your password, to confirm"
            placeholderTextColor={colors.muted}
            secureTextEntry
            autoCapitalize="none"
            style={[styles.input, { backgroundColor: colors.ground, borderColor: colors.line, color: colors.text }]}
            accessibilityLabel="Password, to confirm deleting the account"
          />
          {error ? (
            <Text style={[styles.error, { color: colors.fail }]} accessibilityRole="alert">
              {error}
            </Text>
          ) : null}
          <Pressable
            onPress={() => void confirmDelete()}
            disabled={busy || password.length === 0}
            accessibilityRole="button"
            accessibilityLabel="Delete my account for good"
            accessibilityState={{ disabled: busy || password.length === 0, busy }}
            style={[
              styles.signOut,
              { borderColor: colors.fail, backgroundColor: colors.fail, opacity: busy || password.length === 0 ? 0.5 : 1 },
            ]}
          >
            {busy ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={[styles.signOutLabel, { color: colors.onAccent }]}>Delete my account for good</Text>
            )}
          </Pressable>
          <Pressable
            onPress={() => {
              setConfirming(false);
              setPassword('');
              setError(null);
            }}
            accessibilityRole="button"
            accessibilityLabel="Keep my account"
            style={styles.keep}
          >
            <Text style={[styles.body, { color: colors.muted }]}>Keep my account</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          onPress={() => setConfirming(true)}
          accessibilityRole="button"
          accessibilityLabel="Delete my account"
          style={({ pressed }) => [styles.signOut, { borderColor: colors.line, backgroundColor: pressed ? colors.raised : colors.surface }]}
        >
          <Text style={[styles.signOutLabel, { color: colors.muted }]}>Delete my account</Text>
        </Pressable>
      )}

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
  body: { fontFamily: typography.body, fontSize: typography.size.sm, lineHeight: 20 },
  error: { fontFamily: typography.body, fontSize: typography.size.sm, lineHeight: 20 },
  input: {
    minHeight: touchTarget,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontFamily: typography.body,
    fontSize: typography.size.md,
  },
  keep: { alignItems: 'center', paddingVertical: space.sm },
});
