"use client";

import { useState } from "react";
import { compare, isWeekly, lastDay, lowerIsBetter, MEASURES, series, type Measure } from "../../lib/command-center/insights";
import { TrendChart } from "./charts";
import { Delta, Empty, Legend, shortDay, show, Switch, whole, type View } from "./parts";

const SPANS = [
  { id: 28, name: "28 days" },
  { id: 90, name: "90 days" },
] as const;
type Span = (typeof SPANS)[number]["id"];

function useTrend(view: View, first: Measure) {
  const [measure, setMeasure] = useState<Measure>(first);
  const [days, setDays] = useState<Span>(28);
  const { sources } = view.saved;
  const last = lastDay(sources, measure, view.today);
  const lines = last ? series(sources, measure, view.products, last, days) : [];
  return { measure, setMeasure, days, setDays, last, lines };
}

function Plot({ view, trend, height }: { view: View; trend: ReturnType<typeof useTrend>; height?: number }) {
  const { measure, lines, last } = trend;
  const { source, title } = MEASURES[measure];
  if (!lines.length || !last) return <Empty view={view} source={source}>{measure === "visitors" ? "Your sites have not started counting visitors yet." : undefined}</Empty>;
  return (
    <>
      <TrendChart key={`${measure}-${trend.days}`} label={title} lines={lines} height={height} invert={lowerIsBetter(measure)} format={(value) => show(measure, value)} tick={measure === "position" ? whole : undefined} />
      <p className="cc-mut cc-sm" style={{ marginTop: 8 }}>
        {isWeekly(measure) && "Each point covers the 7 days that end on it. "}
        {measure === "position" && "1 is the top of Google. "}
        {source === "search" && `Google publishes these numbers late: the newest day is ${shortDay(last)}.`}
      </p>
    </>
  );
}

function Controls({ trend, measures }: { trend: ReturnType<typeof useTrend>; measures: readonly Measure[] }) {
  return (
    <div className="cc-row split">
      <Switch label="Measure" options={measures.map((id) => ({ id, name: MEASURES[id].name }))} value={trend.measure} onChange={trend.setMeasure} />
      <Switch label="Period" options={SPANS} value={trend.days} onChange={trend.setDays} />
    </div>
  );
}

/** One measure at a time: the total, each product's part, and how it moved day by day. */
export function Hero({ view }: { view: View }) {
  const trend = useTrend(view, "impressions");
  const { measure, days, last } = trend;
  const { sources } = view.saved;
  const all = compare(sources, measure, view.products, last, days);
  return (
    <section className="cc-hero" aria-label="Progress">
      <div>
        <h2>
          {MEASURES[measure].title}, last {days} days
        </h2>
        <p className="cc-big">{show(measure, all.now)}</p>
        <Delta measure={measure} value={all} />
        {all.before !== null && <span className="cc-mut cc-sm"> against the {days} days before</span>}
        {view.products.length > 1 && (
          <ul className="cc-split">
            {view.products.map((product) => {
              const part = compare(sources, measure, [product], last, days);
              return (
                <li key={product} data-p={product}>
                  <i className="cc-dot" />
                  <span>{product}</span>
                  <b>{show(measure, part.now)}</b>
                  <Delta measure={measure} value={part} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div style={{ minWidth: 0 }}>
        <Controls trend={trend} measures={Object.keys(MEASURES) as Measure[]} />
        <Plot view={view} trend={trend} height={320} />
      </div>
    </section>
  );
}

export function TrendCard({ view, title, measures }: { view: View; title: string; measures: readonly Measure[] }) {
  const trend = useTrend(view, measures[0]);
  return (
    <section className="cc-card">
      <h2 className="cc-h" style={{ marginBottom: 14 }}>
        {title}
      </h2>
      <Controls trend={trend} measures={measures} />
      <Legend products={trend.lines.map((line) => line.product)} />
      <Plot view={view} trend={trend} height={300} />
    </section>
  );
}
