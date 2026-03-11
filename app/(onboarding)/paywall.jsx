import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Alert,
  ActivityIndicator,
} from "react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  FadeIn,
  ZoomIn,
} from "react-native-reanimated";
import LottieView from "lottie-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Check, Zap } from "lucide-react-native";
import { haptics } from "../../utils/haptics";
import { useSubscription } from "../../contexts/SubscriptionContext";
import theme from "../../constants/theme";

const { width } = Dimensions.get("window");

const FEATURES = [
  { icon: Zap, text: "Full streak history" },
  { icon: Zap, text: "Focus presets" },
  { icon: Zap, text: "Unlimited journal & reminders" },
];

const PLANS = [
  {
    id: "annual",
    title: "12 months plan",
    totalPrice: "29.99 US$",
    period: "every year",
    breakdownPrice: "2.50 US$",
    breakdownPeriod: "per month",
    isBestOffer: true,
  },
  {
    id: "six_month",
    title: "6 months plan",
    totalPrice: "19.99 US$",
    period: "every 6 months",
    breakdownPrice: "3.33 US$",
    breakdownPeriod: "per month",
  },
  {
    id: "monthly",
    title: "1 month plan",
    totalPrice: "4.99 US$",
    period: "every month",
    breakdownPrice: "1.25 US$",
    breakdownPeriod: "per week",
  },
];

