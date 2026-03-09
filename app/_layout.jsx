import { Stack } from 'expo-router'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AppProvider } from '../contexts/AppContext'
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet'

export default function Layout() {
  return (
    <AppProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <BottomSheetModalProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Screen name="index" />
            <Stack.Screen name="(onboarding)" options={{ animation: "fade", animationDuration: 300 }} />
            <Stack.Screen name="(main)" options={{animation:'ios_from_left', animationDuration: 300}}/>
            <Stack.Screen name="settings" options={{animation:'slide_from_right', animationDuration: 250}}/>
          </Stack>
        </BottomSheetModalProvider>
      </GestureHandlerRootView>
    </AppProvider>
  )
}

