import { Dimensions } from "react-native";

const { width, height } = Dimensions.get("window");

// --- LAYOUT CONSTANTS ---
export const CARD_WIDTH = width * 0.86;
export const CARD_HEIGHT = 190;
export const CARD_SPACING = 6;
export const TAB_HEIGHT = 25;
export const FULL_ITEM_SIZE = CARD_HEIGHT + CARD_SPACING + TAB_HEIGHT;

// Refined folder palette — warm, cohesive, modern
export const FOLDER_COLORS = [
  "#7B8CDE", // Soft periwinkle
  "#F4845F", // Warm coral
  "#C5E17A", // Fresh lime
  "#F7C948", // Golden amber
  "#7ECEC1", // Mint teal
  "#E8A0BF", // Dusty rose
];

export const TEXT_COLORS = [
  "#FFFFFF",
  "#FFFFFF",
  "#2A3517",
  "#3D3200",
  "#1A3833",
  "#3D1A2E",
];

export const SUB_COLORS = [
  "rgba(255,255,255,0.65)",
  "rgba(255,255,255,0.65)",
  "rgba(42,53,23,0.55)",
  "rgba(61,50,0,0.55)",
  "rgba(26,56,51,0.55)",
  "rgba(61,26,46,0.55)",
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

export const INITIAL_DATA = [
  {
    id: "1",
    title: "Daily\nThoughts",
    pages: ["Entry about morning", "Reflection on goals", "Evening wind-down"],
    category: "journal",
    color: "#7B8CDE",
    textColor: "#FFFFFF",
    subColor: "rgba(255,255,255,0.65)",
    isLocked: false,
    password: "",
  },
  {
    id: "2",
    title: "Dream\nJournal",
    pages: ["Flying dream", "Ocean dream"],
    category: "personal",
    color: "#C5E17A",
    textColor: "#2A3517",
    subColor: "rgba(42,53,23,0.55)",
    isLocked: true,
    password: "123",
  },
  {
    id: "3",
    title: "Design\nNotes",
    pages: [],
    category: "design",
    color: "#F4845F",
    textColor: "#FFFFFF",
    subColor: "rgba(255,255,255,0.65)",
    isLocked: false,
    password: "",
  },
  {
    id: "4",
    title: "Data\nInsights",
    pages: ["Q1 analysis", "Customer trends", "Revenue model", "Forecast notes"],
    category: "work",
    color: "#F7C948",
    textColor: "#3D3200",
    subColor: "rgba(61,50,0,0.55)",
    isLocked: true,
    password: "data",
  },
];
