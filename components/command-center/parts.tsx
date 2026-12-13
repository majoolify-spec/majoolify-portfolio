import { ArrowDown, ArrowUp } from "lucide-react";
import type { ReactNode } from "react";
import { SITES } from "../../lib/command-center/config";
import { isAverage, lowerIsBetter, type Comparison, type Measure } from "../../lib/command-center/insights";
import { PRODUCTS, type Product, type Saved, type Scope, type SourceId } from "../../lib/command-center/types";

/** Everything a tab needs to draw itself. */
export type View = {
  saved: Saved;
  now: number;
  today: string;
  /** The chosen product, or all of them. */
  scope: Scope;
  products: readonly Product[];
  missing: Record<SourceId, string[]>;
  openConnections: () => void;
};

export const logoOf = (product: Scope) => (product === "All" ? "majoolify.svg" : `${product.toLowerCase()}.webp`);

export function Logo({ file, size = "" }: { file: string; size?: "" | "s" | "l" }) {
  const pixels = { "": 40, s: 22, l: 48 }[size];
  // Small local files: the image optimizer would only add requests.
  // eslint-disable-next-line @next/next/no-img-element
  return <img className={`cc-ic ${size}`} src={`/command-center/${file}`} alt="" width={pixels} height={pixels} />;
}

// ---- Words and numbers ---------------------------------------------------

const numbers = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
export const whole = (value: number | null | undefined) => (value === null || value === undefined ? "–" : numbers.format(value));
export const money = (value: number | null | undefined, currency = "USD") =>
  value === null || value === undefined ? "–" : new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: Math.abs(value) < 100 && value % 1 ? 2 : 0 }).format(value);
export const percent = (value: number | null) => (value === null ? "–" : `${(value * 100).toFixed(value < 0.1 ? 1 : 0)}%`);

export function show(measure: Measure, value: number | null): string {
  if (value === null) return "–";
  if (measure === "rate") return percent(value);
  return measure === "position" ? value.toFixed(1) : whole(value);
}

const dayFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const shortDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`));

export function ago(iso: string, now: number) {
  const minutes = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 36) return `${hours} h ago`;
  return `${Math.round(hours / 24)} days ago`;
}

/** How a number moved. Small numbers show the old value: "up 200%" from 1 to 3 would only sound big. */
export function Delta({ measure, value }: { measure: Measure; value: Comparison }) {
  const { now, before } = value;
  if (now === null || before === null) return null;
  const was = `was ${show(measure, before)}`;
  if (now === before) return <span className="cc-pill">Same as before</span>;
  // Moving towards position 1 is a climb, even though the number gets smaller.
  const up = now > before !== lowerIsBetter(measure);
  const text = isAverage(measure) || before < 20 ? was : `${Math.round((Math.abs(now - before) / before) * 100)}%`;
  const Arrow = up ? ArrowUp : ArrowDown;
  return (
    <span className={`cc-pill ${up ? "ok" : "bad"}`} title={was}>
      <Arrow size={13} strokeWidth={2.6} aria-hidden="true" />
      <span className="cc-hide">{up ? "Up, " : "Down, "}</span>
      {text}
    </span>
  );
}

// ---- Small blocks --------------------------------------------------------

/** Shown in place of numbers that have no source yet, so a gap never looks like a zero. */
export function Empty({ view, source, children }: { view: View; source: SourceId; children?: ReactNode }) {
  const record = view.saved.sources[source];
  const waiting = view.missing[source].length > 0;
  return (
    <div className="cc-empty">
      <strong>{waiting ? "Not connected yet" : record?.error ? "No answer yet" : "Nothing here yet"}</strong>
      {waiting ? (
        <>
          Waiting for a key. <button onClick={view.openConnections}>See what is needed</button>
        </>
      ) : (
        (record?.error ?? children ?? "Press Refresh to read it now.")
      )}
    </div>
  );
}

export function OpenSite({ product }: { product: Product }) {
  return (
    <a className="cc-mut cc-sm" href={SITES[product].url} target="_blank" rel="noreferrer">
      Open site ↗
    </a>
  );
}

export function Legend({ products }: { products: readonly Product[] }) {
  if (products.length < 2) return null;
  return (
    <div className="cc-legend cc-sm cc-mut">
      {products.map((product) => (
        <span key={product} data-p={product}>
          <i className="cc-dot" />
          {product}
        </span>
      ))}
    </div>
  );
}

export function Switch<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly { id: T; name: string }[]; value: T; onChange: (id: T) => void }) {
  return (
    <div className="cc-seg" role="group" aria-label={label}>
      {options.map((option) => (
        <button key={option.id} className="cc-chip" aria-pressed={option.id === value} onClick={() => onChange(option.id)}>
          {option.name}
        </button>
      ))}
    </div>
  );
}

export const productsOf = (scope: Scope): readonly Product[] => (scope === "All" ? PRODUCTS : [scope]);
