import { Dimensions } from "react-native";

const { width, height } = Dimensions.get("window");

// --- LAYOUT CONSTANTS ---
export const CARD_WIDTH = width * 0.86;
export const CARD_HEIGHT = 190;
export const CARD_SPACING = 6;
export const TAB_HEIGHT = 25;
export const FULL_ITEM_SIZE = CARD_HEIGHT + CARD_SPACING + TAB_HEIGHT;

// Dreamscape Harmony folder palette — warm, cohesive, modern
export const FOLDER_COLORS = [
  "#BED2D5", // Dusty blue
  "#E6B079", // Warm orange
  "#BCA446", // Mustard yellow
  "#EFD6D5", // Dusty pink
  "#577371", // Dark teal
  "#FDECDF", // Cream
];

export const TEXT_COLORS = [
  "#2A3A39",
  "#2A3A39",
  "#FFFFFF",
  "#2A3A39",
  "#FFFFFF",
  "#577371",
];

export const SUB_COLORS = [
  "rgba(42,58,57,0.55)",
  "rgba(42,58,57,0.55)",
  "rgba(255,255,255,0.65)",
  "rgba(42,58,57,0.55)",
  "rgba(255,255,255,0.65)",
  "rgba(87,115,113,0.55)",
];

// Default categories — user can add custom ones
export const DEFAULT_CATEGORIES = [
  { key: "all", label: "All" },
  { key: "journal", label: "Journal" },
  { key: "design", label: "Design" },
  { key: "ideas", label: "Ideas" },
  { key: "personal", label: "Personal" },
  { key: "work", label: "Work" },
];

export const INITIAL_DATA = [];

