import { z } from "zod";
import { locales } from "../../../lib/locale";

const BREVO_SEND_URL = "https://api.brevo.com/v3/smtp/email";

const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;

type RateLimitEntry = {
  count: number;
  windowStart: number;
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

function getClientFingerprint(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for") || "";
  const firstIp = forwardedFor.split(",")[0]?.trim() || "unknown-ip";
  const userAgent = request.headers.get("user-agent")?.trim() || "unknown-ua";
  return `${firstIp}:${userAgent}`;
}

function isRateLimited(request: Request) {
  const now = Date.now();
  const fingerprint = getClientFingerprint(request);

  for (const [key, value] of rateLimitStore.entries()) {
    if (now - value.windowStart > RATE_LIMIT_WINDOW_MS) {
      rateLimitStore.delete(key);
    }
  }

  const current = rateLimitStore.get(fingerprint);

  if (!current) {
    rateLimitStore.set(fingerprint, { count: 1, windowStart: now });
    return false;
  }

  if (now - current.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateLimitStore.set(fingerprint, { count: 1, windowStart: now });
    return false;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  current.count += 1;
  rateLimitStore.set(fingerprint, current);
  return false;
}

export async function POST(request: Request) {
  if (isRateLimited(request)) {
    return Response.json(
      { ok: false, error: "Too many requests. Please try again in a few minutes." },
      { status: 429 },
    );
  }

  const payload = contactSchema.safeParse(await request.json().catch(() => null));

  if (!payload.success) {
    return Response.json(
      { ok: false, error: "Invalid contact request payload." },
      { status: 400 },
    );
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
