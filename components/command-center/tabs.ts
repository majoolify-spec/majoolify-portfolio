export const TABS = [
  { id: "today", name: "Today" },
  { id: "releases", name: "Releases" },
  { id: "people", name: "People and money", short: "People" },
  { id: "search", name: "Search" },
  { id: "systems", name: "Systems" },
  { id: "pages", name: "All my pages", short: "Pages" },
] as const satisfies readonly { id: string; name: string; short?: string }[];
export type TabId = (typeof TABS)[number]["id"];
