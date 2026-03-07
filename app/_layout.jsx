import { Stack } from 'expo-router'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { AppProvider } from '../contexts/AppContext'

export default function Layout() {
  return (
    <AppProvider>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="(main)" options={{animation:'ios_from_left', animationDuration: 300}}/>
        </Stack>
      </GestureHandlerRootView>
    </AppProvider>
  )
}

