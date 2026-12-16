import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.container, { paddingTop: insets.top + 24 }]}>
      <Text style={styles.kicker}>TEMPLATE</Text>
      <Text style={styles.title}>Start here</Text>
      <Text style={styles.body}>
        Replace this screen with the app's first real screen. Keep the token file and the
        three environments in docs/PROCESS.md in place.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0C0C0D', padding: 24 },
  kicker: { color: '#F2B84B', fontSize: 12, letterSpacing: 2, marginBottom: 12 },
  title: { color: '#F5F1EC', fontSize: 34, fontWeight: '700', marginBottom: 12 },
  body: { color: '#A8A29A', fontSize: 16, lineHeight: 24 },
});
