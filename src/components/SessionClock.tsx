import { useEffect, useState, type ReactNode } from 'react';
import { AppState, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { pad } from '@/domain/dates';
import { left } from '@/domain/timer';
import type { Session } from '@/domain/model';
import { Label, ink } from './ui';
export function SessionClock({
  session,
  minutes = 0,
  size = 18,
  maxFontSizeMultiplier,
  color = ink,
  showProgress = false,
  above,
}: {
  above?: (progress: number) => ReactNode;
  session?: Session | null;
  minutes?: number;
  size?: number;
  maxFontSizeMultiplier?: number;
  color?: string;
  showProgress?: boolean;
}) {
  const [, tick] = useState(0);
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused || !session?.deadline) return;
    const next = () => tick((n) => n + 1);
    let interval: ReturnType<typeof setInterval> | undefined;
    function sync(active: boolean) {
      clearInterval(interval);
      if (active) {
        next();
        interval = setInterval(next, 1000);
      }
    }
    sync(AppState.currentState !== 'background');
    const sub = AppState.addEventListener('change', (v) => sync(v === 'active'));
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [focused, session?.deadline]);
  const remaining = session ? left(session, Date.now()) : minutes * 60000;
  const seconds = Math.ceil(remaining / 1000);
  // Leave room for the extra minute digits in sessions over 99 minutes.
  const text = pad(Math.floor(seconds / 60)) + ':' + pad(seconds % 60);
  const fontSize = text.length > 5 ? (size * 5) / text.length : size;
  const progress =
    session && showProgress
      ? Math.max(0, 1 - remaining / (session.routine[session.phase] * 60000))
      : null;
  return (
    <>
      {above?.(progress ?? 0)}
      <Label
        accessibilityRole="timer"
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={maxFontSizeMultiplier}
        size={fontSize}
        weight="heavy"
        color={color}
        style={{
          fontVariant: ['tabular-nums'],
          letterSpacing: -fontSize * 0.045,
          textAlign: 'center',
          flexShrink: 0,
        }}
      >
        {text}
      </Label>
      {progress !== null && (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel={session?.phase === 'focus' ? 'Focus progress' : 'Break progress'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.floor(progress * 100)}
          style={{
            height: 5,
            borderRadius: 10,
            backgroundColor: '#08233BB3',
            width: '68%',
            maxWidth: 300,
            marginVertical: 4,
          }}
        >
          <View
            style={{
              height: 5,
              borderRadius: 10,
              backgroundColor: color,
              width: `${Math.max(1, progress * 100)}%`,
            }}
          />
          <View
            style={{
              position: 'absolute',
              borderRadius: 6,
              top: -3,
              width: 11,
              height: 11,
              marginLeft: -5,
              left: `${progress * 100}%`,
              backgroundColor: color,
            }}
          />
        </View>
      )}
    </>
  );
}
