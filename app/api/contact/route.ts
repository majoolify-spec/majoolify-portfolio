import { z } from "zod";
import { locales } from "../../../lib/locale";

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";

// Both limits are counted in this server's memory, so each instance counts for itself and a
// new one starts from zero. A limit across servers needs a Vercel Firewall rate rule on
// /api/contact (set in the dashboard, not in this code).
const PER_ADDRESS_LIMIT = { max: 5, windowMs: 5 * 60 * 1000 };
// All senders together, so a flood from many addresses cannot drain the shared mail account at once.
const GLOBAL_LIMIT = { max: 10, windowMs: 60 * 1000 };

type RateLimitEntry = {
  count: number;
  resetAt: number;
};

const rateLimitStore = new Map<string, RateLimitEntry>();

const contactSchema = z.object({
  locale: z.enum(locales),
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email(),
  company: z.string().trim().max(160).optional().default(""),
  brief: z.string().trim().min(10).max(5000),
  website: z.string().max(0).optional().default(""),
});

// Vercel overwrites x-forwarded-for with the address that connected to it, so the caller cannot
// choose it. Nothing the caller controls (such as User-Agent) may be part of the key.
function getClientAddress(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown-ip";
}

function isRateLimited(key: string, limit: { max: number; windowMs: number }) {
  const now = Date.now();

  for (const [storedKey, entry] of rateLimitStore.entries()) {
    if (now >= entry.resetAt) {
      rateLimitStore.delete(storedKey);
    }
  }

  const current = rateLimitStore.get(key);

  if (!current) {
    rateLimitStore.set(key, { count: 1, resetAt: now + limit.windowMs });
    return false;
  }

  if (current.count >= limit.max) {
    return true;
  }

  current.count += 1;
  return false;
}

// Browsers send Origin on every POST. Requests without one (scripts) are left to the limits.
function isForeignOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  const host = request.headers.get("host") || new URL(request.url).host;
  return !URL.canParse(origin) || new URL(origin).host !== host;
}

function tooManyRequests() {
  return Response.json(
    { ok: false, error: "Too many requests. Please try again in a few minutes." },
    { status: 429 },
  );
}

export async function POST(request: Request) {
  if (isForeignOrigin(request)) {
    return Response.json({ ok: false, error: "Cross-origin requests are not allowed." }, { status: 403 });
  }

  // A plain-text or form post can be sent from another site without a preflight; JSON cannot.
  const contentType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (contentType !== "application/json") {
    return Response.json({ ok: false, error: "Expected a JSON request." }, { status: 415 });
  }

  if (isRateLimited(`ip:${getClientAddress(request)}`, PER_ADDRESS_LIMIT)) {
    return tooManyRequests();
  }

  const payload = contactSchema.safeParse(await request.json().catch(() => null));

  if (!payload.success) {
    return Response.json(
      { ok: false, error: "Invalid contact request payload." },
      { status: 400 },
    );
  }

  // Counted after validation so junk that sends nothing cannot use up everyone's allowance.
  if (isRateLimited("all", GLOBAL_LIMIT)) {
    return tooManyRequests();
  }

  const { locale, name, email, company, brief } = payload.data;
  // Ahmed reads these, so the subject is French for French briefs and English (tagged with the page language) otherwise.
  const subject =
    locale === "fr"
      ? `Nouvelle demande Majoolify de ${name}`
      : `New Majoolify inquiry from ${name}${locale === "en" ? "" : ` [${locale}]`}`;

  if (
    process.env.BREVO_API_KEY &&
    process.env.CONTACT_FROM_EMAIL &&
    process.env.CONTACT_TO_EMAIL
  ) {
    try {
      const response = await fetch(BREVO_SEND_URL, {
        method: "POST",
        headers: {
          accept: "application/json",
          "content-type": "application/json",
          "api-key": process.env.BREVO_API_KEY,
        },
        body: JSON.stringify({
          sender: { name: "Majoolify portfolio", email: process.env.CONTACT_FROM_EMAIL },
          to: [{ email: process.env.CONTACT_TO_EMAIL }],
          replyTo: { email, name },
          subject,
          textContent: [
            `Name: ${name}`,
            `Email: ${email}`,
            `Company: ${company || "n/a"}`,
            "",
            brief,
          ].join("\n"),
        }),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(`Brevo responded ${response.status}: ${detail.slice(0, 300)}`);
      }
    } catch (error) {
      console.error("[contact] delivery failed", {
        message: error instanceof Error ? error.message : "Unknown error",
      });

      return Response.json(
        { ok: false, error: "Unable to submit your inquiry right now." },
        { status: 503 },
      );
    }
  } else {
    console.warn("[contact] delivery disabled: missing contact email configuration");
  }

  return Response.json({ ok: true });
}
