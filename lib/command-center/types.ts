export const PRODUCTS = ["Wishfora", "PromptVar", "ViewportKit"] as const;
export type Product = (typeof PRODUCTS)[number];
/** "All" marks something that concerns every product. */
export type Scope = Product | "All";

/** One number per product and day. `date` is YYYY-MM-DD in UTC. */
type DayCount = { date: string; count: number };

export type SearchDay = {
  date: string;
  product: Product;
  clicks: number;
  impressions: number;
  /** Average position that day, or null when the site was not shown. */
  position: number | null;
};
export type SearchRow = { product: Product; text: string; clicks: number; impressions: number; position: number };
export type SearchData = {
  days: SearchDay[];
  terms: SearchRow[];
  pages: SearchRow[];
  sitemaps: { product: Product; path: string; errors: number; warnings: number }[];
};

export type ProductTotals = {
  product: Product;
  /** Accounts that used this product. */
  people: number;
  active7: number;
  active30: number;
  /** People who came back at least one day after they joined. */
  returned: number;
  /** People who reached the first real use (card sent, prompt run, screenshot taken). */
  used: number;
  paid: number;
  joined: DayCount[];
  uses: DayCount[];
  /** Null until the product's own visit log exists. */
  visitors: DayCount[] | null;
  sources: { name: string; count: number }[];
};
export type PeopleData = { products: ProductTotals[] };

/** "All" is the portfolio site itself. */
export type Deploy = {
  product: Scope;
  state: string;
  createdAt: string;
  url: string;
  /** What changed, from the commit, and how long the build took. Missing in answers saved before these were read. */
  title?: string;
  seconds?: number | null;
};
export type VercelData = {
  /** The latest few of each site, newest first. */
  deploys: Deploy[];
  /** Failed requests (HTTP 500 and above) per day, or null when Vercel refused the question. */
  failures: { product: Scope; date: string; count: number }[] | null;
};
export type BillData = {
  from: string;
  to: string;
  plan: number;
  usage: number;
  services: { name: string; cost: number }[];
};
export type EmailData = { days: { date: string; sent: number; delivered: number; bounced: number; opened: number }[] };
export type BingData = { days: { date: string; product: Product; clicks: number; impressions: number }[] };
export type GithubData = {
  runs: { product: Scope; name: string; conclusion: string; createdAt: string; url: string }[];
};
export type WebsiteData = { sites: { product: Scope; name: string; url: string; ok: boolean; status: number; ms: number }[] };
export type StoreRow = {
  product: Product;
  store: "Chrome" | "Edge" | "Firefox";
  version: string | null;
  users: number | null;
  rating: number | null;
  ratings: number | null;
  url: string;
};
export type StoreData = { stores: StoreRow[] };

/** Where something can be sent for review. The first three also have a public page that tells their version. */
export type Place = StoreRow["store"] | "Google Play" | "Product Hunt" | "Other";
export const SUBMISSION_STATES = ["ready", "review", "rejected", "live"] as const;
/** "ready" waits for the owner, "review" waits for the store. */
export type SubmissionState = (typeof SUBMISSION_STATES)[number];
export type Submission = {
  id: string;
  product: Scope;
  place: Place;
  version: string;
  note: string | null;
  state: SubmissionState;
  /** The day it entered this state. */
  since: string;
};
/** What a store's own dashboard says about its newest versions. */
export type ReviewData = { reviews: { product: Product; place: Place; version: string; state: SubmissionState }[] };
export type StoreVisitData = { days: { date: string; product: Product; visitors: number; views: number }[] };
export type MoneyData = {
  currency: string;
  sales: { product: Product; date: string; amount: number }[];
  subscriptions: { product: Product; monthly: number }[];
};
export type LaunchData = {
  launches: { product: Product; name: string; date: string; votes: number; comments: number; url: string }[];
};

/** Forwarded mail that answers the owner's outreach, newest first. */
export type ReplyData = { replies: { id: string; product: Product; subject: string; at: string }[] };

export type SourceData = {
  replies: ReplyData;
  search: SearchData;
  people: PeopleData;
  vercel: VercelData;
  bill: BillData;
  email: EmailData;
  bing: BingData;
  github: GithubData;
  websites: WebsiteData;
  stores: StoreData;
  storeVisits: StoreVisitData;
  money: MoneyData;
  launches: LaunchData;
  chromeReviews: ReviewData;
  playReviews: ReviewData;
};
export type SourceId = keyof SourceData;

export type SourceRecord<T = unknown> = {
  /** Last good answer, kept when a later read fails. */
  data: T | null;
  okAt: string | null;
  triedAt: string;
  error: string | null;
};
export type Sources = { [K in SourceId]?: SourceRecord<SourceData[K]> };

export type Note = { id: string; title: string; product: Scope; date: string | null };

/** Numbers whose source keeps no history, saved once a day. */
export type Reading = { date: string; product: Scope; metric: string; value: number };

export type Saved = { sources: Sources; notes: Note[]; done: string[]; readings: Reading[]; submissions: Submission[] };
export const EMPTY_SAVED: Saved = { sources: {}, notes: [], done: [], readings: [], submissions: [] };
