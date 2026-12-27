import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { useSession } from '../src/lib/session';
import { useTheme } from '../src/theme/ThemeProvider';
import { radius, space, touchTarget, type as typography } from '../src/theme/tokens';

const MIN_PASSWORD = 10;

export default function SignUpScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const signUp = useSession((state) => state.signUp);
  const sessionError = useSession((state) => state.error);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const emailLooksReal = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim());
  const passwordLongEnough = password.length >= MIN_PASSWORD;
  const matches = password.length > 0 && password === confirm;
  const canSubmit = emailLooksReal && passwordLongEnough && matches && !busy;

  async function submit() {
    if (busy) return;
    setLocalError(null);
    if (!emailLooksReal) {
      setLocalError('That does not look like an email address.');
      return;
    }
    if (!passwordLongEnough) {
      setLocalError(`Use at least ${MIN_PASSWORD} characters for the password.`);
      return;
    }
    if (!matches) {
      setLocalError('The two passwords are not the same.');
      return;
    }
    setBusy(true);
    const ok = await signUp(name, email, password);
    setBusy(false);
    if (ok) {
      router.replace('/');
      return;
    }
    // The API will not say whether the address was taken, so neither do we. The sign-in that
    // follows is what tells the truth: if the account was not created, these credentials will not
    // open it.
    setLocalError(
      sessionError ??
        'That did not sign you in. If the address already has an account, sign in with its password instead.',
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: colors.ground }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.head}>
          <Text style={[styles.brand, { color: colors.text }]}>Create an account</Text>
          <Text style={[styles.tagline, { color: colors.muted }]}>
            You start with one site of your own. Add checklists to it and the first inspection is a few taps away.
          </Text>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.muted }]}>Name</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Your name"
            placeholderTextColor={colors.muted}
            autoComplete="name"
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.line, color: colors.text }]}
            accessibilityLabel="Name"
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.muted }]}>Email</Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@company.com"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            inputMode="email"
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.line, color: colors.text }]}
            accessibilityLabel="Email"
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.muted }]}>Password</Text>
          <View style={[styles.passwordRow, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder={`At least ${MIN_PASSWORD} characters`}
              placeholderTextColor={colors.muted}
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              autoComplete="new-password"
              style={[styles.passwordInput, { color: colors.text }]}
              accessibilityLabel="Password"
            />
            <Pressable
              onPress={() => setShowPassword((value) => !value)}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              style={styles.eye}
              hitSlop={8}
            >
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={[styles.hint, { color: passwordLongEnough || password.length === 0 ? colors.muted : colors.fail }]}>
            {password.length === 0
              ? `${MIN_PASSWORD} characters or more.`
              : passwordLongEnough
                ? 'Long enough.'
                : `${MIN_PASSWORD - password.length} more character${MIN_PASSWORD - password.length === 1 ? '' : 's'}.`}
          </Text>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.muted }]}>Password again</Text>
          <TextInput
            value={confirm}
            onChangeText={setConfirm}
            placeholder="The same password"
            placeholderTextColor={colors.muted}
            secureTextEntry={!showPassword}
            autoCapitalize="none"
            autoComplete="new-password"
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.line, color: colors.text }]}
            accessibilityLabel="Password again"
            onSubmitEditing={submit}
            returnKeyType="go"
          />
          {confirm.length > 0 && !matches ? (
            <Text style={[styles.hint, { color: colors.fail }]}>These two do not match yet.</Text>
          ) : null}
        </View>

        {localError ? (
          <Text style={[styles.error, { color: colors.fail }]} accessibilityRole="alert">
            {localError}
          </Text>
        ) : null}

        <Pressable
          onPress={submit}
          disabled={!canSubmit}
          accessibilityRole="button"
          accessibilityLabel="Create account"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: canSubmit ? colors.accent : colors.raised, opacity: pressed ? 0.9 : 1 },
          ]}
        >
          {busy ? (
            <ActivityIndicator color={colors.onAccent} />
          ) : (
            <Text style={[styles.buttonLabel, { color: canSubmit ? colors.onAccent : colors.muted }]}>Create account</Text>
          )}
        </Pressable>

        <Pressable
          onPress={() => router.replace('/sign-in')}
          accessibilityRole="button"
          accessibilityLabel="I already have an account"
          style={styles.secondary}
        >
          <Text style={[styles.secondaryLabel, { color: colors.muted }]}>I already have an account</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', padding: space.xl, gap: space.lg },
  head: { gap: space.xs, marginBottom: space.lg },
  brand: { fontFamily: typography.bodySemi, fontSize: typography.size.display, letterSpacing: -0.5 },
  tagline: { fontFamily: typography.body, fontSize: typography.size.sm, lineHeight: 20 },
  field: { gap: space.xs },
  label: { fontFamily: typography.body, fontSize: typography.size.xs, textTransform: 'uppercase', letterSpacing: 0.6 },
  input: {
    minHeight: touchTarget + 8,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    paddingHorizontal: space.lg,
    fontFamily: typography.body,
    fontSize: typography.size.md,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.md,
    minHeight: touchTarget + 8,
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: space.lg,
    fontFamily: typography.body,
    fontSize: typography.size.md,
    minHeight: touchTarget + 8,
  },
  eye: { width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' },
  hint: { fontFamily: typography.body, fontSize: typography.size.xs },
  error: { fontFamily: typography.body, fontSize: typography.size.sm, lineHeight: 20 },
  button: { minHeight: touchTarget + 8, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginTop: space.sm },
  buttonLabel: { fontFamily: typography.bodySemi, fontSize: typography.size.md },
  secondary: { alignItems: 'center', paddingVertical: space.md },
  secondaryLabel: { fontFamily: typography.body, fontSize: typography.size.sm, textDecorationLine: 'underline' },
});
