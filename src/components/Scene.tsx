import React, { memo, useEffect } from 'react';
import { View, Image, StyleSheet, type ImageSourcePropType } from 'react-native';
import Svg, { Circle, Path, Defs, LinearGradient, Rect, Stop, G } from 'react-native-svg';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import type { Scene } from '@/domain/catalog';
import { Meadow, useMotion } from './Sprout';

const art: Record<string, [number, number]> = {
  fuji: [require('../../assets/scenes/fuji.webp'), require('../../assets/scenes/fuji-thumb.webp')],
  snowfall: [
    require('../../assets/scenes/snowfall.webp'),
    require('../../assets/scenes/snowfall-thumb.webp'),
  ],
  jewel: [
    require('../../assets/scenes/jewel.webp'),
    require('../../assets/scenes/jewel-thumb.webp'),
  ],
  fireworks: [
    require('../../assets/scenes/fireworks.webp'),
    require('../../assets/scenes/fireworks-thumb.webp'),
  ],
  shower: [
    require('../../assets/scenes/shower.webp'),
    require('../../assets/scenes/shower-thumb.webp'),
  ],
  seta: [require('../../assets/scenes/seta.webp'), require('../../assets/scenes/seta-thumb.webp')],
  whirlpool: [
    require('../../assets/scenes/whirlpool.webp'),
    require('../../assets/scenes/whirlpool-thumb.webp'),
  ],
  moonrise: [
    require('../../assets/scenes/moonrise.webp'),
    require('../../assets/scenes/moonrise-thumb.webp'),
  ],
  poplars: [
    require('../../assets/scenes/poplars.webp'),
    require('../../assets/scenes/poplars-thumb.webp'),
  ],
  yosemite: [
    require('../../assets/scenes/yosemite.webp'),
    require('../../assets/scenes/yosemite-thumb.webp'),
  ],
  antibes: [
    require('../../assets/scenes/antibes.webp'),
    require('../../assets/scenes/antibes-thumb.webp'),
  ],
  victoire: [
    require('../../assets/scenes/victoire.webp'),
    require('../../assets/scenes/victoire-thumb.webp'),
  ],
  pourville: [
    require('../../assets/scenes/pourville.webp'),
    require('../../assets/scenes/pourville-thumb.webp'),
  ],
  woodland: [
    require('../../assets/scenes/woodland.webp'),
    require('../../assets/scenes/woodland-thumb.webp'),
  ],
  priory: [
    require('../../assets/scenes/priory.webp'),
    require('../../assets/scenes/priory-thumb.webp'),
  ],
  oise: [require('../../assets/scenes/oise.webp'), require('../../assets/scenes/oise-thumb.webp')],
  mandarins: [
    require('../../assets/scenes/mandarins.webp'),
    require('../../assets/scenes/mandarins-thumb.webp'),
  ],
  bouquet: [
    require('../../assets/scenes/bouquet.webp'),
    require('../../assets/scenes/bouquet-thumb.webp'),
  ],
  kingfisher: [
    require('../../assets/scenes/kingfisher.webp'),
    require('../../assets/scenes/kingfisher-thumb.webp'),
  ],
  tulips: [
    require('../../assets/scenes/tulips.webp'),
    require('../../assets/scenes/tulips-thumb.webp'),
  ],
  cherry: [
    require('../../assets/scenes/cherry.webp'),
    require('../../assets/scenes/cherry-thumb.webp'),
  ],
  willow: [
    require('../../assets/scenes/willow.webp'),
    require('../../assets/scenes/willow-thumb.webp'),
  ],
  peonies: [
    require('../../assets/scenes/peonies.webp'),
    require('../../assets/scenes/peonies-thumb.webp'),
  ],
  egret: [
    require('../../assets/scenes/egret.webp'),
    require('../../assets/scenes/egret-thumb.webp'),
  ],
  lagoon: [
    require('../../assets/scenes/lagoon.webp'),
    require('../../assets/scenes/lagoon-thumb.webp'),
  ],
  dunes: [
    require('../../assets/scenes/dunes.webp'),
    require('../../assets/scenes/dunes-thumb.webp'),
  ],
  aurora: [
    require('../../assets/scenes/aurora.webp'),
    require('../../assets/scenes/aurora-thumb.webp'),
  ],
  lighthouse: [
    require('../../assets/scenes/lighthouse.webp'),
    require('../../assets/scenes/lighthouse-thumb.webp'),
  ],
};

