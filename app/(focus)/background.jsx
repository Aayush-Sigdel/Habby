import React, { useRef, useState, useEffect, useMemo } from "react";
import {
  StyleSheet,
  Text,
  View,
  Pressable,
  Dimensions,
  Image,
  Platform,
  StatusBar,
  Alert
} from "react-native";

import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  interpolate,
  withSpring,
  FadeInDown,
} from "react-native-reanimated";

import * as ImagePicker from "expo-image-picker";
import ScreenWrapper from "../../components/Common/ScreenWrapper";
import { ArrowLeft, Sparkles, Image as ImageIcon, CheckCircle2, Plus, Trash2, Coins } from "lucide-react-native";
import { useRouter } from "expo-router";
import { useAppContext } from "../../contexts/AppContext";
import { WALLPAPERS } from "../../constants/wallpapers";
import { haptics } from "../../utils/haptics";
import { GuidePopup } from "../../components/Common/GuidePopup";

const { width } = Dimensions.get("window");

const COST_BACKGROUND = 50;

// Card Dimensions & Spacing
const ITEM_WIDTH = width * 0.70;
const ITEM_HEIGHT = ITEM_WIDTH * 1.5;
const SPACING = 24;
const FULL_ITEM_WIDTH = ITEM_WIDTH + SPACING;

// Duplicate array to fake an infinite loop
const INFINITE_MULTIPLIER = 50;

