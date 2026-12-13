"use client";

import { SOURCE_IDS, SOURCES, USAGE_BUDGET } from "../../lib/command-center/config";
import { addDays } from "../../lib/command-center/days";
import { SOURCE_ICONS } from "../../lib/command-center/insights";
import type { Scope } from "../../lib/command-center/types";
import { ago, Empty, Logo, logoOf, money, whole, type View } from "./parts";

const DEPLOY: Record<string, { text: string; tone: string }> = {
  READY: { text: "Live", tone: "ok" },
  ERROR: { text: "Failed", tone: "bad" },
  BLOCKED: { text: "Blocked", tone: "bad" },
};
const RUN: Record<string, { text: string; tone: string }> = {
  success: { text: "Passed", tone: "ok" },
  failure: { text: "Failed", tone: "bad" },
  timed_out: { text: "Ran out of time", tone: "bad" },
  startup_failure: { text: "Did not start", tone: "bad" },
};

export function Systems({ view }: { view: View }) {
  const { sources } = view.saved;
  const mine = (item: { product: Scope }) => view.scope === "All" || item.product === "All" || item.product === view.scope;
  const sites = sources.websites?.data?.sites.filter(mine);
  const vercel = sources.vercel?.data;
  const runs = sources.github?.data?.runs.filter(mine);
  return (
    <>
      <div className="cc-three">
        {sites?.map((site) => {
          const deploy = vercel?.deploys.find((item) => item.product === site.product);
          const failures = vercel?.failures?.filter((row) => row.product === site.product).reduce((sum, row) => sum + row.count, 0);
          const state = deploy && (DEPLOY[deploy.state] ?? { text: "Building", tone: "warn" });
          return (
            <section className="cc-card" key={site.name}>
              <h2 className="cc-h">
                <Logo file={logoOf(site.product)} />
                {site.name}
              </h2>
              <p className="cc-row" style={{ marginTop: 14 }}>
                <span className={`cc-pill ${site.ok ? "ok" : "bad"}`}>{site.ok ? "Open" : "Down"}</span>
                {site.ok && <span className="cc-mut cc-sm">answered in {(site.ms / 1000).toFixed(1)} s</span>}
              </p>
              <ul className="cc-list">
                {deploy && state && (
                  <li>
                    <div>
                      <strong>Last deploy</strong>
                      <span className="cc-mut cc-sm">{ago(deploy.createdAt, view.now)}</span>
                    </div>
                    <span className={`cc-pill ${state.tone}`}>{state.text}</span>
                  </li>
                )}
                {failures !== undefined && (
                  <li>
                    <div>
                      <strong>Broken requests</strong>
                      <span className="cc-mut cc-sm">in 7 days</span>
                    </div>
                    <span className={`cc-pill ${failures ? "warn" : "ok"}`}>{whole(failures)}</span>
                  </li>
                )}
              </ul>
            </section>
          );
        })}
      </div>
      {!sites && <Empty view={view} source="websites" />}

      <div className="cc-two cc-sec">
        <Bill view={view} />
        <Email view={view} />
      </div>

      <section className="cc-card cc-sec">
        <h2 className="cc-h">
          <Logo file="github.svg" size="s" />
          Automations
        </h2>
        {runs?.length ? (
          <ul className="cc-list">
            {runs.map((run) => {
              const state = RUN[run.conclusion] ?? { text: "Skipped", tone: "" };
              return (
                <li key={run.product + run.name}>
                  <Logo file={logoOf(run.product)} size="s" />
                  <div>
                    <strong>{run.name}</strong>
                    <span className="cc-mut cc-sm">{ago(run.createdAt, view.now)}</span>
                  </div>
                  <span className={`cc-pill ${state.tone}`}>{state.text}</span>
                  <a className="cc-btn" href={run.url} target="_blank" rel="noreferrer">
                    Open
                  </a>
                </li>
              );
            })}
          </ul>
        ) : (
          <Empty view={view} source="github">
            No automation has finished in the last 7 days.
          </Empty>
        )}
      </section>

      <Connections view={view} />
    </>
  );
}

