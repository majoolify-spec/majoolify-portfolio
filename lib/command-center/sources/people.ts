import "server-only";
import { callDatabase, DATABASES, type DatabaseName } from "../database";
import type { PeopleData, ProductTotals } from "../types";

/** Totals counted inside each product's own database. No name or address ever leaves it. */
export async function readPeople(): Promise<PeopleData> {
  const answers = await Promise.all((Object.keys(DATABASES) as DatabaseName[]).map((name) => callDatabase<ProductTotals[]>(name, "command_center_totals")));
  return { products: answers.flat() };
}
