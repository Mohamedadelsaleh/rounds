import { Ionicons } from '@expo/vector-icons';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useStartInspection } from '../../src/lib/inspections';
import { useSite } from '../../src/lib/sites';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space, touchTarget, type as typography } from '../../src/theme/tokens';

export default function SiteDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();
  const { data, isLoading, isError, error, refetch } = useSite(id);
  const startInspection = useStartInspection();
  // One pending start at a time, and we remember which card asked for it. The mutation's own
  // isPending is shared by every card, so using it per card made all of them load at once.
  const [startingId, setStartingId] = useState<string | null>(null);
  // This screen stays mounted under the run screen, so "pending" has to be tied to being on
  // screen. Coming back from the run screen means the tap is over: every card goes idle again.
  const onScreen = useRef(true);
  useFocusEffect(
    useCallback(() => {
      onScreen.current = true;
      setStartingId(null);
      return () => {
        onScreen.current = false;
      };
    }, []),
  );

  async function start(templateId: string) {
    if (!id || startingId) return;
    setStartingId(templateId);
    try {
      const draft = await startInspection.mutateAsync({ siteId: id, templateId });
      // Still not cleared on success: the screen is navigating away and a second tap during the
      // transition must not fire a second request. The focus effect clears it on the way back.
      if (!onScreen.current) return;
      router.push(`/inspection/${draft.id}`);
    } catch (startError) {
      if (!onScreen.current) return;
      setStartingId(null);
      Alert.alert('Could not start', startError instanceof Error ? startError.message : 'Try again.');
    }
  }

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.ground }]}>
        <ActivityIndicator color={colors.muted} />
        <Text style={[styles.muted, { color: colors.muted }]}>Loading the site…</Text>
      </View>
    );
  }

  if (isError || !data) {
    return (
      <View style={[styles.center, { backgroundColor: colors.ground }]}>
        <Text style={[styles.title, { color: colors.text }]}>Could not load this site</Text>
        <Text style={[styles.muted, { color: colors.muted }]}>
          {error instanceof Error ? error.message : 'Something went wrong.'}
        </Text>
        <Pressable
          onPress={() => void refetch()}
          accessibilityRole="button"
          accessibilityLabel="Try again"
          style={[styles.primary, { backgroundColor: colors.accent }]}
        >
          <Text style={[styles.primaryLabel, { color: colors.onAccent }]}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const last = data.lastInspection;

  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: data.name }} />
      <ScrollView style={{ backgroundColor: colors.ground }} contentContainerStyle={styles.content}>
        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Client</Text>
          <Text style={[styles.value, { color: colors.text }]}>{data.client}</Text>
          <Text style={[styles.muted, { color: colors.muted }]}>
            {data.address.line1}, {data.address.city}
            {data.address.region ? `, ${data.address.region}` : ''}
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Last inspection</Text>
          {last ? (
            <Text style={[styles.value, { color: colors.text, fontFamily: typography.data }]}>
              {new Date(last.submittedAt).toLocaleDateString()} · {last.score.passed}/{last.score.total}
            </Text>
          ) : (
            <Text style={[styles.value, { color: colors.text }]}>Never inspected</Text>
          )}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>Checklists</Text>
        {data.templates.length === 0 ? (
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            <Text style={[styles.muted, { color: colors.muted }]}>No checklist templates are published yet.</Text>
          </View>
        ) : (
          data.templates.map((template) => {
            const isStarting = startingId === template.id;
            const isBlocked = startingId !== null && !isStarting;
            return (
              <View key={template.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
                <View style={styles.rowBetween}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.value, { color: colors.text }]}>{template.name}</Text>
                    <Text style={[styles.muted, { color: colors.muted }]}>
                      {template.sections} sections · {template.items} items · v{template.version}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: colors.raised }]}>
                    <Text style={[styles.badgeLabel, { color: colors.muted }]}>v{template.version}</Text>
                  </View>
                </View>
                <Pressable
                  onPress={() => void start(template.id)}
                  disabled={startingId !== null}
                  accessibilityRole="button"
                  accessibilityLabel={`Start ${template.name}`}
                  accessibilityState={{ disabled: startingId !== null, busy: isStarting }}
                  style={({ pressed }) => [
                    styles.startButton,
                    {
                      backgroundColor: isStarting
                        ? colors.accent
                        : isBlocked
                          ? colors.raised
                          : pressed
                            ? colors.raised
                            : colors.accent,
                    },
                  ]}
                >
                  {isStarting ? (
                    <ActivityIndicator color={colors.onAccent} />
                  ) : (
                    <Text style={[styles.startLabel, { color: isBlocked ? colors.muted : colors.onAccent }]}>
                      Start inspection
                    </Text>
                  )}
                </Pressable>
              </View>
            );
          })
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.sm },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.lg, gap: space.xs },
  label: { fontFamily: typography.body, fontSize: typography.size.xs, textTransform: 'uppercase', letterSpacing: 0.6 },
  value: { fontFamily: typography.bodyMedium, fontSize: typography.size.md },
  muted: { fontFamily: typography.body, fontSize: typography.size.sm, lineHeight: 20 },
  title: { fontFamily: typography.bodySemi, fontSize: typography.size.md },
  sectionTitle: { fontFamily: typography.bodySemi, fontSize: typography.size.lg, marginTop: space.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  badge: { paddingHorizontal: space.sm, paddingVertical: 2, borderRadius: radius.pill },
  badgeLabel: { fontFamily: typography.data, fontSize: typography.size.xs },
  startButton: { minHeight: touchTarget, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', marginTop: space.md },
  startLabel: { fontFamily: typography.bodySemi, fontSize: typography.size.sm },
  primary: { marginTop: space.md, paddingHorizontal: space.xl, minHeight: touchTarget, justifyContent: 'center', borderRadius: radius.md },
  primaryLabel: { fontFamily: typography.bodySemi, fontSize: typography.size.sm },
});
