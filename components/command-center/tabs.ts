export const TABS = [
  { id: "today", name: "Today" },
  { id: "people", name: "People and money" },
  { id: "search", name: "Search" },
  { id: "stores", name: "Stores" },
  { id: "systems", name: "Systems" },
  { id: "pages", name: "All my pages" },
] as const;
export type TabId = (typeof TABS)[number]["id"];
