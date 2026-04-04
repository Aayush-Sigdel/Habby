import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
} from "react";
import Purchases, { LOG_LEVEL } from "react-native-purchases";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { identifyUser } from "../utils/posthog";

const RC_API_KEY_APPLE = process.env.EXPO_PUBLIC_RC_API_KEY_APPLE;
const RC_API_KEY_GOOGLE = process.env.EXPO_PUBLIC_RC_API_KEY_GOOGLE;
const RC_APP_USER_ID_STORAGE_KEY = "@flow:rc_app_user_id";

// The entitlement identifier configured in RevenueCat dashboard
const ENTITLEMENT_ID = "ArnapurnaLabs Pro";

let isRCConfigured = false;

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
  const [isProActive, setIsProActive] = useState(false);
  const [currentOffering, setCurrentOffering] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRevenueCatReady, setIsRevenueCatReady] = useState(false);
  const [appUserId, setAppUserId] = useState(null);

  const setEntitlementFromCustomerInfo = useCallback((customerInfo) => {
    const activeEntitlements = customerInfo?.entitlements?.active ?? {};
    const active = activeEntitlements[ENTITLEMENT_ID] !== undefined;
    setIsProActive(active);
    return active;
  }, []);

  const syncAndStoreAppUserId = useCallback(async () => {
    try {
      const id = await Purchases.getAppUserID();
      setAppUserId(id ?? null);
      if (id) {
        await AsyncStorage.setItem(RC_APP_USER_ID_STORAGE_KEY, id);
        // Identify in PostHog
        identifyUser(id, { is_pro: isProActive });
      }
      return id;
    } catch (error) {
      console.warn("RevenueCat: could not read app user id", error?.message);
      return null;
    }
  }, [isProActive]);

  // ── Initialise RevenueCat ──
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      let cachedId = null;
      try {
        cachedId = await AsyncStorage.getItem(RC_APP_USER_ID_STORAGE_KEY);
      } catch (error) {
        console.warn("RevenueCat: could not read cached app user id", error?.message);
      }

      if (cachedId && !cancelled) {
        setAppUserId(cachedId);
      }

      Purchases.setLogLevel(LOG_LEVEL.VERBOSE);
      const apiKey =
        Platform.OS === "ios" ? RC_API_KEY_APPLE : RC_API_KEY_GOOGLE;

      if (!apiKey || apiKey.includes('your_')) {
        console.warn("RevenueCat: missing or dummy API key for current platform");
        setIsRevenueCatReady(false);
        setLoading(false);
        return;
      }

      try {
        if (!isRCConfigured) {
          Purchases.configure({ apiKey, appUserID: cachedId || undefined });
          isRCConfigured = true;
        }
        if (cancelled) return;
        setIsRevenueCatReady(true);

        const [offerings, customerInfo] = await Promise.all([
          Purchases.getOfferings(),
          Purchases.getCustomerInfo(),
        ]);

        if (cancelled) return;
        setCurrentOffering(offerings.current ?? null);
        setEntitlementFromCustomerInfo(customerInfo);
        await syncAndStoreAppUserId();
      } catch (error) {
        console.warn("RevenueCat: configure failed", error?.message);
        setIsRevenueCatReady(false);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
    };
  }, [setEntitlementFromCustomerInfo, syncAndStoreAppUserId]);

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

  // ── Listen for CustomerInfo updates from RevenueCat ──
  useEffect(() => {
    if (!isRevenueCatReady) return;

    const listener = (customerInfo) => {
      setEntitlementFromCustomerInfo(customerInfo);
    };

    Purchases.addCustomerInfoUpdateListener(listener);
    return () => {
      Purchases.removeCustomerInfoUpdateListener(listener);
    };
  }, [isRevenueCatReady, setEntitlementFromCustomerInfo]);

  // ── Refresh subscription status ──
  const refreshSubscriptionStatus = useCallback(async () => {
    if (!isRevenueCatReady) {
      setLoading(false);
      return false;
    }

    setLoading(true);
    try {
      const customerInfo = await Purchases.getCustomerInfo();
      const active = setEntitlementFromCustomerInfo(customerInfo);
      await syncAndStoreAppUserId();
      return active;
    } catch (e) {
      console.warn("RevenueCat: could not refresh status", e.message);
      return false;
    } finally {
      setLoading(false);
    }
  }, [isRevenueCatReady, setEntitlementFromCustomerInfo, syncAndStoreAppUserId]);

  // ── Purchase a package ──
  const purchasePackage = async (pkg) => {
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    const active = setEntitlementFromCustomerInfo(customerInfo);
    await syncAndStoreAppUserId();
    return active;
  };

  // ── Restore purchases ──
  const restorePurchases = async () => {
    const customerInfo = await Purchases.restorePurchases();
    const active = setEntitlementFromCustomerInfo(customerInfo);
    await syncAndStoreAppUserId();
    return active;
  };

  return (
    <SubscriptionContext.Provider
      value={{
        isProActive,
        currentOffering,
        loading,
        isRevenueCatReady,
        appUserId,
        purchasePackage,
        restorePurchases,
        refreshSubscriptionStatus,
      }}
    >
      {children}
    </SubscriptionContext.Provider>
  );
}
