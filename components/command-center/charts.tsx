"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { niceTicks } from "../../lib/command-center/scale";
import type { Point, Series } from "../../lib/command-center/insights";
import { shortDay } from "./parts";

const LEFT = 44;
const RIGHT = 10;
const TOP = 12;
const BOTTOM = 26;

/** The width of an element, followed as the window changes. */
function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Straight segments through the known days. A day without a value breaks the line instead of drawing a zero. */
function pathOf(points: Point[], x: (i: number) => number, y: (value: number) => number) {
  let path = "";
  let pen = false;
  points.forEach(({ value }, i) => {
    if (value === null) {
      pen = false;
      return;
    }
    path += `${pen ? "L" : "M"}${x(i).toFixed(1)} ${y(value).toFixed(1)}`;
    pen = true;
  });
  return path;
}

type TrendProps = {
  label: string;
  lines: Series[];
  format: (value: number) => string;
  /** How the axis writes its round numbers, when not like the values. */
  tick?: (value: number) => string;
  height?: number;
  /** Position 1 belongs at the top. */
  invert?: boolean;
};

/** Lines over time. Pointing at a day, or the arrow keys, shows every product's number for it. */
export function TrendChart({ label, lines, format, tick: formatTick = format, height = 270, invert = false }: TrendProps) {
  const [box, width] = useWidth(720);
  const [active, setActive] = useState<number | null>(null);
  const hint = useId();
  const days = lines[0]?.points.map((point) => point.date) ?? [];
  if (!days.length) return null;

  const values = lines.flatMap((line) => line.points.flatMap(({ value }) => (value === null ? [] : [value])));
  const ticks = invert ? [1, ...niceTicks(Math.max(10, ...values)).filter((tick) => tick > 1)] : niceTicks(Math.max(...values));
  const low = ticks[0];
  const high = ticks[ticks.length - 1];
  const plot = Math.max(10, width - LEFT - RIGHT);
  const x = (i: number) => LEFT + (days.length < 2 ? plot / 2 : (i / (days.length - 1)) * plot);
  const y = (value: number) => {
    const part = (value - low) / (high - low);
    return TOP + (invert ? part : 1 - part) * (height - TOP - BOTTOM);
  };
  const step = Math.max(1, Math.ceil(days.length / Math.max(2, Math.floor(plot / 90))));

  const point = (event: PointerEvent<SVGSVGElement>) => {
    const at = event.clientX - event.currentTarget.getBoundingClientRect().left - LEFT;
    setActive(Math.min(days.length - 1, Math.max(0, Math.round((at / plot) * (days.length - 1)))));
  };
  const press = (event: KeyboardEvent) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (move) {
      event.preventDefault();
      setActive((now) => Math.min(days.length - 1, Math.max(0, (now ?? days.length - 1) + move)));
    } else if (event.key === "Escape") setActive(null);
  };

  return (
    <>
      <div ref={box} className="cc-chart" style={{ height }} role="group" aria-label={label} aria-describedby={hint} tabIndex={0} onKeyDown={press} onBlur={() => setActive(null)}>
        <span id={hint} className="cc-hide">
          Use the left and right arrow keys to read each day. The same numbers are in the table below.
        </span>
        <svg viewBox={`0 0 ${width} ${height}`} height={height} aria-hidden="true" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setActive(null)}>
          <rect width={width} height={height} fill="transparent" />
          {ticks.map((tick) => (
            <g key={tick}>
              <line className="grid" x1={LEFT} x2={width - RIGHT} y1={y(tick)} y2={y(tick)} />
              <text x={LEFT - 8} y={y(tick) + 4} textAnchor="end">
                {formatTick(tick)}
              </text>
            </g>
          ))}
          {days.map((day, i) =>
            (days.length - 1 - i) % step === 0 && x(i) > LEFT + 14 ? (
              <text key={day} x={x(i)} y={height - 6} textAnchor={i === days.length - 1 ? "end" : "middle"}>
                {shortDay(day)}
              </text>
            ) : null,
          )}
          {active !== null && <line className="cross" x1={x(active)} x2={x(active)} y1={TOP} y2={height - BOTTOM} />}
          {lines.map(({ product, points }) => {
            const marked = active ?? points.findLastIndex(({ value }) => value !== null);
            const value = points[marked]?.value ?? null;
            return (
              <g key={product} data-p={product}>
                {lines.length === 1 && !invert && points.every((entry) => entry.value !== null) && <path className="area" d={`${pathOf(points, x, y)}L${x(points.length - 1)} ${y(low)}L${x(0)} ${y(low)}Z`} />}
                <path className="line" d={pathOf(points, x, y)} />
                {value !== null && <circle className="end" cx={x(marked)} cy={y(value)} r={5} />}
              </g>
            );
          })}
        </svg>
        {active !== null && (
          <div className="cc-tip" style={x(active) > width / 2 ? { right: width - x(active) + 14, top: 8 } : { left: x(active) + 14, top: 8 }} aria-live="polite">
            <strong>{shortDay(days[active])}</strong>
            {lines.map(({ product, points }) => (
              <div key={product} data-p={product}>
                <i className="cc-dot" />
                {product}
                <b>{points[active].value === null ? "–" : format(points[active].value)}</b>
              </div>
            ))}
          </div>
        )}
      </div>
      <details>
        <summary>Show as a table</summary>
        <div className="cc-scroll" style={{ maxHeight: 280, overflowY: "auto" }}>
          <table className="cc-table small">
            <thead>
              <tr>
                <th>Day</th>
                {lines.map(({ product }) => (
                  <th key={product}>{product}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {days
                .map((day, i) => (
                  <tr key={day}>
                    <td>{shortDay(day)}</td>
                    {lines.map(({ product, points }) => (
                      <td key={product}>{points[i].value === null ? "–" : format(points[i].value)}</td>
                    ))}
                  </tr>
                ))
                .reverse()}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

/** A small line without axes, next to the number it explains. */
export function Spark({ line, height = 64 }: { line: Series; height?: number }) {
  const [box, width] = useWidth(300);
  const highest = Math.max(1, ...line.points.map((point) => point.value ?? 0));
  const x = (i: number) => 5 + (i / Math.max(1, line.points.length - 1)) * (width - 10);
  const y = (value: number) => 6 + (1 - value / highest) * (height - 8);
  const last = line.points.length - 1;
  const path = pathOf(line.points, x, y);
  const end = line.points[last]?.value;
  return (
    <div ref={box} className="cc-chart" style={{ height }} data-p={line.product} aria-hidden="true">
      <svg viewBox={`0 0 ${width} ${height}`} height={height}>
        {line.points.every((point) => point.value !== null) && <path className="area" d={`${path}L${x(last)} ${height}L${x(0)} ${height}Z`} />}
        <path className="line" d={path} />
        {end !== null && end !== undefined && <circle className="end" cx={x(last)} cy={y(end)} r={4.5} />}
      </svg>
    </div>
  );
}
