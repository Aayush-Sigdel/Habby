import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  LayoutAnimation,
  Platform,
  UIManager,
} from "react-native";
import {
  Check,
  Circle,
  Timer,
  ChevronLeft,
  ChevronRight,
  BarChart2,
  CalendarDays,
} from "lucide-react-native";
// import { useAppContext } from "../../contexts/AppContext"; // <-- Keep your context

// Enable LayoutAnimation on Android
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ==========================================
// MOCK DATA & HELPERS
// ==========================================
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const getWeekDays = (referenceDate) => {
  const d = new Date(referenceDate);
  const dayOfWeek = d.getDay();
  const monday = new Date(d);
  monday.setDate(d.getDate() - ((dayOfWeek + 6) % 7));

  const days = [];
  for (let i = 0; i < 7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    days.push({
      dayName: DAY_NAMES[i],
      date: date.getDate(),
      month: date.getMonth(),
      year: date.getFullYear(),
      full: new Date(date.getFullYear(), date.getMonth(), date.getDate()),
    });
  }
  return days;
};

const isSameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

// Mock Data for Statistics
const STAT_SUMMARY = [
  { title: "Current streak", value: "53 days" },
  { title: "Success rate", value: "92%" },
  { title: "Best streak", value: "86 days" },
  { title: "Completed habits", value: "758" },
];

const WEEKLY_BAR_DATA = [
  { day: "M", value: 40, color: "#E5F4E7" },
  { day: "T", value: 65, color: "#FDF2CE" },
  { day: "W", value: 85, color: "#FDE68A" }, // Highlighted
  { day: "T", value: 45, color: "#FCE7F3" },
  { day: "F", value: 70, color: "#E0E7FF" },
  { day: "S", value: 20, color: "#F3F4F6" },
  { day: "S", value: 30, color: "#F3F4F6" },
];

// Helper to generate a random 4x10 heatmap grid for habits
const generateHeatmap = () =>
  Array.from({ length: 4 }).map(() =>
    Array.from({ length: 12 }).map(() => Math.random() > 0.3),
  );

