import React, { useEffect, useState } from 'react'
import { Stack } from 'expo-router'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AppProvider } from '../contexts/AppContext'
import { AuthProvider } from '../contexts/AuthContext'
import { SubscriptionProvider } from '../contexts/SubscriptionContext'
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'
import { PostHogProvider } from 'posthog-react-native'
import posthog from '../utils/posthog'
import { configureNotifications } from '../utils/notifications'
import * as SplashScreen from 'expo-splash-screen';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        await configureNotifications();
        // Add a small delay to ensure smoother transition
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (e) {
        console.warn(e);
      } finally {
        setIsReady(true);
        await SplashScreen.hideAsync();
      }
    }

    prepare();
  }, [])

  if (!isReady) {
    return null;
  }

  return (
    <PostHogProvider client={posthog}>
      <AuthProvider>
        <SubscriptionProvider>
          <AppProvider>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <BottomSheetModalProvider>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="(onboarding)" options={{ animation: "fade", animationDuration: 300 }} />
                  <Stack.Screen name="(main)" options={{ animation: 'ios_from_left', animationDuration: 300 }} />
                  <Stack.Screen name="calendar" options={{ animation: 'slide_from_bottom', animationDuration: 250 }} />
                  <Stack.Screen name="settings" options={{ animation: 'slide_from_right', animationDuration: 250 }} />
                </Stack>
              </BottomSheetModalProvider>
            </GestureHandlerRootView>
          </AppProvider>
        </SubscriptionProvider>
      </AuthProvider>
    </PostHogProvider>
  )
}
