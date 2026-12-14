import { randomBytes } from "node:crypto";
import type { Session } from "next-auth";
import NextAuth, { getServerSession, type NextAuthOptions } from "next-auth";
import GitHubProvider from "next-auth/providers/github";
import GoogleProvider from "next-auth/providers/google";
import { cookies } from "next/headers";
import { isDevelopmentAdminEnvironment, isProductionEnvironment } from "./admin-environment";
import { keepGoogleAccess } from "./command-center/google-access";
import { COMMAND_CENTER_PATH, isOwnerEmail, ownerEmailFromSignIn } from "./command-center/owner";

const ADMIN_BYPASS_COOKIE = "majoolify-admin-bypass";

function getAllowedUsers() {
  return (process.env.GITHUB_ADMIN_USERS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

function isBypassEnabled() {
  return !isProductionEnvironment() && Boolean(process.env.ADMIN_BYPASS_TOKEN);
}

function canUseGitHubProvider() {
  return Boolean(process.env.GITHUB_ID && process.env.GITHUB_SECRET && process.env.AUTH_SECRET);
}

/** Google sign-in exists only for the command center. */
export function canUseGoogleProvider() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.AUTH_SECRET);
}

// This repository is public: a fixed fallback in production would let anyone forge a session.
const fallbackSecret = isProductionEnvironment() ? randomBytes(32).toString("hex") : "development-auth-secret";

export const authOptions: NextAuthOptions = {
  secret: process.env.AUTH_SECRET || fallbackSecret,
  session: { strategy: "jwt" },
  providers: [
    ...(canUseGitHubProvider()
      ? [
          GitHubProvider({
            clientId: process.env.GITHUB_ID || "",
            clientSecret: process.env.GITHUB_SECRET || "",
          }),
        ]
      : []),
    ...(canUseGoogleProvider()
      ? [
          GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID || "",
            clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
            authorization: { params: { scope: "openid email", prompt: "select_account" } },
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      return isOwnerEmail(ownerEmailFromSignIn(account, profile)) || `${COMMAND_CENTER_PATH}?denied=1`;
    },
    async jwt({ token, account, profile }) {
      if (account) {
        // A new sign-in starts clean: one account never adds to what another was allowed.
        token.githubLogin = account.provider === "github" && profile && "login" in profile ? String(profile.login) : undefined;
        token.ownerEmail = ownerEmailFromSignIn(account, profile) ?? undefined;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.ownerEmail = token.ownerEmail;
      }
      if (session.user && typeof token.githubLogin === "string") {
        session.user.githubLogin = token.githubLogin;
      }
      return session;
    },
  },
  events: {
    // Runs only for someone signIn() above let in, so for Google that is the owner.
    async signIn({ account }) {
      try {
        await keepGoogleAccess(account);
      } catch (error) {
        // The sign-in itself is fine. The page goes on asking for the permission.
        console.error("Command center: the Google permission could not be kept", error instanceof Error ? error.message : "");
      }
    },
  },
  pages: {
    signIn: "/admin",
  },
};

export const authHandler = NextAuth(authOptions);

export function isAuthorizedAdmin(session: Session | null) {
  const login = session?.user?.githubLogin?.toLowerCase();
  return Boolean(login && getAllowedUsers().includes(login));
}

export async function getAdminAccess() {
  if (isDevelopmentAdminEnvironment()) {
    return {
      authorized: true as const,
      source: "development" as const,
      label: "Local development admin",
    };
  }

  const session = await getServerSession(authOptions);

  if (isAuthorizedAdmin(session)) {
    return {
      authorized: true as const,
      source: "github" as const,
      label: session?.user?.githubLogin || session?.user?.name || "GitHub admin",
    };
  }

  if (isBypassEnabled()) {
    const cookieStore = await cookies();
    const bypassToken = cookieStore.get(ADMIN_BYPASS_COOKIE)?.value;

    if (bypassToken && bypassToken === process.env.ADMIN_BYPASS_TOKEN) {
      return {
        authorized: true as const,
        source: "bypass" as const,
        label: "Local bypass admin",
      };
    }
  }

  return {
    authorized: false as const,
    source: "none" as const,
    label: "Visitor",
  };
}

export function getAdminBypassCookieName() {
  return ADMIN_BYPASS_COOKIE;
}

export function getAdminSignInUrl() {
  return "/api/auth/signin/github?callbackUrl=/admin";
}

export function getAdminSignOutUrl() {
  return "/api/auth/signout?callbackUrl=/en";
}
