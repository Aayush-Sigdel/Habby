import { useEffect, useState } from 'react';
import { ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { ArrowRight, Sprout as Leaf } from '@/components/icons';
import { Button, Label, Row, Tap, s, paper, secondary, useTheme } from '@/components/ui';
import { Sprout, Meadow } from '@/components/Sprout';
import { useFlow } from '@/store';
import { showFirstScreen } from '@/services/splash';

export default function Welcome() {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [laidOut, setLaidOut] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [mangoReady, setMangoReady] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const ready = sceneReady && mangoReady;
  useEffect(() => {
    if (!laidOut || revealed) return;
    let active = true;
    const reveal = () => {
      void showFirstScreen().then(() => {
        if (active) setRevealed(true);
      });
    };
    // Keep onboarding usable even if a development client cannot fetch the artwork.
    const fallback = ready ? undefined : setTimeout(reveal, 1800);
    if (ready) reveal();
    return () => {
      active = false;
      clearTimeout(fallback);
    };
  }, [laidOut, ready, revealed]);
  const { action } = useTheme();
  const { configure } = useFlow();
  // Leave room for both actions when Android increases the text size.
  const extraScale = Math.min(1, Math.max(0, fontScale - 1));
  const paddingBottom = Math.max(insets.bottom, 12);
  const available = height - paddingBottom;
  const compact = available < 610;
  const titleSize = compact ? (available < 480 ? 30 : 34) : width < 365 ? 38 : 46;
  const reserved = (compact ? 298 : width < 365 ? 330 : 344) + 180 * extraScale;
  const heroHeight = Math.max(
    140,
    Math.min(490, width * 0.99, height * (0.48 - 0.16 * extraScale), available - reserved),
  );
  return (
    <ScrollView
      onLayout={() => setLaidOut(true)}
      style={{ backgroundColor: paper }}
      contentContainerStyle={{ flexGrow: 1, paddingBottom }}
      showsVerticalScrollIndicator={false}
    >
      <View
        style={{
          height: heroHeight,
          overflow: 'hidden',
          borderBottomRightRadius: 38,
          borderBottomLeftRadius: 38,
        }}
      >
        <Meadow onReady={() => setSceneReady(true)} />
        <Row gap={5} style={{ position: 'absolute', top: insets.top + 14, left: 24 }}>
          <Leaf color={action} size={25} strokeWidth={2.8} />
          <Label size={26} weight="black" style={{ letterSpacing: -1.5 }}>
            flow
          </Label>
        </Row>
        <View style={{ position: 'absolute', alignSelf: 'center', bottom: '23%' }}>
          <Sprout
            mood="hello"
            still={!revealed}
            size={heroHeight * 0.43}
            onReady={() => setMangoReady(true)}
          />
        </View>
      </View>
      <View
        style={[
          s.gutter,
          {
            flexGrow: 1,
            flexShrink: 0,
            paddingHorizontal: compact ? 22 : 28,
            justifyContent: 'center',
            paddingVertical: compact ? 12 : 22,
            gap: compact ? 10 : 14,
          },
        ]}
      >
        <Label
          accessibilityRole="header"
          weight="black"
          size={titleSize}
          style={{ letterSpacing: -1.7 }}
        >
          Small habits,{'\n'}
          <Label weight="black" color={action} size={titleSize} style={{ letterSpacing: -1.7 }}>
            better days.
          </Label>
        </Label>
        <Label size={compact ? 16 : 17} weight="text" color={secondary}>
          Build a routine, find time to focus, and see your progress grow.
        </Label>
      </View>
      <View style={[s.gutter, { gap: 4, paddingHorizontal: 24 }]}>
        <Button
          label="Start a habit"
          icon={ArrowRight}
          onPress={() => router.push('/(onboarding)/choose')}
          style={{ minHeight: compact ? 54 : 60, flexDirection: 'row-reverse' }}
        />
        <Tap
          accessibilityLabel="Explore first"
          onPress={() => {
            configure({ onboarded: true });
            router.replace('/(main)/home');
          }}
          style={s.center}
        >
          <Label size={15} color={secondary}>
            Explore first
          </Label>
        </Tap>
      </View>
    </ScrollView>
  );
}
