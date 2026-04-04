import React, { useState, useEffect, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  StatusBar,
  Alert,
  ActivityIndicator,
} from "react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
  withRepeat,
  withTiming,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Zap, ShieldCheck, CalendarClock, Sparkles, TrendingUp, ChevronRight } from "lucide-react-native";
import { haptics } from "../../utils/haptics";
import { useSubscription } from "../../contexts/SubscriptionContext";
import theme from "../../constants/theme";
import { trackEvent } from "../../utils/posthog";

const { width } = Dimensions.get("window");

const FEATURES = [
  { icon: Sparkles, text: "Unlimited Habits & Custom Routines" },
  { icon: TrendingUp, text: "Advanced Progress & Insights Analytics" },
  { icon: CalendarClock, text: "Seamless System Calendar Sync" },
  { icon: ShieldCheck, text: "Secure Cloud Backup & Sync" },
];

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

  useEffect(() => {
    trackEvent('paywall_viewed');
  }, []);

  useEffect(() => {
    if (isProActive) {
      router.replace("/(main)/home");
    }
  }, [isProActive, router]);

  const packages = useMemo(() => {
    if (!currentOffering) return [];
    return currentOffering.availablePackages;
  }, [currentOffering]);

  const mappedPlans = useMemo(() => {
    const annual = packages.find(p => p.packageType === 'ANNUAL' || p.identifier === '$rc_annual' || p.identifier === 'annual');
    const monthly = packages.find(p => p.packageType === 'MONTHLY' || p.identifier === '$rc_monthly' || p.identifier === 'monthly');
    const lifetime = packages.find(p => p.packageType === 'LIFETIME' || p.identifier === '$rc_lifetime' || p.identifier === 'lifetime');

    const result = [];
    if (annual) result.push({ id: 'annual', pkg: annual, title: 'YEARLY', tag: 'BEST VALUE' });
    if (monthly) result.push({ id: 'monthly', pkg: monthly, title: 'MONTHLY' });
    if (lifetime) result.push({ id: 'lifetime', pkg: lifetime, title: 'LIFETIME', tag: 'ONE-TIME' });

    if (result.length === 0 && !loading) {
      result.push({ id: 'annual', title: 'YEARLY', tag: 'BEST VALUE', isFallback: true, priceString: "$29.99", period: "yearly", trial: "7 DAY FREE TRIAL" });
      result.push({ id: 'monthly', title: 'MONTHLY', isFallback: true, priceString: "$4.99", period: "monthly", trial: "" });
    }

    return result;
  }, [packages, loading]);

  useEffect(() => {
    if (mappedPlans.length > 0 && !mappedPlans.find(p => p.id === selectedPlan)) {
      setSelectedPlan(mappedPlans[0].id);
    }
  }, [mappedPlans]);

  const handleSubscribe = async () => {
    const activePlan = mappedPlans.find(p => p.id === selectedPlan);
    if (!activePlan) return;

    haptics.medium();
    setBusy(true);
    trackEvent('paywall_subscribe_clicked', { plan: selectedPlan });

    if (activePlan.isFallback) {
      Alert.alert("SIMULATION MODE", "RevenueCat is not fully configured with products yet. Please add products to your RevenueCat dashboard to enable real purchases.");
      setBusy(false);
      return;
    }

    try {
      const success = await purchasePackage(activePlan.pkg);
      if (success) {
        trackEvent('paywall_purchase_success', { plan: selectedPlan });
      }
    } catch (e) {
      if (!e.userCancelled) {
        trackEvent('paywall_purchase_failed', { plan: selectedPlan, error: e.message });
        Alert.alert("PURCHASE ERROR", e?.message || "Unknown error");
      } else {
        trackEvent('paywall_purchase_cancelled', { plan: selectedPlan });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    haptics.soft();
    setBusy(true);
    trackEvent('paywall_restore_clicked');
    try {
      const isPro = await restorePurchases();
      if (!isPro) {
        Alert.alert("NO ACTIVE PLAN", "We couldn't find an active subscription for your account.");
      } else {
        trackEvent('paywall_restore_success');
      }
    } catch (e) {
      Alert.alert("RESTORE ERROR", e?.message || "An unknown error occurred during restore.");
    } finally {
      setBusy(false);
    }
  };

  const activePlan = mappedPlans.find(p => p.id === selectedPlan);
  let ctaText = "START ASCENSION";
  if (activePlan) {
    if (activePlan.isFallback) {
       if (activePlan.trial) ctaText = `START ${activePlan.trial}`;
    } else {
       const hasTrial = activePlan.pkg.product.introPrice?.price === 0;
       if (hasTrial) {
         const num = activePlan.pkg.product.introPrice.periodNumberOfUnits;
         const unit = activePlan.pkg.product.introPrice.periodUnit;
         ctaText = `START ${num} ${unit} FREE TRIAL`.toUpperCase();
       }
    }
  }

  const renderPlan = (plan, index) => {
    const isSelected = selectedPlan === plan.id;
    let priceLabel = "";
    let hasTrial = false;
    let trialLabel = "";
    let periodLabel = "";
    let breakdownLabel = "";

    if (plan.isFallback) {
      priceLabel = plan.priceString;
      hasTrial = !!plan.trial;
      trialLabel = plan.trial;
      periodLabel = plan.period === 'yearly' ? "/ yr" : "/ mo";
      breakdownLabel = plan.period === 'yearly' ? "Billed annually" : "Cancel anytime";
    } else {
      const { product } = plan.pkg;
      priceLabel = product.priceString;
      hasTrial = product.introPrice?.price === 0;
      if (hasTrial) {
        const num = product.introPrice.periodNumberOfUnits;
        const unit = product.introPrice.periodUnit;
        trialLabel = `${num} ${unit} FREE TRIAL`.toUpperCase();
      }
      
      if (plan.id === 'annual') {
        periodLabel = "/ yr";
        breakdownLabel = "Billed annually";
      } else if (plan.id === 'monthly') {
        periodLabel = "/ mo";
        breakdownLabel = "Cancel anytime";
      } else {
        periodLabel = "";
        breakdownLabel = "Pay once, yours forever";
      }
    }

    return (
      <TouchableOpacity
        key={plan.id}
        activeOpacity={0.9}
        onPress={() => {
          haptics.selection();
          setSelectedPlan(plan.id);
        }}
        style={[
          styles.planCard,
          isSelected && styles.planCardActive
        ]}
      >
        {plan.tag && (
          <View style={[styles.planTag, isSelected && styles.planTagActive]}>
            <Text style={[styles.planTagText, isSelected && { color: theme.colors.surface }]}>{plan.tag}</Text>
          </View>
        )}
        
        <View style={styles.planCardMain}>
          <View style={styles.planInfo}>
            <View style={styles.planTitleRow}>
              <View style={[styles.radio, isSelected && styles.radioActive]}>
                {isSelected && <View style={styles.radioInner} />}
              </View>
              <Text style={[styles.planTitle, isSelected && styles.textPrimary]}>{plan.title}</Text>
            </View>
            <Text style={[styles.planBreakdown, isSelected && styles.textPrimary]}>{breakdownLabel}</Text>
          </View>
          
          <View style={styles.planPriceBox}>
            <Text style={[styles.planPrice, isSelected && styles.textPrimary]}>
              {priceLabel}<Text style={styles.planPeriod}>{periodLabel}</Text>
            </Text>
          </View>
        </View>

        {hasTrial && (
          <View style={[styles.trialBadge, isSelected && styles.trialBadgeActive]}>
             <Sparkles size={14} color={isSelected ? theme.colors.surface : theme.colors.primary} strokeWidth={3} />
             <Text style={[styles.trialBadgeText, isSelected && { color: theme.colors.surface }]}>
               {trialLabel} — THEN {priceLabel}{periodLabel}
             </Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const ctaScale = useSharedValue(1);
  useEffect(() => {
    ctaScale.value = withRepeat(
      withTiming(1.02, { duration: 1000 }),
      -1,
      true
    );
  }, []);
  
  const animatedCtaStyle = useAnimatedStyle(() => ({
    transform: [{ scale: ctaScale.value }]
  }));

  if (loading && !isRevenueCatReady) {
    return (
      <View style={styles.loadingRoot}>
        <ActivityIndicator color={theme.colors.primary} size="large" />
        <Text style={styles.loadingText}>INITIALIZING SECURE GATEWAY...</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />
      
      <View style={[styles.contentWrapper, { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) }]}>
        
        <View style={styles.contentInner}>
          {/* ── Visual Header ── */}
          <View style={styles.headerHero}>
            <Animated.View entering={FadeInDown.delay(100)} style={styles.heroBadge}>
              <Zap size={14} color={theme.colors.accent} strokeWidth={3} />
              <Text style={styles.heroBadgeText}>FLOW PRO</Text>
            </Animated.View>
            <Animated.Text entering={FadeInDown.delay(200)} style={styles.heroTitle}>
              BECOME{"\n"}UNSTOPPABLE.
            </Animated.Text>
            <Animated.Text entering={FadeInDown.delay(300)} style={styles.heroSub}>
              MAXIMIZE YOUR PRODUCTIVITY AND UNLOCK THE FULL POTENTIAL OF YOUR HABITS.
            </Animated.Text>
          </View>

          {/* ── Feature Grid ── */}
          <View style={styles.featureContainer}>
            {FEATURES.map((f, i) => (
              <Animated.View 
                key={i} 
                entering={FadeInDown.delay(400 + (i * 100))} 
                style={styles.featureRow}
              >
                <View style={styles.featureIconBox}>
                  <f.icon color={theme.colors.textPrimary} size={16} strokeWidth={3} />
                </View>
                <Text style={styles.featureText}>{f.text.toUpperCase()}</Text>
              </Animated.View>
            ))}
          </View>

          {/* ── Plan Selection ── */}
          <View style={styles.plansContainer}>
            {mappedPlans.length > 0 ? (
              mappedPlans.map((p, i) => (
                <Animated.View key={p.id} entering={FadeInUp.delay(600 + (i * 100))}>
                  {renderPlan(p, i)}
                </Animated.View>
              ))
            ) : (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>SECURE STORE DISCONNECTED. PLEASE CHECK YOUR CONNECTION.</Text>
              </View>
            )}
          </View>
        </View>

        {/* ── Fixed Footer CTA ── */}
        <Animated.View entering={FadeInUp.delay(1000)} style={styles.footer}>
          <Animated.View style={animatedCtaStyle}>
            <TouchableOpacity 
              style={[styles.ctaBtn, busy && { opacity: 0.7 }]} 
              onPress={handleSubscribe}
              disabled={busy}
            >
              {busy ? <ActivityIndicator color={theme.colors.textPrimary} /> : (
                <View style={styles.ctaBtnContent}>
                  <Text style={styles.ctaText}>{ctaText}</Text>
                  <ChevronRight color={theme.colors.textPrimary} size={20} strokeWidth={3} />
                </View>
              )}
            </TouchableOpacity>
          </Animated.View>
          
          <View style={styles.legalRow}>
            <TouchableOpacity onPress={handleRestore}>
              <Text style={styles.legalText}>RESTORE</Text>
            </TouchableOpacity>
            <Text style={styles.legalDot}>•</Text>
            <TouchableOpacity onPress={() => router.push('/terms')}>
              <Text style={styles.legalText}>TERMS</Text>
            </TouchableOpacity>
            <Text style={styles.legalDot}>•</Text>
            <TouchableOpacity onPress={() => router.push('/privacy')}>
              <Text style={styles.legalText}>PRIVACY</Text>
            </TouchableOpacity>
          </View>
          <Text style={styles.disclaimer}>
            Recurring billing. Cancel anytime in settings.
          </Text>
        </Animated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  contentWrapper: { flex: 1, justifyContent: 'space-between' },
  contentInner: { flex: 1, justifyContent: 'center' },
  loadingRoot: { flex: 1, backgroundColor: theme.colors.background, alignItems: 'center', justifyContent: 'center', gap: 20 },
  loadingText: { color: theme.colors.textPrimary, fontSize: 12, fontWeight: '900', letterSpacing: 2 },
  
  headerHero: { paddingHorizontal: 24, paddingBottom: 24 },
  heroBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: theme.colors.surface, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 4, marginBottom: 16 },
  heroBadgeText: { fontSize: 10, fontWeight: '900', color: theme.colors.textPrimary, letterSpacing: 1 },
  heroTitle: { fontSize: Math.min(42, width * 0.1), fontWeight: '900', color: theme.colors.textPrimary, letterSpacing: -1.5, lineHeight: Math.min(44, width * 0.1) },
  heroSub: { fontSize: 12, fontWeight: '800', color: theme.colors.textSecondary, letterSpacing: 0.5, marginTop: 12, lineHeight: 18 },
  
  featureContainer: { paddingHorizontal: 24, gap: 12, marginBottom: 24 },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  featureIconBox: { width: 32, height: 32, borderRadius: 10, backgroundColor: theme.colors.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 3 },
  featureText: { color: theme.colors.textPrimary, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  
  plansContainer: { paddingHorizontal: 24, gap: 16 },
  planCard: { backgroundColor: theme.colors.surfaceMuted, borderRadius: 20, borderWidth: 2, borderColor: theme.colors.textPrimary, padding: 18, borderBottomWidth: 5 },
  planCardActive: { backgroundColor: theme.colors.primary, borderColor: theme.colors.textPrimary, borderBottomWidth: 7, transform: [{translateY: -2}] },
  planCardMain: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: theme.colors.textSecondary, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  radioActive: { borderColor: theme.colors.textPrimary, backgroundColor: theme.colors.surface },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.textPrimary },
  
  planTitleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  planInfo: { flex: 1 },
  planTitle: { color: theme.colors.textSecondary, fontSize: 16, fontWeight: '900', letterSpacing: 0.5 },
  planBreakdown: { color: theme.colors.textSecondary, fontSize: 10, fontWeight: '800' },
  
  planPriceBox: { alignItems: 'flex-end', justifyContent: 'center' },
  planPrice: { color: theme.colors.textSecondary, fontSize: 22, fontWeight: '900', letterSpacing: -1 },
  planPeriod: { fontSize: 12, fontWeight: '800' },
  
  trialBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 14, backgroundColor: theme.colors.background, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1.5, borderColor: theme.colors.primary },
  trialBadgeActive: { backgroundColor: 'rgba(255,255,255,0.2)', borderColor: theme.colors.surface },
  trialBadgeText: { color: theme.colors.primary, fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  
  textPrimary: { color: theme.colors.textPrimary },
  
  planTag: { position: 'absolute', top: -12, right: 20, backgroundColor: theme.colors.accent, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 8, borderWidth: 2, borderColor: theme.colors.textPrimary },
  planTagActive: { backgroundColor: theme.colors.textPrimary },
  planTagText: { color: theme.colors.textPrimary, fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  
  footer: { paddingHorizontal: 24, paddingTop: 10 },
  ctaBtn: { backgroundColor: theme.colors.primary, paddingVertical: 18, borderRadius: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: theme.colors.textPrimary, borderBottomWidth: 6 },
  ctaBtnContent: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  ctaText: { color: theme.colors.textPrimary, fontSize: 16, fontWeight: '900', letterSpacing: 1 },
  
  legalRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 16 },
  legalText: { color: theme.colors.textSecondary, fontSize: 10, fontWeight: '900', letterSpacing: 1 },
  legalDot: { color: theme.colors.textSecondary, fontSize: 10, fontWeight: '900' },
  
  disclaimer: { textAlign: 'center', fontSize: 9, color: theme.colors.textSecondary, marginTop: 10, fontWeight: '700' },
  
  errorBox: { padding: 20, backgroundColor: 'rgba(252, 81, 133, 0.1)', borderRadius: 16, borderWidth: 2, borderColor: theme.colors.accent },
  errorText: { color: theme.colors.accent, fontSize: 11, fontWeight: '900', textAlign: 'center', letterSpacing: 1 }
});
