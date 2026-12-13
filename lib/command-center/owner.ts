/* Who may open the command center: one Google account, named in COMMAND_CENTER_EMAIL. */

export const COMMAND_CENTER_PATH = "/command-center";

export function isOwnerEmail(email: string | null | undefined) {
  const owner = process.env.COMMAND_CENTER_EMAIL?.trim().toLowerCase();
  return Boolean(owner && email && email.trim().toLowerCase() === owner);
}

/** The address Google vouches for, or null for any other provider or an unverified address. */
export function ownerEmailFromSignIn(account: { provider: string } | null | undefined, profile: unknown): string | null {
  if (account?.provider !== "google" || !profile || typeof profile !== "object") return null;
  const { email, email_verified: verified } = profile as { email?: unknown; email_verified?: unknown };
  return verified === true && typeof email === "string" ? email.toLowerCase() : null;
}
