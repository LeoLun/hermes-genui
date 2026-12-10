// Column marks fill their data bounds with complete dots, brightening from the base to the tip.
import { memo, type ReactNode } from "react";
import { barDots, FieldDots, LineDots } from "./DotField";
import { fmt, seriesColour, type Band, type ChartSpec } from "./chartData";
import { lineRuns, type Point } from "./geometry";
import type { XYLayout } from "./layout";

type Props = { spec: ChartSpec; layout: XYLayout; hover: number | null };

export const ColumnDots = memo(function ColumnDots({ x, from, to, width, colour, opacity, className = "hb-chart-bar", children }: {
  x: number; from: number; to: number; width: number; colour: string;
  opacity?: number; className?: string; children?: ReactNode;
}) {
  return (
    <g className={className} opacity={opacity ?? 0.86} fill={colour}>
      {children}
      <FieldDots dots={barDots(from, to, x, width)} colour={colour} />
    </g>
  );
});

const SERIES_GAP = 2;  // between the bars of one group

/** How strongly column i shows while `hover` is picked: the picked one fully, the rest faded well back. */
const shade = (hover: number | null, i: number) => (hover === null || hover === i ? 1 : 0.32);

/** Where a column has no value: a short tick on the baseline, never a bar (a zero bar has no height either). */
export function GapTick({ x, width, zero }: { x: number; width: number; zero: number }) {
  const w = Math.min(4, width);
  return <rect x={x + (width - w) / 2} y={zero - 4} width={w} height={8} rx="1" className="hb-chart-gap" />;
}

/** The line the columns stand on, at zero. */
function Baseline({ layout }: { layout: XYLayout }) {
  const y = layout.yAt(0);
  return <line x1={layout.left} x2={layout.right} y1={y} y2={y} className="hb-chart-rule-strong" />;
}

export function BarMarks({ spec, layout, hover, focused }: Props & { focused: number | null }) {
  const { xAt, yAt, bar } = layout;
  const count = spec.series.length;
  const zero = yAt(0);
  return (
    <g>
      {spec.series.map((s, k) => s.data.map((v, i) => {
        const x = xAt(i) - (bar * count) / 2 + k * bar;
        const width = count > 1 ? bar - SERIES_GAP : bar;
        if (v === null) {
          return <g key={`${k}-${i}`} opacity={shade(hover, i)}><GapTick x={x} width={width} zero={zero} /></g>;
        }
        const end = yAt(v);
        return (
          <g key={`${k}-${i}`} opacity={focused === null || k === focused ? shade(hover, i) : 0.14}>
            <ColumnDots x={x + width / 2} from={zero} to={end} width={width} colour={seriesColour(spec, k)} />
            {layout.valueLabels && (
              <text x={x + width / 2} y={v < 0 ? end + 14 : end - 6} textAnchor="middle" className="hb-chart-value">
                {fmt(v, s.unit ?? spec.unit)}
              </text>
            )}
          </g>
        );
      }))}
      <Baseline layout={layout} />
    </g>
  );
}

/** Stacked bars: each part in its band, 2px shorter so the parts sit apart; a zero part isn't drawn. */
export function StackMarks({ spec, bands, layout, hover, focused }: Props & { bands: (Band | null)[][]; focused: number | null }) {
  const { xAt, yAt, bar } = layout;
  return (
    <g>
      {bands.map((partBands, k) => partBands.map((b, i) => (b === null || b.from === b.to ? null : (
        <ColumnDots key={`${k}-${i}`} x={xAt(i)} from={yAt(b.from)} to={yAt(b.to)} width={bar}
          colour={seriesColour(spec, k)} opacity={focused === null || k === focused ? 0.86 * shade(hover, i) : 0.12} />
      ))))}
      <Baseline layout={layout} />
    </g>
  );
}

/** A combo: the first series as columns, the rest as lines with a dot on each value, on their own scale if they have
 *  one. Gaps are left as they are: a tick for a missing column, a break in a line. */
