import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";

const fingerprint = (text: string) => createHash("sha256").update(text).digest();

/** True only for Vercel's timer, which sends CRON_SECRET. Without that secret nobody passes. */
export function isTimer(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  return timingSafeEqual(fingerprint(request.headers.get("authorization") ?? ""), fingerprint(`Bearer ${secret}`));
}
