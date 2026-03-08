import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
} from "react-native";
import { ChevronLeft, Plus, Clock, BookOpen } from "lucide-react-native";
import JournalPage from "./JournalPage";
import theme from "../../constants/theme";

const DEMO_ENTRIES = [
  {
    id: "1",
    dayName: "Tue",
    dayNum: "12",
    date: "October 12, 2025",
    time: "08:30 AM",
    title: "Morning Pages",
    preview:
      "Started the day with a fresh brew and wrote down my thoughts for the week ahead. Feeling grounded and ready to focus.",
    imageUrl:
      "https://images.unsplash.com/photo-1509042239860-f550ce710b93?q=80&w=800&auto=format&fit=crop",
    tags: ["Routine", "Calm"],
    cardBg: "#FFFFFF",
    textColor: "#577371",
    subTextColor: "rgba(87,115,113,0.55)",
    bodyText:
      "I woke up to the soft light filtering through my window, and for the first time in a while, I didn't rush to check my phone.",
    bullets: [
      "The warmth of my morning tea",
      "A quiet moment to myself before the day starts",
      "The kindness of a stranger who held the door open for me",
    ],
    audioDuration: "00:32",
  },
  {
    id: "2",
    dayName: "Tue",
    dayNum: "12",
    date: "October 12, 2025",
    time: "11:00 AM",
    title: "Product Strategy Sync",
    preview:
      "Discussed the new design system. Everyone is aligned and excited for the launch.",
    imageUrl: null,
    tags: ["Work", "Design"],
    cardBg: "#2A3A39",
    textColor: "#FFFFFF",
    subTextColor: "rgba(255,255,255,0.6)",
    bodyText:
      "Great session today. The team is fully aligned on the vision for the new design system.",
    bullets: [
      "Design tokens agreed upon",
      "Component library scope locked",
      "Launch target in 3 weeks",
    ],
    audioDuration: null,
  },
  {
    id: "3",
    dayName: "Wed",
    dayNum: "13",
    date: "October 13, 2025",
    time: "03:15 PM",
    title: "Creative Brainstorming",
    preview:
      "Explored new concepts for the mobile app navigation. A lot of great ideas came out of the whiteboarding session.",
    imageUrl: null,
    tags: ["Ideas", "Team"],
    cardBg: "#E6B079",
    textColor: "#FFFFFF",
    subTextColor: "rgba(255,255,255,0.8)",
    bodyText:
      "Whiteboarding for three hours straight — but every minute was worth it.",
    bullets: [
      "Tab-less navigation concept",
      "Gesture-first interactions",
      "Contextual FAB patterns",
    ],
    audioDuration: "01:05",
  },
  {
    id: "4",
    dayName: "Thu",
    dayNum: "14",
    date: "October 14, 2025",
    time: "06:00 PM",
    title: "Evening Run",
    preview:
      "Took a different route today through the botanical garden. The autumn leaves are starting to fall beautifully.",
    imageUrl:
      "https://images.unsplash.com/photo-1519336305162-4b6382a51ce6?q=80&w=800&auto=format&fit=crop",
    tags: ["Nature", "Health"],
    cardBg: "#FFFFFF",
    textColor: "#577371",
    subTextColor: "rgba(87,115,113,0.55)",
    bodyText: "5k through the botanical garden. The air was crisp and the colours were stunning.",
    bullets: [
      "New personal best pace",
      "Spotted three deer by the pond",
      "Felt genuinely happy afterwards",
    ],
    audioDuration: null,
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// JOURNAL PAGE VIEWER
// Props (all optional — works standalone too):
//   folder       — folder object whose pages are shown
//   onBack       — navigate back to folder list
//   onOpenEntry  — external entry navigation; falls back to internal state
// ─────────────────────────────────────────────────────────────────────────────
export default function JournalPageViewer({ folder, onBack, onOpenEntry, onNewEntry }) {
  const [openedEntry, setOpenedEntry] = useState(null);

  const entries    = folder ? (folder.pages ?? []) : DEMO_ENTRIES;
  const folderTitle = folder ? folder.title.replace("\n", " ") : "Timeline";
  const headerMonth =
    entries.length > 0
      ? entries[0].date?.split(" ").slice(0, 2).join(" ") ?? "October 2025"
      : "–";

  let lastDayNum = null;

  const handleOpenEntry = (entry) => {
    if (onOpenEntry) onOpenEntry(entry);
    else setOpenedEntry(entry);
  };

  if (openedEntry) {
    return <JournalPage entry={openedEntry} onBack={() => setOpenedEntry(null)} />;
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={theme.colors.background} />

      {/* ── HEADER ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {onBack && (
            <TouchableOpacity style={styles.iconBtn} onPress={onBack} activeOpacity={0.75}>
              <ChevronLeft size={22} color={theme.colors.textPrimary} strokeWidth={2.5} />
            </TouchableOpacity>
          )}
          <View style={styles.headerText}>
            <Text style={styles.headerSubtitle} numberOfLines={1}>{folderTitle}</Text>
            <Text style={styles.headerTitle}>{headerMonth}</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.addBtn} activeOpacity={0.8} onPress={onNewEntry}>
          <Plus size={18} color={theme.colors.white} strokeWidth={2.5} />
          <Text style={styles.addBtnText}>New Entry</Text>
        </TouchableOpacity>
      </View>

      {/* ── ENTRY COUNT CHIP ── */}
      {entries.length > 0 && (
        <View style={styles.metaRow}>
          <BookOpen size={13} color={theme.colors.accent} strokeWidth={2} />
          <Text style={styles.metaText}>
            {entries.length} {entries.length === 1 ? "entry" : "entries"}
          </Text>
        </View>
      )}

      {/* ── EMPTY STATE ── */}
      {entries.length === 0 ? (
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <BookOpen size={32} color={theme.colors.accent} strokeWidth={1.5} />
          </View>
          <Text style={styles.emptyTitle}>No entries yet</Text>
          <Text style={styles.emptyHint}>Tap "New Entry" above to get started</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {entries.map((entry, index) => {
            const isNewDay = entry.dayNum !== lastDayNum;
            lastDayNum = entry.dayNum;
            const isLast = index === entries.length - 1;

            return (
              <View key={entry.id} style={styles.timelineRow}>

                {/* LEFT: date + line */}
                <View style={styles.calendarSide}>
                  <View style={styles.dateContainer}>
                    {isNewDay ? (
                      <>
                        <Text style={styles.dateDayName}>{entry.dayName}</Text>
                        <View style={styles.dateDayNumBadge}>
                          <Text style={styles.dateDayNum}>{entry.dayNum}</Text>
                        </View>
                      </>
                    ) : (
                      <View style={{ height: 52 }} />
                    )}
                  </View>

                  {/* Connector */}
                  <View style={styles.lineContainer}>
                    {!isLast && <View style={styles.line} />}
                    <View style={[styles.dot, isNewDay && styles.dotHighlight]} />
                  </View>
                </View>

                {/* RIGHT: card */}
                <View style={styles.cardSide}>
                  {/* Time badge */}
                  <View style={styles.timeRow}>
                    <Clock size={12} color={theme.colors.textSecondary} strokeWidth={2} style={{ marginRight: 5 }} />
                    <Text style={styles.timeText}>{entry.time}</Text>
                  </View>

                  {/* Card */}
                  <TouchableOpacity
                    style={[styles.card, { backgroundColor: entry.cardBg }]}
                    activeOpacity={0.88}
                    onPress={() => handleOpenEntry(entry)}
                  >
                    {entry.imageUrl && (
                      <Image
                        source={{ uri: entry.imageUrl }}
                        style={styles.cardImage}
                        resizeMode="cover"
                      />
                    )}

                    <View style={styles.cardBody}>
                      <Text style={[styles.cardTitle, { color: entry.textColor }]} numberOfLines={1}>
                        {entry.title}
                      </Text>

                      <Text
                        style={[styles.cardPreview, { color: entry.subTextColor }]}
                        numberOfLines={2}
                      >
                        {entry.preview}
                      </Text>

                      {entry.tags?.length > 0 && (
                        <View style={styles.tagsRow}>
                          {entry.tags.map((tag, i) => (
                            <View
                              key={i}
                              style={[
                                styles.tagPill,
                                {
                                  backgroundColor:
                                    entry.cardBg === "#FFFFFF"
                                      ? "rgba(0,0,0,0.05)"
                                      : "rgba(255,255,255,0.18)",
                                },
                              ]}
                            >
                              <Text style={[styles.tagText, { color: entry.textColor }]}>
                                {tag}
                              </Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })}

          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },

  // ── Header ──────────────────────────────────────────────────────────────
  header: {
    paddingTop: Platform.OS === "android" ? StatusBar.currentHeight + 16 : 58,
    paddingHorizontal: 20,
    paddingBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.borderLight,
    backgroundColor: theme.colors.background,
  },
  headerLeft: { flexDirection: "row", alignItems: "flex-end", gap: 12, flex: 1 },
  iconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.colors.surface,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: theme.colors.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.07,
    shadowRadius: 4,
    elevation: 2,
    flexShrink: 0,
  },
  headerText: { gap: 2, flex: 1 },
  headerSubtitle: {
    fontSize: 12,
    fontWeight: "700",
    color: theme.colors.accent,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: theme.colors.textPrimary,
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    letterSpacing: -0.5,
  },

  // Add button (in-header, not floating)
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: theme.colors.accent,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 24,
    shadowColor: theme.colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
    flexShrink: 0,
    marginBottom: 2,
  },
  addBtnText: { fontSize: 14, fontWeight: "700", color: theme.colors.white },

  // Meta row
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 4,
  },
  metaText: { fontSize: 13, fontWeight: "600", color: theme.colors.accent },

  // ── Scroll ───────────────────────────────────────────────────────────────
  scrollContent: { paddingTop: 16, paddingBottom: 24 },

  // ── Timeline row ─────────────────────────────────────────────────────────
  timelineRow: { flexDirection: "row" },

  calendarSide: { width: 76, flexDirection: "row", alignItems: "flex-start" },
  dateContainer: {
    width: 48,
    alignItems: "center",
    paddingTop: 18,
    gap: 2,
  },
  dateDayName: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.accent,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  dateDayNumBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.colors.accent,
    justifyContent: "center",
    alignItems: "center",
  },
  dateDayNum: { fontSize: 16, fontWeight: "800", color: theme.colors.white },

  lineContainer: { width: 28, alignItems: "center", paddingTop: 0 },
  line: {
    position: "absolute",
    top: 28,
    bottom: -28,
    width: 2,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: 1,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.border,
    marginTop: 22,
    zIndex: 2,
  },
  dotHighlight: {
    width: 0,
    height: 0,
    backgroundColor: "transparent",
    marginTop: 0,
  },

  cardSide: { flex: 1, paddingRight: 20, paddingBottom: 28 },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 18,
    marginBottom: 8,
  },
  timeText: { fontSize: 12, fontWeight: "700", color: theme.colors.textSecondary, letterSpacing: 0.2 },

  // ── Card ─────────────────────────────────────────────────────────────────
  card: {
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: theme.colors.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  cardImage: { width: "100%", height: 140 },
  cardBody: { padding: 18, gap: 8 },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    fontFamily: Platform.OS === "ios" ? "Georgia" : "serif",
    letterSpacing: -0.3,
  },
  cardPreview: { fontSize: 14, lineHeight: 22 },
  tagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  tagPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagText: { fontSize: 11, fontWeight: "700" },

  // ── Empty state ──────────────────────────────────────────────────────────
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 48,
    paddingBottom: 60,
  },
  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: theme.colors.accentBg,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 20, fontWeight: "800", color: theme.colors.textPrimary, textAlign: "center" },
  emptyHint: { fontSize: 14, fontWeight: "500", color: theme.colors.textSecondary, textAlign: "center", lineHeight: 22 },
});
