import "server-only";
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";
import type { Account } from "next-auth";
import { SEARCH_ACCESS, SEARCH_SCOPE } from "./config";
import { fetchJson, SourceError } from "./http";
import { loadGoogleAccess, saveGoogleAccess } from "./store";

/* The owner lets this page read Search Console with their own Google account.
   Google then hands out a long-lived key. It is kept encrypted and never leaves the server. */

const keyFor = () => {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new SourceError("AUTH_SECRET is not set");
  return Buffer.from(hkdfSync("sha256", secret, "", "command-center google access", 32));
};

export function lock(text: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(), iv);
  return [iv, Buffer.concat([cipher.update(text, "utf8"), cipher.final()]), cipher.getAuthTag()].map((part) => part.toString("base64url")).join(".");
}

/** Null when it was changed, or locked with another AUTH_SECRET. */
export function unlock(locked: string): string | null {
  const key = keyFor();
  try {
    const [iv, text, tag] = locked.split(".").map((part) => Buffer.from(part, "base64url"));
    const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(text), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** Runs after the owner's sign-in. Only "Connect" asks Google for the search numbers, so a plain sign-in keeps nothing. */
export async function keepGoogleAccess(account: Account | null): Promise<void> {
  const allowed = account?.scope?.split(" ").includes(SEARCH_SCOPE);
  if (account?.provider !== "google" || !account.refresh_token || !allowed) return;
  await saveGoogleAccess(lock(account.refresh_token));
}

/** A read-only Search Console token for the next hour. */
export async function searchToken(): Promise<string> {
  const locked = await loadGoogleAccess();
  const key = locked && unlock(locked);
  if (!key) throw new SourceError(SEARCH_ACCESS);
  try {
    const answer = await fetchJson<{ access_token?: string }>("Google", "https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: key, client_id: process.env.GOOGLE_CLIENT_ID ?? "", client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "" }),
    });
    if (!answer.access_token) throw new SourceError("Google gave no access");
    return answer.access_token;
  } catch (error) {
    // Google answers 400 once the owner has taken the permission back.
    if (error instanceof SourceError && error.status === 400) throw new SourceError(SEARCH_ACCESS);
    throw error;
  }
}