export default function Paywall() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    currentOffering,
    purchasePackage,
    restorePurchases,
    loading,
    isRevenueCatReady,
  } = useSubscription();
  const [selectedPlan, setSelectedPlan] = useState("annual");
  const [busy, setBusy] = useState(false);

  const PLAN_TO_OFFERING_FIELD = {
    annual: "annual",
    six_month: "sixMonth",
    monthly: "monthly",
  };

  // Map local plan IDs to RevenueCat package identifiers
  const PLAN_TO_RC_ID = {
    annual: "$rc_annual",
    six_month: "$rc_six_month",
    monthly: "$rc_monthly",
  };

  const getSelectedPackage = () => {
    const offeringKey = PLAN_TO_OFFERING_FIELD[selectedPlan];
    if (offeringKey && currentOffering?.[offeringKey]) {
      return currentOffering[offeringKey];
    }

    const rcId = PLAN_TO_RC_ID[selectedPlan];
    return currentOffering?.availablePackages?.find((pkg) => {
      if (pkg.identifier === rcId) return true;
      if (pkg.product?.identifier === rcId) return true;
      return false;
    });
  };

  const handleSelect = (id) => {
    haptics.selection();
    setSelectedPlan(id);
  };

  const handleSubscribe = async () => {
    if (!isRevenueCatReady) {
      Alert.alert(
        "Purchases not ready",
        "RevenueCat is still initializing. Please wait a moment and try again.",
      );
      return;
    }

    if (!currentOffering) {
      Alert.alert(
        "Plans unavailable",
        "Subscription plans are not loaded yet. Please try again in a few seconds.",
      );
      return;
    }

    haptics.medium();
    setBusy(true);
    try {
      const pkg = getSelectedPackage();

      if (!pkg) {
        const availableIds =
          currentOffering.availablePackages?.map((p) => p.identifier).join(", ") || "none";
        console.warn(
          "RevenueCat package not found for:",
          selectedPlan,
          "available:",
          availableIds,
        );
        Alert.alert(
          "Plan unavailable",
          "The selected plan is not configured in RevenueCat yet.",
        );
        return;
      }

      const isPro = await purchasePackage(pkg);
      if (isPro) {
        router.replace("/(main)/home");
      } else {
        Alert.alert("Purchase pending", "Subscription is not active yet.");
      }
    } catch (e) {
      if (!e.userCancelled) {
        Alert.alert("Purchase failed", e?.message || "Unknown error");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    haptics.soft();
    setBusy(true);
    try {
      const isPro = await restorePurchases();
      if (isPro) {
        Alert.alert("Restored!", "Your subscription has been restored.");
        router.replace("/(main)/home");
      } else {
        Alert.alert("Nothing found", "No active subscription to restore.");
      }
    } catch (e) {
      Alert.alert("Restore failed", e.message);
    } finally {
      setBusy(false);
    }
  };

  const isSubscribeDisabled = busy || loading || !isRevenueCatReady;
  const ctaLabel = loading || !isRevenueCatReady ? "Preparing checkout..." : "Subscribe & Continue";

  return (
    <View style={styles.root}>
      {/* Dark content for the pink background */}
      <StatusBar barStyle="dark-content" backgroundColor="#FFBBD0" />

      <View
        showsVerticalScrollIndicator={false}
        bounces={false}
        contentContainerStyle={{ paddingBottom: 200 + insets.bottom }}
        style={styles.scrollContainer}
      >
        {/* ── Pink Header Section ── */}
        <Animated.View entering={FadeIn.duration(500)} style={styles.header}>
          <View style={[styles.headerContent, { paddingTop: insets.top + 20 }]}>
            <Animated.Text
              entering={FadeInDown.delay(100).duration(500)}
              style={styles.headerTitle}
            >
              Choose your{"\n"}Forge plan:
            </Animated.Text>

            

            <Animated.View
              entering={FadeInDown.delay(240).duration(500)}
              style={styles.featureList}
            >
              {FEATURES.map((feat, i) => (
                <View key={i} style={styles.featureItem}>
                  <feat.icon size={20} color="#000000" fill="#000000" />
                  <Text style={styles.featureText}>{feat.text}</Text>
                </View>
              ))}
            </Animated.View>
          </View>
        </Animated.View>

        {/* ── White Overlapping Sheet & Plans ── */}
        <Animated.View
          entering={FadeInUp.delay(300).duration(600)}
          style={styles.sheetContainer}
        >
          {PLANS.map((plan, index) => {
            const isSelected = selectedPlan === plan.id;

            return (
              <Animated.View
                key={plan.id}
                entering={FadeInUp.delay(400 + index * 100).duration(500)}
              >
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => handleSelect(plan.id)}
                  style={[
                    styles.planCard,
                    isSelected && styles.planCardSelected,
                  ]}
                >
                  {/* Badge */}
                  {plan.isBestOffer && (
                    <View style={styles.bestOfferBadge}>
                      <Text style={styles.bestOfferText}>🔥 BEST OFFER</Text>
                    </View>
                  )}

                  <View style={styles.cardContent}>
                    {/* Left Column: Total Price */}
                    <View style={styles.cardLeft}>
                      <Text style={styles.planTitle}>{plan.title}</Text>
                      <Text style={styles.totalPrice}>{plan.totalPrice}</Text>
                      <Text style={styles.periodText}>{plan.period}</Text>
                    </View>

                    {/* Right Column: Breakdown & Checkmark */}
                    <View style={styles.cardRight}>
                      <View
                        style={[
                          styles.radioCircle,
                          isSelected && styles.radioCircleSelected,
                        ]}
                      >
                        {isSelected && (
                          <Check size={14} color="#FFFFFF" strokeWidth={4} />
                        )}
                      </View>
                      <View style={styles.breakdownArea}>
                        <Text style={styles.breakdownPrice}>
                          {plan.breakdownPrice}
                        </Text>
                        <Text style={styles.periodText}>
                          {plan.breakdownPeriod}
                        </Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </Animated.View>
      </View>

      <Animated.View
        entering={FadeInUp.delay(700).duration(500)}
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 24) }]}
      >
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={handleSubscribe}
          activeOpacity={0.85}
          disabled={isSubscribeDisabled}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>{ctaLabel}</Text>
          )}
        </TouchableOpacity>

        {!currentOffering ? (
          <Text style={styles.helperText}>Loading subscription plans...</Text>
        ) : null}

        <TouchableOpacity
          onPress={handleRestore}
          style={styles.restoreButton}
          disabled={isSubscribeDisabled}
        >
          <Text style={styles.restoreText}>Restore Purchases</Text>
        </TouchableOpacity>

      

        {/* {DEV_SKIP_ENABLED && (
          <TouchableOpacity
            onPress={() => {
              haptics.soft();
              router.replace("/(main)/home");
            }}
            style={styles.devSkipButton}
          >
            <Text style={styles.devSkipText}>⚠️ Skip Paywall (Dev Only)</Text>
          </TouchableOpacity>
        )} */}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "#F3F4F6", // Light gray behind the sheet to match the card borders
  },
  scrollContainer: {
    flex: 1,
  },

  /* ── Header Area ── */
  header: {
    backgroundColor: "#FFBBD0", // Pastel pink from the reference image
    paddingBottom: 60, // Extra space for the overlap
  },
  headerContent: {
    paddingHorizontal: 32,
    paddingBottom: 20,
  },
  heroLottieWrap: {
    width: "100%",
    height: Math.min(width * 0.42, 170),
    marginBottom: 14,
  },
  heroLottie: {
    width: "100%",
    height: "100%",
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 6,
  },
  mascotSmall: {
    width: 50,
    height: 50,
  },
  proBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.08)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 100,
  },
  proBadgeText: {
    fontSize: 12,
    fontWeight: "800",
    color: "#000000",
    marginLeft: 4,
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 42,
    fontWeight: "900",
    color: "#000000",
    lineHeight: 46,
    letterSpacing: -1,
    marginBottom: 24,
  },
  featureList: {
    gap: 14,
  },
  featureItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  featureText: {
    fontSize: 18,
    fontWeight: "500",
    color: "#000000",
  },

  /* ── Sheet & Plan Cards ── */
  sheetContainer: {
    backgroundColor: "#F3F4F6", // Match root bg
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    marginTop: -40, // Negative margin creates the overlap effect
    paddingHorizontal: 20,
    paddingTop: 32,
    gap: 12,
  },
  planCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB", // Light gray unselected border
  },
  planCardSelected: {
    borderColor: "#000000", // Stark black selected border
    backgroundColor: "#FFFFFF",
  },
  bestOfferBadge: {
    position: "absolute",
    top: -14,
    left: 20,
    backgroundColor: "#FFD700",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#000000",
    zIndex: 10,
  },
  bestOfferText: {
    fontSize: 11,
    fontWeight: "900",
    color: "#000000",
    letterSpacing: 0.5,
  },
  cardContent: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cardLeft: {
    flex: 1,
    justifyContent: "center",
  },
  planTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#000000",
    marginBottom: 8,
    letterSpacing: -0.5,
  },
  totalPrice: {
    fontSize: 20,
    fontWeight: "700",
    color: "#000000",
    marginBottom: 2,
  },
  periodText: {
    fontSize: 13,
    color: "#6B7280",
    fontWeight: "500",
  },
  cardRight: {
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  radioCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  radioCircleSelected: {
    backgroundColor: "#000000",
    borderColor: "#000000",
  },
  breakdownArea: {
    alignItems: "flex-end",
    marginTop: 12,
  },
  breakdownPrice: {
    fontSize: 16,
    fontWeight: "600",
    color: "#000000",
    marginBottom: 2,
  },

  /* ── Footer / CTA ── */
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#F3F4F6", // Blend with the sheet
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  primaryButton: {
    backgroundColor: "#000000",
    paddingVertical: 20,
    borderRadius: 30,
    alignItems: "center",
    marginBottom: 16,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  restoreButton: {
    alignItems: "center",
    marginBottom: 8,
  },
  restoreText: {
    color: "#6B7280",
    fontSize: 13,
    fontWeight: "600",
  },
  helperText: {
    textAlign: "center",
    color: "#6B7280",
    fontSize: 12,
    marginBottom: 8,
  },
  secondaryButton: {
    alignItems: "center",
    marginBottom: 20,
  },
  secondaryButtonText: {
    color: "#000000",
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  legalDisclaimer: {
    fontSize: 10.5,
    color: "#6B7280",
    textAlign: "center",
    lineHeight: 16,
    paddingHorizontal: 10,
  },
  devSkipButton: {
    marginTop: 16,
    alignItems: "center",
    paddingVertical: 10,
  },
  devSkipText: {
    fontSize: 12,
    color: "#EF4444", // Red so it stands out to you as a dev tool
    fontWeight: "700",
  },
});
