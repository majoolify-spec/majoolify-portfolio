import "server-only";

/** A problem in words the owner can act on. Never carries an address or a key. */
export class SourceError extends Error {
  constructor(
    message: string,
    /** The answer's HTTP status, when there was an answer. */
    readonly status?: number,
  ) {
    super(message);
  }
}

const REASONS: Record<number, string> = {
  400: "did not understand the question",
  401: "did not accept the key",
  402: "asks for a paid plan",
  403: "refused access",
  404: "found nothing at that address",
  429: "asked us to slow down",
};

function messageIn(text: string): string {
  try {
    const body = JSON.parse(text) as Record<string, unknown>;
    const inner = body.error && typeof body.error === "object" ? (body.error as Record<string, unknown>) : body;
    const found = [inner.message, inner.detail, inner.error_description].find((value) => typeof value === "string");
    // Help addresses inside the message are long, cannot be clicked and say nothing.
    const words = typeof found === "string" ? found.replace(/(See also:?\s*)?https?:\/\/\S+/gi, "").trim().replace(/\.+$/, "") : "";
    return words ? `: ${words.slice(0, 160)}` : "";
  } catch {
    return "";
  }
}

export async function fetchText(name: string, url: string, init: RequestInit = {}, timeoutMs = 20_000): Promise<string> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    throw new SourceError((error as Error).name === "TimeoutError" ? `${name} took too long to answer` : `${name} could not be reached`);
  }
  const text = await response.text();
  if (!response.ok) throw new SourceError(`${name} ${REASONS[response.status] ?? `answered with an error (${response.status})`}${messageIn(text)}`, response.status);
  return text;
}

export async function fetchJson<T>(name: string, url: string, init: RequestInit = {}, timeoutMs?: number): Promise<T> {
  const text = await fetchText(name, url, init, timeoutMs);
  // Supabase answers a function that returns nothing with 204 and no text at all.
  if (!text) return null as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new SourceError(`${name} gave an answer that could not be read`);
  }
}

export const postJson = (body: unknown, headers: Record<string, string> = {}): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json", ...headers },
  body: JSON.stringify(body),
});

export function envJson<T>(name: string): T {
  try {
    return JSON.parse(process.env[name] ?? "") as T;
  } catch {
    throw new SourceError(`${name} is not valid JSON`);
  }
}
