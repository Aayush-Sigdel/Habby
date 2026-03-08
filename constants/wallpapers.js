// Shared wallpaper definitions used by both AppContext (persistence) and
// the background-picker screen. The `source` field is a static require —
// it MUST live at the top-level so Metro can resolve it at bundle time.

export const WALLPAPERS = [
  {
    id: "1",
    title: "Wallpaper I",
    type: "Static",
    author: "Habby",
    source: require("../assets/Wallpaper/_ (1).jpeg"),
  },
  {
    id: "2",
    title: "Wallpaper II",
    type: "Static",
    author: "Habby",
    source: require("../assets/Wallpaper/_ (2).jpeg"),
  },
  {
    id: "3",
    title: "Wallpaper III",
    type: "Static",
    author: "Habby",
    source: require("../assets/Wallpaper/_ (3).jpeg"),
  },
  {
    id: "4",
    title: "Wallpaper IV",
    type: "Static",
    author: "Habby",
    source: require("../assets/Wallpaper/_ (4).jpeg"),
  },
  {
    id: "5",
    title: "Wallpaper V",
    type: "Static",
    author: "Habby",
    source: require("../assets/Wallpaper/_ (5).jpeg"),
  },
  {
    id: "6",
    title: "Wallpaper VI",
    type: "Static",
    author: "Habby",
    source: require("../assets/Wallpaper/_ (6).jpeg"),
  },
  {
    id: "7",
    title: "Wallpaper VII",
    type: "Static",
    author: "Habby",
    source: require("../assets/Wallpaper/_ (7).jpeg"),
  },
  {
    id: "8",
    title: "Animated",
    type: "Animated",
    author: "Habby",
    source: require("../assets/Wallpaper/Animated wallpaper.jpeg"),
  },
  {
    id: "9",
    title: "Bored Life",
    type: "Static",
    author: "Habby",
    source: require("../assets/Wallpaper/Bored Life.jpeg"),
  },
];

// Quick lookup by id
export const WALLPAPER_MAP = Object.fromEntries(WALLPAPERS.map((w) => [w.id, w]));
