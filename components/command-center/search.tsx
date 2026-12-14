"use client";

import { LINKS } from "../../lib/command-center/config";
import { addDays } from "../../lib/command-center/days";
import { compare, lastSearchDay, type Measure } from "../../lib/command-center/insights";
import type { SearchRow } from "../../lib/command-center/types";
import { ConnectSearch } from "./connect-search";
import { Delta, Empty, Logo, logoOf, percent, shortDay, show, whole, type View } from "./parts";
import { TrendCard } from "./trend-card";

const COLUMNS: { measure: Measure; name: string }[] = [
  { measure: "impressions", name: "Times shown" },
  { measure: "clicks", name: "Clicks" },
  { measure: "rate", name: "Click rate" },
  { measure: "position", name: "Position" },
];

export function SearchTab({ view }: { view: View }) {
  const { sources } = view.saved;
  const data = sources.search?.data;
  const last = lastSearchDay(sources);
  return (
    <>
      <ConnectSearch view={view} />
      <TrendCard view={view} title="Google search, day by day" measures={["impressions", "clicks", "rate", "position"]} />
      {data && last && (
        <>
          <section className="cc-card cc-sec">
            <h2 className="cc-h">Last 28 days against the 28 before</h2>
            <div className="cc-scroll">
              <table className="cc-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    {COLUMNS.map((column) => (
                      <th key={column.measure}>{column.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {view.products.map((product) => (
                    <tr key={product}>
                      <td>
                        <span className="cc-name">
                          <Logo file={logoOf(product)} size="s" />
                          {product}
                        </span>
                      </td>
                      {COLUMNS.map(({ measure }) => {
                        const value = compare(sources, measure, [product], last, 28);
                        return (
                          <td key={measure}>
                            {show(measure, value.now)} <Delta measure={measure} value={value} />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="cc-mut cc-sm">Ten results fit on a page, so position 15 is the middle of page 2.</p>
          </section>
          <div className="cc-two cc-sec">
            <Ranking title="What people typed" rows={data.terms} view={view} text={(row) => row.text} />
            <Ranking title="Pages shown most" rows={data.pages} view={view} text={(row) => new URL(row.text).pathname} link />
          </div>
        </>
      )}
      <div className="cc-two cc-sec">
        <Bing view={view} />
        <section className="cc-card">
          <h2 className="cc-h">What Google leaves out</h2>
          <p className="cc-mut">Google shows the pages it skips, and why, only in Search Console itself.</p>
          <ul className="cc-list">
            {LINKS.filter((link) => link.name.startsWith("Search Console") && view.products.some((product) => product === link.product)).map((link) => {
              const maps = data?.sitemaps.filter((map) => map.product === link.product) ?? [];
              const errors = maps.reduce((sum, map) => sum + map.errors, 0);
              return (
                <li key={link.name}>
                  <Logo file={logoOf(link.product)} />
                  <div>
                    <strong>{link.product}</strong>
                    <span className="cc-mut cc-sm">{maps.length ? (errors ? `Sitemap has ${errors} ${errors === 1 ? "error" : "errors"}` : "Sitemap read without errors") : "No sitemap read yet"}</span>
                  </div>
                  <a className="cc-btn" href={link.url} target="_blank" rel="noreferrer">
                    Open
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}

function Ranking({ title, rows, view, text, link }: { title: string; rows: SearchRow[]; view: View; text: (row: SearchRow) => string; link?: boolean }) {
  const shown = rows
    .filter((row) => view.products.includes(row.product))
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, 12);
  return (
    <section className="cc-card">
      <h2 className="cc-h">{title}</h2>
      <p className="cc-mut cc-sm">Last 30 days. Times shown, clicks and position.</p>
      {shown.length ? (
        <div className="cc-scroll">
          <table className="cc-table">
            <thead>
              <tr>
                <th>{link ? "Page" : "Search"}</th>
                <th>Shown</th>
                <th>Clicks</th>
                <th>Position</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.product + row.text}>
                  <td>
                    <span className="cc-row" style={{ flexWrap: "nowrap" }}>
                      <Logo file={logoOf(row.product)} size="s" />
                      <span style={{ overflowWrap: "anywhere" }}>
                        {link ? (
                          <a href={row.text} target="_blank" rel="noreferrer">
                            {text(row)}
                          </a>
                        ) : (
                          text(row)
                        )}
                      </span>
                    </span>
                  </td>
                  <td>{whole(row.impressions)}</td>
                  <td>{whole(row.clicks)}</td>
                  <td>{row.position.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="cc-empty">Google has nothing to list for the last 30 days.</p>
      )}
    </section>
  );
}

function Bing({ view }: { view: View }) {
  const days = view.saved.sources.bing?.data?.days;
  const last = days?.at(-1)?.date;
  return (
    <section className="cc-card">
      <h2 className="cc-h">
        <Logo file="microsoftbing.svg" size="s" />
        Bing
      </h2>
      {days && last ? (
        <>
          <p className="cc-mut cc-sm">28 days up to {shortDay(last)}.</p>
          <table className="cc-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Shown</th>
                <th>Clicks</th>
                <th>Click rate</th>
              </tr>
            </thead>
            <tbody>
              {view.products.map((product) => {
                const mine = days.filter((day) => day.product === product && day.date > addDays(last, -28));
                const shown = mine.reduce((sum, day) => sum + day.impressions, 0);
                const clicks = mine.reduce((sum, day) => sum + day.clicks, 0);
                return (
                  <tr key={product}>
                    <td>{product}</td>
                    <td>{whole(shown)}</td>
                    <td>{whole(clicks)}</td>
                    <td>{percent(shown ? clicks / shown : null)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      ) : (
        <Empty view={view} source="bing" />
      )}
    </section>
  );
}
