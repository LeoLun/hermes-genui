// The intensity of a heatmap cell's dots, based on its position in the sequential or diverging scale.

export type HeatRange = { low: number; high: number };

/** The lowest and highest numbers in the grid (nulls skipped): [[4, -1], [null, 7]] → {low: -1, high: 7}; all null → {low: 0, high: 0}. */
export function rangeOf(values: (number | null)[][]): HeatRange {
  let low = Infinity;
  let high = -Infinity;
  for (const row of values) {
    for (const v of row) {
      if (v === null) continue;
      low = Math.min(low, v);
      high = Math.max(high, v);
    }
  }
  if (low === Infinity) return { low: 0, high: 0 };
  return { low, high };
}

/** A fixed dot tile changes both shade and dot radius with the cell's value. */
export function cellAppearance(value: number, { low, high }: HeatRange, scale: "diverging" | "sequential") {
  const bound = Math.max(Math.abs(low), Math.abs(high));
  const share = scale === "diverging" ? (bound === 0 ? 0 : Math.abs(value) / bound)
    : high === low ? 1 : (value - low) / (high - low);
  const colour = scale === "diverging" ? (value < 0 ? "--hb-warn" : "--hb-good") : "--hb-accent";
  return { depth: 0.45 + 0.55 * share,
    colour: `color-mix(in srgb, var(${colour}) ${Math.round(share * 100)}%, var(--hb-heat-low))` };
}

/** A cell's number as text: 4.125 → "4.1"; 7 → "7"; with unit "%" → "4.1%"; with unit "h" → "4.1 h"; null → "–". */
export function cellText(value: number | null, unit?: string): string {
  if (value === null) return "–";
  const text = Number.isInteger(value) ? String(value) : value.toFixed(1);
  if (!unit) return text;
  if (unit === "%") return `${text}%`;
  return `${text} ${unit}`;
}
