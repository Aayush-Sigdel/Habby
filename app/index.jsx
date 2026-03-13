import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useSubscription } from "../contexts/SubscriptionContext";

const index = () => {
  const { isProActive, loading } = useSubscription();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (isProActive) return <Redirect href="/(main)/home" />;
  return <Redirect href="/(onboarding)/welcome" />;
};

export default index;
