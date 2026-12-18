import { memo, useEffect } from 'react';
import { View } from 'react-native';
import { router, useIsFocused } from 'expo-router';
import Svg, { Circle, Path, G } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  withSequence,
  Easing,
} from 'react-native-reanimated';
import { Sprout, useMotion } from './Sprout';
import { Row, Tap, Label, white, s } from './ui';
import { Sun, ChevronRight } from './icons';
import { duration } from '../domain/dates';
import { sunWeek } from '../domain/sun';
import type { Data } from '../domain/model';

// One panel opens per quarter, then the last panel after a successful save.
export const FocusCompanion = memo(function FocusCompanion({
  stage,
  compact,
  running,
  paused,
  earned,
  breakTime,
}: {
  stage: number;
  compact: boolean;
  running: boolean;
  paused: boolean;
  earned: boolean;
  breakTime: boolean;
}) {
  const focused = useIsFocused();
  const motion = useMotion() && focused;
  const expand = useSharedValue(1);
  const size = compact ? 60 : 92;
  useEffect(() => {
    if (!motion || (!running && !earned) || !stage) {
      expand.value = 1;
      return;
    }
    expand.value = withSequence(
      withTiming(1.09, { duration: earned ? 220 : 130, easing: Easing.out(Easing.cubic) }),
      withTiming(1, { duration: 180 }),
    );
    return () => cancelAnimation(expand);
  }, [motion, stage, earned, expand, running]);
  const rise = useAnimatedStyle(() => ({ transform: [{ scale: expand.value }] }));
  const showSun = stage > 0 || running;
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        alignItems: 'center',
        justifyContent: 'flex-end',
        width: size * 1.9,
        height: size * 1.24,
      }}
    >
      {showSun && (
        <Animated.View style={[{ position: 'absolute', width: '100%', height: '100%' }, rise]}>
          <Svg viewBox="0 0 190 124" width="100%" height="100%">
            {stage === 4 && <Circle cx="95" cy="68" r="55" fill="#FFC54E" opacity="0.12" />}
            {[0, 1, 2, 3].map((i) => (
              <G key={i} transform={'rotate(' + (i * 45 - 67.5) + ' 95 86)'}>
                <Path
                  d="M78 33Q95 27 112 33L116 22Q95 14 74 22Z"
                  fill={i < stage ? '#FFE481' : '#FCF9DC'}
                  opacity={i < stage ? 1 : 0.22}
                />
                {i < stage && (
                  <Path d="M95 10V4" stroke="#FFF1B4" strokeWidth="4" strokeLinecap="round" />
                )}
              </G>
            ))}
            {stage === 4 && (
              <Path
                d="M18 43Q18 52 27 52Q18 52 18 62Q18 52 8 52Q18 52 18 43ZM170 34Q170 44 180 44Q170 44 170 54Q170 44 160 44Q170 44 170 34Z"
                fill="#FFF6B8"
              />
            )}
          </Svg>
        </Animated.View>
      )}
      <Sprout
        size={size}
        mood={earned ? 'cheer' : breakTime ? 'rest' : running ? 'calm' : 'happy'}
        still={paused && !earned}
      />
    </View>
  );
});

export function FocusWeek({ today, focus }: { today: string; focus: Data['focus'] }) {
  const { days, count } = sunWeek(focus, today);
  const detail = focus[today]
    ? duration(focus[today]) + ' today'
    : count
      ? count + (count === 1 ? ' day' : ' days') + ' this week'
      : 'Earn a sun today';
  return (
    <Tap
      accessibilityLabel="Focus week"
      accessibilityHint={
        detail + '. Finish a focus session to earn one sun a day. Open weekly progress.'
      }
      style={[
        s.row,
        {
          paddingHorizontal: 13,
          paddingVertical: 7,
          backgroundColor: '#102D46BD',
          borderRadius: 22,
          gap: 8,
          maxWidth: '100%',
        },
      ]}
      onPress={() => router.push({ pathname: '/calendar', params: { view: 'week' } })}
    >
      <Row gap={3}>
        {days.map(({ date, seconds }) => (
          <View key={date} style={[s.center, { width: 15, height: 18 }]}>
            {seconds > 0 ? (
              <Sun size={15} color="#FFE082" fill="#FFD466" strokeWidth={2.3} />
            ) : (
              <View
                style={{
                  width: date === today ? 10 : 6,
                  height: date === today ? 10 : 6,
                  borderColor: white,
                  borderWidth: date === today ? 1.5 : 0,
                  backgroundColor: date === today ? 'transparent' : '#FFFFFF8C',
                  borderRadius: 8,
                }}
              />
            )}
          </View>
        ))}
      </Row>
      <Label color={white} size={14} style={{ flexShrink: 1, textAlign: 'center' }}>
        {detail}
      </Label>
      <ChevronRight size={16} color={white} />
    </Tap>
  );
}
