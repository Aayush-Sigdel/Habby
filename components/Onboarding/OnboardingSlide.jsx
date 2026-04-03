import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  StatusBar,
} from "react-native";
import Animated, {
  FadeInDown,
  FadeInUp,
} from "react-native-reanimated";
import LottieView from "lottie-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import theme from "../../constants/theme";
import { haptics } from "../../utils/haptics";
import { trackEvent } from "../../utils/posthog";

const { width } = Dimensions.get("window");

const OnboardingSlide = ({
  currentIndex,
  lottieSource,
  title,
  description,
  buttonLabel,
  onPress,
  onSkip,
  cardTint,
}) => {
  const insets = useSafeAreaInsets();

  const handlePress = () => {
    haptics.medium();
    trackEvent('onboarding_next_clicked', { slide: currentIndex, title });
    onPress();
  };

  const handleSkip = () => {
    haptics.soft();
    trackEvent('onboarding_skip_clicked', { slide: currentIndex });
    onSkip();
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      
      {/* ── Skip Button ── */}
      <TouchableOpacity 
        style={[styles.skipBtn, { top: insets.top + 10 }]} 
        onPress={handleSkip}
      >
        <Text style={styles.skipText}>SKIP</Text>
      </TouchableOpacity>

      <View style={styles.content}>
        {/* ── Animation Area ── */}
        <Animated.View 
          entering={FadeInDown.duration(600)} 
          style={[styles.lottieContainer, { backgroundColor: cardTint || theme.colors.surfaceMuted }]}
        >
          <LottieView
            source={lottieSource}
            autoPlay
            loop
            style={styles.lottie}
          />
        </Animated.View>

        {/* ── Text Area ── */}
        <View style={styles.textContainer}>
          <Animated.Text 
            entering={FadeInDown.delay(200).duration(600)} 
            style={styles.title}
          >
            {title.toUpperCase()}
          </Animated.Text>
          <Animated.Text 
            entering={FadeInDown.delay(400).duration(600)} 
            style={styles.description}
          >
            {description.toUpperCase()}
          </Animated.Text>
        </View>

        {/* ── Progress Dots ── */}
        <View style={styles.progressContainer}>
          {[0, 1, 2].map((i) => (
            <View 
              key={i} 
              style={[
                styles.dot, 
                i === currentIndex && styles.activeDot,
                i === currentIndex && { backgroundColor: theme.colors.textPrimary }
              ]} 
            />
          ))}
        </View>
      </View>

      {/* ── Footer Button ── */}
      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 24) }]}>
        <TouchableOpacity 
          style={styles.primaryButton} 
          onPress={handlePress}
          activeOpacity={0.9}
        >
          <Text style={styles.primaryButtonText}>{buttonLabel.toUpperCase()}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  skipBtn: { position: 'absolute', right: 24, zIndex: 10 },
  skipText: { fontSize: 12, fontWeight: '900', color: theme.colors.textSecondary, letterSpacing: 1 },
  
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  
  lottieContainer: {
    width: width * 0.85,
    height: width * 0.85,
    borderRadius: 32,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
    overflow: 'hidden'
  },
  lottie: { width: '80%', height: '80%' },
  
  textContainer: { alignItems: 'center', gap: 16 },
  title: { fontSize: 32, fontWeight: '900', color: theme.colors.textPrimary, textAlign: 'center', letterSpacing: -1 },
  description: { fontSize: 13, fontWeight: '800', color: theme.colors.textSecondary, textAlign: 'center', lineHeight: 20, letterSpacing: 0.5 },
  
  progressContainer: { flexDirection: 'row', gap: 8, marginTop: 40 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: theme.colors.surfaceMuted, borderWidth: 1.5, borderColor: theme.colors.textPrimary },
  activeDot: { width: 24 },
  
  footer: { paddingHorizontal: 32, width: '100%' },
  primaryButton: {
    backgroundColor: theme.colors.primary,
    paddingVertical: 20,
    borderRadius: 20,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
  },
  primaryButtonText: { color: theme.colors.textPrimary, fontSize: 18, fontWeight: '900', letterSpacing: 1 },
});

export default OnboardingSlide;