function Bill({ view }: { view: View }) {
  const bill = view.saved.sources.bill?.data;
  return (
    <section className="cc-card">
      <h2 className="cc-h">
        <Logo file="vercel.svg" size="s" />
        Vercel bill this month
      </h2>
      {bill ? (
        <>
          <p className="cc-big" style={{ marginTop: 16 }}>
            {money(bill.plan + bill.usage)}
          </p>
          <p className="cc-mut cc-sm" style={{ marginTop: 8 }}>
            {money(bill.plan)} plan and {money(bill.usage)} usage, for all products. Your included credit may still be taken off.
          </p>
          <div className="cc-meter" style={{ "--b": bill.usage >= USAGE_BUDGET ? "var(--bad)" : "var(--vk)" } as React.CSSProperties}>
            <i style={{ width: `${Math.min(100, (bill.usage / USAGE_BUDGET) * 100)}%` }} />
          </div>
          <p className="cc-mut cc-sm" style={{ marginTop: 6 }}>
            Usage against your {money(USAGE_BUDGET)} limit
          </p>
          <table className="cc-table small">
            <thead>
              <tr>
                <th>What costs most</th>
                <th>Cost</th>
              </tr>
            </thead>
            <tbody>
              {bill.services.map((service) => (
                <tr key={service.name}>
                  <td>{service.name}</td>
                  <td>${service.cost.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <Empty view={view} source="bill" />
      )}
    </section>
  );
}

function Email({ view }: { view: View }) {
  const days = view.saved.sources.email?.data?.days;
  const sum = (span: number, key: "sent" | "delivered" | "bounced" | "opened") => (days ?? []).filter((day) => day.date > addDays(view.today, -span)).reduce((total, day) => total + day[key], 0);
  return (
    <section className="cc-card">
      <h2 className="cc-h">
        <Logo file="brevo.svg" size="s" />
        Emails your products sent
      </h2>
      {days ? (
        <table className="cc-table">
          <thead>
            <tr>
              <th>Emails</th>
              <th>7 days</th>
              <th>30 days</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Sent", "sent"],
                ["Arrived", "delivered"],
                ["Did not arrive", "bounced"],
                ["Opened", "opened"],
              ] as const
            ).map(([name, key]) => (
              <tr key={key}>
                <td>{name}</td>
                <td>{whole(sum(7, key))}</td>
                <td>{whole(sum(30, key))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Empty view={view} source="email" />
      )}
    </section>
  );
}

/** Where every number comes from, when it was last read, and which keys are still missing. */
function Connections({ view }: { view: View }) {
  return (
    <section className="cc-card cc-sec" id="connections">
      <h2 className="cc-h">Where the numbers come from</h2>
      <p className="cc-mut">This page only reads. The keys live in your Vercel project settings and are never sent to the browser.</p>
      <ul className="cc-list">
        {SOURCE_IDS.map((id) => {
          const record = view.saved.sources[id];
          const missing = view.missing[id];
          const state = missing.length ? { text: "Needs a key", tone: "" } : record?.error ? { text: "No answer", tone: "bad" } : record?.okAt ? { text: "Live", tone: "ok" } : { text: "Not read yet", tone: "" };
          return (
            <li key={id}>
              <Logo file={SOURCE_ICONS[id]} />
              <div>
                <strong>{SOURCES[id].name}</strong>
                <span className="cc-mut cc-sm">
                  {missing.length ? (
                    <>
                      Missing: <code>{missing.join(", ")}</code>
                    </>
                  ) : (
                    <>
                      {record?.okAt ? `Read ${ago(record.okAt, view.now)}` : "Nothing read yet"}
                      {record?.error && `. ${record.error}`}
                    </>
                  )}
                </span>
              </div>
              <span className={`cc-pill ${state.tone}`}>{state.text}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
