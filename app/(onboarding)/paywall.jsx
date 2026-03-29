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
    title: "YEARLY ACCESS",
    totalPrice: "$29.99",
    period: "PER YEAR",
    breakdownPrice: "$2.50",
    breakdownPeriod: "PER MONTH",
    isBestOffer: true,
    trial: "7-DAY FREE TRIAL",
  },
  {
    id: "monthly",
    title: "MONTHLY ACCESS",
    totalPrice: "$4.99",
    period: "PER MONTH",
    breakdownPrice: "$1.25",
    breakdownPeriod: "PER WEEK",
    trial: "7-DAY FREE TRIAL",
  },
  {
    id: "lifetime",
    title: "LIFETIME ACCESS",
    totalPrice: "$79.99",
    period: "ONE-TIME PAYMENT",
    breakdownPrice: "$79.99",
    breakdownPeriod: "TOTAL",
    trial: "NO TRIAL",
  },
];

// RC offering shorthand keys
const PLAN_TO_OFFERING_FIELD = {
  annual: "annual",
  monthly: "monthly",
  lifetime: "lifetime",
};

// All possible package/product identifiers per plan
const PLAN_TO_RC_IDS = {
  annual: ["$rc_annual", "yearly", "annual"],
  monthly: ["$rc_monthly", "monthly"],
  lifetime: ["$rc_lifetime", "lifetime"],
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
                      <View style={styles.periodRow}>
                        <Text style={styles.periodText}>{plan.period}</Text>
                        <View style={[styles.trialBadge, plan.id === 'lifetime' && { backgroundColor: theme.colors.surfaceMuted }]}>
                          <Text style={styles.trialText}>{plan.trial}</Text>
                        </View>
                      </View>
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

  header: { backgroundColor: theme.colors.accent, paddingBottom: 32 },
  headerContent: { paddingHorizontal: 20, paddingBottom: 16 },
  headerTitle: {
    fontSize: 32,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    lineHeight: 34,
    letterSpacing: -1,
    marginBottom: 16,
  },
  featureList: { gap: 8 },
  featureItem: { flexDirection: "row", alignItems: "center", gap: 8 },
  featureText: {
    fontSize: 12,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },

  sheetContainer: {
    backgroundColor: theme.colors.background,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    marginTop: 0,
    paddingHorizontal: 16,
    paddingTop: 20,
    gap: 12,
    borderTopWidth: 3,
    borderColor: theme.colors.textPrimary,
  },
  planCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 12,
    padding: 16,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  planCardSelected: {
    backgroundColor: theme.colors.primaryBg,
    borderColor: theme.colors.primary,
  },
  bestOfferBadge: {
    position: "absolute",
    top: -10,
    left: 16,
    backgroundColor: theme.colors.warning,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    zIndex: 10,
    transform: [{ rotate: "-2deg" }],
  },
  bestOfferText: {
    fontSize: 9,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    letterSpacing: 0.5,
  },
  cardContent: { flexDirection: "row", justifyContent: "space-between" },
  cardLeft: { flex: 1, justifyContent: "center" },
  planTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  totalPrice: {
    fontSize: 22,
    fontWeight: "900",
    color: theme.colors.textPrimary,
    marginBottom: 2,
    letterSpacing: -1,
  },
  periodText: {
    fontSize: 10,
    color: theme.colors.textSecondary,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  periodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  trialBadge: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: theme.colors.textPrimary,
  },
  trialText: {
    fontSize: 8,
    fontWeight: "900",
    color: theme.colors.textPrimary,
  },
  cardRight: { alignItems: "flex-end", justifyContent: "space-between" },
  radioCircle: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.colors.surface,
  },
  radioCircleSelected: {
    backgroundColor: theme.colors.textPrimary,
    borderColor: theme.colors.textPrimary,
  },
  breakdownArea: { alignItems: "flex-end", marginTop: 10 },
  breakdownPrice: {
    fontSize: 14,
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
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: 2,
    borderColor: theme.colors.textPrimary,
  },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 10,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  primaryButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },
  restoreButton: { alignItems: "center", marginBottom: 4, paddingVertical: 6 },
  restoreText: {
    color: theme.colors.textSecondary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
});
