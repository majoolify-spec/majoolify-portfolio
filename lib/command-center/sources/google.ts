import "server-only";
import { createSign } from "node:crypto";
import { envJson, fetchJson, SourceError } from "../http";

/** A read-only Google token from the service account in GOOGLE_SERVICE_ACCOUNT. */
export async function googleToken(scope: string, now = Date.now()): Promise<string> {
  const account = envJson<{ client_email?: string; private_key?: string }>("GOOGLE_SERVICE_ACCOUNT");
  if (!account.client_email || !account.private_key) throw new SourceError("GOOGLE_SERVICE_ACCOUNT is not a Google key file");
  const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const issued = Math.floor(now / 1000);
  const unsigned = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: account.client_email, scope, aud: "https://oauth2.googleapis.com/token", iat: issued, exp: issued + 3600 })}`;
  let signature: string;
  try {
    signature = createSign("RSA-SHA256").update(unsigned).sign(account.private_key, "base64url");
  } catch {
    throw new SourceError("The private key in GOOGLE_SERVICE_ACCOUNT could not be used");
  }
  const answer = await fetchJson<{ access_token?: string }>("Google", "https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
  });
  if (!answer.access_token) throw new SourceError("Google gave no access");
  return answer.access_token;
}