const stars = Array.from({ length: 34 }, (_, i) => [(i * 47) % 98, ((i * 79) % 112) + 3]);
const dots = stars.map(([x, y]) => 'M' + x + ' ' + y + 'h1v1h-1z').join('');
const drizzle = stars.map(([x, y]) => 'M' + x + ' ' + (y * 2 - 15) + 'h.45v4h-.45z').join('');
function Buildings({ front }: { front: boolean }) {
  return (
    <G>
      {Array.from({ length: front ? 9 : 14 }, (_, i) => {
        const y = (front ? 129 : 113) + ((i * 13) % 31),
          x = i * (front ? 12 : 8) - 3;
        const windows = Array.from({ length: 18 }, (_, j) =>
          (j + i * 7) % 4
            ? 'M' + (x + 2 + (j % 3) * 3) + ' ' + (y + 3 + Math.floor(j / 3) * 5) + 'h1.5v2h-1.5z'
            : '',
        ).join('');
        return (
          <G key={i}>
            <Path
              d={`M${x} ${y}h2v-2h4v2h${front ? 6 : 2}v94h-12z`}
              fill={front ? '#202041' : '#402C67'}
            />
            {front && <Path d={windows} fill={i % 2 ? '#FBB08A' : '#84DCDC'} opacity="0.85" />}
          </G>
        );
      })}
    </G>
  );
}
function Pixel({ city, animate }: { city: boolean; animate: boolean }) {
  const gradient = 'sky' + React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const drift = useSharedValue(0);
  useEffect(() => {
    if (animate)
      drift.value = withRepeat(
        withTiming(1, {
          duration: city ? 3200 : 5700,
          easing: city ? Easing.linear : Easing.inOut(Easing.sin),
        }),
        -1,
        !city,
      );
    else drift.value = 0;
    return () => cancelAnimation(drift);
  }, [animate, city, drift]);
  const style = useAnimatedStyle(() => ({
    opacity: city ? 0.38 : 0.2 + drift.value * 0.75,
    transform: [{ translateY: city ? drift.value * 68 - 52 : drift.value * -6 }],
  }));
  return (
    <View style={StyleSheet.absoluteFill}>
      <Svg viewBox="0 0 100 200" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
        <Defs>
          <LinearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <Stop stopColor={city ? '#191530' : '#184D7B'} offset="0" />
            <Stop stopColor={city ? '#71459A' : '#598ED1'} offset="0.47" />
            <Stop stopColor={city ? '#FF8777' : '#FFC3C4'} offset="0.7" />
            <Stop stopColor={city ? '#201B46' : '#8275CC'} offset="1" />
          </LinearGradient>
        </Defs>
        <Rect width="100" height="200" fill={'url(#' + gradient + ')'} />
        <Path d={dots} fill="#FFE1D9" opacity="0.6" />
        <Path
          d="M14 110v-8h2v-3h4v-2h8v2h4v3h2v8h-2v3h-4v2h-8v-2h-4v-3Z"
          fill={city ? '#FF9C97' : '#FFF6CC'}
        />
        <Path
          d="M5 108H46V110H21V112H16V111H5Z M54 95h10v-3h9v-3h11v2h4v3h12v3H54Z"
          fill={city ? '#AC5593' : '#F1B3CD'}
        />
        {city ? (
          <>
            <Buildings front={false} />
            <Buildings front />
            <Path d="M62 117h2v-14h1v14h3v3h2v2h2v28H58v-28h2v-2h2Z" fill="#292247" />
            <Path
              d="M60 124h10v1H60ZM60 127h10v1H60ZM60 130h10v1H60ZM64 102h1v1h-1Z"
              fill="#FF749F"
            />
            <Path d="M0 168h100v32H0z" fill="#1E193E" />
            <Path
              d="M0 171h17v1H0ZM43 171h12v1H43ZM70 174h24v1H70ZM45 176h19v1H45ZM15 179h14v1H15Z"
              fill="#8560A7"
            />
          </>
        ) : (
          <>
            <Path d="M0 127h13v-4h8v3h11v4h14v2h24v-3h12v-4h18v23H0Z" fill="#FFE1C5" />
            <Path d="M0 135h14v3h12v4h40v-4h7v-3h10v-2h20v27H0Z" fill="#D19BCD" />
            <Path d="M0 152h26v-2h9v4h39v-6h26v52H0Z" fill="#957EC4" />
            <Path d="M26 129h48v5h-5v6h-8v5h-7v6h-9v-4h-5v-7h-8v-5h-6Z" fill="#344466" />
            <Path d="M26 127h48v5h-9v3h-2v-3H40v5h-2v-5H26Z" fill="#4C947F" />
            <Path d="M26 126h8v-2h14v1h26v3H26Z" fill="#C2E580" />
            <Path d="M38 125v-16h3v16zM61 126v-13h3v13z" fill="#644365" />
            <Path
              d="M29 116v-8h4v-5h5v-4h6v4h4v5h3v8h-5v3H34v-3Z M56 116v-6h4v-4h6v3h4v9h-3v2h-8v-4Z"
              fill="#226D66"
            />
            <Path d="M29 111v-4h4v-5h5v-3h6v5h-3v5h-6v2ZM56 114v-5h4v-3h6v4h-4v4Z" fill="#6BC282" />
            <Path d="M48 125v-6h9v7M49 131h5v23h-5z" fill="#87EBEA" />
            <Path d="M46 119v-3h3v-2h2v-2h3v2h2v2h3v3Z" fill="#EB6947" />
            <Path d="M51 126v-5h3v5Z" fill="#7A4B6D" />
          </>
        )}
      </Svg>
      <Animated.View style={[StyleSheet.absoluteFill, style]}>
        <Svg viewBox="0 0 100 200" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <Path d={city ? drizzle : dots} fill="#FFFCEA" />
          {!city && (
            <Path d="M76 119h2v2h-2zM21 131h2v2h-2zM45 149h2v2h-2zM70 139h1v1h-1z" fill="#FFFF77" />
          )}
        </Svg>
      </Animated.View>
    </View>
  );
}
function Bloom() {
  const gradient = 'bloom' + React.useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <Svg width="100%" height="100%" viewBox="0 0 100 200" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id={gradient} x1="0%" x2="0%" y1="0%" y2="100%">
          <Stop stopColor="#66365B" offset="0" />
          <Stop stopColor="#D67B8E" offset="0.58" />
          <Stop stopColor="#FFC9AA" offset="1" />
        </LinearGradient>
      </Defs>
      <Rect width="100" height="200" fill={'url(#' + gradient + ')'} />
      {[
        [-3, 102],
        [86, 133],
        [26, 172],
        [96, 197],
      ].map(([x, y], i) => (
        <G key={i} transform={`translate(${x},${y}) rotate(${i * 22})`}>
          {Array.from({ length: 7 }, (_, j) => (
            <Path
              key={j}
              d="M0 0Q-36 -30 -12 -38Q0 -43 8 -35Q23 -25 0 0"
              transform={`rotate(${(j * 360) / 7})`}
              fill={i % 2 ? '#F9BFBD' : '#F59297'}
              opacity="0.82"
            />
          ))}
          <Circle r="9" fill="#FFD186" />
        </G>
      ))}
    </Svg>
  );
}
export const Backdrop = memo(function Backdrop({
  scene,
  small = false,
  active = true,
  shade = true,
}: {
  scene: Scene;
  small?: boolean;
  active?: boolean;
  shade?: boolean;
}) {
  const motion = useMotion();
  const meadow = scene.id === 'meadow';
  const shadeId = 'shade' + React.useId().replace(/[^a-zA-Z0-9]/g, '');
  const source: ImageSourcePropType | undefined = scene.photo
    ? { uri: scene.photo }
    : art[scene.id]?.[small ? 1 : 0];
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: '#173A46', overflow: 'hidden' }]}
    >
      {source ? (
        <Image
          source={source}
          resizeMode="cover"
          resizeMethod="resize"
          style={{ width: '100%', height: '100%' }}
        />
      ) : scene.id === 'island' || scene.id === 'city' ? (
        <Pixel city={scene.id === 'city'} animate={motion && !small && active} />
      ) : scene.id === 'blossom' ? (
        <Bloom />
      ) : scene.id !== 'plain' ? (
        <Meadow focus evening={scene.id === 'evening'} />
      ) : null}
      {shade && (
        <View style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={shadeId} x1="0%" x2="0%" y1="0%" y2="100%">
                <Stop offset="0" stopColor="#08233B" stopOpacity={meadow ? 0.36 : 0.72} />
                <Stop offset="0.5" stopColor="#08233B" stopOpacity={meadow ? 0.49 : 0.66} />
                {/* Photos can be pure white. Keep a contrast floor even while the clock scrolls. */}
                <Stop
                  offset="0.68"
                  stopColor="#08233B"
                  stopOpacity={scene.photo || scene.credit ? 0.63 : 0.11}
                />
                <Stop offset="1" stopColor="#081D32" stopOpacity={0.81} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={'url(#' + shadeId + ')'} />
          </Svg>
        </View>
      )}
    </View>
  );
});
