// Pie and donut: whole dots on a centered grid with a two-column legend below.
import { useMemo, useRef, useState } from "react";
import { addFieldDot, FieldDots, FIELD_PITCH } from "./DotField";
import { chartLabel, fmt, partColour, seriesName, shareNote, sharePct, type ChartSpec } from "./chartData";
import { ChartTip, type Tip } from "./ChartTip";
import { pickKeys } from "./pick";

const BOX = 292, C = BOX / 2, OUTER = 139, HOLE = 88;
const RADIAL_COLOURS = ["var(--hb-ink)", partColour(0), partColour(3), partColour(4),
  partColour(1), partColour(2), partColour(5), partColour(7)];

/** A point on the circle, at a fraction of a turn clockwise from 12 o'clock: (0, r) is the top; (0.25, r) is the right. */
function at(turn: number, r: number): [number, number] {
  const a = turn * 2 * Math.PI;
  return [+(C + r * Math.sin(a)).toFixed(2), +(C - r * Math.cos(a)).toFixed(2)];
}

/** One slice's outline from `start` to `end` (fractions of a turn): a wedge from the centre, or with a hole (a donut)
 *  a piece of the ring. A slice that is the whole circle stops just short of closing, or its arc would vanish. */
function slicePath(start: number, end: number, hole: number): string {
  const stop = Math.min(end, start + 0.9999);
  const large = stop - start > 0.5 ? 1 : 0;
  const [x1, y1] = at(start, OUTER);
  const [x2, y2] = at(stop, OUTER);
  if (hole === 0) return `M${C},${C} L${x1},${y1} A${OUTER},${OUTER} 0 ${large} 1 ${x2},${y2} Z`;
  const [x3, y3] = at(stop, hole);
  const [x4, y4] = at(start, hole);
  return `M${x1},${y1} A${OUTER},${OUTER} 0 ${large} 1 ${x2},${y2} L${x3},${y3} A${hole},${hole} 0 ${large} 0 ${x4},${y4} Z`;
}

/** A slice's name short enough for a donut's hole: "Fixed deposits" stays; "Equity mutual funds (large cap)" ->
 *  "Equity mutual f…". */
function shortLabel(label: string): string {
  if (label.length <= 15) return label;
  return `${label.slice(0, 14)}…`;
}

function radialDots(values: number[], total: number, hole: number) {
  let end = 0;
  const boundaries = values.map((value) => (end += value / total));
  const groups = values.map(() => new Map<number, string[]>());
  const edge = Math.floor(OUTER / FIELD_PITCH) * FIELD_PITCH;
  for (let x = -edge; x <= edge; x += FIELD_PITCH) {
    for (let y = -edge; y <= edge; y += FIELD_PITCH) {
      const distance = Math.hypot(x, y);
      if (distance < hole || distance > OUTER) continue;
      const turn = (Math.atan2(y, x) / (2 * Math.PI) + 1.25) % 1;
      const index = boundaries.findIndex((limit) => turn < limit);
      const position = (distance - hole) / (OUTER - hole);
      const depth = hole ? 1 - Math.abs(2 * position - 1) : 1 - position ** 2;
      addFieldDot(groups[index < 0 ? groups.length - 1 : index], C + x, C + y, 0.45 + 0.55 * depth);
    }
  }
  return groups;
}

/**
 * Pie and donut, from x (the slices) and the first series (their values, all positive: readChart checked that). A
 * donut shows the total in its middle; a pie shows it above. Values in % are shares already, so their total (100%)
 * says nothing: the biggest slice is shown instead, and the legend leaves out the value column. Pointing at a slice
 * or its legend row (or stepping with the arrow keys) fades the others and shows its hover card.
 */
