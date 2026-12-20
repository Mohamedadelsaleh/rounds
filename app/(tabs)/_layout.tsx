import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { ThemeToggle } from '../../src/components/ThemeToggle';
import { useTheme } from '../../src/theme/ThemeProvider';
import { type as typography } from '../../src/theme/tokens';

export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={{
        headerRight: () => <ThemeToggle />,
        headerStyle: { backgroundColor: colors.ground },
        headerTitleStyle: { fontFamily: typography.bodySemi, color: colors.text },
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontFamily: typography.bodyMedium, fontSize: 12 },
        sceneStyle: { backgroundColor: colors.ground },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Sites',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="business-outline" color={typeof color === 'string' ? color : colors.muted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="inspections"
        options={{
          title: 'Inspections',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="clipboard-outline" color={typeof color === 'string' ? color : colors.muted} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person-outline" color={typeof color === 'string' ? color : colors.muted} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
