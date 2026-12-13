"use client";

import { SITES } from "../../lib/command-center/config";
import { monthlyIncome, monthsUpTo, salesBetween } from "../../lib/command-center/insights";
import type { ProductTotals } from "../../lib/command-center/types";
import { Empty, Legend, Logo, logoOf, money, percent, whole, type View } from "./parts";
import { TrendCard } from "./trend-card";

export function People({ view }: { view: View }) {
  const data = view.saved.sources.people?.data?.products;
  const totals = data && view.products.flatMap((product) => data.filter((item) => item.product === product));
  return (
    <>
      <TrendCard view={view} title="People, day by day" measures={["joined", "uses", "visitors"]} />
      {totals?.length ? (
        <div className="cc-three cc-sec">
          {totals.map((item) => (
            <Steps key={item.product} totals={item} />
          ))}
        </div>
      ) : (
        <section className="cc-card cc-sec">
          <h2 className="cc-h">How far people get</h2>
          <Empty view={view} source="people" />
        </section>
      )}
      <div className="cc-two cc-sec">
        <Earned view={view} />
        <section className="cc-card">
          <h2 className="cc-h">Where visitors come from</h2>
          <p className="cc-mut cc-sm">Last 30 days, from your own sites’ log.</p>
          {totals?.some((item) => item.sources.length) ? (
            <div style={{ marginTop: 12 }}>
              {totals.map((item) =>
                item.sources.map((row) => (
                  <div className="cc-q" key={item.product + row.name} data-p={item.product} style={{ "--v": (row.count / Math.max(...totals.flatMap((each) => each.sources.map((one) => one.count)))) * 100 } as React.CSSProperties}>
                    <Logo file={logoOf(item.product)} size="s" />
                    <span>{row.name}</span>
                    <b>{whole(row.count)}</b>
                  </div>
                )),
              )}
            </div>
          ) : (
            <Empty view={view} source="people">
              Your sites have not started counting visitors yet.
            </Empty>
          )}
        </section>
      </div>
    </>
  );
}

function Steps({ totals }: { totals: ProductTotals }) {
  const { product, people } = totals;
  const steps = [
    { name: SITES[product].people, value: people },
    { name: SITES[product].firstUse, value: totals.used },
    { name: "Came back another day", value: totals.returned },
    { name: "Paid", value: totals.paid },
  ];
  return (
    <section className="cc-card" data-p={product}>
      <h2 className="cc-h">
        <Logo file={logoOf(product)} />
        {product}
      </h2>
      <ul className="cc-steps">
        {steps.map(({ name, value }, i) => (
          <li key={name}>
            <span>{name}</span>
            <span>
              <b>{whole(value)}</b> {i > 0 && people > 0 && value > 0 && <span className="cc-mut cc-sm">{percent(value / people)}</span>}
            </span>
            <span className="cc-meter">
              <i style={{ width: `${people ? (value / people) * 100 : 0}%` }} />
            </span>
          </li>
        ))}
      </ul>
      <ul className="cc-nums" style={{ marginBottom: 14 }}>
        <li>
          <b>{whole(totals.active7)}</b>
          <span className="cc-mut cc-sm">active in 7 days</span>
        </li>
        <li>
          <b>{whole(totals.active30)}</b>
          <span className="cc-mut cc-sm">active in 30 days</span>
        </li>
      </ul>
      <p className="cc-mut cc-sm">Since the start. Your own accounts are left out.</p>
    </section>
  );
}

const monthName = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

function Earned({ view }: { view: View }) {
  const { sources } = view.saved;
  const data = sources.money?.data;
  if (!data) {
    return (
      <section className="cc-card">
        <h2 className="cc-h">Earned each month</h2>
        <Empty view={view} source="money" />
      </section>
    );
  }
  const months = monthsUpTo(view.today, 6).map((month) => {
    const parts = view.products.map((product) => ({ product, amount: salesBetween(sources, [product], `${month}-01`, `${month}-31`) ?? 0 }));
    return { month, parts, total: parts.reduce((sum, part) => sum + part.amount, 0) };
  });
  const highest = Math.max(1, ...months.map((month) => month.total));
  const subscribers = data.subscriptions.filter((item) => view.products.includes(item.product)).length;
  return (
    <section className="cc-card">
      <h2 className="cc-h">Earned each month</h2>
      <p className="cc-mut cc-sm">What Paddle leaves you after tax, fees and refunds.</p>
      {months.some((month) => month.total) ? (
        <>
          <Legend products={view.products} />
          <div className="cc-months">
        {months.map(({ month, parts, total }) => (
          <div key={month} className="cc-month" tabIndex={0} aria-label={`${month}: ${money(total, data.currency)}`}>
            <strong>{money(total, data.currency)}</strong>
            {parts.filter((part) => part.amount > 0).map((part) => (
              <i key={part.product} data-p={part.product} style={{ height: `${(part.amount / highest) * 130}px` }} />
            ))}
            <span>{monthName.format(new Date(`${month}-01T00:00:00Z`))}</span>
            <div className="cc-tip">
              {parts.map((part) => (
                <div key={part.product} data-p={part.product}>
                  <i className="cc-dot" />
                  {part.product}
                  <b>{money(part.amount, data.currency)}</b>
                </div>
              ))}
            </div>
          </div>
        ))}
          </div>
        </>
      ) : (
        <p className="cc-empty">No sales in the last 6 months. The first one draws the chart.</p>
      )}
      <ul className="cc-nums">
        <li>
          <b>{money(monthlyIncome(sources, view.products), data.currency)}</b>
          <span className="cc-mut cc-sm">a month from subscriptions</span>
        </li>
        <li>
          <b>{whole(subscribers)}</b>
          <span className="cc-mut cc-sm">running {subscribers === 1 ? "subscription" : "subscriptions"}</span>
        </li>
      </ul>
    </section>
  );
}