export function PieChart({ spec }: { spec: ChartSpec }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const box = spec.height ?? BOX;
  const values = spec.series[0].data as number[];
  const total = values.reduce((sum, v) => sum + v, 0);
  const unit = spec.series[0].unit ?? spec.unit;
  const donut = spec.type === "donut";
  const hole = donut ? HOLE : 0;
  const dots = useMemo(() => radialDots(values, total, hole), [values, total, hole]);

  const slices: { start: number; end: number }[] = [];
  let start = 0;
  for (const v of values) {
    slices.push({ start, end: start + v / total });
    start += v / total;
  }

  const valuesAreShares = unit === "%";
  const biggest = values.indexOf(Math.max(...values));
  const headline = valuesAreShares
    ? { value: sharePct(values[biggest] / total), label: String(spec.x[biggest]) }
    : { value: fmt(total, unit, { full: true }), label: "Total" };

  /** Picks slice i (or none) and points the hover card at the middle of its ring. */
  function pick(i: number | null) {
    setPicked(i);
    const el = svg.current;
    const body = el?.parentElement;  // .hb-pie-body, which the card is placed in
    if (i === null || !el || !body) return setTip(null);
    const [x, y] = at((slices[i].start + slices[i].end) / 2, donut ? (OUTER + HOLE) / 2 : OUTER * 0.6);
    const drawing = el.getBoundingClientRect();
    const around = body.getBoundingClientRect();
    const label = String(spec.x[i]);
    setTip({ x: drawing.left - around.left + x * drawing.width / BOX,
      y: drawing.top - around.top + y * drawing.height / BOX, title: label,
      rows: [{ colour: RADIAL_COLOURS[i], name: seriesName(spec.series, 0), value: fmt(values[i], unit, { full: true }) }],
      note: valuesAreShares ? undefined : shareNote(values, values[i]) });
  }
  const selected = picked ?? pinned;
  const toggle = (i: number) => setPinned((current) => current === i ? null : i);
  const faded = (i: number) => selected === null || selected === i ? 1 : 0.28;
  const mouse = (i: number | null) => (e: { pointerType: string }) => e.pointerType === "mouse" && pick(i);

  return (
    <figure className="hb-card hb-chart hb-pie">
      <figcaption className="hb-chart-title">{spec.title ?? spec.series[0].name ?? "Chart"}</figcaption>
      {!donut && (
        <div className="hb-chart-figure">
          <span className="hb-chart-big">{headline.value}</span>
          <span className="hb-chart-at">{headline.label}</span>
        </div>
      )}
      <div className="hb-pie-body">
        <svg ref={svg} width={box} height={box} viewBox={`0 0 ${BOX} ${BOX}`} className="hb-pie-svg" role="img"
          aria-label={chartLabel(spec)} {...pickKeys(values.length, selected, (i) => {
            setPinned(null);
            pick(i);
          })}>
          {dots.map((slice, i) => (
            <g key={i} className="hb-pie-field" aria-hidden="true" pointerEvents="none">
              <FieldDots dots={slice} colour={RADIAL_COLOURS[i]} opacity={faded(i)} />
            </g>
          ))}
          {slices.map((s, i) => (
            <path key={i} d={slicePath(s.start, s.end, hole)} fill="transparent"
              className="hb-slice" onClick={() => toggle(i)} onPointerEnter={mouse(i)} onPointerLeave={mouse(null)} />
          ))}
          {donut && (
            <>
              <circle cx={C} cy={C} r={HOLE} fill="transparent"
                onClick={() => { setPinned(null); pick(null); }} />
              <g textAnchor="middle" pointerEvents="none">
                <text x={C} y={C - 12} className="hb-pie-label">
                  {pinned === null ? headline.label : shortLabel(String(spec.x[pinned]))}
                </text>
                <text x={C} y={C + 17} className="hb-pie-total">
                  {pinned === null ? headline.value : sharePct(values[pinned] / total)}
                </text>
              </g>
            </>
          )}
        </svg>
        <table className={`hb-pie-legend${valuesAreShares ? " hb-pie-legend-shares" : ""}`}>
          <tbody>
            {values.map((v, i) => (
              <tr key={i} onClick={() => toggle(i)} onPointerEnter={mouse(i)} onPointerLeave={mouse(null)} style={{ opacity: faded(i) }}>
                <td className="hb-pie-swatch"><i style={{ color: RADIAL_COLOURS[i] }} /></td>
                <td className="hb-pie-name"><button type="button" aria-pressed={pinned === i}>{spec.x[i]}</button></td>
                {!valuesAreShares && <td className="hb-pie-value">{fmt(v, unit)}</td>}
                <td className="hb-pie-share">{sharePct(v / total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ChartTip tip={tip} />
      </div>
      {spec.caveat && <div className="hb-chart-caveat">{spec.caveat}</div>}
      {spec.source && <div className="hb-chart-source">{spec.source}</div>}
    </figure>
  );
}
