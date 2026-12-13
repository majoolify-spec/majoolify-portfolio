/** Round axis steps from zero to just above `highest`, such as 0, 50, 100, 150. */
export function niceTicks(highest: number, about = 4): number[] {
  if (!(highest > 0)) return [0, 1];
  const rough = highest / about;
  const power = 10 ** Math.floor(Math.log10(rough));
  // Counts under 10 get whole steps; rates keep their decimals.
  const least = highest >= 1 ? 1 : 0;
  const step = Math.max(least, [1, 2, 5, 10].map((size) => size * power).find((size) => size >= rough)!);
  const steps = Math.ceil(highest / step - 1e-9);
  return Array.from({ length: steps + 1 }, (_, i) => Number((i * step).toPrecision(12)));
}
