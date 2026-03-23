import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSubscription } from "../contexts/SubscriptionContext";
import { useAppContext } from "../contexts/AppContext";

const index = () => {
  const { isProActive, loading } = useSubscription();
  const { homePreferences, habits } = useAppContext();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const isValid = isProActive || homePreferences?.onboardingCompleted || habits?.length > 0;

  if (isValid) return <Redirect href="/(main)/home" />;
  return <Redirect href="/(onboarding)/welcome" />;
};

export default index;
