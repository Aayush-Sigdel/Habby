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
import Animated, { FadeInDown, FadeInUp, FadeIn } from "react-native-reanimated";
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
    const ids = (PLAN_TO_RC_IDS[selectedPlan] ?? []).map((s) => s.toLowerCase());
    return currentOffering.availablePackages?.find((pkg) => {
      const pkgId = String(pkg.identifier ?? "").toLowerCase();
      const productId = String(pkg.product?.identifier ?? "").toLowerCase();
      return ids.some((id) => pkgId === id || productId === id);
    }) ?? null;
  };

  const handleSubscribe = async () => {
    if (isProActive) {
      router.replace("/(main)/home");
      return;
    }
    if (!isRevenueCatReady) {
      Alert.alert("Not ready", "RevenueCat is still initializing. Try again in a moment.");
      return;
    }
    if (!currentOffering) {
      Alert.alert("Plans unavailable", "Subscription plans failed to load. Please try again.");
      return;
    }
    const pkg = getSelectedPackage();
    if (!pkg) {
      const ids = currentOffering.availablePackages?.map((p) => p.identifier).join(", ") || "none";
      console.warn("RC: no package for", selectedPlan, "available:", ids);
      Alert.alert("Plan unavailable", "This plan is not configured in RevenueCat yet.");
      return;
    }
    haptics.medium();
    setBusy(true);
    try {
      await purchasePackage(pkg);
    } catch (e) {
      if (!e.userCancelled) {
        Alert.alert("Purchase failed", e?.message || "Unknown error");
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
        Alert.alert("Nothing found", "No active subscription found to restore.");
      }
    } catch (e) {
      Alert.alert("Restore failed", e?.message || "Unknown error");
    } finally {
      setBusy(false);
    }
  };

  const isDisabled = busy || loading || !isRevenueCatReady;
  const ctaLabel = !isRevenueCatReady || loading ? "Preparing checkout..." : "Subscribe & Continue";

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFBBD0" />

      <View style={styles.scrollContainer}>
        {/* ── Pink Header ── */}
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
                  <feat.icon size={20} color="#000" fill="#000" />
                  <Text style={styles.featureText}>{feat.text}</Text>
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
                  onPress={() => { haptics.selection(); setSelectedPlan(plan.id); }}
                  style={[styles.planCard, isSelected && styles.planCardSelected]}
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
                      <View style={[styles.radioCircle, isSelected && styles.radioCircleSelected]}>
                        {isSelected && <Check size={14} color="#FFF" strokeWidth={4} />}
                      </View>
                      <View style={styles.breakdownArea}>
                        <Text style={styles.breakdownPrice}>{plan.breakdownPrice}</Text>
                        <Text style={styles.periodText}>{plan.breakdownPeriod}</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              </Animated.View>
            );
          })}
        </Animated.View>
      </View>

      {/* ── Footer CTA ── */}
      <Animated.View
        entering={FadeInUp.delay(700).duration(500)}
        style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 24) }]}
      >
        <TouchableOpacity
          style={[styles.primaryButton, isDisabled && { opacity: 0.6 }]}
          onPress={handleSubscribe}
          activeOpacity={0.85}
          disabled={isDisabled}
        >
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.primaryButtonText}>{ctaLabel}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleRestore}
          style={styles.restoreButton}
          disabled={isDisabled}
        >
          <Text style={styles.restoreText}>Restore Purchases</Text>
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F3F4F6" },
  scrollContainer: { flex: 1 },

  header: { backgroundColor: "#FFBBD0", paddingBottom: 60 },
  headerContent: { paddingHorizontal: 32, paddingBottom: 20 },
  headerTitle: {
    fontSize: 42,
    fontWeight: "900",
    color: "#000",
    lineHeight: 46,
    letterSpacing: -1,
    marginBottom: 24,
  },
  featureList: { gap: 14 },
  featureItem: { flexDirection: "row", alignItems: "center", gap: 12 },
  featureText: { fontSize: 18, fontWeight: "500", color: "#000" },

  sheetContainer: {
    backgroundColor: "#F3F4F6",
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    marginTop: -40,
    paddingHorizontal: 20,
    paddingTop: 32,
    gap: 12,
  },
  planCard: {
    backgroundColor: "#FFF",
    borderRadius: 24,
    padding: 16,
    borderWidth: 2,
    borderColor: "#E5E7EB",
  },
  planCardSelected: { borderColor: "#000" },
  bestOfferBadge: {
    position: "absolute",
    top: -14,
    left: 20,
    backgroundColor: "#FFD700",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#000",
    zIndex: 10,
  },
  bestOfferText: { fontSize: 11, fontWeight: "900", color: "#000", letterSpacing: 0.5 },
  cardContent: { flexDirection: "row", justifyContent: "space-between" },
  cardLeft: { flex: 1, justifyContent: "center" },
  planTitle: { fontSize: 20, fontWeight: "800", color: "#000", marginBottom: 8, letterSpacing: -0.5 },
  totalPrice: { fontSize: 20, fontWeight: "700", color: "#000", marginBottom: 2 },
  periodText: { fontSize: 13, color: "#6B7280", fontWeight: "500" },
  cardRight: { alignItems: "flex-end", justifyContent: "space-between" },
  radioCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF",
  },
  radioCircleSelected: { backgroundColor: "#000", borderColor: "#000" },
  breakdownArea: { alignItems: "flex-end", marginTop: 12 },
  breakdownPrice: { fontSize: 16, fontWeight: "600", color: "#000", marginBottom: 2 },

  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#F3F4F6",
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  primaryButton: {
    backgroundColor: "#000",
    paddingVertical: 20,
    borderRadius: 30,
    alignItems: "center",
    marginBottom: 16,
  },
  primaryButtonText: { color: "#FFF", fontSize: 18, fontWeight: "800", letterSpacing: -0.2 },
  restoreButton: { alignItems: "center", marginBottom: 8 },
  restoreText: { color: "#6B7280", fontSize: 13, fontWeight: "600" },
});
