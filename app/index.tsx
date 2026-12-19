import { useCallback, useRef } from 'react';
import { useFocusEffect, useRouter } from 'expo-router';
import { useFlow } from '@/store';

export default function Entry() {
  const router = useRouter();
  const { data, alertTab } = useFlow();
  const replacing = useRef(false);
  // Like Redirect, wait for focus. Queue just one replacement even if a tap
  // arrives before it commits. FlowProvider handles that late tap afterwards.
  useFocusEffect(
    useCallback(() => {
      if (replacing.current) return;
      replacing.current = true;
      router.replace(
        data.prefs.onboarded ? `/(main)/${alertTab ?? 'home'}` : '/(onboarding)/welcome',
      );
    }, [router, data.prefs.onboarded, alertTab]),
  );
  return null;
}
