import "server-only";
import type { SourceData, SourceId } from "../types";
import { readBing } from "./bing";
import { readEmail } from "./email";
import { readGithub } from "./github";
import { readLaunches } from "./launches";
import { readMoney } from "./money";
import { readPeople } from "./people";
import { readReplies } from "./replies";
import { readChromeReviews, readPlayReviews } from "./reviews";
import { readSearch } from "./search";
import { readStoreVisits } from "./store-visits";
import { readStores } from "./stores";
import { readBill, readVercel } from "./vercel";
import { readWebsites } from "./websites";

export const READERS: { [K in SourceId]: () => Promise<SourceData[K]> } = {
  search: () => readSearch(),
  people: readPeople,
  vercel: () => readVercel(),
  bill: () => readBill(),
  replies: readReplies,
  email: readEmail,
  bing: readBing,
  github: () => readGithub(),
  websites: readWebsites,
  stores: readStores,
  storeVisits: readStoreVisits,
  money: () => readMoney(),
  launches: readLaunches,
  chromeReviews: readChromeReviews,
  playReviews: readPlayReviews,
};
