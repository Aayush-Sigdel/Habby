import React, { useRef, useState, useEffect } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Dimensions,
  Image,
  Platform,
} from "react-native";

import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  withSpring,
  FadeInDown,
} from "react-native-reanimated";

import ScreenWrapper from "../../components/Common/ScreenWrapper";
import { ArrowArcLeftIcon } from "phosphor-react-native";
import {
  Sparkles,
  Image as ImageIcon,
  CheckCircle2,
} from "lucide-react-native";
import { useRouter } from "expo-router";

const { width } = Dimensions.get("window");

// Card Dimensions & Spacing
const ITEM_WIDTH = width * 0.68;
const ITEM_HEIGHT = ITEM_WIDTH * 1.6;
const SPACING = 20;
const FULL_ITEM_WIDTH = ITEM_WIDTH + SPACING;

// Mock Data for Wallpapers
const WALLPAPERS = [
  {
    id: "1",
    title: "Deep Space",
    type: "Animated",
    author: "Galaxy Co.",
    url: "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "2",
    title: "Neon Cyberpunk",
    type: "Static",
    author: "Future Labs",
    url: "https://images.unsplash.com/photo-1555680202-c86f0e12f086?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "3",
    title: "Forest Serenity",
    type: "Static",
    author: "Nature Vibes",
    url: "https://images.unsplash.com/photo-1448375240586-882707db8855?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "4",
    title: "Ocean Waves",
    type: "Animated",
    author: "Aqua Studio",
    url: "https://images.unsplash.com/photo-1518837695005-20830d3e5285?auto=format&fit=crop&w=800&q=80",
  },
  {
    id: "5",
    title: "Minimalist Abstract",
    type: "Static",
    author: "Design Hub",
    url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80",
  },
];

// Duplicate array to fake an infinite loop
const INFINITE_MULTIPLIER = 50;
const INFINITE_DATA = Array(INFINITE_MULTIPLIER)
  .fill(WALLPAPERS)
  .flat()
  .map((item, index) => ({ ...item, uniqueKey: `${item.id}-${index}` }));

const INITIAL_INDEX = Math.floor(INFINITE_DATA.length / 2);

// --- Individual Card Component ---
const WallpaperCard = ({ item, index, scrollX }) => {
  const animStyle = useAnimatedStyle(() => {
    const inputRange = [
      (index - 1) * FULL_ITEM_WIDTH,
      index * FULL_ITEM_WIDTH,
      (index + 1) * FULL_ITEM_WIDTH,
    ];

    // Card Rotation (Fanning out effect)
    const rotateZ = interpolate(
      scrollX.value,
      inputRange,
      [-12, 0, 12],
      "clamp",
    );

    // Y Translation (Pushing side cards down)
    const translateY = interpolate(
      scrollX.value,
      inputRange,
      [60, 0, 60],
      "clamp",
    );

    // Scaling (Center card is largest)
    const scale = interpolate(
      scrollX.value,
      inputRange,
      [0.85, 1, 0.85],
      "clamp",
    );

    // Opacity (Fading out distant cards)
    const opacity = interpolate(
      scrollX.value,
      [
        (index - 2) * FULL_ITEM_WIDTH,
        (index - 1) * FULL_ITEM_WIDTH,
        index * FULL_ITEM_WIDTH,
        (index + 1) * FULL_ITEM_WIDTH,
        (index + 2) * FULL_ITEM_WIDTH,
      ],
      [0, 0.5, 1, 0.5, 0],
      "clamp",
    );

    return {
      opacity,
      transform: [{ translateY }, { rotateZ: `${rotateZ}deg` }, { scale }],
    };
  });

  return (
    <View style={styles.cardContainer}>
      <Animated.View style={[styles.cardWrapper, animStyle]}>
        <Image source={{ uri: item.url }} style={styles.cardImage} />

        {/* Gradient Overlay for Text Readability */}
        <View style={styles.cardOverlay} />

        {/* Badge: Animated vs Static */}
        <View style={styles.badgeContainer}>
          {item.type === "Animated" ? (
            <Sparkles color="#fbbf24" size={14} weight="fill" />
          ) : (
            <ImageIcon color="#9ca3af" size={14} />
          )}
          <Text style={styles.badgeText}>{item.type}</Text>
        </View>
      </Animated.View>
    </View>
  );
};

