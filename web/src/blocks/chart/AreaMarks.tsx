// Each band's edge and interior are sampled on a common grid. Nulls break a band's run.
import { memo } from "react";
import { addFieldDot, FieldDots, FIELD_PITCH, LineDots } from "./DotField";
import { partColour, type Band } from "./chartData";
import { lineRuns, type Point } from "./geometry";
import type { XYLayout } from "./layout";

export const AreaMarks = memo(function AreaMarks({ bands, layout, focused, hover }: {
  bands: (Band | null)[][]; layout: XYLayout; focused: number | null; hover: number | null;
}) {
  return (
    <g aria-hidden="true">
      {bands.map((partBands, k) => (
        <Area key={k} bands={partBands} layout={layout} colour={partColour(k)} hover={hover}
          fillOpacity={focused !== null && k !== focused ? 0.12 : bands.length > 1 && k === 0 ? 0.26 : 0.55}
          edgeOpacity={focused === null || k === focused ? 1 : 0.28} />
      ))}
    </g>
  );
});

function Area({ bands, layout, colour, fillOpacity, edgeOpacity, hover }: {
  bands: (Band | null)[]; layout: XYLayout; colour: string; fillOpacity: number; edgeOpacity: number;
  hover: number | null;
}) {
  const tops: (Point | null)[] = bands.map((b, i) => (b === null ? null : [layout.xAt(i), layout.yAt(b.to)]));
  const { left, top, base } = layout;
  const pitch = FIELD_PITCH;
  const rowAt = (y: number) => Math.round((base - Math.max(top, Math.min(base, y))) / pitch);

  return lineRuns(tops).map(({ pts, from }) => {
    if (pts.length === 1) return <g key={from} opacity={edgeOpacity}><LineDots points={pts} colour={colour} /></g>;
    const interior = new Map<number, string[]>();
    const baseline = pts.map((_, k) => layout.yAt(bands[from + k]!.from));
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      if (x0 >= x1) continue;
      const firstCol = Math.ceil((x0 - left) / pitch);
      const lastCol = i === pts.length - 1 ? Math.floor((x1 - left) / pitch) : Math.ceil((x1 - left) / pitch) - 1;
      for (let col = firstCol; col <= lastCol; col++) {
        const x = left + col * pitch;
        const weight = (x - x0) / (x1 - x0);
        const endRow = rowAt(y0 + (y1 - y0) * weight);
        const startRow = rowAt(baseline[i - 1] + (baseline[i] - baseline[i - 1]) * weight);
        const span = Math.abs(endRow - startRow);
        const direction = Math.sign(endRow - startRow);
        for (let step = 1; step < span; step++) {
          addFieldDot(interior, x, base - (startRow + step * direction) * pitch, step / span, 0.82);
        }
      }
    }
    return (
      <g className="hb-chart-area" key={from}>
        <FieldDots dots={interior} colour={colour} opacity={fillOpacity} />
        <g opacity={edgeOpacity}>
          <LineDots points={pts} colour={colour}
            active={hover !== null && hover >= from && hover < from + pts.length ? hover - from : null} />
        </g>
      </g>
    );
  });
}
