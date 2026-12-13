"use client";

import { SOURCE_IDS, SOURCES, USAGE_BUDGET } from "../../lib/command-center/config";
import { addDays } from "../../lib/command-center/days";
import { SOURCE_ICONS } from "../../lib/command-center/insights";
import type { SourceId } from "../../lib/command-center/types";
import { ago, Empty, Logo, logoOf, money, whole, type View } from "./parts";

const RUN: Record<string, { text: string; tone: string }> = {
  success: { text: "Passed", tone: "ok" },
  failure: { text: "Failed", tone: "bad" },
  timed_out: { text: "Ran out of time", tone: "bad" },
  startup_failure: { text: "Did not start", tone: "bad" },
};

export function Systems({ view }: { view: View }) {
  const { sources } = view.saved;
  const sites = sources.websites?.data?.sites.filter(view.concerns);
  const failures = sources.vercel?.data?.failures;
  return (
    <>
      {sites ? (
        <section className="cc-card">
          <h2 className="cc-h">Websites</h2>
          <ul className="cc-list">
            {sites.map((site) => {
              const broken = failures?.filter((row) => row.product === site.product).reduce((sum, row) => sum + row.count, 0);
              return (
                <li key={site.name}>
                  <Logo file={logoOf(site.product)} />
                  <div>
                    <strong>{site.name}</strong>
                    <span className="cc-mut cc-sm">
                      {site.ok ? `Answered in ${(site.ms / 1000).toFixed(1)} s` : site.status ? `Answered with error ${site.status}` : "Did not answer"}
                      {broken !== undefined && `, ${broken ? `${whole(broken)} broken ${broken === 1 ? "request" : "requests"}` : "no broken requests"} in 7 days`}
                    </span>
                  </div>
                  <span className={`cc-pill ${site.ok ? "ok" : "bad"}`}>{site.ok ? "Open" : "Down"}</span>
                </li>
              );
            })}
          </ul>
        </section>
      ) : (
        <Empty view={view} source="websites" />
      )}

      <div className="cc-two cc-sec">
        <Automations view={view} />
        <div className="cc-stack">
          <Email view={view} />
          <Bill view={view} />
        </div>
      </div>

      <Connections view={view} />
    </>
  );
}

function Automations({ view }: { view: View }) {
  const runs = view.saved.sources.github?.data?.runs.filter(view.concerns);
  return (
    <section className="cc-card">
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
                <a className={`cc-pill ${state.tone}`} href={run.url} target="_blank" rel="noreferrer" aria-label={`${run.name}: ${state.text}. Open it on GitHub`}>
                  {state.text}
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
              {bill.services.slice(0, 5).map((service) => (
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

/** Where every number comes from, when it was last read, and which keys are still missing. Problems first. */
function Connections({ view }: { view: View }) {
  const isFine = (id: SourceId) => !view.missing[id].length && Boolean(view.saved.sources[id]?.okAt) && !view.saved.sources[id]?.error;
  const list = (ids: SourceId[]) => (
    <ul className="cc-list">
      {ids.map((id) => (
        <Connection key={id} id={id} view={view} />
      ))}
    </ul>
  );
  const fine = SOURCE_IDS.filter(isFine);
  const other = SOURCE_IDS.filter((id) => !isFine(id));
  return (
    <section className="cc-card cc-sec" id="connections">
      <h2 className="cc-h">Where the numbers come from</h2>
      {other.length ? list(other) : <p className="cc-mut">All {fine.length} sources answer.</p>}
      {fine.length > 0 && (
        <details>
          <summary>Working ({fine.length})</summary>
          {list(fine)}
        </details>
      )}
    </section>
  );
}

function Connection({ id, view }: { id: SourceId; view: View }) {
  const record = view.saved.sources[id];
  const missing = view.missing[id];
  const state = missing.length ? { text: "Not set up", tone: "" } : record?.error ? { text: "No answer", tone: "bad" } : record?.okAt ? { text: "Works", tone: "ok" } : { text: "Not read yet", tone: "" };
  return (
    <li>
      <Logo file={SOURCE_ICONS[id]} />
      <div>
        <strong>{SOURCES[id].name}</strong>
        <span className="cc-mut cc-sm">
          {missing.length ? (
            <>
              Add <code>{missing.join(", ")}</code> in the Vercel project settings
            </>
          ) : (
            [record?.okAt ? `Read ${ago(record.okAt, view.now)}` : "Nothing read yet", record?.error].filter(Boolean).join(". ")
          )}
        </span>
      </div>
      <span className={`cc-pill ${state.tone}`}>{state.text}</span>
    </li>
  );
}
