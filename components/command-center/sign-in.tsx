"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { COMMAND_CENTER_PATH } from "../../lib/command-center/owner";
import { Logo } from "./parts";

export function SignIn({ ready, denied }: { ready: boolean; denied: boolean }) {
  const [busy, setBusy] = useState(false);
  return (
    <main className="cc-door">
      <div className="cc-card">
        <Logo file="majoolify.svg" />
        <h1 className="cc-title">Command center</h1>
        <p className="cc-mut">{ready ? "This page is private. Only its owner can sign in." : "Google sign-in is not set up yet."}</p>
        {denied && (
          <p className="cc-err" role="alert">
            That Google account has no access. Choose another one.
          </p>
        )}
        {ready && (
          <button
            className="cc-btn main"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void signIn("google", { callbackUrl: COMMAND_CENTER_PATH });
            }}
          >
            {busy ? "Opening Google…" : "Sign in with Google"}
          </button>
        )}
      </div>
    </main>
  );
}
