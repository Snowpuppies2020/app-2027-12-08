import { Tabs } from 'expo-router/js-tabs';
import { Text, type ColorValue } from 'react-native';

import { useTheme } from '@/hooks/use-theme';

function Glyph({ char, color }: { char: string; color: ColorValue }) {
  return <Text style={{ color, fontSize: 18, fontWeight: '700' }}>{char}</Text>;
}

export default function TabLayout() {
  const t = useTheme();
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: t.accent,
        tabBarInactiveTintColor: t.textSecondary,
        tabBarStyle: { backgroundColor: t.background, borderTopColor: t.border },
        headerStyle: { backgroundColor: t.background },
        headerTintColor: t.text,
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: '保有銘柄', tabBarLabel: '保有', tabBarIcon: ({ color }) => <Glyph char="¥" color={color} /> }}
      />
      <Tabs.Screen
        name="calendar"
        options={{ title: '権利確定カレンダー', tabBarLabel: 'カレンダー', tabBarIcon: ({ color }) => <Glyph char="暦" color={color} /> }}
      />
      <Tabs.Screen
        name="news"
        options={{ title: 'ニュース', tabBarLabel: 'ニュース', tabBarIcon: ({ color }) => <Glyph char="報" color={color} /> }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: '設定', tabBarLabel: '設定', tabBarIcon: ({ color }) => <Glyph char="⚙" color={color} /> }}
      />
    </Tabs>
  );
}
