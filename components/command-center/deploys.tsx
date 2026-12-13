import { hasFailed, isRunning } from "../../lib/command-center/submissions";
import type { Deploy, Scope } from "../../lib/command-center/types";
import { ago, type View } from "./parts";

export const siteName = (product: Scope) => (product === "All" ? "Majoolify" : product);

/** `live` marks the deploy visitors see now: the newest one that worked. */
export function deployState(deploy: Deploy, live: boolean) {
  if (hasFailed(deploy)) return { text: "Failed", tone: "bad" };
  if (isRunning(deploy)) return { text: "Building", tone: "info busy" };
  return live ? { text: "Live", tone: "ok" } : { text: "Replaced", tone: "" };
}

const length = (seconds: number) => (seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`);

export function DeployRow({ deploy, live, view, name }: { deploy: Deploy; live: boolean; view: View; name?: React.ReactNode }) {
  const { text, tone } = deployState(deploy, live);
  const title = deploy.title || "Deploy";
  return (
    <li>
      {name}
      <div>
        <strong className="cc-cut" title={title}>
          {name ? siteName(deploy.product) : title}
        </strong>
        <span className="cc-mut cc-sm cc-cut" title={title}>
          {ago(deploy.createdAt, view.now)}
          {name ? deploy.title && `. ${deploy.title}` : deploy.seconds && `, built in ${length(deploy.seconds)}`}
        </span>
      </div>
      <a className={`cc-pill ${tone}`} href={deploy.url || "https://vercel.com/dashboard"} target="_blank" rel="noreferrer" aria-label={`${siteName(deploy.product)}, ${title}: ${text}. Open the log`}>
        {text}
      </a>
    </li>
  );
}
