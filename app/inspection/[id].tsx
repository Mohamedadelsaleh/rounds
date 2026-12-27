import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import {
  useDiscardInspection,
  useInspection,
  useSaveAnswers,
  useSubmitInspection,
  type Answer,
  type TemplateItem,
} from '../../src/lib/inspections';
import { captureWithCamera, pickFromLibrary, usePhotoSource, useUploadPhoto } from '../../src/lib/photos';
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
  const discard = useDiscardInspection(id ?? '');

  const [answers, setAnswers] = useState<Answers>({});
  const [step, setStep] = useState(0);
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A note is an annotation on an item, not a verdict. It lives on its own so that opening it,
  // typing in it or saving it can never change the answer the inspector chose.
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Record<string, { status: 'uploading' | 'failed'; message?: string }>>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const uploadPhoto = useUploadPhoto();

  // A submitted inspection is the record. It opens read-only: no verdict can be changed and no
  // photo can be replaced after the inspector has signed it off.
  const readOnly = data?.status === 'submitted';
  const sections = data?.sections ?? [];
  const section = sections[step];
  const totalItems = sections.reduce((sum, item) => sum + item.items.length, 0);
  const answered = useMemo(() => Object.values(answers).filter((answer) => Boolean(answer.result)).length, [answers]);

  function setAnswer(item: TemplateItem, result: Answer['result']) {
    setAnswers((current) => ({
      ...current,
      [item.key]: { itemKey: item.key, result, note: current[item.key]?.note },
    }));
    if (item.type === 'pass_fail_note' && result === 'fail') setNoteFor(item.key);
  }

  async function attach(item: TemplateItem, source: 'camera' | 'library') {
    const outcome = source === 'camera' ? await captureWithCamera() : await pickFromLibrary();
    if (!outcome.ok) {
      if (outcome.reason === 'denied') Alert.alert('Permission needed', outcome.message ?? 'Turn it on in Settings.');
      else if (outcome.reason === 'failed') Alert.alert('Could not open it', outcome.message ?? 'Try again.');
      return;
    }
    setPreviews((current) => ({ ...current, [item.key]: outcome.photo.uri }));
    setPhotos((current) => ({ ...current, [item.key]: { status: 'uploading' } }));
    try {
      const uploaded = await uploadPhoto.upload(outcome.photo);
      setAnswers((current) => ({
        ...current,
        [item.key]: {
          itemKey: item.key,
          result: current[item.key]?.result,
          note: current[item.key]?.note ?? notes[item.key],
          photoUrls: [uploaded.url],
        },
      }));
      setPhotos((current) => {
        const next = { ...current };
        delete next[item.key];
        return next;
      });
    } catch (error) {
      setPhotos((current) => ({
        ...current,
        [item.key]: { status: 'failed', message: error instanceof Error ? error.message : 'The upload did not finish.' },
      }));
    }
  }

  /** Everything worth sending: a verdict where one was chosen, a note where one was written. */
  function buildResponses(): Answer[] {
    const keys = new Set([...Object.keys(answers), ...Object.keys(notes)]);
    return [...keys].map((key) => {
      const answer = answers[key];
      const note = notes[key] ?? answer?.note;
      return { itemKey: key, result: answer?.result, note: note || undefined, photoUrls: answer?.photoUrls };
    });
  }

  function missingInCurrentSection(): TemplateItem[] {
    if (!section) return [];
    return section.items.filter((item) => {
      if (!item.required) return false;
      if (item.type === 'photo') return (answers[item.key]?.photoUrls?.length ?? 0) === 0;
      return !answers[item.key]?.result;
    });
  }

  async function next() {
    if (busy) return;
    const missing = missingInCurrentSection();
    if (missing.length > 0) {
      Alert.alert('Still to answer', `${missing.length} required item${missing.length > 1 ? 's' : ''} in this section.`);
      return;
    }
    setBusy(true);
    await saveAnswers.mutateAsync(buildResponses()).catch(() => undefined);
    setBusy(false);
    if (step < sections.length - 1) setStep(step + 1);
    else await finish();
  }

  function confirmDiscard() {
    Alert.alert('Discard this draft?', 'The answers and photos in it are deleted. A submitted inspection cannot be discarded.', [
      { text: 'Keep it', style: 'cancel' },
      {
        text: 'Discard',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await discard.mutateAsync();
              router.back();
            } catch (discardError) {
              Alert.alert('Could not discard it', discardError instanceof Error ? discardError.message : 'Try again.');
            }
          })();
        },
      },
    ]);
  }

  async function finish() {
    const all = sections.flatMap((item) => item.items);
    const missing = all.filter((item) => {
      if (!item.required) return false;
      if (item.type === 'photo') return (answers[item.key]?.photoUrls?.length ?? 0) === 0;
      return !answers[item.key]?.result;
    });
    if (missing.length > 0) {
      Alert.alert('Not finished', `${missing.length} required item${missing.length > 1 ? 's are' : ' is'} still unanswered.`);
      return;
    }
    setBusy(true);
    try {
      await saveAnswers.mutateAsync(buildResponses());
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
      <Stack.Screen
        options={{
          headerShown: true,
          title: data.templateName,
          headerRight: readOnly
            ? undefined
            : () => (
                <Pressable
                  onPress={confirmDiscard}
                  accessibilityRole="button"
                  accessibilityLabel="Discard this draft"
                  hitSlop={8}
                >
                  <Text style={{ color: colors.fail, fontFamily: typography.bodyMedium, fontSize: typography.size.sm }}>Discard</Text>
                </Pressable>
              ),
        }}
      />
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
                {item.type === 'photo' ? (
                  <View style={{ gap: space.sm }}>
                    {previews[item.key] ? (
                      <Image
                        source={{ uri: previews[item.key] }}
                        style={[styles.photo, { borderColor: colors.line, backgroundColor: colors.raised }]}
                        accessibilityLabel={`${item.label}, photo taken`}
                      />
                    ) : (
                      <StoredPhoto url={answer?.photoUrls?.[0]} label={item.label} />
                    )}
                    {photos[item.key]?.status === 'uploading' ? (
                      <View style={[styles.photoStatus, { backgroundColor: colors.raised }]}>
                        <ActivityIndicator color={colors.muted} />
                        <Text style={[styles.muted, { color: colors.muted }]}>Uploading the photo…</Text>
                      </View>
                    ) : photos[item.key]?.status === 'failed' ? (
                      <View style={[styles.photoStatus, { backgroundColor: colors.raised, borderColor: colors.fail, borderWidth: StyleSheet.hairlineWidth }]}>
                        <Text style={[styles.muted, { color: colors.fail }]}>
                          {photos[item.key]?.message ?? 'The upload did not finish.'}
                        </Text>
                      </View>
                    ) : null}
                    {readOnly ? null : (
                    <View style={styles.choices}>
                      <Pressable
                        onPress={() => void attach(item, 'camera')}
                        disabled={photos[item.key]?.status === 'uploading'}
                        accessibilityRole="button"
                        accessibilityLabel={`Take the photo for ${item.label}`}
                        accessibilityState={{ disabled: photos[item.key]?.status === 'uploading', busy: photos[item.key]?.status === 'uploading' }}
                        style={[styles.choice, { backgroundColor: colors.accent, borderColor: colors.accent, flex: 1 }]}
                      >
                        <Text style={[styles.choiceLabel, { color: colors.onAccent }]}>
                          {answer?.photoUrls?.length ? 'Retake' : 'Take photo'}
                        </Text>
                      </Pressable>
                      <Pressable
                        onPress={() => void attach(item, 'library')}
                        disabled={photos[item.key]?.status === 'uploading'}
                        accessibilityRole="button"
                        accessibilityLabel={`Choose a photo for ${item.label}`}
                        accessibilityState={{ disabled: photos[item.key]?.status === 'uploading' }}
                        style={[styles.choice, { backgroundColor: colors.raised, borderColor: colors.line, flex: 1 }]}
                      >
                        <Text style={[styles.choiceLabel, { color: colors.text }]}>Choose</Text>
                      </Pressable>
                    </View>
                    )}
                    {readOnly ? null : photos[item.key]?.status === 'failed' ? (
                      <Pressable onPress={() => void attach(item, 'library')} accessibilityRole="button" accessibilityLabel="Try the upload again">
                        <Text style={[styles.muted, { color: colors.accent }]}>Try again</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : readOnly ? (
                  <View style={[styles.verdict, { borderColor: colors.line, backgroundColor: colors.raised }]}>
                    <Text style={[styles.choiceLabel, { color: resultColor(answer?.result, colors) }]}>
                      {answer?.result === 'pass'
                        ? 'Pass'
                        : answer?.result === 'fail'
                          ? 'Fail'
                          : answer?.result === 'na'
                            ? 'Not applicable'
                            : 'Not answered'}
                    </Text>
                  </View>
                ) : (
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
                )}

                {item.type === 'photo' ? null : readOnly ? (
                  answer?.note ? (
                    <Text style={[styles.muted, { color: colors.text }]}>{answer.note}</Text>
                  ) : null
                ) : noteFor === item.key || notes[item.key] !== undefined || answer?.note ? (
                  <TextInput
                    value={notes[item.key] ?? answer?.note ?? ''}
                    onChangeText={(text) => setNotes((current) => ({ ...current, [item.key]: text }))}
                    placeholder="Anything to record here"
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

        {readOnly ? (
          <View style={[styles.footer, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text style={[styles.muted, { color: colors.muted, flex: 1 }]}>
              Submitted {data.submittedAt ? new Date(data.submittedAt).toLocaleString() : ''}
              {data.score ? ` · ${data.score.passed} passed, ${data.score.failed} failed, ${data.score.na} n/a` : ''}
            </Text>
          </View>
        ) : (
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
        )}
      </View>
    </>
  );
}

/** The photo as the server has it, for a draft reopened or an inspection already submitted. */
function StoredPhoto({ url, label }: { url: string | null | undefined; label: string }) {
  const { colors } = useTheme();
  const source = usePhotoSource(url);
  if (!source) return null;
  return (
    <Image
      source={source}
      style={[styles.photo, { borderColor: colors.line, backgroundColor: colors.raised }]}
      accessibilityLabel={`${label}, stored photo`}
    />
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
  photo: { width: '100%', height: 180, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  muted: { fontFamily: typography.body, fontSize: typography.size.sm, lineHeight: 20 },
  photoStatus: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md },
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
  verdict: {
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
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
