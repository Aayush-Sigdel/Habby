import { useEffect, useState } from 'react';
import { Text, Pressable, View } from 'react-native';
import { Stack, usePathname } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { FlowProvider, initialLoad } from '@/store';
import { showFirstScreen } from '@/services/splash';
import { paper, ink, FontsReady } from '@/components/ui';
import { useMotion } from '@/components/Sprout';
import { PurchasesProvider } from '@/services/purchases';
import type { Data } from '@/domain/model';

void SplashScreen.preventAutoHideAsync().catch(() => {});
function open(): Data | null {
  try {
    return initialLoad();
  } catch {
    return null;
  }
}
function Routes() {
  const motion = useMotion();
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: motion ? 'slide_from_right' : 'none',
        contentStyle: { backgroundColor: paper },
      }}
    >
      <Stack.Screen name="index" options={{ animation: 'none' }} />
      <Stack.Screen name="(main)" options={{ animation: 'none' }} />
      <Stack.Screen name="(onboarding)/welcome" options={{ animation: 'none' }} />
    </Stack>
  );
}
export default function Layout() {
  const [loaded, error] = useFonts({
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });
  const [data, retry] = useState(open);
  // Expo Go may have the bundle but still be waiting for remote font files.
  // Use the platform fonts if the request fails or stalls, then switch in place.
  const [timedOut, setTimedOut] = useState(false);
  const waiting = !loaded && !error && !timedOut;
  useEffect(() => {
    if (!waiting) return;
    const timeout = setTimeout(() => setTimedOut(true), 2200);
    return () => clearTimeout(timeout);
  }, [waiting]);
  // Welcome and each tab signal when their content is laid out. A direct
  // link to a different route can also launch Flow without either layout.
  const path = usePathname();
  useEffect(() => {
    if (waiting || !data) return;
    if (!['/', '/welcome', '/home', '/habits', '/tasks', '/focus'].includes(path))
      showFirstScreen();
  }, [waiting, data, path]);
  if (waiting && data) return null;
  if (!data)
    return (
      <View
        onLayout={showFirstScreen}
        style={{ flex: 1, padding: 32, gap: 20, backgroundColor: paper, justifyContent: 'center' }}
      >
        <Text style={{ fontSize: 23, fontWeight: 'bold', color: ink }}>
          Flow couldn’t open your data
        </Text>
        <Text>Check your storage and app version. Your saved entries have not been replaced.</Text>
        <Pressable
          accessibilityRole="button"
          style={{ padding: 18, backgroundColor: ink, borderRadius: 16 }}
          onPress={() => retry(open())}
        >
          <Text style={{ color: 'white' }}>Try again</Text>
        </Pressable>
      </View>
    );
  return (
    <FontsReady.Provider value={loaded}>
      <FlowProvider initial={data}>
        <PurchasesProvider>
          <StatusBar style="dark" />
          <Routes />
        </PurchasesProvider>
      </FlowProvider>
    </FontsReady.Provider>
  );
}
