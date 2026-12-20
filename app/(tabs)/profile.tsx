import Constants from 'expo-constants';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../../src/theme/ThemeProvider';
import { space, type as typography } from '../../src/theme/tokens';

export default function ProfileScreen() {
  const { colors, scheme } = useTheme();
  const version = Constants.expoConfig?.version ?? '0.0.0';

  return (
    <ScrollView style={{ backgroundColor: colors.ground }} contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Text style={[styles.label, { color: colors.muted }]}>Signed in as</Text>
        <Text style={[styles.value, { color: colors.text }]}>Not signed in yet</Text>
      </View>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Text style={[styles.label, { color: colors.muted }]}>Appearance</Text>
        <Text style={[styles.value, { color: colors.text }]}>{scheme === 'dark' ? 'Dark' : 'Light'}</Text>
      </View>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.line }]}>
        <Text style={[styles.label, { color: colors.muted }]}>Version</Text>
        <Text style={[styles.value, { color: colors.text, fontFamily: typography.data }]}>{version}</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: space.lg, gap: space.md },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: space.lg, gap: space.xs },
  label: { fontFamily: typography.body, fontSize: typography.size.xs, textTransform: 'uppercase', letterSpacing: 0.6 },
  value: { fontFamily: typography.bodyMedium, fontSize: typography.size.md },
});
