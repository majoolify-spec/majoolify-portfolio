"use client";

import { Plus, X } from "lucide-react";
import { useState } from "react";
import { PLACES } from "../../lib/command-center/config";
import { daysBetween } from "../../lib/command-center/days";
import { PRODUCTS, SUBMISSION_STATES, type Place, type Scope, type Submission, type SubmissionState } from "../../lib/command-center/types";
import { Logo, logoOf, type View } from "./parts";

export type SubmissionChanges = {
  add: (input: Omit<Submission, "id">) => Promise<boolean>;
  move: (id: string, state: SubmissionState) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
};

export const STATES: Record<SubmissionState, { text: string; tone: string }> = {
  ready: { text: "Waits for you", tone: "warn" },
  review: { text: "In review", tone: "info" },
  rejected: { text: "Refused", tone: "bad" },
  live: { text: "Live", tone: "ok" },
};
/** How far along the three steps "ready, in review, live" a submission is. */
const STEP: Record<SubmissionState, number> = { ready: 1, review: 2, rejected: 2, live: 3 };

function when(day: string, today: string) {
  const days = daysBetween(day, today);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
}
function story({ state, since, place }: Submission, today: string) {
  if (state === "ready") return `Ready since ${when(since, today)}`.replace(/since (\d)/, "for $1").replace(" ago", "");
  if (state === "review") return `Sent ${when(since, today)}, usually done within ${PLACES[place].days} days`;
  return `${state === "live" ? "Went live" : "Refused"} ${when(since, today)}`;
}

/** One version on its way to one store. `changes` adds the buttons to correct it by hand. */
export function SubmissionRow({ item, view, changes }: { item: Submission; view: View; changes?: SubmissionChanges }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const place = PLACES[item.place];
  const { text, tone } = STATES[item.state];
  const run = async (change: Promise<boolean>) => {
    setState("busy");
    const saved = await change;
    setState(saved ? "idle" : "failed");
    if (saved) setOpen(false);
  };
  return (
    <li className="cc-sub">
      <span className="cc-duo">
        <Logo file={logoOf(item.product)} />
        <Logo file={place.icon} size="s" />
      </span>
      <div className="cc-grow">
        <strong>
          {item.product === "All" ? "" : `${item.product} `}
          {item.version}
        </strong>
        <span className="cc-mut cc-sm">
          {place.name}. {story(item, view.today)}
          {item.note && `. ${item.note}`}
        </span>
        <span className={`cc-track ${tone}`} aria-hidden="true">
          {[1, 2, 3].map((step) => (
            <i key={step} className={step <= STEP[item.state] ? "on" : undefined} />
          ))}
        </span>
      </div>
      <span className={`cc-pill ${tone}`}>{text}</span>
      {changes && (
        <div className="cc-do">
          {place.url && (
            <a className="cc-btn" href={place.url} target="_blank" rel="noreferrer">
              Open
            </a>
          )}
          <button className="cc-btn" aria-expanded={open} aria-label={`Change ${item.product} ${item.version} on ${place.name}`} onClick={() => setOpen(!open)}>
            Change
          </button>
        </div>
      )}
      {open && changes && (
        <div className="cc-change">
          <span className="cc-mut cc-sm">It is now:</span>
          {SUBMISSION_STATES.filter((next) => next !== item.state).map((next) => (
            <button key={next} className="cc-btn" disabled={state === "busy"} onClick={() => void run(changes.move(item.id, next))}>
              {STATES[next].text}
            </button>
          ))}
          <button className="cc-btn" disabled={state === "busy"} onClick={() => void run(changes.remove(item.id))}>
            <X aria-hidden="true" />
            Remove
          </button>
          {state === "failed" && (
            <p className="cc-err" role="alert">
              That change was not saved. Try again.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

export function AddSubmission({ view, changes }: { view: View; changes: SubmissionChanges }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const save = async (form: FormData) => {
    const text = (name: string) => String(form.get(name)).trim();
    setState("busy");
    const saved = await changes.add({ product: text("product") as Scope, place: text("place") as Place, version: text("version"), note: text("note") || null, state: text("state") as SubmissionState, since: text("since") || view.today });
    setState(saved ? "idle" : "failed");
    if (saved) setOpen(false);
  };
  return (
    <>
      <button className="cc-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Plus aria-hidden="true" />
        Submission
      </button>
      {open && (
        <form
          className="cc-form cc-wide"
          onSubmit={(event) => {
            event.preventDefault();
            void save(new FormData(event.currentTarget));
          }}
        >
          <label>
            Product
            <select name="product" defaultValue={view.scope}>
              {[...PRODUCTS, "All"].map((product) => (
                <option key={product}>{product}</option>
              ))}
            </select>
          </label>
          <label>
            Where
            <select name="place">
              {(Object.keys(PLACES) as Place[]).map((id) => (
                <option key={id} value={id}>
                  {PLACES[id].name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Version
            <input name="version" required maxLength={60} placeholder="1.4.3" autoFocus />
          </label>
          <label>
            Status
            <select name="state" defaultValue="review">
              {SUBMISSION_STATES.map((id) => (
                <option key={id} value={id}>
                  {STATES[id].text}
                </option>
              ))}
            </select>
          </label>
          <label>
            Since
            <input name="since" type="date" max={view.today} defaultValue={view.today} />
          </label>
          <label>
            Note, if any
            <input name="note" maxLength={200} />
          </label>
          <button className="cc-btn main wide" disabled={state === "busy"}>
            {state === "busy" ? "Saving…" : "Save submission"}
          </button>
          {state === "failed" && (
            <p className="cc-err wide" role="alert">
              The submission was not saved. Try again.
            </p>
          )}
        </form>
      )}
    </>
  );
}
