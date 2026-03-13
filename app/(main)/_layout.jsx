import { withLayoutContext } from 'expo-router'
import { Redirect } from 'expo-router'
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs'
import { ActivityIndicator, View } from 'react-native'
import MyNavBar from '../../components/Navigation/MyNavBar'
import theme from '../../constants/theme'
import { useSubscription } from '../../contexts/SubscriptionContext'

const { Navigator } = createMaterialTopTabNavigator()
const TopTabs = withLayoutContext(Navigator)

export default function MainLayout() {
  const { isProActive, loading } = useSubscription()

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    )
  }

  if (!isProActive) {
    return <Redirect href="/(onboarding)/paywall" />
  }

  return (
    <TopTabs
      tabBar={(props) => <MyNavBar {...props} />}
      tabBarPosition="bottom"
      screenOptions={{
        swipeEnabled: false,
        animationEnabled: true,
      }}
    >
      <TopTabs.Screen name="home" options={{ title: "Home" }} />
      <TopTabs.Screen
        name="habbit"
        options={{ title: "Habbit" }}
        swipeEnabled={false}
      />
      <TopTabs.Screen
        name="focus"
        options={{ title: "Focus" }}
        swipeEnabled={false}
      />

      <TopTabs.Screen
        name="journal"
        options={{ title: "Journal" }}
        swipeEnabled={false}
      />
    </TopTabs>
  );
}