export function ComboMarks({ spec, layout, hover }: Props) {
  const { xAt, yAt, bar } = layout;
  const zero = yAt(0);
  return (
    <g>
      {spec.series[0].data.map((v, i) => (v === null
        ? <g key={i} opacity={shade(hover, i)}><GapTick x={xAt(i) - bar / 2} width={bar} zero={zero} /></g>
        : <ColumnDots key={i} x={xAt(i)} from={zero} to={yAt(v)} width={bar}
            colour={seriesColour(spec, 0)} opacity={hover === null ? 0.86 : hover === i ? 1 : 0.3} />))}
      <Baseline layout={layout} />
      {spec.series.slice(1).map((s, j) => {
        const y = layout.yOf(s);
        const slots: (Point | null)[] = s.data.map((v, i) => (v === null ? null : [xAt(i), y(v)]));
        const runs = lineRuns(slots);
        if (!runs.length) return null;
        const colour = seriesColour(spec, j + 1);
        return (
          <g key={j}>
            {runs.map(({ from, pts }) => (
              <LineDots key={from} points={pts} colour={colour} stepped={spec.stepped}
                active={hover !== null && hover >= from && hover < from + pts.length ? hover - from : null} />
            ))}
          </g>
        );
      })}
    </g>
  );
}

/** A histogram's columns: one per bin, as wide as its slot with a hairline between them so the shape of the
 *  distribution reads, standing on zero. A bin of 0 is a known zero and draws no column; a bin with no count draws
 *  nothing at all. */
export function HistogramMarks({ spec, layout, hover }: Props) {
  const { xAt, yAt, slot } = layout;
  const zero = yAt(0);
  const width = Math.max(slot - 1, 1);
  const unit = spec.series[0].unit ?? spec.unit;
  return (
    <g>
      {spec.series[0].data.map((v, i) => v === null ? null : (
        <g key={i} opacity={shade(hover, i)}>
          {v !== 0 && (
            <ColumnDots x={xAt(i)} from={zero} to={yAt(v)} width={width} colour={seriesColour(spec, 0)} />
          )}
          {layout.valueLabels && (
            <text x={xAt(i)} y={yAt(v) - 6} textAnchor="middle" className="hb-chart-value">{fmt(v, unit)}</text>
          )}
        </g>
      ))}
      <Baseline layout={layout} />
    </g>
  );
}

/** A range's windows: a low-to-high band per x, filled in the series colour with its edge in the line colour, and the
 *  dot where the latest reading sits — outside the band when it falls there. */
export function RangeMarks({ spec, layout, hover }: Props) {
  const { xAt, yAt, bar, left, right, base } = layout;
  return (
    <g>
      <line x1={left} x2={right} y1={base} y2={base} className="hb-chart-rule" />
      {(spec.series[0].span ?? []).map((w, i) => {
        if (!w || (w.low === null && w.high === null && w.now === null)) return null;
        const cx = xAt(i);
        const low = w.low, high = w.high;
        return (
          <g key={i} opacity={shade(hover, i)}>
            {low !== null && high !== null && (
              <>
                <ColumnDots x={cx} from={yAt(low)} to={Math.min(yAt(high), yAt(low) - 1)}
                  width={Math.min(bar, 24)} colour={seriesColour(spec, 0)} className="hb-chart-band" />
                {layout.slot >= 46 && (
                  <>
                    <text x={cx} y={yAt(high) - 6} textAnchor="middle" className="hb-chart-value">{fmt(high, spec.unit)}</text>
                    <text x={cx} y={Math.min(base + 4, yAt(low) + 13)} textAnchor="middle" className="hb-chart-value">{fmt(low, spec.unit)}</text>
                  </>
                )}
              </>
            )}
            {w.now !== null && <circle cx={cx} cy={yAt(w.now)} r="4" fill={seriesColour(spec, 0)} className="hb-chart-dot" />}
          </g>
        );
      })}
    </g>
  );
}
