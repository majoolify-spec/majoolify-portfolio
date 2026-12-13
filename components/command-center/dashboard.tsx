"use client";

import { Activity, LayoutGrid, RefreshCw, Rocket, Search, Sun, Users, type LucideIcon } from "lucide-react";
import { signOut } from "next-auth/react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { addNoteAction, addSubmissionAction, moveSubmissionAction, removeNoteAction, removeSubmissionAction, tickAction } from "../../app/command-center/actions";
import { findAlerts, findWins } from "../../lib/command-center/insights";
import { COMMAND_CENTER_PATH } from "../../lib/command-center/owner";
import { isBuilding } from "../../lib/command-center/submissions";
import { PRODUCTS, type Note, type Product, type Saved, type Scope, type SourceId, type Submission } from "../../lib/command-center/types";
import { Pages } from "./pages";
import { ago, Logo, logoOf, productsOf, type View } from "./parts";
import { People } from "./people";
import { Releases } from "./releases";
import { SearchTab } from "./search";
import type { SubmissionChanges } from "./submissions";
import { Systems } from "./systems";
import { TABS, type TabId } from "./tabs";
import { Today, type Todo } from "./today";

type Data = { saved: Saved; now: number; today: string };
const MINUTE = 60_000;
const ICONS: Record<TabId, LucideIcon> = { today: Sun, releases: Rocket, people: Users, search: Search, systems: Activity, pages: LayoutGrid };