// --- Individual Card Component ---
const WallpaperCard = ({ item, index, scrollX, theme }) => {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const isUpload = item.id === "upload_btn";

  const animStyle = useAnimatedStyle(() => {
    const inputRange = [
      (index - 1) * FULL_ITEM_WIDTH,
      index * FULL_ITEM_WIDTH,
      (index + 1) * FULL_ITEM_WIDTH,
    ];

    const rotateZ = interpolate(scrollX.value, inputRange, [-10, 0, 10], "clamp");
    const translateY = interpolate(scrollX.value, inputRange, [40, 0, 40], "clamp");
    const scale = interpolate(scrollX.value, inputRange, [0.85, 1, 0.85], "clamp");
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

  if (isUpload) {
    return (
      <View style={styles.cardContainer}>
        <Animated.View style={[styles.cardWrapper, styles.uploadCard, animStyle]}>
          <Plus color={theme.colors.textPrimary} size={48} strokeWidth={3} />
          <Text style={styles.uploadText}>UPLOAD YOUR OWN</Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={styles.cardContainer}>
      <Animated.View style={[styles.cardWrapper, animStyle]}>
        <Image source={item.source} style={styles.cardImage} />

        {/* Badge: Animated vs Static */}
        <View style={styles.badgeContainer}>
          {item.type === "Animated" ? (
            <Sparkles color={theme.colors.accent} size={16} strokeWidth={3} />
          ) : (
            <ImageIcon color={theme.colors.textPrimary} size={16} strokeWidth={3} />
          )}
          <Text style={styles.badgeText}>{item.type.toUpperCase()}</Text>
        </View>
      </Animated.View>
    </View>
  );
};

// --- Main Screen ---
const WallpaperSelector = () => {
  const router = useRouter();
  const {
    selectedBackground,
    setSelectedBackground,
    customBackgrounds,
    addCustomBackground,
    deleteCustomBackground,
    theme,
    points,
    spendPoints
  } = useAppContext();

  const styles = useMemo(() => createStyles(theme), [theme]);

  const allWallpapers = useMemo(() => [
    { id: "upload_btn", title: "Upload", type: "Custom", author: "You" },
    ...customBackgrounds,
    ...WALLPAPERS
  ], [customBackgrounds]);

  const infiniteData = useMemo(() => Array(INFINITE_MULTIPLIER)
    .fill(allWallpapers)
    .flat()
    .map((item, index) => ({ ...item, uniqueKey: `${item.id}-${index}` })), [allWallpapers]);

  const initialIndex = Math.floor(infiniteData.length / 2);
  const flatListRef = useRef(null);
  const scrollX = useSharedValue(initialIndex * FULL_ITEM_WIDTH);

  const [activeIndex, setActiveIndex] = useState(initialIndex % allWallpapers.length);
  const [isApplying, setIsApplying] = useState(false);

  const activeWallpaper = allWallpapers[activeIndex];
  const selectedId = selectedBackground?.id ?? null;

  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollX.value = event.contentOffset.x;
    },
  });

  const onViewableItemsChanged = useRef(({ viewableItems }) => {
    if (viewableItems.length > 0) {
      const index = viewableItems[0].index;
      setActiveIndex(index % allWallpapers.length);
    }
  }).current;

  useEffect(() => {
    setTimeout(() => {
      flatListRef.current?.scrollToIndex({
        index: initialIndex,
        animated: false,
      });
    }, 100);
  }, []);

  const handleUpload = async () => {
    // 1. First check if user can afford it
    if (points < COST_BACKGROUND) {
      Alert.alert(
        "NOT ENOUGH POINTS", 
        `Uploading a custom background costs ${COST_BACKGROUND} points. Complete more habits to earn points!`
      );
      return;
    }

    // 2. Only then trigger the pick
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaType.Images,
      allowsEditing: true,
      aspect: [9, 16],
      quality: 1,
    });

    if (!result.canceled) {
      // 3. Final check and spend
      if (spendPoints(COST_BACKGROUND)) {
        addCustomBackground(result.assets[0].uri);
        haptics.success();
        // 4. Redirect immediately
        router.back();
      } else {
        Alert.alert("NOT ENOUGH POINTS", "Transaction failed. Please try again.");
      }
    }
  };

  const handleDeleteCustom = () => {
    const isCustom = activeWallpaper?.id?.toString().startsWith("custom_");
    if (!isCustom) return;

    Alert.alert("DELETE BACKGROUND", "Are you sure you want to remove this image?", [
      { text: "CANCEL", style: "cancel" },
      { 
        text: "DELETE", 
        style: "destructive", 
        onPress: () => {
          deleteCustomBackground(activeWallpaper.id);
          haptics.soft();
        } 
      }
    ]);
  };

  const handleApply = () => {
    if (activeWallpaper.id === "upload_btn") {
      handleUpload();
      return;
    }
    
    if (selectedId === activeWallpaper.id) {
      router.back();
      return;
    }

    if (points < COST_BACKGROUND) {
      Alert.alert("NOT ENOUGH POINTS", `Unlocking this background costs ${COST_BACKGROUND} points.`);
      return;
    }

    Alert.alert(
      "CHANGE BACKGROUND",
      `Unlock this background for ${COST_BACKGROUND} points?`,
      [
        { text: "CANCEL", style: "cancel" },
        {
          text: "UNLOCK",
          onPress: () => {
            if (spendPoints(COST_BACKGROUND)) {
              setIsApplying(true);
              setTimeout(() => {
                setSelectedBackground(activeWallpaper);
                setIsApplying(false);
                haptics.success();
                router.back();
              }, 600);
            } else {
              Alert.alert("NOT ENOUGH POINTS", "Complete more habits to earn points!");
            }
          }
        }
      ]
    );
  };

  return (
    <ScreenWrapper style={{ backgroundColor: theme.colors.background }}>
      <StatusBar barStyle="dark-content" />
      <GuidePopup 
        guideKey="backgrounds_info"
        title="Custom Appearance"
        description="Personalize your focus space. Unlocking new backgrounds costs 50 points. You can also upload your own images!"
        bottom={200}
      />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable
              style={styles.headerIconButton}
              onPress={() => router.back()}
            >
              <ArrowLeft color={theme.colors.textPrimary} size={24} strokeWidth={3} />
            </Pressable>
            {activeWallpaper?.id?.toString().startsWith("custom_") && (
              <Pressable
                style={[styles.headerIconButton, { borderColor: theme.colors.danger }]}
                onPress={handleDeleteCustom}
              >
                <Trash2 color={theme.colors.danger} size={22} strokeWidth={3} />
              </Pressable>
            )}
          </View>
          
          <Text style={styles.headerTitle}>WALLPAPER</Text>
          
          <View style={styles.pointsPill}>
            <Coins size={14} color={theme.colors.textPrimary} strokeWidth={3} />
            <Text style={styles.pointsText}>{points}</Text>
          </View>
        </View>

        {/* Carousel Section */}
        <View style={styles.carouselSection}>
          <Animated.FlatList
            ref={flatListRef}
            data={infiniteData}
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
              <WallpaperCard item={item} index={index} scrollX={scrollX} theme={theme} />
            )}
          />
        </View>

        {/* Details & Action Section */}
        <View style={styles.bottomSection}>
          <Animated.View
            key={activeWallpaper?.id}
            entering={FadeInDown.duration(400).springify()}
            style={styles.detailsContainer}
          >
            <Text style={styles.wallpaperTitle}>{activeWallpaper?.title.toUpperCase()}</Text>
            <Text style={styles.wallpaperAuthor}>
              BY {activeWallpaper?.author.toUpperCase()}
            </Text>
          </Animated.View>

          <Pressable
            style={({ pressed }) => [
              styles.applyButton,
              pressed && styles.applyButtonPressed,
              selectedId === activeWallpaper?.id && styles.applyButtonActive,
              activeWallpaper?.id === "upload_btn" && { backgroundColor: theme.colors.accent }
            ]}
            onPress={handleApply}
          >
            {isApplying ? (
              <Text style={styles.applyButtonText}>DEPLOYING...</Text>
            ) : selectedId === activeWallpaper?.id ? (
              <>
                <CheckCircle2 color={theme.colors.textSecondary} size={24} strokeWidth={3} />
                <Text style={styles.applyButtonTextActive}>ACTIVE</Text>
              </>
            ) : (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                {activeWallpaper?.id !== "upload_btn" && <Coins size={18} color={theme.colors.textPrimary} strokeWidth={3} />}
                <Text style={styles.applyButtonText}>
                  {activeWallpaper?.id === "upload_btn" ? "PICK IMAGE" : `${COST_BACKGROUND} PTS`}
                </Text>
              </View>
            )}
          </Pressable>
        </View>
      </View>
    </ScreenWrapper>
  );
};

