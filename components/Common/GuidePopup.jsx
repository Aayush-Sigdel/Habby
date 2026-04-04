import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Dimensions } from 'react-native';
import Animated, { FadeInUp, FadeOutDown } from 'react-native-reanimated';
import { X, ChevronRight, Info } from 'lucide-react-native';
import { useAppContext } from '../../contexts/AppContext';

const { width } = Dimensions.get('window');

/**
 * GuidePopup
 * A floating informative box to guide first-time users.
 * – Uses white background and black text for absolute readability.
 */
export const GuidePopup = ({ guideKey, title, description, onDismiss, top, bottom, left, right }) => {
  const { onboardingGuides, markGuideAsSeen } = useAppContext();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!onboardingGuides || !onboardingGuides[guideKey]) {
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, [guideKey, onboardingGuides]);

  const handleDismiss = () => {
    setVisible(false);
    markGuideAsSeen(guideKey);
    onDismiss?.();
  };

  if (!visible) return null;

  return (
    <Animated.View 
      entering={FadeInUp.duration(600).springify().damping(15)} 
      exiting={FadeOutDown.duration(300)}
      style={[
        styles.overlay,
        { top, bottom, left, right }
      ]}
    >
      <View style={styles.container}>
        <View style={styles.header}>
          <View style={styles.iconBox}>
            <Info size={14} color="#FFFFFF" strokeWidth={3} />
          </View>
          <Text style={styles.title}>{title.toUpperCase()}</Text>
          <TouchableOpacity onPress={handleDismiss} style={styles.closeBtn}>
            <X size={18} color="#000000" strokeWidth={3} />
          </TouchableOpacity>
        </View>

        <Text style={styles.description}>{description}</Text>

        <TouchableOpacity 
          onPress={handleDismiss} 
          style={styles.actionBtn}
          activeOpacity={0.8}
        >
          <Text style={styles.actionText}>GOT IT</Text>
          <ChevronRight size={14} color="#FFFFFF" strokeWidth={3} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    zIndex: 999999,
    width: width - 40,
    marginHorizontal: 20,
  },
  container: {
    backgroundColor: '#FFFFFF', // Guaranteed white background
    borderWidth: 3,
    borderColor: '#000000', // Solid black border
    borderRadius: 16,
    padding: 16,
    // Use standard shadow for depth instead of a View-based shadow
    shadowColor: "#000",
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 0,
    elevation: 5,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  iconBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  title: {
    flex: 1,
    fontSize: 13,
    fontWeight: '900',
    color: '#000000',
    letterSpacing: 0.5,
  },
  closeBtn: {
    padding: 4,
  },
  description: {
    fontSize: 12,
    fontWeight: '700',
    color: '#333333',
    lineHeight: 18,
    marginBottom: 16,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
    paddingVertical: 12,
    borderRadius: 12,
    gap: 6,
  },
  actionText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
});