export function Dashboard(props: { initial: Data; problem: string | null; sample: boolean; missing: Record<SourceId, string[]>; tab: TabId; product: Scope }) {
  const [data, setData] = useState(props.initial);
  const [problem, setProblem] = useState(props.problem);
  const [busy, setBusy] = useState(true);
  const [tab, setTab] = useState(props.tab);
  const [scope, setScope] = useState<Scope>(props.product);
  const { saved, now, today } = data;

  const read = useCallback(async (all = false) => {
    try {
      const response = await fetch(`/api/command-center/refresh${all ? "?all=1" : ""}`, { method: "POST" });
      if (response.status === 401) {
        window.location.reload();
        return;
      }
      const answer = (await response.json()) as Data & { error?: string };
      if (answer.error) setProblem(answer.error);
      else {
        setData(answer);
        setProblem(null);
      }
    } catch {
      setProblem("The page could not reach your site. Check your connection");
    } finally {
      setBusy(false);
    }
  }, []);

  // Show what was saved at once, then read what is out of date, and keep doing so while the page is in view.
  // A running build is followed every minute.
  const building = isBuilding(saved.sources.vercel?.data);
  const lastRead = useRef(0);
  useEffect(() => {
    const look = () => {
      if (document.visibilityState !== "visible") return;
      setData((before) => ({ ...before, now: Date.now() }));
      if (Date.now() - lastRead.current < (building ? 1 : 5) * MINUTE - 1000) return;
      lastRead.current = Date.now();
      void read();
    };
    const start = setTimeout(look, 0);
    const timer = setInterval(look, MINUTE);
    document.addEventListener("visibilitychange", look);
    return () => {
      clearTimeout(start);
      clearInterval(timer);
      document.removeEventListener("visibilitychange", look);
    };
  }, [read, building]);

  const go = (next: { tab?: TabId; scope?: Scope }, anchor?: string) => {
    const query = new URLSearchParams({ tab: next.tab ?? tab, product: next.scope ?? scope });
    window.history.replaceState(null, "", `${COMMAND_CENTER_PATH}?${query}`);
    if (next.tab) setTab(next.tab);
    if (next.scope) setScope(next.scope);
    if (anchor) setTimeout(() => document.getElementById(anchor)?.scrollIntoView({ block: "start" }), 0);
    else if (next.tab && next.tab !== tab) window.scrollTo({ top: 0 });
  };

  /** Shows a change at once and takes it back if it could not be saved. */
  const change = async (apply: (saved: Saved) => Saved, undo: (saved: Saved) => Saved, save: () => Promise<unknown>) => {
    setData((before) => ({ ...before, saved: apply(before.saved) }));
    try {
      await save();
      return true;
    } catch {
      setData((before) => ({ ...before, saved: undo(before.saved) }));
      return false;
    }
  };
  const without = (id: string) => (before: Saved): Saved => ({ ...before, done: before.done.filter((other) => other !== id) });
  const withDone = (id: string) => (before: Saved): Saved => ({ ...before, done: [...new Set([...before.done, id])] });
  const todo: Todo = {
    tick: (id, done) => change(done ? withDone(id) : without(id), done ? without(id) : withDone(id), () => tickAction(id, done)),
    addNote: async (input: Omit<Note, "id">) => {
      try {
        const note = await addNoteAction(input);
        setData((before) => ({ ...before, saved: { ...before.saved, notes: [...before.saved.notes, note] } }));
        return true;
      } catch {
        return false;
      }
    },
    removeNote: (note) =>
      change(
        (before) => ({ ...before, notes: before.notes.filter((other) => other.id !== note.id) }),
        (before) => ({ ...before, notes: [...before.notes, note] }),
        () => removeNoteAction(note.id),
      ),
  };

  const submit = async (save: () => Promise<Submission[]>) => {
    try {
      const submissions = await save();
      setData((before) => ({ ...before, saved: { ...before.saved, submissions } }));
      return true;
    } catch {
      return false;
    }
  };
  const changes: SubmissionChanges = {
    add: (input) => submit(() => addSubmissionAction(input)),
    move: (id, state) => submit(() => moveSubmissionAction(id, state)),
    remove: (id) => submit(() => removeSubmissionAction(id)),
  };

  const concerns = (item: { product: Scope }) => scope === "All" || item.product === "All" || item.product === scope;
  const alerts = findAlerts(saved, today, now).filter(concerns);
  const open = alerts.filter((alert) => !saved.done.includes(alert.id));
  const count = { now: open.filter((alert) => alert.level === "now").length, week: open.filter((alert) => alert.level === "week").length };
  const newest = Object.values(saved.sources).map((record) => record?.okAt ?? "").sort().at(-1);
  const view: View = { saved, now, today, scope, products: productsOf(scope), missing: props.missing, concerns, open: (next, anchor) => go({ tab: next }, anchor), choose: (next) => go({ scope: next }), openConnections: () => go({ tab: "systems" }, "connections") };

  const moveTab = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    const next = TABS[(TABS.findIndex((item) => item.id === tab) + step + TABS.length) % TABS.length];
    go({ tab: next.id });
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <main className="cc">
      <header className="cc-top">
        <h1 className="cc-brand">
          <Logo file="majoolify.svg" size="s" />
          Command center
        </h1>
        <div className="cc-live">
          <span className="cc-mut cc-sm" role="status">
            {busy ? "Reading your sources…" : newest ? `Updated ${ago(newest, now)}` : "Nothing read yet"}
          </span>
          <button
            className="cc-btn"
            aria-label="Refresh"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              void read(true);
            }}
          >
            <RefreshCw className={busy ? "cc-spin" : undefined} aria-hidden="true" />
            <span>Refresh</span>
          </button>
          {!props.sample && (
            <button className="cc-btn" onClick={() => void signOut({ callbackUrl: COMMAND_CENTER_PATH })}>
              Sign out
            </button>
          )}
        </div>
      </header>

      {problem && (
        <p className="cc-note" role="alert">
          {problem}. You may be looking at older numbers.
        </p>
      )}
      {props.sample && <p className="cc-note">These are made-up numbers for testing on this computer.</p>}

      <nav className="cc-bar" aria-label="Command center">
        <div className="cc-seg cc-tabs" role="tablist" aria-label="Pages" onKeyDown={moveTab}>
          {TABS.map((item) => {
            const { id, name } = item;
            const Icon = ICONS[id];
            return (
              <button key={id} id={`tab-${id}`} className="cc-tab" role="tab" aria-label={name} aria-selected={id === tab} aria-controls="panel" tabIndex={id === tab ? 0 : -1} onClick={() => go({ tab: id })}>
                <Icon strokeWidth={1.9} aria-hidden="true" />
                <span>{name}</span>
                <span>{"short" in item ? item.short : name}</span>
                {id === "today" && count.now > 0 && <b className="cc-badge">{count.now}</b>}
              </button>
            );
          })}
        </div>
        <div className="cc-seg cc-scope" role="group" aria-label="Product">
          {(["All", ...PRODUCTS] as Scope[]).map((item) => (
            <button key={item} className="cc-chip" aria-pressed={item === scope} onClick={() => go({ scope: item })}>
              {item !== "All" && <Logo file={logoOf(item as Product)} size="s" />}
              {item}
            </button>
          ))}
        </div>
      </nav>

      <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`}>
        {tab === "today" && <Today view={view} alerts={alerts} wins={findWins(saved, today).filter(concerns)} todo={todo} count={count} />}
        {tab === "people" && <People view={view} />}
        {tab === "search" && <SearchTab view={view} />}
        {tab === "releases" && <Releases view={view} changes={changes} />}
        {tab === "systems" && <Systems view={view} />}
        {tab === "pages" && <Pages view={view} />}
      </div>
    </main>
  );
}