export default WallpaperSelector;

const createStyles = (theme) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  /* Header Styles */
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginTop: 10,
    marginBottom: 20,
    zIndex: 10,
    borderBottomWidth: 4,
    borderColor: theme.colors.textPrimary,
    paddingBottom: 20,
  },
  headerTitle: {
    color: theme.colors.textPrimary,
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 1,
  },
  headerIconButton: {
    backgroundColor: theme.colors.surface,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 5,
  },
  pointsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  pointsText: {
    color: theme.colors.textPrimary,
    fontWeight: "900",
    fontSize: 14,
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
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: theme.colors.surface,
    borderWidth: 4,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 12,
    borderRightWidth: 8,
  },
  uploadCard: {
    justifyContent: "center",
    alignItems: "center",
    borderStyle: "dashed",
    backgroundColor: theme.colors.surfaceMuted,
  },
  uploadText: {
    marginTop: 16,
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: "900",
    textAlign: "center",
    paddingHorizontal: 20,
  },
  cardImage: {
    width: "100%",
    height: "100%",
    resizeMode: "cover",
  },
  badgeContainer: {
    position: "absolute",
    top: 16,
    left: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: theme.colors.surface,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 2.5,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 4,
  },
  badgeText: {
    color: theme.colors.textPrimary,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 1,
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
    color: theme.colors.textPrimary,
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 4,
    letterSpacing: -0.5,
  },
  wallpaperAuthor: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 1,
  },
  applyButton: {
    backgroundColor: theme.colors.primary,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 18,
    borderRadius: 16,
    gap: 10,
    borderWidth: 3,
    borderColor: theme.colors.textPrimary,
    borderBottomWidth: 6,
  },
  applyButtonPressed: {
    transform: [{ translateY: 3 }],
    borderBottomWidth: 3,
  },
  applyButtonActive: {
    backgroundColor: theme.colors.surfaceMuted,
    borderStyle: 'dashed',
  },
  applyButtonText: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1,
  },
  applyButtonTextActive: {
    color: theme.colors.textSecondary,
    fontSize: 16,
    fontWeight: "900",
    letterSpacing: 1,
  },
});
