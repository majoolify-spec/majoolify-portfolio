"use client";

import { Bell, Check, Globe, PackageCheck, Plus, Rocket, ServerCog, X, type LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";
import { SITES } from "../../lib/command-center/config";
import { addDays } from "../../lib/command-center/days";
import { checkSystems, compare, countedSince, lastSearchDay, MEASURES, monthlyIncome, salesBetween, upcoming, type Alert, type Level, type Measure, type Win } from "../../lib/command-center/insights";
import { hasFailed, isRunning, newestDeploys, sortSubmissions } from "../../lib/command-center/submissions";
import { PRODUCTS, type Note, type Scope } from "../../lib/command-center/types";
import { DeployRow, siteName } from "./deploys";
import { ago, Delta, Empty, Logo, logoOf, money, shortDay, show, whole, type View } from "./parts";
import { SubmissionRow } from "./submissions";

export type Todo = {
  tick: (id: string, done: boolean) => Promise<boolean>;
  addNote: (note: Omit<Note, "id">) => Promise<boolean>;
  removeNote: (note: Note) => Promise<boolean>;
};

/** Read from top to bottom: is anything broken, what to do, what is on its way, how it goes. */
export function Today({ view, alerts, wins, todo, count }: { view: View; alerts: Alert[]; wins: Win[]; todo: Todo; count: { now: number; week: number } }) {
  return (
    <>
      <p className="cc-lead">
        <b>{count.now ? `${count.now} ${count.now === 1 ? "thing needs" : "things need"} you now.` : "Nothing is urgent."}</b>{" "}
        {count.week ? `${count.week} ${count.week === 1 ? "thing" : "things"} can wait until later this week.` : "The list for this week is empty."}
      </p>
      <Glance view={view} />
      <div className="cc-cols cc-sec">
        <div className="cc-stack">
          <ToDo view={view} alerts={alerts} todo={todo} />
          <ComingUp view={view} todo={todo} />
        </div>
        <div className="cc-stack">
          <OnItsWay view={view} />
          <Deployments view={view} />
        </div>
      </div>
      <Products view={view} />
      {wins.length > 0 && <GoingWell wins={wins} />}
    </>
  );
}

// ---- At a glance ---------------------------------------------------------

type Tone = "ok" | "info" | "warn" | "bad" | "off";

/** Four questions, each answered in a word and a colour. Pressing one opens the details. */
function Glance({ view }: { view: View }) {
  const { sources } = view.saved;
  const sites = sources.websites?.data?.sites.filter(view.concerns);
  const down = sites?.filter((site) => !site.ok) ?? [];
  const deploys = newestDeploys(sources.vercel?.data).filter(view.concerns);
  const failed = deploys.filter(hasFailed);
  const running = deploys.filter(isRunning);
  const latest = [...deploys].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
  const items = view.saved.submissions.filter(view.concerns);
  const at = (state: string) => items.filter((item) => item.state === state).length;
  const checks = checkSystems(view.saved, view.today, view.concerns);
  const wrong = checks.filter((check) => check.state !== "ok");
  const names = (list: { product: Scope }[]) => list.map((item) => siteName(item.product)).join(", ");

  const submissions: [Tone, string, string] = at("rejected")
    ? ["bad", `${at("rejected")} refused`, "Open to see which one"]
    : at("ready")
      ? ["warn", `${at("ready")} ${at("ready") === 1 ? "waits" : "wait"} for you`, at("review") ? `${at("review")} more in review` : "Nothing in review"]
      : at("review")
        ? ["info", `${at("review")} in review`, "Waiting for the stores"]
        : ["ok", "Nothing waiting", "All versions are out"];
  return (
    <ul className="cc-glance" aria-label="At a glance">
      <Tile
        icon={Globe}
        name="Websites"
        onClick={() => view.open("systems")}
        value={!sites ? ["off", "No answer yet", "Press Refresh"] : down.length ? ["bad", `${down.length} down`, down.map((site) => site.name).join(", ")] : ["ok", sites.length > 1 ? `All ${sites.length} open` : "Open", `Checked ${ago(sources.websites!.okAt!, view.now)}`]}
      />
      <Tile
        icon={Rocket}
        name="Deployments"
        onClick={() => view.open("releases", "deployments")}
        value={
          !latest
            ? ["off", "No answer yet", "Vercel was not read"]
            : failed.length
              ? ["bad", `${failed.length} failed`, names(failed)]
              : running.length
                ? ["info", "Building now", names(running)]
                : ["ok", "All live", `Newest: ${siteName(latest.product)}, ${ago(latest.createdAt, view.now)}`]
        }
      />
      <Tile icon={PackageCheck} name="Store submissions" onClick={() => view.open("releases", "submissions")} value={submissions} />
      <Tile
        icon={ServerCog}
        name="Systems"
        onClick={() => view.open("systems")}
        value={
          !checks.length
            ? ["off", "No answer yet", "Press Refresh"]
            : wrong.length
              ? [wrong.some((check) => check.state === "bad") ? "bad" : "warn", wrong[0].text, wrong.length > 1 ? wrong.slice(1).map((check) => check.text).join(", ") : "Everything else works"]
              : ["ok", "All working", "Errors, emails, automations, bill"]
        }
      />
    </ul>
  );
}

function Tile({ icon: Icon, name, value: [tone, text, detail], onClick }: { icon: LucideIcon; name: string; value: [Tone, string, string]; onClick: () => void }) {
  return (
    <li>
      <button className={`cc-tile ${tone}`} onClick={onClick}>
        <span className="cc-face">
          <Icon aria-hidden="true" />
        </span>
        <span>
          <span className="cc-mut cc-sm">{name}</span>
          <strong>{text}</strong>
          <span className="cc-mut cc-sm">{detail}</span>
        </span>
      </button>
    </li>
  );
}

// ---- To do ---------------------------------------------------------------

const FIRST = 5;

function ToDo({ view, alerts, todo }: { view: View; alerts: Alert[]; todo: Todo }) {
  const [unsaved, setUnsaved] = useState(false);
  const [all, setAll] = useState(false);
  const isDone = (alert: Alert) => view.saved.done.includes(alert.id);
  const at = (level: Level) => alerts.filter((alert) => alert.level === level && !isDone(alert));
  const tick = async (alert: Alert) => setUnsaved(!(await todo.tick(alert.id, !isDone(alert))));
  const list = (items: Alert[]) => items.map((alert) => <Action key={alert.id} alert={alert} done={isDone(alert)} onTick={() => void tick(alert)} />);
  const now = at("now");
  const open = [...now, ...at("week")];
  // Everything urgent is always in sight.
  const first = Math.max(FIRST, now.length);
  const watch = at("watch");
  const done = alerts.filter(isDone);
  return (
    <section className="cc-card">
      <h2 className="cc-h">To do</h2>
      {open.length ? <ul>{list(all ? open : open.slice(0, first))}</ul> : <p className="cc-empty">Nothing to do. Enjoy it.</p>}
      {open.length > first && (
        <button className="cc-btn cc-more" onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show ${open.length - first} more`}
        </button>
      )}
      {unsaved && (
        <p className="cc-err" role="alert">
          That tick was not saved. Try again.
        </p>
      )}
      {watch.length > 0 && (
        <details>
          <summary>Good to know ({watch.length})</summary>
          <ul>{list(watch)}</ul>
        </details>
      )}
      {done.length > 0 && (
        <details>
          <summary>Ticked off ({done.length})</summary>
          <ul className="cc-done">{list(done)}</ul>
          <p className="cc-mut cc-sm">A ticked problem returns next Monday if it is still there.</p>
        </details>
      )}
    </section>
  );
}

function Action({ alert, done, onTick }: { alert: Alert; done: boolean; onTick: () => void }) {
  const urgent = alert.level === "now" && !done;
  return (
    <li className="cc-act">
      {alert.icon === "note" ? (
        <span className="cc-ic note">
          <Bell size={19} aria-hidden="true" />
        </span>
      ) : (
        <Logo file={alert.icon} />
      )}
      <div>
        <h3>
          {urgent && <span className="cc-badge">Now</span>} {alert.title}
        </h3>
        <p className="cc-sm">{alert.detail}</p>
      </div>
      <div className="cc-do">
        {alert.link && (
          <a className={`cc-btn ${urgent ? "main" : ""}`} href={alert.link} target="_blank" rel="noreferrer">
            {alert.button}
          </a>
        )}
        <button className="cc-tick" aria-label={`${done ? "Bring back" : "Tick off"}: ${alert.title}`} title={done ? "Bring back" : "Tick off"} onClick={onTick}>
          <Check aria-hidden="true" />
        </button>
      </div>
    </li>
  );
}

// ---- On its way ----------------------------------------------------------

function More({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button className="cc-mut cc-sm cc-out" onClick={onClick}>
      {children}
    </button>
  );
}

function OnItsWay({ view }: { view: View }) {
  const items = sortSubmissions(view.saved.submissions.filter(view.concerns));
  const open = items.filter((item) => item.state !== "live");
  // With nothing on its way, the last good news is still worth a line.
  const shown = open.length ? open : items.slice(0, 1);
  return (
    <section className="cc-card">
      <div className="cc-row split">
        <h2 className="cc-h">Store submissions</h2>
        <More onClick={() => view.open("releases", "submissions")}>See all or add one</More>
      </div>
      {shown.length ? (
        <ul className="cc-subs">
          {shown.map((item) => (
            <SubmissionRow key={item.id} item={item} view={view} />
          ))}
        </ul>
      ) : (
        <p className="cc-empty">Nothing is waiting at a store.</p>
      )}
    </section>
  );
}

function Deployments({ view }: { view: View }) {
  const deploys = newestDeploys(view.saved.sources.vercel?.data).filter(view.concerns);
  return (
    <section className="cc-card">
      <div className="cc-row split">
        <h2 className="cc-h">Deployments</h2>
        <More onClick={() => view.open("releases", "deployments")}>See the history</More>
      </div>
      {deploys.length ? (
        <ul className="cc-list">
          {deploys.map((deploy) => (
            <DeployRow key={deploy.product} deploy={deploy} live view={view} name={<Logo file={logoOf(deploy.product)} />} />
          ))}
        </ul>
      ) : (
        <Empty view={view} source="vercel" />
      )}
    </section>
  );
}

// ---- Products ------------------------------------------------------------

const COLUMNS: { name: string; measure: Measure; days: number }[] = [
  { name: "Visitors, 7 days", measure: "visitors", days: 7 },
  { name: "New people, 28 days", measure: "joined", days: 28 },
  { name: "Real use, 28 days", measure: "uses", days: 28 },
  { name: "Clicks from Google, 28 days", measure: "clicks", days: 28 },
];

/** One row for each product, so they can be compared at once. */
function Products({ view }: { view: View }) {
  const { saved, today } = view;
  const { sources } = saved;
  const people = sources.people?.data?.products;
  const last = (measure: Measure) => (MEASURES[measure].source === "search" ? lastSearchDay(sources) : people ? addDays(today, -1) : null);
  const columns = COLUMNS.filter(({ measure }) => last(measure));
  const bill = sources.bill?.data;
  const since = countedSince(sources, view.products);
  const currency = sources.money?.data?.currency;
  const monthly = monthlyIncome(sources, view.products);
  return (
    <section className="cc-card cc-sec">
      <div className="cc-row split">
        <h2 className="cc-h">Your products</h2>
        <More onClick={() => view.open("people")}>See the charts</More>
      </div>
      {people ? (
        <table className="cc-table cc-prods">
          <thead>
            <tr>
              <th>Product</th>
              {columns.map((column) => (
                <th key={column.name}>{column.name}</th>
              ))}
              <th>Paying customers</th>
            </tr>
          </thead>
          <tbody>
            {view.products.map((product) => (
              <tr key={product}>
                <td>
                  <button className="cc-name" onClick={() => view.choose(product)} title={`Show only ${product}`}>
                    <Logo file={logoOf(product)} />
                    {product}
                  </button>
                </td>
                {columns.map(({ name, measure, days }) => {
                  const value = compare(sources, measure, [product], last(measure), days);
                  return (
                    <td key={name} data-name={measure === "uses" ? `${SITES[product].uses}, 28 days` : name}>
                      <strong>{show(measure, value.now)}</strong>
                      <Delta measure={measure} value={value} />
                    </td>
                  );
                })}
                <td data-name="Paying customers">
                  <strong>{whole(people.find((item) => item.product === product)?.paid)}</strong>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty view={view} source="people" />
      )}
      <p className="cc-mut cc-sm cc-foot">
        {sources.money?.data && (
          <span>
            Earned this month <b>{money(salesBetween(sources, view.products, `${today.slice(0, 7)}-01`, today), currency)}</b>
            {monthly ? `, plus ${money(monthly, currency)} a month in subscriptions` : ""}
          </span>
        )}
        {bill && (
          <span>
            Vercel costs this month <b>{money(bill.plan + bill.usage)}</b>
            {view.scope !== "All" && " for all products"}
          </span>
        )}
        {since && since >= addDays(today, -7) && <span>Visitors are counted since {shortDay(since)}, so a full week is not there yet</span>}
      </p>
    </section>
  );
}

function GoingWell({ wins }: { wins: Win[] }) {
  return (
    <section className="cc-card cc-good cc-sec">
      <h2 className="cc-h">Going well</h2>
      <ul className="cc-wins">
        {wins.slice(0, 6).map((win) => (
          <li className="cc-win" key={win.product + win.title}>
            <Logo file={logoOf(win.product)} />
            <div>
              <strong>{win.title}</strong>
              <span className="cc-mut cc-sm">
                {win.product}. {win.detail}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- Reminders -----------------------------------------------------------

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function ComingUp({ view, todo }: { view: View; todo: Todo }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const notes = upcoming(view.saved.notes, view.today).filter(view.concerns);

  const save = async (form: FormData) => {
    setState("busy");
    const saved = await todo.addNote({ title: String(form.get("title")).trim(), product: form.get("product") as Scope, date: String(form.get("date")) || null });
    setState(saved ? "idle" : "failed");
    if (saved) setOpen(false);
  };
  return (
    <section className="cc-card">
      <div className="cc-row split">
        <h2 className="cc-h">Coming up</h2>
        <button className="cc-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
          <Plus aria-hidden="true" />
          Reminder
        </button>
      </div>
      {open && (
        <form
          className="cc-form"
          onSubmit={(event) => {
            event.preventDefault();
            void save(new FormData(event.currentTarget));
          }}
        >
          <label className="wide">
            What
            <input name="title" required maxLength={200} autoFocus />
          </label>
          <label>
            Product
            <select name="product" defaultValue={view.scope}>
              {["All", ...PRODUCTS].map((product) => (
                <option key={product}>{product}</option>
              ))}
            </select>
          </label>
          <label>
            Day, if any
            <input name="date" type="date" min={view.today} />
          </label>
          <button className="cc-btn main wide" disabled={state === "busy"}>
            {state === "busy" ? "Saving…" : "Save reminder"}
          </button>
          {state === "failed" && (
            <p className="cc-err wide" role="alert">
              The reminder was not saved. Try again.
            </p>
          )}
        </form>
      )}
      {notes.length ? (
        <ul style={{ marginTop: 8 }}>
          {notes.map((note) => (
            <li className="cc-date" key={note.id}>
              <div className="cc-cal">
                <i>{MONTHS[Number(note.date!.slice(5, 7)) - 1]}</i>
                <b>{Number(note.date!.slice(8))}</b>
              </div>
              <div>
                <strong>{note.title}</strong>
                <span className="cc-mut cc-sm">{note.product === "All" ? "Every product" : note.product}</span>
              </div>
              <button className="cc-x" aria-label={`Remove: ${note.title}`} title="Remove" onClick={() => void todo.removeNote(note)}>
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="cc-mut" style={{ marginTop: 10 }}>
          No dates yet. Add launches, renewals or anything you must not miss.
        </p>
      )}
    </section>
  );
}