// All initial data has been cleared. Users start with an empty app.
/* OLD DATA REMOVED:
  {
    id: "1",
    title: "Daily\nThoughts",
    category: "journal",
    color: "#BED2D5",
    textColor: "#2A3A39",
    subColor: "rgba(42,58,57,0.55)",
    isLocked: false,
    password: "",
    pages: [
      {
        id: "e1",
        dayName: "Mon",
        dayNum: "10",
        date: "March 10, 2026",
        time: "07:45 AM",
        title: "Morning Pages",
        preview:
          "Started the day early, made some coffee and wrote down everything on my mind before the rush began.",
        imageUrl:
          "https://images.unsplash.com/photo-1509042239860-f550ce710b93?q=80&w=800&auto=format&fit=crop",
        tags: ["Routine", "Calm"],
        cardBg: "#FFFFFF",
        textColor: "#577371",
        subTextColor: "rgba(87,115,113,0.55)",
        bodyText:
          "I woke up to the soft light filtering through my window, and for the first time in a while, I didn't rush to check my phone. Instead, I took a deep breath and stretched, feeling my body wake up slowly.",
        bullets: [
          "The warmth of my morning tea",
          "A quiet moment to myself before the day starts",
          "The kindness of a stranger who held the door open for me",
        ],
        audioDuration: null,
      },
      {
        id: "e2",
        dayName: "Tue",
        dayNum: "11",
        date: "March 11, 2026",
        time: "09:00 PM",
        title: "Reflection on Goals",
        preview:
          "Revisited my yearly goals tonight. Some are on track, others need renewed focus. Feeling motivated.",
        imageUrl: null,
        tags: ["Goals", "Mindset"],
        cardBg: "#BED2D5",
        textColor: "#2A3A39",
        subTextColor: "rgba(42,58,57,0.65)",
        bodyText:
          "Took stock of where I stand with my yearly intentions. The creative goals are flowing but the health habits still need consistency.",
        bullets: [
          "Daily writing streak — 14 days strong",
          "Exercise needs more commitment",
          "Reading goal: 3 books behind schedule",
        ],
        audioDuration: "00:45",
      },
      {
        id: "e3",
        dayName: "Wed",
        dayNum: "12",
        date: "March 12, 2026",
        time: "10:30 PM",
        title: "Evening Wind-Down",
        preview:
          "Ended the day with some light reading and journaling. Grateful for the small wins today.",
        imageUrl:
          "https://images.unsplash.com/photo-1519336305162-4b6382a51ce6?q=80&w=800&auto=format&fit=crop",
        tags: ["Gratitude", "Rest"],
        cardBg: "#FFFFFF",
        textColor: "#577371",
        subTextColor: "rgba(87,115,113,0.55)",
        bodyText:
          "Quiet night in. The kind of evening that recharges you for the week ahead. Finished a chapter of my book and felt genuinely content.",
        bullets: [
          "Finished a great chapter",
          "Watched the rain outside",
          "Felt proud of how I handled the meeting",
        ],
        audioDuration: null,
      },
    ],
  },
  {
    id: "2",
    title: "Dream\nJournal",
    category: "personal",
    color: "#BCA446",
    textColor: "#FFFFFF",
    subColor: "rgba(255,255,255,0.65)",
    isLocked: true,
    password: "123",
    pages: [
      {
        id: "d1",
        dayName: "Fri",
        dayNum: "7",
        date: "March 7, 2026",
        time: "06:00 AM",
        title: "Flying Dream",
        preview:
          "Soared above the city, weightless and free. The wind was warm and everything below looked like a painting.",
        imageUrl:
          "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?q=80&w=800&auto=format&fit=crop",
        tags: ["Flying", "Vivid"],
        cardBg: "#FFFFFF",
        textColor: "#577371",
        subTextColor: "rgba(87,115,113,0.55)",
        bodyText:
          "I was suddenly airborne, gliding just above the rooftops. No fear — only pure elation. The city stretched out like a luminous tapestry beneath me.",
        bullets: [
          "Completely lucid — aware I was dreaming",
          "Flew over familiar streets from childhood",
          "Woke up feeling euphoric",
        ],
        audioDuration: "00:32",
      },
      {
        id: "d2",
        dayName: "Sun",
        dayNum: "8",
        date: "March 8, 2026",
        time: "05:45 AM",
        title: "Ocean Dream",
        preview:
          "Standing at the edge of an endless ocean at dusk. The water was still, impossibly clear.",
        imageUrl:
          "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?q=80&w=800&auto=format&fit=crop",
        tags: ["Ocean", "Peaceful"],
        cardBg: "#2A3A39",
        textColor: "#FFFFFF",
        subTextColor: "rgba(255,255,255,0.7)",
        bodyText:
          "The ocean in my dream was unlike any real sea — perfectly calm, glowing faintly from beneath. I stood there for what felt like hours, not wanting to leave.",
        bullets: [
          "Colors were vivid purples and greens",
          "Felt an overwhelming sense of peace",
          "Someone was standing next to me but their face was unclear",
        ],
        audioDuration: null,
      },
    ],
  },
  {
    id: "3",
    title: "Design\nNotes",
    category: "design",
    color: "#E6B079",
    textColor: "#2A3A39",
    subColor: "rgba(42,58,57,0.55)",
    isLocked: false,
    password: "",
    pages: [],
  },
  {
    id: "4",
    title: "Data\nInsights",
    category: "work",
    color: "#EFD6D5",
    textColor: "#2A3A39",
    subColor: "rgba(42,58,57,0.55)",
    isLocked: true,
    password: "data",
    pages: [
      {
        id: "w1",
        dayName: "Mon",
        dayNum: "3",
        date: "March 3, 2026",
        time: "10:00 AM",
        title: "Q1 Analysis",
        preview:
          "Revenue is up 12% QoQ. Retention improved significantly after the onboarding redesign shipped.",
        imageUrl: null,
        tags: ["Revenue", "Growth"],
        cardBg: "#EFD6D5",
        textColor: "#2A3A39",
        subTextColor: "rgba(42,58,57,0.6)",
        bodyText:
          "Quarter one exceeded expectations. The product team's focus on onboarding paid off — churn dropped and activation improved measurably.",
        bullets: [
          "Revenue +12% QoQ",
          "Churn down from 4.2% to 2.9%",
          "Activation rate now at 68%",
        ],
        audioDuration: null,
      },
      {
        id: "w2",
        dayName: "Tue",
        dayNum: "4",
        date: "March 4, 2026",
        time: "02:30 PM",
        title: "Customer Trends",
        preview:
          "Power users are clustering around the analytics features. Mobile engagement is lagging behind desktop.",
        imageUrl: null,
        tags: ["Users", "Analytics"],
        cardBg: "#FFFFFF",
        textColor: "#577371",
        subTextColor: "rgba(87,115,113,0.55)",
        bodyText:
          "Dug into cohort behaviour today. The top 20% of users are driving 80% of feature engagement — classic pattern, but the mobile gap is a concern.",
        bullets: [
          "Top cohort uses filters & exports heavily",
          "Mobile DAU 40% lower than desktop",
          "Push notifications have 22% open rate",
        ],
        audioDuration: "01:10",
      },
      {
        id: "w3",
        dayName: "Wed",
        dayNum: "5",
        date: "March 5, 2026",
        time: "11:00 AM",
        title: "Revenue Model",
        preview:
          "Ran projections for the annual plan. Three scenarios modelled — conservative, base, and optimistic.",
        imageUrl: null,
        tags: ["Finance", "Strategy"],
        cardBg: "#2A3A39",
        textColor: "#FFFFFF",
        subTextColor: "rgba(255,255,255,0.7)",
        bodyText:
          "Built out the three-scenario model for the board deck. Conservative assumes flat new logos; base assumes 15% growth; optimistic factors in two enterprise deals closing.",
        bullets: [
          "Conservative: $2.1M ARR by Dec",
          "Base: $2.6M ARR by Dec",
          "Optimistic: $3.2M ARR with enterprise",
        ],
        audioDuration: null,
      },
      {
        id: "w4",
        dayName: "Thu",
        dayNum: "6",
        date: "March 6, 2026",
        time: "04:00 PM",
        title: "Forecast Notes",
        preview:
          "Updated the rolling forecast after the board call. Sales pipeline is stronger than last quarter.",
        imageUrl: null,
        tags: ["Forecast", "Pipeline"],
        cardBg: "#FFFFFF",
        textColor: "#577371",
        subTextColor: "rgba(87,115,113,0.55)",
        bodyText:
          "Post-board updates to the model. The sales team is confident about two deals that weren't in the base case. Adding them shifts outcomes materially.",
        bullets: [
          "Pipeline coverage now 3.2x quota",
          "Two enterprise logos in final negotiation",
          "Revised forecast submitted for CFO review",
        ],
        audioDuration: null,
      },
    ],
  },
];
*/
