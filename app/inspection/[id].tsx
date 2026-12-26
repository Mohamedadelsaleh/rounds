import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { useInspection, useSaveAnswers, useSubmitInspection, type Answer, type TemplateItem } from '../../src/lib/inspections';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space, touchTarget, type as typography } from '../../src/theme/tokens';

type Answers = Record<string, Answer>;

function resultColor(result: Answer['result'] | undefined, colors: { pass: string; fail: string; muted: string; raised: string }) {
  if (result === 'pass') return colors.pass;
  if (result === 'fail') return colors.fail;
  if (result === 'na') return colors.muted;
  return colors.raised;
}

export default function InspectionRunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { data, isLoading, isError, error, refetch } = useInspection(id);
  const saveAnswers = useSaveAnswers(id ?? '');
  const submit = useSubmitInspection(id ?? '');

  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const sections = data?.sections ?? [];
  const section = sections[step];
  const totalItems = sections.reduce((sum, item) => sum + item.items.length, 0);
  const answered = useMemo(() => Object.values(answers).length, [answers]);

  function setAnswer(item: TemplateItem, result: Answer['result']) {
    setAnswers((current) => ({
      ...current,
      [item.key]: { itemKey: item.key, result, note: current[item.key]?.note },
    }));
    if (item.type === 'pass_fail_note' && result === 'fail') setNoteFor(item.key);
  }

  function missingInCurrentSection(): TemplateItem[] {
    if (!section) return [];
    return section.items.filter((item) => item.required && !answers[item.key]);
  }

  async function next() {
    if (busy) return;
    const missing = missingInCurrentSection();
    if (missing.length > 0) {
      Alert.alert('Still to answer', `${missing.length} required item${missing.length > 1 ? 's' : ''} in this section.`);
      return;
    }
    setBusy(true);
    await saveAnswers.mutateAsync(Object.values(answers)).catch(() => undefined);
    setBusy(false);
    if (step < sections.length - 1) setStep(step + 1);
    else await finish();
  }

  async function finish() {
    const all = sections.flatMap((item) => item.items);
    const missing = all.filter((item) => item.required && !answers[item.key]);
    if (missing.length > 0) {
      Alert.alert('Not finished', `${missing.length} required item${missing.length > 1 ? 's are' : ' is'} still unanswered.`);
      return;
    }
    setBusy(true);
    try {
      await saveAnswers.mutateAsync(Object.values(answers));
      const result = await submit.mutateAsync();
      Alert.alert(
        'Inspection submitted',
        `${result.score.passed} passed, ${result.score.failed} failed, ${result.score.na} not applicable.`,
        [{ text: 'Done', onPress: () => router.replace('/') }],
      );
    } catch (submitError) {
      Alert.alert('Could not submit', submitError instanceof Error ? submitError.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.ground }]}>
        <ActivityIndicator color={colors.muted} />
        <Text style={{ color: colors.muted, fontFamily: typography.body }}>Opening the checklist…</Text>
      </View>
    );
  }

  if (isError || !data || !section) {
    return (
      <View style={[styles.center, { backgroundColor: colors.ground }]}>
        <Text style={[styles.title, { color: colors.text }]}>Could not open this inspection</Text>
        <Text style={{ color: colors.muted, fontFamily: typography.body, textAlign: 'center' }}>
          {error instanceof Error ? error.message : 'Something went wrong.'}
        </Text>
        <Pressable onPress={() => void refetch()} style={[styles.primary, { backgroundColor: colors.accent }]}>
          <Text style={{ color: colors.onAccent, fontFamily: typography.bodySemi }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: data.templateName }} />
      <View style={{ flex: 1, backgroundColor: colors.ground }}>
        <View style={styles.progressWrap}>
          <View style={[styles.progressTrack, { backgroundColor: colors.raised }]}>
            <View
              style={[
                styles.progressFill,
                { backgroundColor: colors.accent, width: `${Math.round((answered / Math.max(totalItems, 1)) * 100)}%` },
              ]}
            />
          </View>
          <Text style={[styles.progressLabel, { color: colors.muted }]}>
            {section.title} · {answered}/{totalItems} answered · section {step + 1} of {sections.length}
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {section.items.map((item) => {
            const answer = answers[item.key];
            return (
              <View key={item.key} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <Text style={[styles.itemLabel, { color: colors.text }]}>{item.label}</Text>
                <View style={styles.choices}>
                  {(['pass', 'fail', 'na'] as const).map((value) => {
                    const selected = answer?.result === value;
                    return (
                      <Pressable
                        key={value}
                        onPress={() => setAnswer(item, value)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${item.label}: ${value === 'na' ? 'not applicable' : value}`}
                        style={[
                          styles.choice,
                          {
                            backgroundColor: selected ? resultColor(value, colors) : colors.raised,
                            borderColor: selected ? resultColor(value, colors) : colors.line,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.choiceLabel,
                            { color: selected && value !== 'na' ? '#0E1513' : colors.text },
                          ]}
                        >
                          {value === 'na' ? 'N/A' : value === 'pass' ? 'Pass' : 'Fail'}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {noteFor === item.key || answer?.note ? (
                  <TextInput
                    value={answer?.note ?? ''}
                    onChangeText={(text) =>
                      setAnswers((current) => ({
                        ...current,
                        [item.key]: { itemKey: item.key, result: current[item.key]?.result ?? 'fail', note: text },
                      }))
                    }
                    placeholder="What is wrong?"
                    placeholderTextColor={colors.muted}
                    style={[styles.note, { color: colors.text, borderColor: colors.line, backgroundColor: colors.ground }]}
                    multiline
                  />
                ) : item.type === 'pass_fail_note' ? (
                  <Pressable onPress={() => setNoteFor(item.key)} accessibilityRole="button" accessibilityLabel="Add a note">
                    <Text style={[styles.addNote, { color: colors.muted }]}>Add a note</Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })}
        </ScrollView>

        <View style={[styles.footer, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          {step > 0 ? (
            <Pressable
              onPress={() => setStep(step - 1)}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel="Previous section"
              accessibilityState={{ disabled: busy }}
              style={[styles.secondary, { borderColor: colors.line, opacity: busy ? 0.4 : 1 }]}
            >
              <Text style={{ color: busy ? colors.muted : colors.text, fontFamily: typography.bodyMedium }}>Back</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => void next()}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel={step === sections.length - 1 ? 'Submit inspection' : 'Next section'}
            style={[styles.primary, { backgroundColor: colors.accent, opacity: busy ? 0.7 : 1, flex: 1 }]}
          >
            {busy ? (
              <ActivityIndicator color={colors.onAccent} />
            ) : (
              <Text style={{ color: colors.onAccent, fontFamily: typography.bodySemi }}>
                {step === sections.length - 1 ? 'Submit inspection' : 'Next section'}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.sm },
  title: { fontFamily: typography.bodySemi, fontSize: typography.size.md },
  progressWrap: { padding: space.lg, gap: space.sm },
  progressTrack: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  progressFill: { height: 6 },
  progressLabel: { fontFamily: typography.data, fontSize: typography.size.xs },
  content: { padding: space.lg, paddingTop: 0, gap: space.md },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.lg, gap: space.md },
  itemLabel: { fontFamily: typography.bodyMedium, fontSize: typography.size.md, lineHeight: 22 },
  choices: { flexDirection: 'row', gap: space.sm },
  choice: {
    flex: 1,
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceLabel: { fontFamily: typography.bodySemi, fontSize: typography.size.sm },
  note: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    padding: space.md,
    minHeight: 64,
    fontFamily: typography.body,
    fontSize: typography.size.sm,
    textAlignVertical: 'top',
  },
  addNote: { fontFamily: typography.body, fontSize: typography.size.xs, textDecorationLine: 'underline' },
  footer: {
    flexDirection: 'row',
    gap: space.sm,
    padding: space.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  primary: { minHeight: touchTarget + 8, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  secondary: {
    minHeight: touchTarget + 8,
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
