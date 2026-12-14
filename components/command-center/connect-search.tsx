"use client";

import { signIn } from "next-auth/react";
import { useState } from "react";
import { SEARCH_ACCESS, SEARCH_SCOPE } from "../../lib/command-center/config";
import { COMMAND_CENTER_PATH } from "../../lib/command-center/owner";
import { Logo, type View } from "./parts";

/** Shown only while Google waits for the owner's permission. */
export function ConnectSearch({ view }: { view: View }) {
  const [busy, setBusy] = useState(false);
  if (view.saved.sources.search?.error !== SEARCH_ACCESS) return null;
  return (
    <section className="cc-card" style={{ marginBottom: 20 }}>
      <h2 className="cc-h">
        <Logo file="googlesearchconsole.svg" size="s" />
        Connect your search numbers
      </h2>
      <p className="cc-mut" style={{ marginBottom: 14 }}>
        Google asks once if this page may look at your Search Console. It can look, but not change anything. You can take the permission back in your Google account at any time.
      </p>
      <button
        className="cc-btn main"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          void signIn("google", { callbackUrl: `${COMMAND_CENTER_PATH}?tab=search` }, { scope: `openid email ${SEARCH_SCOPE}`, access_type: "offline", prompt: "consent select_account" });
        }}
      >
        {busy ? "Opening Google…" : "Connect Google"}
      </button>
    </section>
  );
}
