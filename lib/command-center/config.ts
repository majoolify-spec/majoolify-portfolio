import type { Place, Product, Scope, SourceId } from "./types";

export const SITES: Record<Product, { domain: string; url: string; firstUse: string; uses: string; people: string }> = {
  Wishfora: { domain: "wishfora.com", url: "https://www.wishfora.com", firstUse: "Sent a card", uses: "Cards sent", people: "Card makers" },
  PromptVar: { domain: "promptvar.com", url: "https://promptvar.com", firstUse: "Ran a prompt", uses: "Prompts run", people: "Accounts" },
  ViewportKit: { domain: "viewportkit.com", url: "https://www.viewportkit.com", firstUse: "Took a screenshot", uses: "Screenshots taken", people: "People capturing" },
};

export const PORTFOLIO_URL = "https://majoolify.com";

/** What each source is called on the page, which keys it needs, and how often it is read. */
export const SOURCES: Record<SourceId, { name: string; keys: string[]; minutes: number }> = {
  search: { name: "Google Search Console", keys: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"], minutes: 180 },
  people: { name: "Your product databases", keys: ["COMMAND_CENTER_TOKEN", "WISHFORA_SUPABASE_URL", "WISHFORA_SUPABASE_KEY", "PROMPTVAR_SUPABASE_URL", "PROMPTVAR_SUPABASE_KEY"], minutes: 30 },
  vercel: { name: "Vercel", keys: ["VERCEL_API_TOKEN", "VERCEL_TEAM_ID", "COMMAND_CENTER_VERCEL_PROJECTS"], minutes: 10 },
  bill: { name: "Vercel bill", keys: ["VERCEL_API_TOKEN", "VERCEL_TEAM_ID"], minutes: 1200 },
  replies: { name: "Prospect replies", keys: ["BREVO_API_KEY"], minutes: 15 },
  email: { name: "Brevo", keys: ["BREVO_API_KEY"], minutes: 60 },
  bing: { name: "Bing Webmaster Tools", keys: ["BING_WEBMASTER_KEY"], minutes: 720 },
  github: { name: "GitHub", keys: ["GITHUB_READ_TOKEN", "COMMAND_CENTER_GITHUB_REPOS"], minutes: 60 },
  websites: { name: "Your websites", keys: [], minutes: 5 },
  stores: { name: "Extension stores", keys: [], minutes: 60 },
  storeVisits: { name: "Google Analytics", keys: ["GOOGLE_SERVICE_ACCOUNT", "COMMAND_CENTER_GA_PROPERTIES"], minutes: 720 },
  money: { name: "Paddle", keys: ["PADDLE_READ_KEY", "COMMAND_CENTER_PADDLE_PRODUCTS"], minutes: 60 },
  launches: { name: "Product Hunt", keys: ["PRODUCT_HUNT_TOKEN"], minutes: 60 },
  chromeReviews: { name: "Chrome store reviews", keys: ["GOOGLE_SERVICE_ACCOUNT", "COMMAND_CENTER_CHROME_PUBLISHER"], minutes: 60 },
  playReviews: { name: "Google Play reviews", keys: ["GOOGLE_SERVICE_ACCOUNT", "COMMAND_CENTER_PLAY_TRACKS"], minutes: 60 },
};
/** Look, but never change. */
export const SEARCH_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
/** The page shows its "Connect Google" button next to exactly this message. */
export const SEARCH_ACCESS = "Google needs your permission first. Press Connect Google on the Search tab";
export const SOURCE_IDS = Object.keys(SOURCES) as SourceId[];

export const missingKeys = (id: SourceId, env: NodeJS.ProcessEnv = process.env) => SOURCES[id].keys.filter((key) => !env[key]?.trim());

/** Monthly Vercel usage the owner accepts on top of the plan, in dollars: $20 included credit plus $5. */
export const USAGE_BUDGET = 25;

export const EXTENSIONS: { product: Product; chrome: string; edge: string; firefox?: string }[] = [
  { product: "PromptVar", chrome: "hinpbadooelepegdadnaiankdhpcfkni", edge: "ildjfldbcgennjenopgndcpmiginhgob", firefox: "promptvar-prompt-side-panel" },
  { product: "ViewportKit", chrome: "fcbfmeclbgcidcjnjlbhpggcjpdeijbc", edge: "fbmmmgdmhabiccgdkmcfbmpkelblbdde" },
];

/** Where versions are sent. `days` is how long a review usually takes at most, before it is worth asking. */
export const PLACES: Record<Place, { name: string; icon: string; url?: string; days: number }> = {
  Chrome: { name: "Chrome Web Store", icon: "googlechrome.svg", url: "https://chrome.google.com/webstore/devconsole", days: 5 },
  Edge: { name: "Edge Add-ons", icon: "microsoftedge.svg", url: "https://partner.microsoft.com/en-us/dashboard/microsoftedge/overview", days: 10 },
  Firefox: { name: "Firefox Add-ons", icon: "firefoxbrowser.svg", url: "https://addons.mozilla.org/en-US/developers/addons", days: 5 },
  "Google Play": { name: "Google Play", icon: "googleplay.svg", url: "https://play.google.com/console/", days: 7 },
  "Product Hunt": { name: "Product Hunt", icon: "producthunt.svg", url: "https://www.producthunt.com/my/products", days: 7 },
  Other: { name: "Somewhere else", icon: "majoolify.svg", days: 14 },
};

type PageLink = { name: string; group: string; product: Scope; icon: string; url: string; note: string };
const searchConsole = (domain: string) => `https://search.google.com/search-console?resource_id=sc-domain%3A${domain}`;
/** Every console the owner used to open one by one. */
export const LINKS: PageLink[] = [
  ...(Object.keys(SITES) as Product[]).map((product) => ({ name: `Search Console: ${product}`, group: "Search", product, icon: "googlesearchconsole.svg", url: searchConsole(SITES[product].domain), note: "Pages left out of Google and why" })),
  { name: "Bing Webmaster Tools", group: "Search", product: "All", icon: "microsoftbing.svg", url: "https://www.bing.com/webmasters/", note: "Search on Bing" },
  { name: "Ahrefs", group: "Search", product: "All", icon: "ahrefs.svg", url: "https://app.ahrefs.com/site-audit", note: "Site health and links. Opens there only" },
  { name: "Ubersuggest", group: "Search", product: "All", icon: "ubersuggest.svg", url: "https://app.neilpatel.com/", note: "Keyword ideas" },
  { name: "Umami", group: "Visitors", product: "All", icon: "umami.svg", url: "https://cloud.umami.is/", note: "Visitors of the three sites" },
  { name: "Google Analytics", group: "Visitors", product: "All", icon: "googleanalytics.svg", url: "https://analytics.google.com/analytics/web/", note: "Store page visits" },
  { name: "Chrome Web Store", group: "Stores and social", product: "All", icon: "googlechrome.svg", url: "https://chrome.google.com/webstore/devconsole", note: "Installs and reviews" },
  { name: "Edge Partner Center", group: "Stores and social", product: "All", icon: "microsoftedge.svg", url: "https://partner.microsoft.com/en-us/dashboard/microsoftedge/overview", note: "Review state and ratings" },
  { name: "Firefox Add-ons", group: "Stores and social", product: "PromptVar", icon: "firefoxbrowser.svg", url: "https://addons.mozilla.org/en-US/developers/addons", note: "Users and reviews" },
  { name: "Google Play Console", group: "Stores and social", product: "Wishfora", icon: "googleplay.svg", url: "https://play.google.com/console/", note: "Testers, review state and crashes" },
  { name: "Pinterest", group: "Stores and social", product: "Wishfora", icon: "pinterest.svg", url: "https://analytics.pinterest.com/overview/", note: "Pins seen and clicked" },
  { name: "Product Hunt", group: "Stores and social", product: "All", icon: "producthunt.svg", url: "https://www.producthunt.com/my/products", note: "Launches" },
  { name: "Paddle", group: "Money", product: "All", icon: "paddle.svg", url: "https://vendors.paddle.com/", note: "Sales and payouts" },
  { name: "Vercel", group: "Systems", product: "All", icon: "vercel.svg", url: "https://vercel.com/dashboard", note: "Deploys, errors and bill" },
  { name: "Supabase", group: "Systems", product: "All", icon: "supabase.svg", url: "https://supabase.com/dashboard/projects", note: "Databases" },
  { name: "GitHub", group: "Systems", product: "All", icon: "github.svg", url: "https://github.com/", note: "Code and automations" },
  { name: "Brevo", group: "Systems", product: "All", icon: "brevo.svg", url: "https://app.brevo.com/", note: "Emails" },
  { name: "Cloudflare", group: "Systems", product: "All", icon: "cloudflare.svg", url: "https://dash.cloudflare.com/", note: "Captcha" },
];