// ==========================================
// MAIN COMPONENT
// ==========================================
export default function TimelineSchedule() {
  // const { habits, widgets, activeTimer } = useAppContext();
  // --- MOCKING CONTEXT FOR DEMO ---
  const habits = [
    {
      id: 1,
      title: "Morning Exercise",
      checkedDays: [0, 1, 2],
      color: "#4A90E2",
    },
  ];
  const widgets = [];
  const activeTimer = null;
  // --------------------------------

  // --- State ---
  const [activeMainTab, setActiveMainTab] = useState("Schedule"); // 'Schedule' | 'Statistics'
  const [activeStatTab, setActiveStatTab] = useState("Overall"); // 'Today' | 'Weekly' | 'Overall'

  const today = useMemo(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  }, []);

  const [weekOffset, setWeekOffset] = useState(0);
  const referenceDate = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + weekOffset * 7);
    return d;
  }, [today, weekOffset]);

  const weekDays = useMemo(() => getWeekDays(referenceDate), [referenceDate]);
  const [selectedDate, setSelectedDate] = useState(today);

  const headerMonth = `${MONTH_NAMES[referenceDate.getMonth()]} ${referenceDate.getFullYear()}`;
  const selectedDayOfWeek = selectedDate.getDay();
  const dayIndex = selectedDayOfWeek === 0 ? 6 : selectedDayOfWeek - 1;
  const isToday = isSameDay(selectedDate, today);

  // --- Build timeline items ---
  const timelineItems = useMemo(() => {
    const items = [];
    habits.forEach((h) => {
      const done = h.checkedDays.includes(dayIndex);
      items.push({
        id: `habit-${h.id}`,
        title: h.title,
        status: done ? "done" : "pending",
        type: "habit",
        color: h.color,
      });
    });
    return items;
  }, [habits, widgets, activeTimer, dayIndex, isToday]);

  const [expandedId, setExpandedId] = useState(null);

  const handleSelectDate = (dayObj) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setSelectedDate(dayObj.full);
    setExpandedId(null);
  };

  const handleToggleExpand = (id) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedId(expandedId === id ? null : id);
  };

  const switchMainTab = (tab) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setActiveMainTab(tab);
  };

  // ==========================================
  // RENDER BLOCKS
  // ==========================================

  const renderSchedule = () => (
    <>
      {/* CALENDAR STRIP */}
      <View style={styles.calendarRow}>
        <TouchableOpacity
          onPress={() => setWeekOffset((w) => w - 1)}
          style={styles.chevronBtn}
          hitSlop={12}
        >
          <ChevronLeft size={18} color="#6B7280" />
        </TouchableOpacity>
        <View style={styles.calendarContainer}>
          {weekDays.map((dayObj) => {
            const isSelected = isSameDay(dayObj.full, selectedDate);
            const isTodayDay = isSameDay(dayObj.full, today);
            return (
              <TouchableOpacity
                key={`${dayObj.year}-${dayObj.month}-${dayObj.date}`}
                style={[styles.dayColumn, isSelected && styles.dayColumnActive]}
                onPress={() => handleSelectDate(dayObj)}
              >
                <Text
                  style={[styles.dayName, isSelected && styles.dayNameActive]}
                >
                  {dayObj.dayName}
                </Text>
                <Text
                  style={[
                    styles.dayNumber,
                    isSelected && styles.dayNumberActive,
                    isTodayDay && !isSelected && styles.dayNumberToday,
                  ]}
                >
                  {dayObj.date}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity
          onPress={() => setWeekOffset((w) => w + 1)}
          style={styles.chevronBtn}
          hitSlop={12}
        >
          <ChevronRight size={18} color="#6B7280" />
        </TouchableOpacity>
      </View>

      {/* TIMELINE LIST */}
      <View style={styles.timelineContainer}>
        {timelineItems.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyText}>
              No habits or tasks for this day
            </Text>
            <Text style={styles.emptyHint}>Add some in the Habits tab</Text>
          </View>
        ) : (
          timelineItems.map((item, index) => {
            const isExpanded = expandedId === item.id;
            const isLast = index === timelineItems.length - 1;
            const isDone = item.status === "done";
            const isTimer = item.type === "timer";

            return (
              <TouchableOpacity
                key={item.id}
                style={styles.itemRow}
                activeOpacity={0.75}
                onPress={() => handleToggleExpand(item.id)}
              >
                <View style={styles.indicator}>
                  <View
                    style={[
                      styles.dot,
                      isDone && styles.dotDone,
                      isTimer && styles.dotTimer,
                      isExpanded && styles.dotExpanded,
                    ]}
                  >
                    {isDone ? (
                      <Check size={10} color="#fff" strokeWidth={3} />
                    ) : isTimer ? (
                      <Timer size={10} color="#fff" strokeWidth={2.5} />
                    ) : (
                      <Circle
                        size={8}
                        color={isExpanded ? "#fff" : "#A0B0D0"}
                        strokeWidth={2.5}
                      />
                    )}
                  </View>
                  {!isLast && (
                    <View style={[styles.line, isDone && styles.lineDone]} />
                  )}
                </View>

                <View
                  style={[
                    styles.card,
                    isExpanded && styles.cardExpanded,
                    isDone && !isExpanded && styles.cardDone,
                    isTimer && !isExpanded && styles.cardTimer,
                  ]}
                >
                  <View style={styles.cardRow}>
                    <Text
                      style={[
                        styles.cardTitle,
                        isExpanded && styles.cardTitleExpanded,
                        isDone && !isExpanded && styles.cardTitleDone,
                      ]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    {isTimer && (
                      <View style={[styles.badge, styles.badgeTimer]}>
                        <Text style={styles.badgeTimerText}>
                          {item.timeDisplay}
                        </Text>
                      </View>
                    )}
                    {!isTimer && (
                      <View
                        style={[
                          styles.badge,
                          isDone ? styles.badgeDone : styles.badgePending,
                        ]}
                      >
                        <Text
                          style={[
                            styles.badgeText,
                            isDone && styles.badgeDoneText,
                          ]}
                        >
                          {isDone ? "Done" : "To Do"}
                        </Text>
                      </View>
                    )}
                  </View>
                  {isExpanded && (
                    <View style={styles.expandedInfo}>
                      <Text style={styles.expandedType}>
                        {item.type === "habit" ? "Habit" : "Task"}
                      </Text>
                      {item.color && (
                        <View
                          style={[
                            styles.colorDot,
                            { backgroundColor: item.color },
                          ]}
                        />
                      )}
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })
        )}
      </View>
    </>
  );

  const renderStatistics = () => (
    <View style={styles.statsContainer}>
      {/* Sub Tab Switcher (Today / Weekly / Overall) */}
      <View style={styles.subTabRow}>
        {["Today", "Weekly", "Overall"].map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.subTabBtn,
              activeStatTab === tab && styles.subTabBtnActive,
            ]}
            onPress={() => {
              LayoutAnimation.configureNext(
                LayoutAnimation.Presets.easeInEaseOut,
              );
              setActiveStatTab(tab);
            }}
          >
            <Text
              style={[
                styles.subTabText,
                activeStatTab === tab && styles.subTabTextActive,
              ]}
            >
              {tab}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Grid Summary Cards */}
      <Text style={styles.sectionTitle}>Summary:</Text>
      <View style={styles.summaryGrid}>
        {STAT_SUMMARY.map((stat, idx) => (
          <View key={idx} style={styles.summaryCard}>
            <Text style={styles.summaryCardLabel}>{stat.title}</Text>
            <Text style={styles.summaryCardValue}>{stat.value}</Text>
          </View>
        ))}
      </View>

      {/* Bar Chart Summary */}
      <Text style={styles.sectionTitle}>Weekly Activity</Text>
      <View style={styles.barChartContainer}>
        {WEEKLY_BAR_DATA.map((data, idx) => (
          <View key={idx} style={styles.barColumn}>
            <View style={[styles.barTrack, { height: 100 }]}>
              <View
                style={[
                  styles.barFill,
                  { height: `${data.value}%`, backgroundColor: data.color },
                ]}
              />
            </View>
            <Text style={styles.barLabel}>{data.day}</Text>
          </View>
        ))}
      </View>

      {/* Habit Heatmap (Contribution Graph style) */}
      <Text style={styles.sectionTitle}>Habit Consistency</Text>

      {/* Heatmap Item 1 */}
      <View style={styles.heatmapCard}>
        <View style={styles.heatmapHeader}>
          <Text style={styles.heatmapTitle}>🧘‍♀️ Do meditation</Text>
          <Text style={styles.heatmapSubtitle}>Everyday</Text>
        </View>
        <View style={styles.heatmapGrid}>
          {generateHeatmap().map((row, rowIdx) => (
            <View key={rowIdx} style={styles.heatmapRow}>
              {row.map((active, colIdx) => (
                <View
                  key={colIdx}
                  style={[
                    styles.heatBox,
                    { backgroundColor: active ? "#FCA5A5" : "#FEE2E2" },
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      </View>

      {/* Heatmap Item 2 */}
      <View style={styles.heatmapCard}>
        <View style={styles.heatmapHeader}>
          <Text style={styles.heatmapTitle}>💧 Drink water</Text>
          <Text style={styles.heatmapSubtitle}>Everyday</Text>
        </View>
        <View style={styles.heatmapGrid}>
          {generateHeatmap().map((row, rowIdx) => (
            <View key={rowIdx} style={styles.heatmapRow}>
              {row.map((active, colIdx) => (
                <View
                  key={colIdx}
                  style={[
                    styles.heatBox,
                    { backgroundColor: active ? "#93C5FD" : "#DBEAFE" },
                  ]}
                />
              ))}
            </View>
          ))}
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFF1F2" />

      {/* HEADER WITH SEGMENTED TABS */}
      <View style={styles.header}>
        <View>
          <Text style={styles.todayText}>
            {activeMainTab === "Schedule"
              ? isToday
                ? "Schedule"
                : `${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getDate()}`
              : "Statistics"}
          </Text>
          <Text style={styles.monthText}>{headerMonth}</Text>
        </View>

        {/* Top Right Main Tab Switcher */}
        <View style={styles.mainTabPill}>
          <TouchableOpacity
            style={[
              styles.mainTabBtn,
              activeMainTab === "Schedule" && styles.mainTabBtnActive,
            ]}
            onPress={() => switchMainTab("Schedule")}
          >
            <CalendarDays
              size={16}
              color={activeMainTab === "Schedule" ? "#FFF" : "#6B7280"}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.mainTabBtn,
              activeMainTab === "Statistics" && styles.mainTabBtnActive,
            ]}
            onPress={() => switchMainTab("Statistics")}
          >
            <BarChart2
              size={16}
              color={activeMainTab === "Statistics" ? "#FFF" : "#6B7280"}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* CONTENT AREA */}
      <ScrollView showsVerticalScrollIndicator={false}>
        {activeMainTab === "Schedule" ? renderSchedule() : renderStatistics()}
        <View style={{ height: 120 }} />
      </ScrollView>
    </View>
  );
}

// ==========================================
// STYLES
// ==========================================
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFF1F2", // A softer, warmer background like the reference image
  },

  // --- Header ---
  header: {
    paddingTop:
      Platform.OS === "android" ? (StatusBar.currentHeight || 40) + 12 : 56,
    paddingHorizontal: 24,
    paddingBottom: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  monthText: {
    fontSize: 14,
    color: "#9CA3AF",
    fontWeight: "600",
    marginTop: 2,
  },
  todayText: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#1F2937",
  },
  mainTabPill: {
    flexDirection: "row",
    backgroundColor: "#FFE4E6",
    borderRadius: 20,
    padding: 4,
  },
  mainTabBtn: {
    padding: 8,
    borderRadius: 16,
  },
  mainTabBtnActive: {
    backgroundColor: "#000",
  },

  // --- Calendar (Schedule) ---
  calendarRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    marginBottom: 20,
  },
  chevronBtn: { padding: 8 },
  calendarContainer: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  dayColumn: {
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 16,
    minWidth: 42,
  },
  dayColumnActive: { backgroundColor: "#000" },
  dayName: {
    fontSize: 11,
    color: "#9CA3AF",
    fontWeight: "600",
    marginBottom: 6,
  },
  dayNameActive: { color: "rgba(255,255,255,0.7)" },
  dayNumber: { fontSize: 16, fontWeight: "700", color: "#4B5563" },
  dayNumberActive: { color: "#fff" },
  dayNumberToday: { color: "#F43F5E" },

  // --- Timeline (Schedule) ---
  timelineContainer: { flex: 1, paddingHorizontal: 20 },
  emptyWrap: { alignItems: "center", paddingTop: 60 },
  emptyText: { fontSize: 16, fontWeight: "600", color: "#6B7280" },
  emptyHint: { fontSize: 13, color: "#9CA3AF", marginTop: 4 },

  itemRow: { flexDirection: "row", marginBottom: 12 },
  indicator: { width: 24, alignItems: "center", marginRight: 12 },
  dot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#E5E7EB",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    marginTop: 12,
  },
  dotDone: { backgroundColor: "#22c55e" },
  dotTimer: { backgroundColor: "#000" },
  dotExpanded: { backgroundColor: "#000" },
  line: {
    position: "absolute",
    top: 32,
    bottom: -10,
    width: 1.5,
    backgroundColor: "#E5E7EB",
    zIndex: 1,
  },
  lineDone: { backgroundColor: "#BBF7D0" },

  card: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 1,
  },
  cardExpanded: { backgroundColor: "#000" },
  cardDone: { backgroundColor: "#F0FDF4" },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F2937",
    flex: 1,
    marginRight: 8,
  },
  cardTitleExpanded: { color: "#fff" },
  cardTitleDone: { color: "#16a34a", textDecorationLine: "line-through" },

  badge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4 },
  badgePending: { backgroundColor: "#F3F4F6" },
  badgeDone: { backgroundColor: "#DCFCE7" },
  badgeDoneText: { color: "#16a34a" },
  badgeText: { fontSize: 11, fontWeight: "700", color: "#6B7280" },

  expandedInfo: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  expandedType: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.75)",
  },
  colorDot: { width: 8, height: 8, borderRadius: 4 },

  // ==========================================
  // STATISTICS TAB STYLES
  // ==========================================
  statsContainer: {
    paddingHorizontal: 24,
  },

  // Sub Tabs
  subTabRow: {
    flexDirection: "row",
    backgroundColor: "#FFE4E6",
    borderRadius: 25,
    padding: 4,
    marginBottom: 24,
  },
  subTabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 20,
  },
  subTabBtnActive: {
    backgroundColor: "#000",
  },
  subTabText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#9CA3AF",
  },
  subTabTextActive: {
    color: "#FFF",
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1F2937",
    marginBottom: 16,
    marginTop: 8,
  },

  // Grid Summary Cards
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  summaryCard: {
    width: "48%",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.02,
    shadowRadius: 8,
    elevation: 1,
  },
  summaryCardLabel: {
    fontSize: 12,
    color: "#6B7280",
    fontWeight: "600",
    marginBottom: 6,
  },
  summaryCardValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1F2937",
  },

  // Bar Chart
  barChartContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
  },
  barColumn: {
    alignItems: "center",
  },
  barTrack: {
    width: 24,
    backgroundColor: "#F9FAFB",
    borderRadius: 12,
    justifyContent: "flex-end",
    marginBottom: 8,
  },
  barFill: {
    width: "100%",
    borderRadius: 12,
  },
  barLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#9CA3AF",
  },

  // Heatmap (GitHub style)
  heatmapCard: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  heatmapHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  heatmapTitle: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#1F2937",
  },
  heatmapSubtitle: {
    fontSize: 12,
    color: "#9CA3AF",
    fontWeight: "500",
  },
  heatmapGrid: {
    gap: 4, // Spacing between rows
  },
  heatmapRow: {
    flexDirection: "row",
    gap: 4, // Spacing between columns
  },
  heatBox: {
    width: 14,
    height: 14,
    borderRadius: 3,
  },
});
