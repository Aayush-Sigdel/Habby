import React, { useState, useEffect } from "react";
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
} from "react-native-reanimated";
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
  { icon: Zap, text: "Unlimited habits & reminders" },
];

const PLANS = [
  {
    id: "annual",
    title: "12 MONTHS",
    totalPrice: "$29.99",
    period: "PER YEAR",
    breakdownPrice: "$2.50",
    breakdownPeriod: "PER MONTH",
    isBestOffer: true,
  },
  {
    id: "six_month",
    title: "6 MONTHS",
    totalPrice: "$19.99",
    period: "PER 6 MONTHS",
    breakdownPrice: "$3.33",
    breakdownPeriod: "PER MONTH",
  },
  {
    id: "monthly",
    title: "1 MONTH",
    totalPrice: "$4.99",
    period: "PER MONTH",
    breakdownPrice: "$1.25",
    breakdownPeriod: "PER WEEK",
  },
];

// RC offering shorthand keys
const PLAN_TO_OFFERING_FIELD = {
  annual: "annual",
  six_month: "sixMonth",
  monthly: "monthly",
};

// All possible package/product identifiers per plan
const PLAN_TO_RC_IDS = {
  annual: ["$rc_annual", "yearly", "annual"],
  six_month: ["$rc_six_month", "six_month", "sixmonth"],
  monthly: ["$rc_monthly", "monthly"],
};

