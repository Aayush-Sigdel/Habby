import { withLayoutContext } from 'expo-router'
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs'
import MyNavBar from '../../components/Navigation/MyNavBar'
import theme from '../../constants/theme'
import { AppProvider } from '../../contexts/AppContext'

const { Navigator } = createMaterialTopTabNavigator()
const TopTabs = withLayoutContext(Navigator)

export default function MainLayout() {
  return (
    <AppProvider>
      <TopTabs
        tabBar={(props) => <MyNavBar {...props} />}
        tabBarPosition="bottom"
        screenOptions={{
          swipeEnabled: false,
          animationEnabled: true,
        }}
      >
        <TopTabs.Screen name="home" options={{ title: "Home" }} />
        <TopTabs.Screen name="focus" options={{ title: "Focus" }} swipeEnabled={false} />
        <TopTabs.Screen name="habbit" options={{ title: "Habbit" }} swipeEnabled={false} />
        <TopTabs.Screen name="journal" options={{ title: "Journal" }} swipeEnabled={false} />
      </TopTabs>
    </AppProvider>
  );
}
