// Charts that go up and down: line, bar, area, stacked, combo, histogram and range. Pies and donuts, and horizontal
// bars, have files of their own. Hand-drawn SVG at the width the chart has on screen (chart.css sets how wide that may
// be): the sums behind it are in chartData.ts, where things go in layout.ts, the marks in *Marks.tsx.
import { useId, useMemo, useRef, useState, type PointerEvent } from "react";
import { binTotals, changePct, chartLabel, chartScales, fmt, fmtSpan, kindToDraw, stackSeries, totalAt, type ChartSpec } from "./chartData";
import { seriesEnds, xyLayout, xyTip, type XYLayout } from "./layout";
import { useWidth } from "./useWidth";
import { pickKeys } from "./pick";
import { ChartTip } from "./ChartTip";
import { ChartLegend } from "./Legend";
import { LineMarks, Crosshair, Gridlines } from "./LineMarks";
import { BarMarks, ComboMarks, HistogramMarks, RangeMarks, StackMarks } from "./ColumnMarks";
import { AreaMarks } from "./AreaMarks";
import { HBarChart } from "./HBarChart";
import { PieChart } from "./PieChart";
import { ScatterChart } from "./ScatterChart";
import { WaterfallChart } from "./WaterfallChart";

const WIDE_FROM = 60;  // a line with this many points may be drawn wider than the usual cap

/** A chart of any kind: pies and donuts, a scatter, a waterfall, and horizontal bars (asked for, or bars that read
 *  better as rows: see kindToDraw), have drawings of their own; the rest go up and down. */
export function Chart({ spec }: { spec: ChartSpec }) {
  if (spec.type === "pie" || spec.type === "donut") return <PieChart spec={spec} />;
  if (spec.type === "scatter") return <ScatterChart spec={spec} />;
  if (spec.type === "waterfall") return <WaterfallChart spec={spec} />;
  if (kindToDraw(spec) === "hbar") return <HBarChart spec={spec} />;
  return <XYChart spec={spec} />;
}

/** Line, bar, area, stacked and combo: x labels along the bottom, values up the side. */
function XYChart({ spec }: { spec: ChartSpec }) {
  const plot = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const width = useWidth(plot);
  const [hover, setHover] = useState<number | null>(null);
  const [selection, setSelection] = useState<{ type: ChartSpec["type"]; index: number } | null>(null);
  const focused = selection?.type === spec.type && selection.index < spec.series.length ? selection.index : null;
  const toggleSeries = (k: number) => setSelection(focused === k ? null : { type: spec.type, index: k });
  const gid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const n = spec.x.length;
  const piled = spec.type === "stacked" || spec.type === "area";  // the series pile on each other
  const bands = useMemo(() => (piled ? stackSeries(spec.series, n) : null), [spec, n, piled]);
  const scales = useMemo(() => chartScales(spec, bands), [spec, bands]);
  const layout = useMemo(() => xyLayout(spec, width, scales), [spec, width, scales]);
  const tip = useMemo(() => (hover === null ? null : xyTip(spec, hover, layout)), [spec, hover, layout]);

  /** Picks the x label nearest the pointer. */
  function pickAt(e: PointerEvent) {
    const r = svg.current?.getBoundingClientRect();
    if (!r || !r.width) return;
    const x = ((e.clientX - r.left) / r.width) * layout.W;
    let best = 0;
    for (let i = 1; i < n; i++) if (Math.abs(layout.xAt(i) - x) < Math.abs(layout.xAt(best) - x)) best = i;
    setHover(best);
  }

  const multiLegend = spec.type === "combo" || (spec.type === "bar" && spec.series.length > 1)
    || (spec.type === "line" && spec.series.length > 1);
  const wide = spec.type === "line" && n >= WIDE_FROM;
  return (
    <figure className={`hb-card hb-chart${spec.type === "area" ? " hb-area" : ""}${wide ? " hb-chart-wide" : ""}`}>
      <Headline spec={spec} hover={hover} focused={focused} />
      <div ref={plot} className="hb-chart-plot">
        <svg ref={svg} width="100%" height={layout.H} viewBox={`0 0 ${layout.W} ${layout.H}`} className="hb-chart-svg"
          role="img" aria-label={chartLabel(spec)} {...pickKeys(n, hover, setHover)}
          onPointerDown={pickAt} onPointerMove={(e) => (e.buttons || e.pointerType === "mouse") && pickAt(e)}
          onPointerLeave={() => setHover(null)}>
          <XLabels spec={spec} layout={layout} />
          <AxisTitles spec={spec} layout={layout} />
          {spec.type !== "line" && layout.ticks.length > 0 && <Gridlines spec={spec} layout={layout} />}
          {spec.type === "line" && <LineMarks spec={spec} layout={layout} gid={gid} hover={hover} focused={focused} />}
          {spec.type === "bar" && <BarMarks spec={spec} layout={layout} hover={hover} focused={focused} />}
          {spec.type === "stacked" && bands && <StackMarks spec={spec} bands={bands} layout={layout} hover={hover} focused={focused} />}
          {spec.type === "area" && bands && <AreaMarks bands={bands} layout={layout} focused={focused} hover={hover} />}
          {spec.type === "combo" && <ComboMarks spec={spec} layout={layout} hover={hover} />}
          {spec.type === "histogram" && <HistogramMarks spec={spec} layout={layout} hover={hover} />}
          {spec.type === "range" && <RangeMarks spec={spec} layout={layout} hover={hover} />}
          {(spec.type === "area" || spec.type === "combo") && hover !== null && <Crosshair layout={layout} at={hover} />}
        </svg>
        <ChartTip tip={tip} />
      </div>
      {multiLegend && <ChartLegend spec={spec} focused={focused} onSelect={spec.type === "combo" ? undefined : toggleSeries} />}
      {piled && spec.series.length > 1 && (
        <ChartLegend spec={spec} at={hover ?? lastIndex(spec)} unit={spec.unit} focused={focused} onSelect={toggleSeries} />
      )}
      {spec.caveat && <div className="hb-chart-caveat">{spec.caveat}</div>}
      {spec.source && <div className="hb-chart-source">{spec.source}</div>}
    </figure>
  );
}