export default function Paywall() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    isProActive,
    currentOffering,
    purchasePackage,
    restorePurchases,
    loading,
    isRevenueCatReady,
  } = useSubscription();

  const [selectedPlan, setSelectedPlan] = useState("annual");
  const [busy, setBusy] = useState(false);

  // If user already has an active entitlement, skip paywall immediately.
  useEffect(() => {
    if (isProActive) {
      router.replace("/(main)/home");
    }
  }, [isProActive, router]);

  const getSelectedPackage = () => {
    if (!currentOffering) return null;
    const offeringKey = PLAN_TO_OFFERING_FIELD[selectedPlan];
    if (offeringKey && currentOffering[offeringKey]) {
      return currentOffering[offeringKey];
    }
    const ids = (PLAN_TO_RC_IDS[selectedPlan] ?? []).map((s) =>
      s.toLowerCase(),
    );
    return (
      currentOffering.availablePackages?.find((pkg) => {
        const pkgId = String(pkg.identifier ?? "").toLowerCase();
        const productId = String(pkg.product?.identifier ?? "").toLowerCase();
        return ids.some((id) => pkgId === id || productId === id);
      }) ?? null
    );
  };

  const handleSubscribe = async () => {
    if (isProActive) {
      router.replace("/(main)/home");
      return;
    }
    if (!isRevenueCatReady) {
      Alert.alert(
        "NOT READY",
        "RevenueCat is still initializing. Try again in a moment.",
      );
      return;
    }
    if (!currentOffering) {
      Alert.alert(
        "PLANS UNAVAILABLE",
        "Subscription plans failed to load. Please try again.",
      );
      return;
    }
    const pkg = getSelectedPackage();
    if (!pkg) {
      const ids =
        currentOffering.availablePackages
          ?.map((p) => p.identifier)
          .join(", ") || "none";
      console.warn("RC: no package for", selectedPlan, "available:", ids);
      Alert.alert(
        "PLAN UNAVAILABLE",
        "This plan is not configured in RevenueCat yet.",
      );
      return;
    }
    haptics.medium();
    setBusy(true);
    try {
      await purchasePackage(pkg);
    } catch (e) {
      if (!e.userCancelled) {
        Alert.alert("PURCHASE FAILED", e?.message || "Unknown error");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    if (isProActive) {
      router.replace("/(main)/home");
      return;
    }
    haptics.soft();
    setBusy(true);
    try {
      const isPro = await restorePurchases();
      if (!isPro) {
        Alert.alert(
          "NOTHING FOUND",
          "No active subscription found to restore.",
        );
      }
    } catch (e) {
      Alert.alert("RESTORE FAILED", e?.message || "Unknown error");
    } finally {
      setBusy(false);
    }
  };

  const isDisabled = busy || loading || !isRevenueCatReady;
  const ctaLabel =
    !isRevenueCatReady || loading ? "INITIALIZING..." : "SUBSCRIBE & CONTINUE";

  return (
    <View style={styles.root}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={theme.colors.accent}
      />

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={{ paddingBottom: 160 }}
      >
        {/* ── Pink Header ── */}
        <Animated.View entering={FadeIn.duration(500)} style={styles.header}>
          <View style={[styles.headerContent, { paddingTop: insets.top + 20 }]}>
            <Animated.Text
              entering={FadeInDown.delay(100).duration(500)}
              style={styles.headerTitle}
            >
              UPGRADE{"\n"}YOUR FORGE.
            </Animated.Text>
            <Animated.View
              entering={FadeInDown.delay(240).duration(500)}
              style={styles.featureList}
            >
              {FEATURES.map((feat, i) => (
                <View key={i} style={styles.featureItem}>
                  <feat.icon
                    size={18}
                    color={theme.colors.textPrimary}
                    strokeWidth={3}
                  />
                  <Text style={styles.featureText}>
                    {feat.text.toUpperCase()}
                  </Text>
                </View>
              ))}
            </Animated.View>
          </View>
        </Animated.View>

        {/* ── Plan Cards ── */}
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
                  onPress={() => {
                    haptics.selection();
                    setSelectedPlan(plan.id);
                  }}
                  style={[
                    styles.planCard,
                    isSelected && styles.planCardSelected,
                  ]}
                >
                  {plan.isBestOffer && (
                    <View style={styles.bestOfferBadge}>
                      <Text style={styles.bestOfferText}>🔥 BEST OFFER</Text>
                    </View>
                  )}
                  <View style={styles.cardContent}>
                    <View style={styles.cardLeft}>
                      <Text style={styles.planTitle}>{plan.title}</Text>
                      <Text style={styles.totalPrice}>{plan.totalPrice}</Text>
                      <Text style={styles.periodText}>{plan.period}</Text>
                    </View>
                    <View style={styles.cardRight}>
                      <View
                        style={[
                          styles.radioCircle,
                          isSelected && styles.radioCircleSelected,
                        ]}
                      >
                        {isSelected && (
                          <Check
                            size={14}
                            color={theme.colors.surface}
                            strokeWidth={4}
                          />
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
      </ScrollView>

      {/* ── Footer CTA ── */}
      <Animated.View
        entering={FadeInUp.delay(700).duration(500)}
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}
      >
        <TouchableOpacity
          style={[styles.primaryButton, isDisabled && { opacity: 0.6 }]}
          onPress={handleSubscribe}
          activeOpacity={0.85}
          disabled={isDisabled}
        >
          {busy ? (
            <ActivityIndicator color={theme.colors.surface} />
          ) : (
            <Text style={styles.primaryButtonText}>{ctaLabel}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleRestore}
          style={styles.restoreButton}
          disabled={isDisabled}
          activeOpacity={0.8}
        >
          <Text style={styles.restoreText}>RESTORE PURCHASES</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  scrollContainer: { flex: 1 },

  header: { backgroundColor: theme.colors.accent, paddingBottom: 40 },
  headerContent: { paddingHorizontal: 24, paddingBottom: 20 },
  headerTitle: {
    fontSize: 40,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    lineHeight: 40,
    letterSpacing: -1.5,
    marginBottom: 20,
  },
  featureList: { gap: 10 },
  featureItem: { flexDirection: "row", alignItems: "center", gap: 10 },
  featureText: {
    fontSize: 13,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },

  sheetContainer: {
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    marginTop: 0,
    paddingHorizontal: 20,
    paddingTop: 24,
    gap: 12,
    borderTopWidth: 4,
    borderColor: theme.colors.textPrimary,
  },
  planCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 14,
    padding: 16,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  planCardSelected: {
    backgroundColor: theme.colors.primaryBg,
    borderColor: theme.colors.primary,
  },
  bestOfferBadge: {
    position: "absolute",
    top: -12,
    left: 16,
    backgroundColor: theme.colors.warning,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    zIndex: 10,
    transform: [{ rotate: "-2deg" }],
  },
  bestOfferText: {
    fontSize: 10,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  cardContent: { flexDirection: "row", justifyContent: "space-between" },
  cardLeft: { flex: 1, justifyContent: "center" },
  planTitle: {
    fontSize: 14,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 6,
    letterSpacing: 0.5,
  },
  totalPrice: {
    fontSize: 24,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 2,
    letterSpacing: -1,
  },
  periodText: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  cardRight: { alignItems: "flex-end", justifyContent: "space-between" },
  radioCircle: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
  },
  radioCircleSelected: {
    backgroundColor: theme.colors.textPrimary,
    borderColor: theme.colors.textPrimary,
  },
  breakdownArea: { alignItems: "flex-end", marginTop: 12 },
  breakdownPrice: {
    fontSize: 16,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 2,
    letterSpacing: -0.5,
  },

  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 20,
    paddingTop: 16,
    borderTopWidth: 3,
    borderColor: theme.colors.textPrimary,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  primaryButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 15,
    fontWeight: "900",
    letterSpacing: 1,
  },
  restoreButton: { alignItems: "center", marginBottom: 4, paddingVertical: 8 },
  restoreText: {
    color: theme.colors.textSecondary,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});
