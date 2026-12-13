"use client";

import { EXTENSIONS, PLACES, PORTFOLIO_URL, SITES } from "../../lib/command-center/config";
import { addDays, daysUpTo } from "../../lib/command-center/days";
import type { Series } from "../../lib/command-center/insights";
import { deploysOf, sortSubmissions } from "../../lib/command-center/submissions";
import type { Product, Scope } from "../../lib/command-center/types";
import { TrendChart } from "./charts";
import { DeployRow, siteName } from "./deploys";
import { Empty, Legend, Logo, logoOf, shortDay, whole, type View } from "./parts";
import { AddSubmission, SubmissionRow, type SubmissionChanges } from "./submissions";

export function Releases({ view, changes }: { view: View; changes: SubmissionChanges }) {
  const { sources } = view.saved;
  const items = sortSubmissions(view.saved.submissions.filter(view.concerns));
  const open = items.filter((item) => item.state !== "live");
  const live = items.filter((item) => item.state === "live");
  const sites = ([...view.products, "All"] as Scope[]).map((product) => ({ product, deploys: deploysOf(sources.vercel?.data, product) })).filter((site) => site.deploys.length);
  const extensions = EXTENSIONS.map((item) => item.product).filter((product) => view.products.includes(product));
  const automatic = !view.missing.playReviews.length && !view.missing.chromeReviews.length;
  return (
    <>
      <section className="cc-card" id="submissions">
        <div className="cc-row split">
          <h2 className="cc-h">Submissions</h2>
          <AddSubmission view={view} changes={changes} />
        </div>
        <p className="cc-mut cc-sm">
          {automatic ? "Each line moves on by itself when the store answers." : "Chrome, Edge and Firefox lines turn live by themselves once the store shows the new version. Press Change for the rest."}
        </p>
        {open.length ? (
          <ul className="cc-subs">
            {open.map((item) => (
              <SubmissionRow key={item.id} item={item} view={view} changes={changes} />
            ))}
          </ul>
        ) : (
          <p className="cc-empty">Nothing is waiting at a store. Press Submission after you send a new version.</p>
        )}
        {live.length > 0 && (
          <details>
            <summary>Went live lately ({live.length})</summary>
            <ul className="cc-subs">
              {live.map((item) => (
                <SubmissionRow key={item.id} item={item} view={view} changes={changes} />
              ))}
            </ul>
          </details>
        )}
      </section>

      <h2 className="cc-g" id="deployments">
        Deployments
      </h2>
      {sites.length ? (
        <div className="cc-two">
          {sites.map(({ product, deploys }) => {
            const current = deploys.find((deploy) => deploy.state === "READY");
            return (
              <section className="cc-card" key={product}>
                <div className="cc-row split">
                  <h3 className="cc-h">
                    <Logo file={logoOf(product)} size="s" />
                    {siteName(product)}
                  </h3>
                  <a className="cc-mut cc-sm cc-out" href={product === "All" ? PORTFOLIO_URL : SITES[product].url} target="_blank" rel="noreferrer">
                    Open site ↗
                  </a>
                </div>
                <ul className="cc-list">
                  {deploys.slice(0, 4).map((deploy) => (
                    <DeployRow key={deploy.createdAt} deploy={deploy} live={deploy === current} view={view} />
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      ) : (
        <Empty view={view} source="vercel" />
      )}

      {extensions.length > 0 && (
        <>
          <h2 className="cc-g">In the stores now</h2>
          <div className="cc-two">
            {extensions.map((product) => (
              <Extension key={product} product={product} view={view} />
            ))}
            <section className="cc-card">
              <h3 className="cc-h">Chrome users over time</h3>
              <Lines view={view} products={extensions} source="stores" values={view.saved.readings.filter((row) => row.metric === "users:Chrome")} label="Chrome users" />
            </section>
            {!view.missing.storeVisits.length && (
              <section className="cc-card">
                <h3 className="cc-h">Visits to your Chrome store pages</h3>
                <p className="cc-mut cc-sm">People a day, from Google Analytics.</p>
                <Lines view={view} products={extensions} source="storeVisits" zeros values={(sources.storeVisits?.data?.days ?? []).map((day) => ({ ...day, value: day.visitors }))} label="Store page visitors" />
              </section>
            )}
            <Launches view={view} />
          </div>
        </>
      )}
    </>
  );
}

function Extension({ product, view }: { product: Product; view: View }) {
  const rows = view.saved.sources.stores?.data?.stores.filter((row) => row.product === product);
  return (
    <section className="cc-card">
      <h3 className="cc-h">
        <Logo file={logoOf(product)} size="s" />
        {product} extension
      </h3>
      {rows?.length ? (
        <ul className="cc-list">
          {rows.map((row) => (
            <li key={row.store}>
              <Logo file={PLACES[row.store].icon} />
              <div>
                <strong>
                  {row.store} has {row.version ?? "an unknown version"}
                </strong>
                <span className="cc-mut cc-sm">
                  {row.users === null ? "Users unknown" : `${whole(row.users)} ${row.users === 1 ? "user" : "users"}`}, {row.ratings ? `${row.rating?.toFixed(1)} out of 5 from ${row.ratings} ${row.ratings === 1 ? "rating" : "ratings"}` : "no ratings yet"}
                </span>
              </div>
              <a className="cc-btn" href={row.url} target="_blank" rel="noreferrer">
                Open
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <Empty view={view} source="stores" />
      )}
    </section>
  );
}

type Value = { date: string; product: string; value: number };

/** Daily values as lines. `zeros` when a missing day means nobody came, not that nothing was read. */
function Lines({ view, products, values, source, label, zeros }: { view: View; products: Product[]; values: Value[]; source: "stores" | "storeVisits"; label: string; zeros?: boolean }) {
  const mine = values.filter((row) => products.some((product) => product === row.product));
  const first = mine.map((row) => row.date).sort()[0];
  if (!first) return <Empty view={view} source={source} />;
  const last = zeros ? addDays(view.today, -1) : mine.map((row) => row.date).sort().at(-1)!;
  const days = daysUpTo(last, 60).filter((day) => day >= first);
  // One point is no line yet.
  if (days.length < 2) return <p className="cc-empty">Saved once a day since {shortDay(first)}. The line starts tomorrow.</p>;
  const lines: Series[] = products.map((product) => {
    const byDay = new Map(mine.filter((row) => row.product === product).map((row) => [row.date, row.value]));
    return { product, points: days.map((date) => ({ date, value: byDay.get(date) ?? (zeros ? 0 : null) })) };
  });
  return (
    <>
      <Legend products={products} />
      <TrendChart label={label} lines={lines} height={220} format={whole} />
    </>
  );
}

function Launches({ view }: { view: View }) {
  const launches = view.saved.sources.launches?.data?.launches.filter(view.concerns);
  return (
    <section className="cc-card">
      <h3 className="cc-h">
        <Logo file="producthunt.svg" size="s" />
        Product Hunt launches
      </h3>
      {launches?.length ? (
        <ul className="cc-list">
          {launches.map((launch) => (
            <li key={launch.url + launch.date}>
              <Logo file={logoOf(launch.product)} />
              <div>
                <strong>{launch.name}</strong>
                <span className="cc-mut cc-sm">
                  {shortDay(launch.date)}, {whole(launch.votes)} votes, {whole(launch.comments)} comments
                </span>
              </div>
              <a className="cc-btn" href={launch.url} target="_blank" rel="noreferrer">
                Open
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <Empty view={view} source="launches">
          Votes and comments appear here after a launch. Add planned dates as reminders on the Today page.
        </Empty>
      )}
    </section>
  );
}
