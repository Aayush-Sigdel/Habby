import React, { useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  TouchableOpacity,
  Platform,
} from "react-native";
import Animated, { useAnimatedStyle, interpolate } from "react-native-reanimated";
import { Swipeable } from "react-native-gesture-handler";
import { Lock, Edit2, Trash2, FileText } from "lucide-react-native";
import { CARD_WIDTH, CARD_HEIGHT, FULL_ITEM_SIZE } from "../../constants/journalData";
import theme from "../../constants/theme";

// White stacked paper sheets behind the card to indicate pages exist
const PaperSheets = ({ color }) => (
  <View style={styles.sheetsContainer}>
    <View style={[styles.sheet, styles.sheetBack, { borderColor: color }]} />
    <View style={[styles.sheet, styles.sheetMid, { borderColor: color }]} />
  </View>
);

const FolderCard = ({
  item,
  index,
  scrollY,
  isFocused,
  onEdit,
  onDelete,
  onOpen,
  onFocusCard,
}) => {
  const swipeableRef = useRef(null);
  const hasPages = item.pages && item.pages.length > 0;

  const animatedStyle = useAnimatedStyle(() => {
    const itemPosition = index * FULL_ITEM_SIZE;
    const distance = scrollY.value - itemPosition;

    const scale = interpolate(
      distance,
      [-FULL_ITEM_SIZE, 0, FULL_ITEM_SIZE],
      [0.86, 1, 0.86],
      "clamp"
    );
    const opacity = interpolate(
      distance,
      [-FULL_ITEM_SIZE, 0, FULL_ITEM_SIZE],
      [0.35, 1, 0.35],
      "clamp"
    );
    const translateY = interpolate(
      distance,
      [-FULL_ITEM_SIZE, 0, FULL_ITEM_SIZE],
      [50, 0, -50],
      "clamp"
    );

    return { transform: [{ scale }, { translateY }], opacity };
  });

  // Swipe passes full item so parent can password-gate
  const renderRightActions = () => (
    <View style={styles.actionContainer}>
      <TouchableOpacity
        style={[styles.actionButton, styles.editAction]}
        onPress={() => {
          swipeableRef.current?.close();
          onEdit(item);
        }}
      >
        <Edit2 color="white" size={17} strokeWidth={2.5} />
        <Text style={styles.actionText}>Edit</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={[styles.actionButton, styles.deleteAction]}
        onPress={() => {
          swipeableRef.current?.close();
          onDelete(item);
        }}
      >
        <Trash2 color="white" size={17} strokeWidth={2.5} />
        <Text style={styles.actionText}>Delete</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.cardWrapper}>
      <Swipeable
        ref={swipeableRef}
        enabled={isFocused}
        renderRightActions={renderRightActions}
        friction={2}
        rightThreshold={40}
        containerStyle={{ overflow: "visible" }}
        useNativeAnimations={true}
      >
        <Animated.View style={animatedStyle}>
          {/* FOLDER TAB */}
          <View style={[styles.folderTab, { backgroundColor: item.color }]} />

          {/* White paper sheets if pages exist */}
          {hasPages && <PaperSheets color={item.color} />}

          {/* FOLDER BODY */}
          <Pressable
            style={[styles.folderBody, { backgroundColor: item.color }]}
            onPress={() => {
              if (isFocused) {
                onOpen(item);
              } else {
                onFocusCard(index);
              }
            }}
          >
            {/* Top row */}
            <View style={styles.cardTopRow}>
              <View style={styles.metaRow}>
                {hasPages ? (
                  <View style={styles.pagesBadge}>
                    <FileText size={12} color={item.textColor} strokeWidth={2.5} />
                    <Text style={[styles.pagesText, { color: item.textColor }]}>
                      {item.pages.length} {item.pages.length === 1 ? "page" : "pages"}
                    </Text>
                  </View>
                ) : (
                  <Text style={[styles.entriesText, { color: item.subColor }]}>
                    Empty
                  </Text>
                )}
              </View>
              {item.isLocked && (
                <View style={[styles.lockBadge, { backgroundColor: item.textColor + "18" }]}>
                  <Lock size={13} color={item.textColor} strokeWidth={2.5} />
                </View>
              )}
            </View>

            {/* Bottom row */}
            <View style={styles.cardBottomRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.titleText, { color: item.textColor }]}>
                  {item.title}
                </Text>
                {item.category && (
                  <View style={[styles.categoryPill, { backgroundColor: item.textColor + "15" }]}>
                    <Text style={[styles.categoryLabel, { color: item.textColor }]}>
                      {item.category}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </Pressable>
        </Animated.View>
      </Swipeable>
    </View>
  );
};

export default React.memo(FolderCard);

const styles = StyleSheet.create({
  cardWrapper: {
    height: FULL_ITEM_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },

  // Paper sheets behind the card
  sheetsContainer: {
    position: "absolute",
    top: 25,
    left: "50%",
    marginLeft: -(CARD_WIDTH / 2),
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    zIndex: -1,
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    height: CARD_HEIGHT,
    backgroundColor: theme.colors.white,
    borderRadius: 18,
    borderWidth: 1,
  },
  sheetBack: {
    top: -6,
    marginHorizontal: 14,
    opacity: 0.45,
  },
  sheetMid: {
    top: -3,
    marginHorizontal: 7,
    opacity: 0.7,
  },

  folderTab: {
    width: 85,
    height: 25,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    marginLeft: 16,
    marginBottom: -1,
  },
  folderBody: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    borderTopLeftRadius: 0,
    padding: 22,
    justifyContent: "space-between",
    shadowColor: theme.colors.black,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 10,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  entriesText: {
    fontSize: 13,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  pagesBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(255,255,255,0.25)",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  pagesText: {
    fontSize: 11,
    fontWeight: "700",
  },
  lockBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cardBottomRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  titleText: {
    fontSize: 24,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    fontWeight: "bold",
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  categoryPill: {
    alignSelf: "flex-start",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 10,
    marginTop: 6,
  },
  categoryLabel: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
    letterSpacing: 0.4,
  },

  // Swipe actions
  actionContainer: {
    flexDirection: "row",
    alignItems: "center",
    height: CARD_HEIGHT + 25,
    marginLeft: -8,
    gap: 6,
  },
  actionButton: {
    justifyContent: "center",
    alignItems: "center",
    width: 68,
    height: CARD_HEIGHT - 14,
    borderRadius: 16,
    marginTop: 25,
    gap: 5,
  },
  editAction: {
    backgroundColor: theme.colors.primary,
  },
  deleteAction: {
    backgroundColor: theme.colors.danger,
  },
  actionText: {
    color: theme.colors.textInverse,
    fontWeight: "700",
    fontSize: 11,
    letterSpacing: 0.3,
  },
});
