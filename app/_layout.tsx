import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold } from '@expo-google-fonts/barlow';
import {
  BarlowSemiCondensed_400Regular,
  BarlowSemiCondensed_600SemiBold,
} from '@expo-google-fonts/barlow-semi-condensed';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { queryClient } from '../src/lib/query';
import { useSession } from '../src/lib/session';
import { ThemeProvider, useTheme } from '../src/theme/ThemeProvider';

function Shell() {
  const { scheme, colors } = useTheme();
  const status = useSession((state) => state.status);
  const hydrate = useSession((state) => state.hydrate);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (status === 'loading') return;
    const onAuthScreen = segments[0] === 'sign-in' || segments[0] === 'sign-up';
    if (status === 'signedOut' && !onAuthScreen) router.replace('/sign-in');
    if (status === 'signedIn' && onAuthScreen) router.replace('/');
  }, [status, segments, router]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }} />
    </View>
  );
}

export default function RootLayout() {
  const [loaded] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    BarlowSemiCondensed_400Regular,
    BarlowSemiCondensed_600SemiBold,
    JetBrainsMono_500Medium,
  });

  // Nothing paints before the type is ready, so no screen ever flashes in a fallback face.
  if (!loaded) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <Shell />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
