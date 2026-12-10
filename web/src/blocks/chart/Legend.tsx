import { fmt, seriesColour, seriesName, type ChartSpec } from "./chartData";

/** The names of a chart's series under it, each beside its colour; a series on a combo's right scale says so. With
 *  `at` (stacked bars and areas), each name has its value at that x label after it, in the chart's unit. */
export function ChartLegend({ spec, at, unit, focused, onSelect }: {
  spec: ChartSpec; at?: number; unit?: string; focused?: number | null; onSelect?: (index: number) => void;
}) {
  const { series } = spec;
  return (
    <div className="hb-legend">
      {series.map((s, k) => {
        const value = at === undefined ? null : s.data[at] ?? null;
        const content = (
          <>
            <i className="hb-legend-swatch" style={{ color: seriesColour(spec, k) }} aria-hidden="true" />
            {seriesName(series, k)}
            {value !== null && <span className="hb-legend-value">{fmt(value, s.unit ?? unit)}</span>}
            {s.right && <span className="hb-legend-note">(right scale)</span>}
          </>
        );
        return onSelect
          ? <button key={k} type="button" className="hb-legend-item" aria-pressed={focused === k} onClick={() => onSelect(k)}>{content}</button>
          : <span key={k} className="hb-legend-item">{content}</span>;
      })}
    </div>
  );
}
