import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { EmptyState } from '../../src/components/EmptyState';
import { useSites, type SiteSummary } from '../../src/lib/sites';
import { useTheme } from '../../src/theme/ThemeProvider';
import { radius, space, touchTarget, type as typography } from '../../src/theme/tokens';

function score(site: SiteSummary): string {
  if (!site.lastInspection) return 'Never inspected';
  const { passed, total } = site.lastInspection.score;
  return `Last: ${passed}/${total}`;
}

function RowSkeleton({ color, line }: { color: string; line: string }) {
  return (
    <View style={[styles.row, { backgroundColor: color, borderColor: line }]}>
      <View style={{ gap: space.sm, flex: 1 }}>
        <View style={{ height: 14, width: '60%', borderRadius: radius.sm, backgroundColor: line }} />
        <View style={{ height: 11, width: '40%', borderRadius: radius.sm, backgroundColor: line }} />
      </View>
    </View>
  );
}

export default function SitesScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const { data, isLoading, isError, error, refetch, isRefetching } = useSites(query);

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.ground, padding: space.lg, gap: space.sm }}>
        {[0, 1, 2, 3].map((key) => (
          <RowSkeleton key={key} color={colors.surface} line={colors.line} />
        ))}
      </View>
    );
  }

  if (isError) {
    return (
      <View style={[styles.center, { backgroundColor: colors.ground }]}>
        <Text style={[styles.errorTitle, { color: colors.text }]}>Could not load your sites</Text>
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
      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color={colors.muted} style={{ marginRight: space.sm }} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search sites or clients"
          placeholderTextColor={colors.muted}
          style={[styles.search, { color: colors.text }]}
          accessibilityLabel="Search sites"
          autoCorrect={false}
        />
        {query ? (
          <Pressable onPress={() => setQuery('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>

      <FlatList
        data={data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: space.lg, gap: space.sm, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={colors.muted} />}
        ListEmptyComponent={
          query ? (
            <EmptyState icon="search-outline" title="Nothing matched" body="Try a shorter search, or clear it to see every site." />
          ) : (
            <EmptyState
              icon="business-outline"
              title="No sites yet"
              body="Sites you are assigned to will appear here, with the last inspection and how it scored."
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/site/${item.id}`)}
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${item.client}`}
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: pressed ? colors.raised : colors.surface, borderColor: colors.line },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={[styles.meta, { color: colors.muted }]} numberOfLines={1}>
                {item.client} · {item.address.city}
              </Text>
            </View>
            <Text style={[styles.score, { color: colors.muted }]}>{score(item)}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.sm },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    margin: space.lg,
    marginBottom: 0,
    paddingHorizontal: space.md,
    minHeight: touchTarget,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: '#CBD5D0',
  },
  search: { flex: 1, fontFamily: typography.body, fontSize: typography.size.sm, minHeight: touchTarget },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    minHeight: touchTarget + 16,
  },
  name: { fontFamily: typography.bodySemi, fontSize: typography.size.md },
  meta: { fontFamily: typography.body, fontSize: typography.size.xs },
  score: { fontFamily: typography.data, fontSize: typography.size.xs },
  errorTitle: { fontFamily: typography.bodySemi, fontSize: typography.size.md },
  errorBody: { fontFamily: typography.body, fontSize: typography.size.sm, textAlign: 'center' },
  retry: { marginTop: space.md, paddingHorizontal: space.xl, minHeight: touchTarget, justifyContent: 'center', borderRadius: radius.md },
  retryLabel: { fontFamily: typography.bodySemi, fontSize: typography.size.sm },
});
