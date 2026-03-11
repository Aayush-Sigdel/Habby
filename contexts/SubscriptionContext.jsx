import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import Purchases, { LOG_LEVEL } from "react-native-purchases";
import { Platform } from "react-native";
import { useAuth } from "./AuthContext";
import { supabase } from "../utils/supabase";

const RC_API_KEY_APPLE = process.env.EXPO_PUBLIC_RC_API_KEY_APPLE;
const RC_API_KEY_GOOGLE = process.env.EXPO_PUBLIC_RC_API_KEY_GOOGLE;

// The entitlement identifier you set up in RevenueCat dashboard
const ENTITLEMENT_ID = "pro";
let hasWarnedMissingSubscriptionsTable = false;

const SubscriptionContext = createContext(null);

export const useSubscription = () => {
  const ctx = useContext(SubscriptionContext);
  if (!ctx)
    throw new Error(
      "useSubscription must be used within a SubscriptionProvider",
    );
  return ctx;
};

export function SubscriptionProvider({ children }) {
  const { user } = useAuth();
  const [isProActive, setIsProActive] = useState(false);
  const [currentOffering, setCurrentOffering] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRevenueCatReady, setIsRevenueCatReady] = useState(false);

  // ── Initialise RevenueCat ──
  useEffect(() => {
    const init = async () => {
      Purchases.setLogLevel(LOG_LEVEL.VERBOSE);
      const apiKey =
        Platform.OS === "ios" ? RC_API_KEY_APPLE : RC_API_KEY_GOOGLE;

      if (!apiKey) {
        console.warn("RevenueCat: missing API key for current platform");
        setIsRevenueCatReady(false);
        setLoading(false);
        return;
      }

      try {
        await Purchases.configure({ apiKey });
        setIsRevenueCatReady(true);
      } catch (error) {
        console.warn("RevenueCat: configure failed", error?.message);
        setIsRevenueCatReady(false);
        setLoading(false);
      }
    };
    void init();
  }, []);

  // ── Identify user in RevenueCat when auth changes ──
  useEffect(() => {
    if (!isRevenueCatReady) return;

    const identify = async () => {
      try {
        if (user?.id) {
          await Purchases.logIn(user.id);
        } else {
          // Anonymous / signed-out
          await Purchases.logOut().catch(() => {});
        }
      } catch (error) {
        console.warn("RevenueCat: identify failed", error?.message);
      }

      await refreshSubscriptionStatus();
    };
    void identify();
  }, [user?.id, isRevenueCatReady]);

  // ── Fetch offerings (packages the user can buy) ──
  useEffect(() => {
    if (!isRevenueCatReady) return;

    const fetchOfferings = async () => {
      try {
        const offerings = await Purchases.getOfferings();
        setCurrentOffering(offerings.current);
      } catch (e) {
        console.warn("RevenueCat: could not fetch offerings", e.message);
      }
    };
    void fetchOfferings();
  }, [isRevenueCatReady]);

  // ── Refresh subscription status ──
  const refreshSubscriptionStatus = useCallback(async () => {
    if (!isRevenueCatReady) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const customerInfo = await Purchases.getCustomerInfo();
      const active =
        customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
      setIsProActive(active);

      // Sync to Supabase if user is signed-in
      if (user?.id) {
        await syncSubscriptionToSupabase(user.id, customerInfo);
      }
    } catch (e) {
      console.warn("RevenueCat: could not refresh status", e.message);
    } finally {
      setLoading(false);
    }
  }, [user?.id, isRevenueCatReady]);

  // ── Purchase a package ──
  const purchasePackage = async (pkg) => {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const active =
      customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
    setIsProActive(active);

    if (user?.id) {
      await syncSubscriptionToSupabase(user.id, customerInfo);
    }
    return active;
  };

  // ── Restore purchases (e.g. reinstall) ──
  const restorePurchases = async () => {
    const customerInfo = await Purchases.restorePurchases();
    const active =
      customerInfo.entitlements.active[ENTITLEMENT_ID] !== undefined;
    setIsProActive(active);

    if (user?.id) {
      await syncSubscriptionToSupabase(user.id, customerInfo);
    }
    return active;
  };

  return (
    <SubscriptionContext.Provider
      value={{
        isProActive,
        currentOffering,
        loading,
        isRevenueCatReady,
        purchasePackage,
        restorePurchases,
        refreshSubscriptionStatus,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}

// ──────────────────────────────────────────────
// Supabase sync helper
// ──────────────────────────────────────────────
async function syncSubscriptionToSupabase(userId, customerInfo) {
  const entitlement = customerInfo.entitlements.active[ENTITLEMENT_ID];
  const payload = {
    user_id: userId,
    is_pro: !!entitlement,
    product_id: entitlement?.productIdentifier ?? null,
    expires_at: entitlement?.expirationDate ?? null,
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from("subscriptions").upsert(payload, {
    onConflict: "user_id",
  });

  if (error) {
    const isMissingTable =
      error?.code === "PGRST205" ||
      String(error?.message || "").includes(
        "Could not find the table 'public.subscriptions' in the schema cache",
      );

    if (isMissingTable) {
      if (!hasWarnedMissingSubscriptionsTable) {
        hasWarnedMissingSubscriptionsTable = true;
        console.warn(
          "Supabase: subscriptions table is missing. Run supabase-schema.sql in your Supabase SQL Editor.",
        );
      }
      return;
    }

    console.warn("Supabase: subscription sync failed", error.message);
  }
}
