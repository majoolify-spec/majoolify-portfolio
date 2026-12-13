"use client";

import { EXTENSIONS, LINKS } from "../../lib/command-center/config";
import { addDays, daysUpTo } from "../../lib/command-center/days";
import type { Series } from "../../lib/command-center/insights";
import type { Product, StoreRow } from "../../lib/command-center/types";
import { TrendChart } from "./charts";
import { Empty, Legend, Logo, logoOf, shortDay, whole, type View } from "./parts";

const STORE_ICONS: Record<StoreRow["store"], string> = { Chrome: "googlechrome.svg", Edge: "microsoftedge.svg", Firefox: "firefoxbrowser.svg" };

export function Stores({ view }: { view: View }) {
  const extensions = EXTENSIONS.filter((item) => view.products.includes(item.product));
  const { sources } = view.saved;
  return (
    <>
      {extensions.length > 0 && (
        <>
          <div className="cc-two">
            {extensions.map(({ product }) => (
              <Extension key={product} product={product} view={view} />
            ))}
          </div>
          <div className="cc-two cc-sec">
            <section className="cc-card">
              <h2 className="cc-h">Chrome users over time</h2>
              <p className="cc-mut cc-sm">Saved once a day from the store page, so the line starts on the day this page went live.</p>
              <Lines view={view} products={extensions.map((item) => item.product)} source="stores" values={view.saved.readings.filter((row) => row.metric === "users:Chrome")} label="Chrome users" />
            </section>
            <section className="cc-card">
              <h2 className="cc-h">Visits to your Chrome store pages</h2>
              <p className="cc-mut cc-sm">People a day, from Google Analytics.</p>
              <Lines view={view} products={extensions.map((item) => item.product)} source="storeVisits" zeros values={(sources.storeVisits?.data?.days ?? []).map((day) => ({ ...day, value: day.visitors }))} label="Store page visitors" />
            </section>
          </div>
        </>
      )}
      <div className="cc-two cc-sec">
        <Launches view={view} />
        <section className="cc-card">
          <h2 className="cc-h">Only on their own pages</h2>
          <p className="cc-mut">These do not let another page read their numbers, or not without extra approval.</p>
          <ul className="cc-list">
            {LINKS.filter((link) => ["Google Play Console", "Pinterest", "Edge Partner Center"].includes(link.name) && (link.product === "All" || view.products.some((product) => product === link.product))).map((link) => (
              <li key={link.name}>
                <Logo file={link.icon} />
                <div>
                  <strong>{link.name}</strong>
                  <span className="cc-mut cc-sm">{link.note}</span>
                </div>
                <a className="cc-btn" href={link.url} target="_blank" rel="noreferrer">
                  Open
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}

function Extension({ product, view }: { product: Product; view: View }) {
  const rows = view.saved.sources.stores?.data?.stores.filter((row) => row.product === product);
  return (
    <section className="cc-card">
      <h2 className="cc-h">
        <Logo file={logoOf(product)} />
        {product} extension
      </h2>
      {rows?.length ? (
        <ul className="cc-list">
          {rows.map((row) => (
            <li key={row.store}>
              <Logo file={STORE_ICONS[row.store]} />
              <div>
                <strong>{row.users === null ? "Users unknown" : `${whole(row.users)} ${row.users === 1 ? "user" : "users"}`}</strong>
                <span className="cc-mut cc-sm">
                  {row.store}, version {row.version ?? "unknown"}, {row.ratings ? `${row.rating?.toFixed(1)} out of 5 from ${row.ratings} ${row.ratings === 1 ? "rating" : "ratings"}` : "no ratings yet"}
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
  const launches = view.saved.sources.launches?.data?.launches.filter((launch) => view.products.includes(launch.product));
  return (
    <section className="cc-card">
      <h2 className="cc-h">
        <Logo file="producthunt.svg" size="s" />
        Product Hunt launches
      </h2>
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
