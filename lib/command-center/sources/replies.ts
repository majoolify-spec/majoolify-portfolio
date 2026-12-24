import "server-only";
import { fetchJson } from "../http";
import { PRODUCTS, type ReplyData } from "../types";

type Events = { events?: { date: string; subject?: string; messageId: string }[] };

/** The mail forwarder tags an answer to outreach "prospect-reply" and starts its subject with "[Product support]". */
export async function readReplies(): Promise<ReplyData> {
  const query = new URLSearchParams({ tags: JSON.stringify(["prospect-reply"]), event: "delivered", days: "14", limit: "100" });
  const answer = await fetchJson<Events>("Brevo", `https://api.brevo.com/v3/smtp/statistics/events?${query}`, { headers: { "api-key": process.env.BREVO_API_KEY ?? "", accept: "application/json" } });
  return {
    replies: (answer.events ?? []).flatMap((event) => {
      const [, name, subject] = /^\[(\w+) support\] (.*)$/.exec(event.subject ?? "") ?? [];
      const product = PRODUCTS.find((item) => item === name);
      return product ? [{ id: event.messageId, product, subject, at: event.date }] : [];
    }).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)),
  };
}
