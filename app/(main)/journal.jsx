import React, { useState, useMemo, useRef, useCallback } from "react";
import {
  StyleSheet,
  View,
  Text,
  StatusBar,
  TouchableOpacity,
  Platform,
  Alert,
} from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedScrollHandler,
  runOnJS,
} from "react-native-reanimated";
import { Plus } from "lucide-react-native";
import theme from "../../constants/theme";
import {
  FULL_ITEM_SIZE,
  FOLDER_COLORS,
  TEXT_COLORS,
  SUB_COLORS,
  DEFAULT_CATEGORIES,
} from "../../constants/journalData";
import {
  SearchBar,
  FilterChips,
  FolderCard,
  FolderFormModal,
  UnlockModal,
} from "../../components/Journal";
import JournalPageViewer from "../(journal)/journalPageViewer";
import JournalPage from "../(journal)/JournalPage";
import { useAppContext } from "../../contexts/AppContext";

// ==========================================
// JOURNAL SCREEN
// ==========================================
export default function JournalScreen() {
  const scrollY = useSharedValue(0);
  const flatListRef = useRef(null);
  const [carouselHeight, setCarouselHeight] = useState(0);
  // Bottom padding must be large enough for the last card to snap into view
  // Extra 110px ensures the last card clears the floating navbar
  const bottomPadding = (carouselHeight > FULL_ITEM_SIZE ? carouselHeight - FULL_ITEM_SIZE : 80) + 110;


  // --- Core State (persisted via AppContext + SQLite) ---
  const {
    journalFolders: data,
    setJournalFolders: setData,
    journalCategories: customCategories,
    setJournalCategories: setCustomCategories,
  } = useAppContext();

  const [activeIndex, setActiveIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [openedFolder, setOpenedFolder] = useState(null);
  const [openedEntry, setOpenedEntry] = useState(null);

  // --- Derived categories ---
  const allCategories = useMemo(
    () => [...DEFAULT_CATEGORIES, ...customCategories],
    [customCategories]
  );

  const handleAddCategory = useCallback((newCat) => {
    setCustomCategories((prev) => {
      if (prev.some((c) => c.key === newCat.key)) return prev;
      return [...prev, newCat];
    });
  }, []);

  // --- Modal State ---
  const [formModalVisible, setFormModalVisible] = useState(false);
  const [unlockModalVisible, setUnlockModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [pendingUnlockItem, setPendingUnlockItem] = useState(null);
  // What to do after unlock: "open" | "edit" | "delete"
  const [unlockAction, setUnlockAction] = useState("open");

  // ==========================================
  // SEARCH + FILTER
  // ==========================================
  const filteredData = useMemo(() => {
    let result = data;

    if (activeCategory !== "all") {
      result = result.filter((d) => d.category === activeCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.title.toLowerCase().includes(q) ||
          (d.category && d.category.toLowerCase().includes(q))
      );
    }

    return result;
  }, [data, searchQuery, activeCategory]);

  // ==========================================
  // SCROLL HANDLING (no infinite — direct data)
  // ==========================================
  const updateActiveIndex = useCallback(
    (y) => {
      const index = Math.round(y / FULL_ITEM_SIZE);
      const clamped = Math.max(0, Math.min(index, filteredData.length - 1));
      if (clamped !== activeIndex) setActiveIndex(clamped);
    },
    [activeIndex, filteredData.length]
  );

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
      runOnJS(updateActiveIndex)(event.contentOffset.y);
    },
  });

  const handleFocusCard = useCallback((index) => {
    flatListRef.current?.scrollToOffset({
      offset: FULL_ITEM_SIZE * index,
      animated: true,
    });
  }, []);

  // ==========================================
  // PASSWORD-GATED ACTIONS
  // ==========================================

  // Try to open — locked folders need password
  const handleOpenFolder = useCallback((item) => {
    if (item.isLocked) {
      setPendingUnlockItem(item);
      setUnlockAction("open");
      setUnlockModalVisible(true);
    } else {
      setOpenedFolder(item);
    }
  }, []);

  // Try to edit — locked folders need password first
  const handleEditRequest = useCallback((item) => {
    if (item.isLocked) {
      setPendingUnlockItem(item);
      setUnlockAction("edit");
      setUnlockModalVisible(true);
    } else {
      setEditingItem(item);
      setFormModalVisible(true);
    }
  }, []);

  // Try to delete — locked folders need password first
  const handleDeleteRequest = useCallback((item) => {
    if (item.isLocked) {
      setPendingUnlockItem(item);
      setUnlockAction("delete");
      setUnlockModalVisible(true);
    } else {
      Alert.alert(
        "Delete Folder",
        `Are you sure you want to delete "${item.title.replace("\n", " ")}"? This cannot be undone.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: () => setData((prev) => prev.filter((d) => d.id !== item.id)),
          },
        ]
      );
    }
  }, []);

  // After successful unlock, perform the pending action
  const handleUnlockAttempt = useCallback(
    (attempt) => {
      if (attempt === pendingUnlockItem?.password) {
        setUnlockModalVisible(false);
        const item = pendingUnlockItem;

        if (unlockAction === "open") {
          setOpenedFolder(item);
        } else if (unlockAction === "edit") {
          setEditingItem(item);
          setFormModalVisible(true);
        } else if (unlockAction === "delete") {
          Alert.alert(
            "Delete Folder",
            `Are you sure you want to delete "${item.title.replace("\n", " ")}"? This cannot be undone.`,
            [
              { text: "Cancel", style: "cancel" },
              {
                text: "Delete",
                style: "destructive",
                onPress: () => setData((prev) => prev.filter((d) => d.id !== item.id)),
              },
            ]
          );
        }
        return true;
      }
      return false;
    },
    [pendingUnlockItem, unlockAction]
  );

  // Create / update folder
  const openFormModal = useCallback(() => {
    setEditingItem(null);
    setFormModalVisible(true);
  }, []);

  const handleSaveFolder = useCallback(
    ({ name, isLocked, password, category }) => {
      const formattedTitle = name.replace(" ", "\n");

      if (editingItem) {
        setData((prev) =>
          prev.map((item) =>
            item.id === editingItem.id
              ? {
                  ...item,
                  title: formattedTitle,
                  isLocked,
                  password,
                  category,
                }
              : item
          )
        );
      } else {
        const colorIndex = data.length % FOLDER_COLORS.length;
        setData((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            title: formattedTitle,
            pages: [],
            category,
            color: FOLDER_COLORS[colorIndex],
            textColor: TEXT_COLORS[colorIndex],
            subColor: SUB_COLORS[colorIndex],
            isLocked,
            password,
          },
        ]);
      }
    },
    [editingItem, data.length]
  );

  const resultCount = filteredData.length;
  const isFiltering = searchQuery.trim() || activeCategory !== "all";

  // ── Entry Save / Delete handlers ────────────────────────────────────────
  const handleSaveEntry = useCallback(
    (updatedEntry) => {
      if (!openedFolder) return;
      setData((prev) =>
        prev.map((folder) => {
          if (folder.id !== openedFolder.id) return folder;
          const existing = folder.pages.findIndex((p) => p.id === updatedEntry.id);
          const newPages =
            existing >= 0
              ? folder.pages.map((p) => (p.id === updatedEntry.id ? updatedEntry : p))
              : [updatedEntry, ...folder.pages];
          const updated = { ...folder, pages: newPages };
          setOpenedFolder(updated);
          return updated;
        })
      );
    },
    [openedFolder, setData]
  );

  const handleDeleteEntry = useCallback(
    (entryToDelete) => {
      if (!openedFolder) return;
      setData((prev) =>
        prev.map((folder) => {
          if (folder.id !== openedFolder.id) return folder;
          const updated = { ...folder, pages: folder.pages.filter((p) => p.id !== entryToDelete.id) };
          setOpenedFolder(updated);
          return updated;
        })
      );
      setOpenedEntry(null);
    },
    [openedFolder, setData]
  );

  const handleNewEntry = useCallback(() => {
    const now = new Date();
    const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const newEntry = {
      id: `e_${Date.now()}`,
      dayName: dayNames[now.getDay()],
      dayNum: String(now.getDate()),
      date: `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`,
      time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      title: "",
      preview: "",
      imageUrl: null,
      tags: [],
      cardBg: theme.colors.surface,
      textColor: theme.colors.textPrimary,
      subTextColor: theme.colors.textSecondary,
      bodyText: "",
      bullets: [],
      audioDuration: null,
      images: [],
      voiceNotes: [],
    };
    setOpenedEntry(newEntry);
  }, []);

  // ==========================================
  // RENDER: Single Journal Entry
  // ==========================================
  if (openedEntry) {
    return (
      <JournalPage
        entry={openedEntry}
        onBack={() => setOpenedEntry(null)}
        onSave={handleSaveEntry}
        onDelete={handleDeleteEntry}
      />
    );
  }

  // ==========================================
  // RENDER: Folder Entry Viewer (timeline)
  // ==========================================
  if (openedFolder) {
    return (
      <JournalPageViewer
        folder={openedFolder}
        onBack={() => setOpenedFolder(null)}
        onOpenEntry={(entry) => setOpenedEntry(entry)}
        onNewEntry={handleNewEntry}
      />
    );
  }

  // ==========================================
  // RENDER: Main View
  // ==========================================
  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

      {/* --- HEADER --- */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greetingSub}>Your Journals</Text>
          <Text style={styles.greetingTitle}>
            {data.length} folder{data.length !== 1 ? "s" : ""}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={openFormModal}
          activeOpacity={0.8}
        >
          <Plus color={theme.colors.textPrimary} size={20} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      {/* --- SEARCH + FILTER --- */}
      <View style={styles.searchSection}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by name or category..."
        />
        <FilterChips
          categories={allCategories}
          activeKey={activeCategory}
          onSelect={setActiveCategory}
        />
      </View>

      {/* --- RESULT COUNT (when filtering) --- */}
      {isFiltering && (
        <View style={styles.resultCountRow}>
          <Text style={styles.resultCountText}>
            {resultCount} result{resultCount !== 1 ? "s" : ""} found
          </Text>
          <TouchableOpacity
            onPress={() => {
              setSearchQuery("");
              setActiveCategory("all");
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.clearFiltersText}>Clear all</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* --- CAROUSEL (finite, direct data) --- */}
      <View
        style={styles.carouselContainer}
        onLayout={(e) => setCarouselHeight(e.nativeEvent.layout.height)}
      >
        {filteredData.length > 0 && carouselHeight > 0 ? (
          <Animated.FlatList
            ref={flatListRef}
            data={filteredData}
            keyExtractor={(item) => item.id}
            showsVerticalScrollIndicator={false}
            snapToInterval={FULL_ITEM_SIZE}
            decelerationRate="fast"
            onScroll={scrollHandler}
            scrollEventThrottle={16}
            bounces={true}
            contentContainerStyle={{
              paddingTop: theme.spacing.s,
              paddingBottom: bottomPadding,
            }}
            getItemLayout={(_, index) => ({
              length: FULL_ITEM_SIZE,
              offset: FULL_ITEM_SIZE * index + theme.spacing.s,
              index,
            })}
            renderItem={({ item, index }) => (
              <FolderCard
                item={item}
                index={index}
                scrollY={scrollY}
                isFocused={index === activeIndex}
                onEdit={handleEditRequest}
                onDelete={handleDeleteRequest}
                onOpen={handleOpenFolder}
                onFocusCard={handleFocusCard}
              />
            )}
          />
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No folders found</Text>
            <Text style={styles.emptySubtitle}>
              {isFiltering
                ? "Try adjusting your search or filters"
                : "Tap + to create your first journal folder"}
            </Text>
          </View>
        )}
      </View>

      {/* --- MODALS --- */}
      <FolderFormModal
        visible={formModalVisible}
        onClose={() => setFormModalVisible(false)}
        onSave={handleSaveFolder}
        editingItem={editingItem}
        categories={allCategories}
        onAddCategory={handleAddCategory}
      />

      <UnlockModal
        visible={unlockModalVisible}
        onClose={() => setUnlockModalVisible(false)}
        onUnlock={handleUnlockAttempt}
        folderName={pendingUnlockItem?.title.replace("\n", " ")}
        actionLabel={
          unlockAction === "edit"
            ? "edit"
            : unlockAction === "delete"
            ? "delete"
            : "open"
        }
      />
    </View>
  );
}

// ==========================================
// STYLES
// ==========================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },

  // Header
  header: {
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight + 16 : 56,
    paddingHorizontal: theme.spacing.l,
    paddingBottom: theme.spacing.s,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  greetingSub: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    fontWeight: "600",
    letterSpacing: 0.5,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  greetingTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: theme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  addButton: {
    backgroundColor: theme.colors.warning,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: theme.colors.warning,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 5,
  },

  // Search section
  searchSection: {
    marginBottom: 4,
  },

  // Result count
  resultCountRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: theme.spacing.l,
    marginBottom: theme.spacing.s,
  },
  resultCountText: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    letterSpacing: 0.2,
  },
  clearFiltersText: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.accent,
    letterSpacing: 0.2,
  },

  // Carousel
  carouselContainer: {
    flex: 1,
    justifyContent: "center",
  },

  // Empty state
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: theme.spacing.xl,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: theme.colors.textPrimary,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    fontWeight: "500",
    color: theme.colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
  },
});