/** The index of the first series's last value (gaps skipped): where the headline number is read when nothing is
 *  picked. */
function lastIndex(spec: ChartSpec, series = 0): number {
  const { last } = seriesEnds(spec.series[series].data);
  return last < 0 ? spec.x.length - 1 : last;
}

/** Where the big number is read when nothing is picked: a histogram's tallest bin, anything else's latest value. */
function headlineAt(spec: ChartSpec): number {
  if (spec.type !== "histogram") return lastIndex(spec);
  return Math.max(binTotals(spec.series[0].data).tallest, 0);
}

/** The title, the line's change chip, and the big number: the value at the picked x label, or the latest. A stacked
 *  chart's number is the whole pile; the other series's values sit beside it. A histogram shows the picked or tallest
 *  bin's count beside how many it counted, a range the picked window's dot (both ends when there is no dot). figure:
 *  false keeps only the title. */
function Headline({ spec, hover, focused }: { spec: ChartSpec; hover: number | null; focused: number | null }) {
  const piled = spec.type === "stacked" || spec.type === "area";
  const singleArea = spec.type === "area" && spec.series.length === 1;
  const first = spec.series[0];
  const primaryIndex = spec.type === "stacked" ? 0 : focused ?? 0;
  const primary = spec.series[primaryIndex];
  const pct = spec.type === "line" || singleArea ? changePct(primary.data) : null;
  const shown = hover ?? (primaryIndex === 0 ? headlineAt(spec) : lastIndex(spec, primaryIndex));
  const total = piled && (focused === null || spec.type === "stacked");
  const unit = total && !singleArea ? spec.unit : primary.unit ?? spec.unit;
  const hist = spec.type === "histogram";
  const span = spec.type === "range" ? first.span?.[shown] ?? null : null;
  const counted = hist ? binTotals(first.data) : null;
  const big = hist ? first.data[shown] ?? null
    : span ? span.now ?? fmtSpan(span.low, span.high, unit)
      : total ? totalAt(spec.series, shown) : primary.data[shown] ?? null;
  const listed = piled ? [] : spec.series.filter((_, k) => k !== primaryIndex);
  const withFigure = spec.figure !== false;
  // The bin's range, the window behind a dot, or the hovered x label: what the big number is about.
  const at = [
    hover !== null || hist || span ? String(spec.x[shown]) : "",
    focused !== null && !total ? primary.name : "",
    counted ? `${counted.total} counted` : "",
    span && span.now !== null && span.low !== null && span.high !== null ? fmtSpan(span.low, span.high, unit) : "",
  ].filter(Boolean).join(" · ");
  return (
    <>
      <figcaption className="hb-chart-head">
        <span className="hb-chart-title">{spec.title ?? spec.series[0].name ?? "Chart"}</span>
        {!singleArea && pct !== null && withFigure && <span className={`hb-chip ${pct >= 0 ? "hb-chip-good" : "hb-chip-warn"}`}>{pct >= 0 ? "▲" : "▼"} {Math.abs(pct).toFixed(1)}%</span>}
      </figcaption>
      {withFigure && (
        <div className="hb-chart-figure">
          <span className="hb-chart-big">{big === null ? "–" : typeof big === "string" ? big : fmt(big, unit, { full: singleArea })}</span>
          <span className="hb-chart-at">
            {at}
            {listed.map((s, k) => {
              const v = s.data[shown] ?? null;
              return v === null ? null : <span key={k} className="hb-chart-other">{s.name ? `${s.name} ` : ""}{fmt(v, s.unit ?? spec.unit)}</span>;
            })}
          </span>
        </div>
      )}
      {singleArea && pct !== null && withFigure && (
        <div className="hb-area-change" data-up={pct >= 0}>
          {pct >= 0 ? "↗" : "↘"} {Math.abs(pct).toFixed(2)}%
        </div>
      )}
    </>
  );
}

/** The x labels that fit along the bottom (layout.xLabels): under each column, or for a line the first one starting
 *  at the left edge, the last ending at the right and the rest centred. */
function XLabels({ spec, layout }: { spec: ChartSpec; layout: XYLayout }) {
  const last = spec.x.length - 1;
  const anchor = (i: number) => (layout.slotted ? "middle" : i === 0 && last > 0 ? "start" : i === last && last > 0 ? "end" : "middle");
  return (
    <g>
      {layout.xLabels.map((i) => (
        <text key={i} x={layout.xAt(i)} y={layout.base + 19} textAnchor={anchor(i)} className="hb-chart-axis">{String(spec.x[i])}</text>
      ))}
    </g>
  );
}

/** Axis captions in the drawing's own margin, using the same 11px muted type as the ticks. They are part of the svg
 *  image; the accessible name carries the same words for a screen reader. */
function AxisTitles({ spec, layout }: { spec: ChartSpec; layout: XYLayout }) {
  return (
    <g>
      {spec.yLabel && <text x={layout.left} y={layout.top - 6} className="hb-chart-axis">{spec.yLabel}</text>}
      {spec.xLabel && <text x={layout.left} y={layout.H - 2} className="hb-chart-axis">{spec.xLabel}</text>}
    </g>
  );
}
