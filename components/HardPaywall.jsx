import React from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import RevenueCatUI from "react-native-purchases-ui";
import theme from "../constants/theme";
import { useSubscription } from "../contexts/SubscriptionContext";

export default function HardPaywall({ onPurchaseCompleted, onRestoreCompleted }) {
  const { isRevenueCatReady, loading } = useSubscription();

  if (!isRevenueCatReady || loading) {
    return (
      <View style={styles.loaderWrap}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  return (
    <RevenueCatUI.Paywall
      style={styles.paywall}
      options={{ displayCloseButton: false }}
      onPurchaseCompleted={onPurchaseCompleted}
      onRestoreCompleted={onRestoreCompleted}
    />
  );
}

const styles = StyleSheet.create({
  loaderWrap: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: theme.colors.background,
  },
  paywall: {
    flex: 1,
  },
});
