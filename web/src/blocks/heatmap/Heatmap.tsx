// The nine dots in a cell brighten and grow together; the cell remains a focusable control.
import { Fragment, useState } from "react";
import { addFieldDot, FIELD_PITCH, FieldDots } from "../chart/DotField";
import type { HeatmapBlock } from "./read";
import { cellAppearance, cellText, rangeOf, type HeatRange } from "./heatmapColour";

function HeatDots({ value, range, scale }: { value: number; range: HeatRange; scale: HeatmapBlock["scale"] }) {
  const { colour, depth } = cellAppearance(value, range, scale);
  const dots = new Map<number, string[]>();
  for (const y of [3, 9, 15]) {
    for (const x of [3, 9, 15]) addFieldDot(dots, x, y, depth);
  }
  return <svg className="hb-heat-dots" width="21" height="21" viewBox="0 0 18 18" aria-hidden="true">
    <FieldDots dots={dots} colour={colour} />
  </svg>;
}

function HeatScale({ range, scale, unit }: { range: HeatRange; scale: HeatmapBlock["scale"]; unit?: string }) {
  if (range.low === range.high) return null;
  const dots = Array.from({ length: 7 }, (_, i) => {
    const value = range.low + (range.high - range.low) * i / 6;
    const { depth, colour } = cellAppearance(value, range, scale);
    const dot = new Map<number, string[]>();
    addFieldDot(dot, FIELD_PITCH * (i + 0.5), 3, depth);
    return <FieldDots key={i} dots={dot} colour={colour} />;
  });
  return <div className="hb-heat-scale">
    <span>{cellText(range.low, unit)}</span>
    <svg width={60} height={9} viewBox="0 0 42 6" aria-hidden="true">{dots}</svg>
    <span>{cellText(range.high, unit)}</span>
  </div>;
}

export function Heatmap({ title, rows, cols, values, unit, scale }: HeatmapBlock) {
  const [picked, setPicked] = useState<{ row: number; col: number } | null>(null);
  const [hover, setHover] = useState<{ row: number; col: number } | null>(null);
  const candidate = hover ?? picked;
  const active = candidate && values[candidate.row]?.[candidate.col] !== undefined ? candidate : null;
  const range = rangeOf(values);
  return (
    <div className="hb-card hb-heatmap">
      {title && <div className="hb-card-title">{title}</div>}
      <div className="hb-heat-grid" style={{ gridTemplateColumns: `minmax(0, max-content) repeat(${cols.length}, minmax(0, 1fr))` }}
        role="table" aria-label={title ?? "Heat map"} onPointerLeave={() => setHover(null)}>
        <span />
        {cols.map((c, j) => <span key={j} className="hb-heat-col" role="columnheader">{c}</span>)}
        {rows.map((r, i) => (
          <Fragment key={i}>
            <span className="hb-heat-row" role="rowheader">{r}</span>
            {cols.map((c, j) => {
              const v = values[i][j];
              const selected = picked?.row === i && picked.col === j;
              const lit = active?.row === i && active.col === j;
              // With a cell under the pointer, the rest step back so the single reading stands out.
              const dim = active !== null && !lit;
              return (
                <button key={j} type="button" className={`hb-heat-cell${lit ? " hb-heat-cell-lit" : ""}`}
                  aria-pressed={selected} style={dim ? { opacity: 0.32 } : undefined}
                  onPointerEnter={() => setHover({ row: i, col: j })} onFocus={() => setHover({ row: i, col: j })}
                  onBlur={() => setHover(null)}
                  onClick={() => setPicked(selected ? null : { row: i, col: j })}
                  aria-label={`${r}, ${c}: ${v === null ? "no data" : cellText(v, unit)}`}>
                  {v !== null && <HeatDots value={v} range={range} scale={scale} />}
                </button>
              );
            })}
          </Fragment>
        ))}
      </div>
      <HeatScale range={range} scale={scale} unit={unit} />
      <div className="hb-heat-picked" role="status">
        {active && <>{rows[active.row]} · {cols[active.col]}: <b>{cellText(values[active.row][active.col], unit)}</b></>}
      </div>
    </div>
  );
}
