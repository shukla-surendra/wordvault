import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { Fraunces_600SemiBold_Italic } from '@expo-google-fonts/fraunces/600SemiBold_Italic';
import { Fraunces_700Bold } from '@expo-google-fonts/fraunces/700Bold';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { PlusJakartaSans_800ExtraBold } from '@expo-google-fonts/plus-jakarta-sans/800ExtraBold';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Tabs, ThemeProvider as NavThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, View, type ColorValue } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { FONT_FILES, ThemeProvider, useTheme } from '@/lib/theme';
import { StoreProvider, useStore } from '@/lib/store';

type IconName = keyof typeof Ionicons.glyphMap;
function icon(name: IconName, outline: IconName) {
  return function TabIcon({ color, size, focused }: { color: ColorValue; size: number; focused: boolean }) {
    return <Ionicons name={focused ? name : outline} size={size} color={color as string} />;
  };
}

function AppTabs({ fontsReady }: { fontsReady: boolean }) {
  const { loaded } = useStore();
  const { c, dark } = useTheme();

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  const navTheme = useMemo(() => {
    const base = dark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: c.bg, card: c.card, border: c.border, primary: c.tint, text: c.text } };
  }, [dark, c]);

  if (!loaded || !fontsReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <ActivityIndicator color={c.tint} />
      </View>
    );
  }
  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: c.tint,
          tabBarInactiveTintColor: c.faint,
          tabBarStyle: { backgroundColor: c.card, borderTopColor: c.border },
          tabBarLabelStyle: { fontFamily: FONT_FILES.body['600'], fontSize: 11 },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: icon('home', 'home-outline') }} />
        <Tabs.Screen name="review" options={{ title: 'Review', tabBarIcon: icon('school', 'school-outline') }} />
        <Tabs.Screen name="words" options={{ title: 'Words', tabBarIcon: icon('library', 'library-outline') }} />
        <Tabs.Screen name="add" options={{ title: 'Add', tabBarIcon: icon('add-circle', 'add-circle-outline') }} />
      </Tabs>
    </NavThemeProvider>
  );
}

function Themed({ fontsReady }: { fontsReady: boolean }) {
  const { data } = useStore();
  return (
    <ThemeProvider mode={data.settings.theme} darkStyle={data.settings.darkStyle}>
      <AppTabs fontsReady={fontsReady} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_600SemiBold_Italic,
    Fraunces_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <Themed fontsReady={fontsLoaded || !!fontError} />
      </StoreProvider>
    </SafeAreaProvider>
  );
}
