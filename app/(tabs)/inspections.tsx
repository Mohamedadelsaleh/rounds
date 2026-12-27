import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Image, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { EmptyState } from '../../src/components/EmptyState';
import { useInspections, type InspectionSummary } from '../../src/lib/inspections';
import { usePhotoSource } from '../../src/lib/photos';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space, type as typography } from '../../src/theme/tokens';

/** "27 Dec, 13:05" - short enough for a row, unambiguous enough to trust. */
function when(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

function RowSkeleton({ color, line }: { color: string; line: string }) {
  return (
    <View style={[styles.row, { backgroundColor: color, borderColor: line }]}>
      <View style={{ gap: space.sm, flex: 1 }}>
        <View style={{ height: 14, width: '55%', borderRadius: radius.sm, backgroundColor: line }} />
        <View style={{ height: 11, width: '35%', borderRadius: radius.sm, backgroundColor: line }} />
      </View>
    </View>
  );
}

function Thumb({ url }: { url: string | null }) {
  const source = usePhotoSource(url);
  const { colors } = useTheme();
  if (!source) return null;
  return <Image source={source} style={[styles.thumb, { borderColor: colors.line, backgroundColor: colors.raised }]} accessibilityLabel="Photo from this inspection" />;
}

function Row({ item }: { item: InspectionSummary }) {
  const { colors } = useTheme();
  const router = useRouter();
  const draft = item.status === 'draft';
  const score = item.score;
  const scoreLabel = score ? `${score.passed}/${score.total}` : draft ? 'Draft' : 'No score';

  return (
    <Pressable
      onPress={() => router.push(`/inspection/${item.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${item.siteName}, ${item.templateName}, ${scoreLabel}${item.photoCount ? `, ${item.photoCount} photo${item.photoCount > 1 ? 's' : ''}` : ''}`}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? colors.raised : colors.surface, borderColor: colors.line }]}
    >
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {item.siteName}
        </Text>
        <Text style={[styles.meta, { color: colors.muted }]} numberOfLines={1}>
          {item.templateName} · {when(item.submittedAt ?? item.startedAt)}
        </Text>
        <View style={styles.badges}>
          <Text
            style={[
              styles.badge,
              {
                color: draft ? colors.muted : colors.text,
                borderColor: colors.line,
                backgroundColor: draft ? colors.raised : colors.ground,
              },
            ]}
          >
            {scoreLabel}
          </Text>
          {item.photoCount > 0 ? (
            <View style={styles.photoBadge}>
              <Ionicons name="image-outline" size={12} color={colors.muted} />
              <Text style={[styles.badgeText, { color: colors.muted }]}>{item.photoCount}</Text>
            </View>
          ) : null}
        </View>
      </View>
      <Thumb url={item.firstPhotoUrl} />
      <Ionicons name="chevron-forward" size={16} color={colors.muted} />
    </Pressable>
  );
}

export default function InspectionsScreen() {
  const { colors } = useTheme();
  const { data, isLoading, isError, error, refetch, isRefetching } = useInspections();

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.ground, padding: space.lg, gap: space.sm }}>
        <Text style={[styles.hint, { color: colors.muted }]}>Loading your inspections…</Text>
        {[0, 1, 2, 3].map((key) => (
          <RowSkeleton key={key} color={colors.surface} line={colors.line} />
        ))}
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.ground }]}>
        <Text style={[styles.errorTitle, { color: colors.text }]}>Could not load your inspections</Text>
        <Text style={[styles.errorBody, { color: colors.muted }]}>
          {error instanceof Error ? error.message : 'Something went wrong.'}
        </Text>
        <Pressable
          onPress={() => void refetch()}
          accessibilityRole="button"
          accessibilityLabel="Try again"
          style={[styles.retry, { backgroundColor: colors.accent }]}
        >
          <Text style={[styles.retryLabel, { color: colors.onAccent }]}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <FlatList
        data={data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.muted} />}
        ListEmptyComponent={
          <EmptyState
            icon="clipboard-outline"
            title="Nothing submitted yet"
            body="Finished inspections land here, newest first, with their score and their photos."
          />
        }
        renderItem={({ item }) => <Row item={item} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.sm },
  hint: { fontFamily: typography.body, fontSize: typography.size.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
  },
  name: { fontFamily: typography.bodyMedium, fontSize: typography.size.md },
  meta: { fontFamily: typography.body, fontSize: typography.size.sm },
  badges: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: 2 },
  badge: {
    fontFamily: typography.data,
    fontSize: typography.size.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.sm,
    paddingHorizontal: space.sm,
    paddingVertical: 1,
    overflow: 'hidden',
  },
  photoBadge: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  badgeText: { fontFamily: typography.data, fontSize: typography.size.xs },
  thumb: { width: 44, height: 44, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth },
  errorTitle: { fontFamily: typography.bodySemi, fontSize: typography.size.md, textAlign: 'center' },
  errorBody: { fontFamily: typography.body, fontSize: typography.size.sm, textAlign: 'center' },
  retry: { minHeight: 44, paddingHorizontal: space.xl, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  retryLabel: { fontFamily: typography.bodySemi, fontSize: typography.size.sm },
});
