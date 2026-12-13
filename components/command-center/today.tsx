"use client";

import { Bell, Check, Minus, Plus, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { SITES, USAGE_BUDGET } from "../../lib/command-center/config";
import { addDays } from "../../lib/command-center/days";
import { compare, lastSearchDay, MEASURES, monthlyIncome, salesBetween, series, upcoming, type Alert, type Level, type Measure, type Win } from "../../lib/command-center/insights";
import { PRODUCTS, type Note, type Product, type Scope, type SourceId } from "../../lib/command-center/types";
import { Spark } from "./charts";
import { Delta, Empty, Logo, logoOf, money, OpenSite, show, whole, type View } from "./parts";
import { Hero } from "./trend-card";

export type Todo = {
  tick: (id: string, done: boolean) => Promise<boolean>;
  addNote: (note: Omit<Note, "id">) => Promise<boolean>;
  removeNote: (note: Note) => Promise<boolean>;
};

export function Today({ view, alerts, wins, todo }: { view: View; alerts: Alert[]; wins: Win[]; todo: Todo }) {
  const [unsaved, setUnsaved] = useState(false);
  const isDone = (alert: Alert) => view.saved.done.includes(alert.id);
  const at = (level: Level) => alerts.filter((alert) => alert.level === level && !isDone(alert));
  const tick = async (alert: Alert) => setUnsaved(!(await todo.tick(alert.id, !isDone(alert))));
  const list = (items: Alert[], main = false) => items.map((alert) => <Action key={alert.id} alert={alert} main={main} done={isDone(alert)} onTick={() => void tick(alert)} />);
  const now = at("now");
  const week = at("week");
  const watch = at("watch");
  const done = alerts.filter(isDone);
  const blind = Object.values(view.missing).some((keys) => keys.length);

  return (
    <>
      <Hero view={view} />
      <KeyNumbers view={view} />
      <Health view={view} />

      <div className="cc-cols cc-sec">
        <div className="cc-stack">
          <section className="cc-card">
            <h2 className="cc-h">
              Needs you now {now.length > 0 && <span className="cc-badge">{now.length}</span>}
            </h2>
            {now.length ? <ul>{list(now, true)}</ul> : <p className="cc-empty">{blind ? "Nothing found so far. Sources that are not connected yet cannot warn you." : "Nothing urgent. Enjoy it, or pick something from later this week."}</p>}
            {unsaved && (
              <p className="cc-err" role="alert">
                That tick was not saved. Try again.
              </p>
            )}
          </section>
          {week.length + watch.length + done.length > 0 && (
            <section className="cc-card">
              <h2 className="cc-h">Later this week</h2>
              {week.length ? <ul>{list(week)}</ul> : <p className="cc-empty">Nothing is waiting.</p>}
              {watch.length > 0 && (
                <details>
                  <summary>Keep an eye on ({watch.length})</summary>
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
          )}
        </div>
        <aside className="cc-stack">
          <ComingUp view={view} todo={todo} />
          {wins.length > 0 && (
            <section className="cc-card cc-good">
              <h2 className="cc-h">Going well</h2>
              <ul>
                {wins.slice(0, 5).map((win) => (
                  <li className="cc-win" key={win.product + win.title}>
                    <Logo file={logoOf(win.product)} size="s" />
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
          )}
        </aside>
      </div>

      <div className="cc-three cc-sec">
        {view.products.map((product) => (
          <ProductCard key={product} view={view} product={product} />
        ))}
      </div>
    </>
  );
}

function Action({ alert, main, done, onTick }: { alert: Alert; main: boolean; done: boolean; onTick: () => void }) {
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
        <h3>{alert.title}</h3>
        <p>{alert.detail}</p>
        {alert.product !== "All" && (
          <div className="cc-meta cc-sm cc-mut">
            <Logo file={logoOf(alert.product)} size="s" />
            {alert.product}
          </div>
        )}
      </div>
      <div className="cc-do">
        {alert.link && (
          <a className={`cc-btn ${main ? "main" : ""}`} href={alert.link} target="_blank" rel="noreferrer">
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

// ---- Key numbers ---------------------------------------------------------

function KeyNumbers({ view }: { view: View }) {
  const { saved, products, today, scope } = view;
  const { sources } = saved;
  const yesterday = addDays(today, -1);
  const month = `${today.slice(0, 7)}-01`;
  const people = sources.people?.data?.products.filter((item) => products.includes(item.product));
  const add = (key: "active30" | "paid") => people?.reduce((sum, item) => sum + item[key], 0) ?? null;
  const income = monthlyIncome(sources, products);
  const bill = sources.bill?.data;

  const moving = (name: string, measure: Measure, days: number) => {
    const value = compare(sources, measure, products, sources.people?.data ? yesterday : null, days);
    return <Key key={name} name={name} source="people" view={view} value={value.now === null ? null : whole(value.now)} note={<Delta measure={measure} value={value} />} />;
  };
  return (
    <ul className="cc-card cc-keys cc-sec" aria-label="Key numbers">
      {moving("Visitors, 7 days", "visitors", 7)}
      {moving("New people, 28 days", "joined", 28)}
      <Key name="Active in 30 days" source="people" view={view} value={people ? whole(add("active30")) : null} note="people who used it" />
      <Key name="Paying customers" source="people" view={view} value={people ? whole(add("paid")) : null} note="ever, yours left out" />
      <Key name="Earned this month" source="money" view={view} value={sources.money?.data ? money(salesBetween(sources, products, month, today), sources.money.data.currency) : null} note={income ? `${money(income)} a month in subscriptions` : "after tax and fees"} />
      <Key name="Vercel this month" source="bill" view={view} value={bill ? money(bill.plan + bill.usage) : null} note={scope === "All" ? "plan and usage" : "all products together"} />
    </ul>
  );
}

function Key({ name, value, note, view, source }: { name: string; value: string | null; note: ReactNode; view: View; source: SourceId }) {
  const waiting = view.missing[source].length > 0;
  return (
    <li>
      <span className="cc-mut cc-sm">{name}</span>
      <strong className={value === null ? "cc-mut" : undefined}>{value ?? "–"}</strong>
      <span className="cc-mut cc-sm">{value !== null ? note : waiting ? "Not connected yet" : source === "people" && view.saved.sources.people?.data ? "Not counted yet" : "No answer yet"}</span>
    </li>
  );
}

// ---- Health --------------------------------------------------------------

type State = "ok" | "warn" | "bad" | "off";
type Check = { name: string; source: SourceId; state: State; text: string };

function checksOf(view: View): Check[] {
  const { sources } = view.saved;
  const mine = (item: { product: Scope }) => view.scope === "All" || item.product === "All" || item.product === view.scope;
  const checks: Check[] = [];
  const add = <T,>(name: string, source: SourceId, data: T | null | undefined, judge: (data: T) => [State, string]) => {
    const [state, text] = data ? judge(data) : (["off", view.missing[source].length ? "Not connected yet" : "No answer yet"] as const);
    checks.push({ name, source, state, text });
  };
  add("Websites", "websites", sources.websites?.data, ({ sites }) => {
    const down = sites.filter((site) => mine(site) && !site.ok);
    return down.length ? ["bad", `${down.map((site) => site.name).join(", ")} down`] : ["ok", "All open"];
  });
  add("Deploys", "vercel", sources.vercel?.data, ({ deploys }) => {
    const failed = deploys.filter((deploy) => mine(deploy) && ["ERROR", "BLOCKED"].includes(deploy.state));
    return failed.length ? ["bad", `${failed.map((deploy) => (deploy.product === "All" ? "Majoolify" : deploy.product)).join(", ")} failed`] : ["ok", "Last ones worked"];
  });
  add("Errors", "vercel", sources.vercel?.data?.failures, (failures) => {
    const total = failures.filter(mine).reduce((sum, row) => sum + row.count, 0);
    return [total >= 50 ? "bad" : total > 0 ? "warn" : "ok", total ? `${whole(total)} in 7 days` : "None in 7 days"];
  });
  add("Emails", "email", sources.email?.data, ({ days }) => {
    const bounced = days.filter((day) => day.date > addDays(view.today, -7)).reduce((sum, day) => sum + day.bounced, 0);
    return [bounced >= 3 ? "warn" : "ok", bounced ? `${bounced} did not arrive` : "All arrived"];
  });
  add("Automations", "github", sources.github?.data, ({ runs }) => {
    const recent = runs.filter(mine);
    if (!recent.length) return ["off", "None ran in 7 days"];
    const failed = recent.filter((run) => ["failure", "timed_out", "startup_failure"].includes(run.conclusion)).length;
    return [failed ? "warn" : "ok", failed ? `${failed} failing` : "All working"];
  });
  add("Vercel bill", "bill", sources.bill?.data, ({ usage }) => [usage >= USAGE_BUDGET ? "bad" : usage >= USAGE_BUDGET * 0.8 ? "warn" : "ok", `${money(usage)} of ${money(USAGE_BUDGET)}`]);
  return checks;
}

function Health({ view }: { view: View }) {
  const Icon = { ok: Check, warn: Bell, bad: X, off: Minus };
  return (
    <ul className="cc-health cc-sec" aria-label="Health">
      {checksOf(view).map(({ name, state, text }) => {
        const Face = Icon[state];
        return (
          <li key={name}>
            <button className={`cc-hc ${state}`} onClick={view.openConnections}>
              <span className="cc-face">
                <Face aria-hidden="true" />
              </span>
              <span>
                <strong>{name}</strong>
                <span className="cc-mut cc-sm">{text}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// ---- Reminders -----------------------------------------------------------

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function ComingUp({ view, todo }: { view: View; todo: Todo }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "failed">("idle");
  const notes = upcoming(view.saved.notes, view.today).filter((note) => view.scope === "All" || note.product === "All" || note.product === view.scope);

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

// ---- Products ------------------------------------------------------------

function ProductCard({ view, product }: { view: View; product: Product }) {
  const { sources } = view.saved;
  const last = lastSearchDay(sources);
  const yesterday = addDays(view.today, -1);
  const totals = sources.people?.data?.products.find((item) => item.product === product);
  const shown = compare(sources, "impressions", [product], last, 28);
  const stat = (name: string, measure: Measure) => {
    const value = compare(sources, measure, [product], MEASURES[measure].source === "search" ? last : totals ? yesterday : null, 28);
    return (
      <li>
        <span className="cc-mut cc-sm">{name}</span>
        <strong>
          {show(measure, value.now)} <Delta measure={measure} value={value} />
        </strong>
      </li>
    );
  };
  return (
    <article className="cc-card cc-prod" data-p={product}>
      <header>
        <Logo file={logoOf(product)} size="l" />
        <h3>{product}</h3>
        <OpenSite product={product} />
      </header>
      <div className="cc-in">
        {last ? (
          <>
            <span className="cc-mut cc-sm">Times shown on Google, 28 days</span>
            <div className="cc-row" style={{ marginTop: 6 }}>
              <span className="cc-big">{show("impressions", shown.now)}</span>
              <Delta measure="impressions" value={shown} />
            </div>
            <Spark line={series(sources, "impressions", [product], last, 56)[0] ?? { product, points: [] }} />
          </>
        ) : (
          <Empty view={view} source="search" />
        )}
      </div>
      <ul className="cc-stats">
        {stat("Clicks from Google", "clicks")}
        {stat("Visitors", "visitors")}
        {stat("New people", "joined")}
        {stat(SITES[product].uses, "uses")}
        <li>
          <span className="cc-mut cc-sm">Active in 30 days</span>
          <strong>{whole(totals?.active30)}</strong>
        </li>
        <li>
          <span className="cc-mut cc-sm">Paying customers</span>
          <strong>{whole(totals?.paid)}</strong>
        </li>
      </ul>
    </article>
  );
}
