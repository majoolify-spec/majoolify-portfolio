import "server-only";
import type { Product } from "./types";
import { fetchJson, postJson, SourceError } from "./http";

/* The databases answer only a few fixed questions, each behind COMMAND_CENTER_TOKEN.
   The dashboard never holds a key that can read or change customer records. */

export type DatabaseName = "WISHFORA" | "PROMPTVAR";
/** Wishfora and ViewportKit share one database. */
export const DATABASES: Record<DatabaseName, readonly Product[]> = {
  WISHFORA: ["Wishfora", "ViewportKit"],
  PROMPTVAR: ["PromptVar"],
};

export const hasDatabase = (name: DatabaseName) =>
  Boolean(process.env.COMMAND_CENTER_TOKEN && process.env[`${name}_SUPABASE_URL`] && process.env[`${name}_SUPABASE_KEY`]);

export async function callDatabase<T>(name: DatabaseName, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const label = name === "WISHFORA" ? "The Wishfora database" : "The PromptVar database";
  if (!hasDatabase(name)) throw new SourceError(`${label} is not connected`);
  const base = process.env[`${name}_SUPABASE_URL`]!.trim().replace(/\/+$/, "");
  return fetchJson<T>(label, `${base}/rest/v1/rpc/${fn}`, postJson({ p_token: process.env.COMMAND_CENTER_TOKEN, ...args }, { apikey: process.env[`${name}_SUPABASE_KEY`]! }));
}