// --- Main Screen ---
const WallpaperSelector = () => {
  const router = useRouter();
  const flatListRef = useRef(null);
  const scrollX = useSharedValue(INITIAL_INDEX * FULL_ITEM_WIDTH);

  const [activeIndex, setActiveIndex] = useState(
    INITIAL_INDEX % WALLPAPERS.length,
  );
  const [selectedId, setSelectedId] = useState(WALLPAPERS[0].id);
  const [isApplying, setIsApplying] = useState(false);

  const activeWallpaper = WALLPAPERS[activeIndex];

  // Scroll Handler for animations
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  // Track active item for the details text
  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      const index = viewableItems[0].index;
      setActiveIndex(index % WALLPAPERS.length);
    }
  }).current;

  // Jump to the middle of the infinite list on mount
  useEffect(() => {
    setTimeout(() => {
      flatListRef.current?.scrollToIndex({
        index: INITIAL_INDEX,
        animated: false,
      });
    }, 100);
  }, []);

  const handleApply = () => {
    setIsApplying(true);
    setSelectedId(activeWallpaper.id);

    // Mock save delay
    setTimeout(() => {
      setIsApplying(false);
      // In a real app, save to context/storage then go back:
      // router.back();
    }, 800);
  };

  return (
    <ScreenWrapper>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            style={styles.headerIconButton}
            onPress={() => router.back()}
          >
            <ArrowArcLeftIcon color="white" size={22} />
          </Pressable>
          <Text style={styles.headerTitle}>Wallpapers</Text>
          <View style={{ width: 44 }} />
        </View>

        {/* Carousel Section */}
        <View style={styles.carouselSection}>
          <Animated.FlatList
            ref={flatListRef}
            data={INFINITE_DATA}
            keyExtractor={(item) => item.uniqueKey}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={FULL_ITEM_WIDTH}
            decelerationRate="fast"
            bounces={false}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={{ itemVisiblePercentThreshold: 50 }}
            contentContainerStyle={{
              paddingHorizontal: (width - FULL_ITEM_WIDTH) / 2,
              alignItems: "center",
            }}
            getItemLayout={(data, index) => ({
              length: FULL_ITEM_WIDTH,
              offset: FULL_ITEM_WIDTH * index,
              index,
            })}
            renderItem={({ item, index }) => (
              <WallpaperCard item={item} index={index} scrollX={scrollX} />
            )}
          />
        </View>

        {/* Details & Action Section */}
        <View style={styles.bottomSection}>
          <Animated.View
            key={activeWallpaper.id}
            entering={FadeInDown.duration(400).springify()}
            style={styles.detailsContainer}
          >
            <Text style={styles.wallpaperTitle}>{activeWallpaper.title}</Text>
            <Text style={styles.wallpaperAuthor}>
              By {activeWallpaper.author}
            </Text>
          </Animated.View>

          <Pressable
            style={({ pressed }) => [
              styles.applyButton,
              pressed && styles.applyButtonPressed,
              selectedId === activeWallpaper.id && styles.applyButtonActive,
            ]}
            onPress={handleApply}
          >
            {isApplying ? (
              <Text style={styles.applyButtonText}>Applying...</Text>
            ) : selectedId === activeWallpaper.id ? (
              <>
                <CheckCircle2 color="black" size={20} />
                <Text style={styles.applyButtonText}>Current Background</Text>
              </>
            ) : (
              <Text style={styles.applyButtonText}>Set as Background</Text>
            )}
          </Pressable>
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default WallpaperSelector;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingTop: 10,
    backgroundColor: "#0A0A0A", // Deep dark background
  },

  /* Header Styles */
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 20,
    zIndex: 10,
  },
  headerTitle: {
    color: "white",
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  headerIconButton: {
    backgroundColor: "rgba(255,255,255,0.08)",
    padding: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },

  /* Carousel Styles */
  carouselSection: {
    flex: 1,
    justifyContent: "center",
  },
  cardContainer: {
    width: FULL_ITEM_WIDTH,
    alignItems: "center",
    justifyContent: "center",
  },
  cardWrapper: {
    width: ITEM_WIDTH,
    height: ITEM_HEIGHT,
    borderRadius: 32,
    overflow: "hidden",
    backgroundColor: "#1c1c1e",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.15)",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 15,
  },
  cardImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  cardOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.2)",
  },
  badgeContainer: {
    position: "absolute",
    top: 20,
    left: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.6)",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    backdropFilter: "blur(10px)", // Web primarily, simulated via rgba on mobile
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  badgeText: {
    color: "white",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },

  /* Bottom Details Section */
  bottomSection: {
    paddingHorizontal: 24,
    paddingBottom: Platform.OS === "ios" ? 40 : 24,
    height: 180,
    justifyContent: "flex-end",
  },
  detailsContainer: {
    alignItems: "center",
    marginBottom: 24,
  },
  wallpaperTitle: {
    color: "white",
    fontSize: 28,
    fontWeight: "800",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  wallpaperAuthor: {
    color: "rgba(255,255,255,0.5)",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  applyButton: {
    backgroundColor: "white",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 24,
    gap: 10,
    shadowColor: "#fff",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 5,
  },
  applyButtonPressed: {
    transform: [{ scale: 0.98 }],
    opacity: 0.9,
  },
  applyButtonActive: {
    backgroundColor: "#4ade80", // Success Green
    shadowColor: "#4ade80",
  },
  applyButtonText: {
    color: "black",
    fontSize: 17,
    fontWeight: "800",
  },
});
