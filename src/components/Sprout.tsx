import { useEffect, useRef, useState } from 'react';
import { useIsFocused } from 'expo-router';
import { Image, View, StyleSheet, type ImageSourcePropType } from 'react-native';

import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useFlow } from '@/store';

export function useMotion() {
  return useFlow().motion;
}
type Mood = 'hello' | 'calm' | 'happy' | 'cheer' | 'rest';
// Render the authored SVGs at build time. On Android every nested
// react-native-svg shape sends its own layout event on the first draw.
const bodies = {
  hello: require('../../assets/illustrations/hello.png'),
  happy: require('../../assets/illustrations/happy.png'),
  quiet: require('../../assets/illustrations/quiet.png'),
  cheer: require('../../assets/illustrations/cheer.png'),
} satisfies Record<string, ImageSourcePropType>;
const quietFallback: ImageSourcePropType = require('../../assets/illustrations/fallback.json');
const full = { width: '100%', height: '100%' } as const;
type SproutProps = {
  size?: number;
  mood?: Mood;
  play?: number;
  still?: boolean;
  onReady?: () => void;
};
export function Sprout({ mood = 'happy', ...props }: SproutProps) {
  const pose = mood === 'rest' || mood === 'calm' ? 'quiet' : mood;
  return <Mango key={pose} pose={pose} {...props} />;
}

function Mango({
  size = 120,
  pose,
  play = 0,
  still = false,
  onReady,
}: Omit<SproutProps, 'mood'> & { pose: keyof typeof bodies }) {
  // Wait for the face and the waving arm to load together. A new pose
  // owns its readiness state, so an older image cannot complete it.
  const loaded = useRef(new Set<string>());
  const [ready, setReady] = useState(false);
  const [placeholder, setPlaceholder] = useState(false);
  const missingLayer = () => setPlaceholder(true);
  useEffect(() => {
    if (ready || placeholder) return;
    // A stalled request can also leave a layer pending without an error.
    const fallback = setTimeout(missingLayer, 1600);
    return () => clearTimeout(fallback);
  }, [ready, placeholder]);
  const hello = pose === 'hello',
    quiet = pose === 'quiet',
    blinkable = hello || pose === 'happy';
  const layers = 1 + Number(hello) + Number(blinkable);
  function finish(part: 'body' | 'arm' | 'eyes') {
    if (loaded.current.has(part)) return;
    loaded.current.add(part);
    if (loaded.current.size === layers) {
      setReady(true);
      onReady?.();
    }
  }
  const focused = useIsFocused();
  const motion = useMotion() && focused && !still && ready;
  const bounce = useSharedValue(0),
    arm = useSharedValue(0),
    blink = useSharedValue(1);

  useEffect(() => {
    if (!motion) {
      bounce.value = 0;
      arm.value = 0;
      blink.value = 1;
      return;
    }
    if (quiet) {
      // Settle with two quiet breaths, then stop animating while the user works.
      bounce.value = 0;
      arm.value = 0;
      blink.value = 1;
      bounce.value = withRepeat(
        withTiming(0.24, { duration: 3600, easing: Easing.inOut(Easing.sin) }),
        4,
        true,
      );
      return () => cancelAnimation(bounce);
    }
    bounce.value = withSequence(
      withTiming(-0.35, { duration: 95 }),
      withTiming(1, { duration: 230, easing: Easing.out(Easing.quad) }),
      withSpring(0, { damping: 9, stiffness: 165 }),
    );
    if (hello)
      arm.value = withDelay(
        270,
        withSequence(
          withTiming(-30, { duration: 160 }),
          withRepeat(withTiming(12, { duration: 240 }), 5, true),
          withTiming(0),
        ),
      );
    if (blinkable)
      blink.value = withRepeat(
        withSequence(
          withDelay(4300, withTiming(0.08, { duration: 80 })),
          withTiming(1, { duration: 120 }),
        ),
        -1,
        false,
      );
    return () => {
      cancelAnimation(arm);
      cancelAnimation(bounce);
      cancelAnimation(blink);
    };
  }, [motion, play, quiet, hello, blinkable, arm, bounce, blink]);
  const jump = useAnimatedStyle(() => ({
    transform: [
      { translateY: -size * 0.095 * bounce.value },
      { rotate: bounce.value * (hello ? 5 : -5) + 'deg' },
      { scaleY: 1 + bounce.value * 0.08 },
      { scaleX: 1 - bounce.value * 0.05 },
    ],
  }));
  const wave = useAnimatedStyle(() => ({
    transform: [{ rotate: arm.value + 'deg' }],
    transformOrigin: 'bottom left',
  }));
  const eyes = useAnimatedStyle(() => ({ transform: [{ scaleY: blink.value }] }));
  return (
    <View
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={{ width: size, height: size, opacity: ready || placeholder ? 1 : 0 }}
    >
      <View
        style={{
          position: 'absolute',
          bottom: 0,
          left: '15%',
          height: '10%',
          width: '70%',
          borderRadius: size,
          backgroundColor: 'rgba(23,63,51,0.14)',
        }}
      />
      {placeholder && !ready && (
        <Image
          source={quietFallback}
          style={StyleSheet.absoluteFill}
          resizeMode="contain"
          fadeDuration={0}
          onLoad={onReady}
          onError={onReady}
        />
      )}
      <Animated.View style={[StyleSheet.absoluteFill, jump, !ready && { opacity: 0 }]}>
        {hello && (
          <Animated.View
            style={[
              { position: 'absolute', top: '32.5%', height: '33.333%', width: '21.667%', right: 0 },
              wave,
            ]}
          >
            <Image
              source={require('../../assets/illustrations/arm.png')}
              fadeDuration={0}
              resizeMode="stretch"
              onError={missingLayer}
              onLoad={() => finish('arm')}
              style={full}
            />
          </Animated.View>
        )}
        <Image
          source={bodies[pose]}
          fadeDuration={0}
          resizeMode="stretch"
          onError={missingLayer}
          onLoad={() => finish('body')}
          style={full}
        />
        {blinkable && (
          <Animated.View
            style={[
              {
                position: 'absolute',
                left: '31.667%',
                top: '45%',
                width: '36.667%',
                height: '16.667%',
              },
              eyes,
            ]}
          >
            <Image
              source={require('../../assets/illustrations/eyes.png')}
              fadeDuration={0}
              resizeMode="stretch"
              onError={missingLayer}
              onLoad={() => finish('eyes')}
              style={full}
            />
          </Animated.View>
        )}
      </Animated.View>
    </View>
  );
}

export function Meadow({
  mini = false,
  focus = false,
  evening = false,
  onReady,
}: {
  mini?: boolean;
  focus?: boolean;
  evening?: boolean;
  onReady?: () => void;
}) {
  const source = mini
    ? require('../../assets/illustrations/mini.png')
    : evening
      ? require('../../assets/illustrations/evening.png')
      : focus
        ? require('../../assets/illustrations/focus.png')
        : require('../../assets/illustrations/meadow.png');
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: evening ? '#23365A' : '#C9F0E3' }]}
    >
      <Image
        accessible={false}
        source={source}
        style={full}
        fadeDuration={0}
        resizeMethod="resize"
        resizeMode={mini ? 'stretch' : 'cover'}
        onLoad={onReady}
        onError={onReady}
      />
    </View>
  );
}
