import { useId, useRef, useState } from "react";
import { InlineText } from "../../lib/InlineText";
import { formatNumber, formatPercent } from "../../lib/format";
import { Icon } from "../../lib/Icon";
import { addFieldDot, FieldDots, FIELD_PITCH } from "../chart/DotField";
import { useWidth } from "../chart/useWidth";
import type { FunnelStage } from "./funnelStages";

const COLOURS = ["neutral", 1, 1, 4, 2, 5, 3];
const BAND_HEIGHT = 32;

export function Funnel({ title, stages, lit }: { title?: string; stages: FunnelStage[]; lit?: number }) {
  const [open, setOpen] = useState<number | null>(null);
  const plot = useRef<HTMLTableCellElement>(null);
  const width = Math.min(480, Math.max(12, useWidth(plot) - 8));
  const detailId = useId();
  const chinese = /\p{Script=Han}/u.test(title ?? "") || stages.some(({ node }) => /\p{Script=Han}/u.test(node.label));
  const labels = chinese
    ? { title: "筛选漏斗", stage: "关卡", remaining: "剩余", loss: "减少", rate: "单关保留", scale: "点阵宽度按数量平方根缩放" }
    : { title: "Funnel", stage: "Stage", remaining: "Left", loss: "Drop", rate: "Step rate", scale: "Dot width uses the square root of the count" };
  const shown = stages.find(({ index }) => index === open);
  const largestDrop = Math.max(...stages.map(({ count, previous }) => (previous ?? count) - count));
  const first = stages[0].count;
  return (
    <div className="hb-card hb-funnel" onKeyDown={(event) => { if (event.key === "Escape") setOpen(null); }}>
      <div className="hb-funnel-head">
        <div className="hb-card-title">{title ?? labels.title}</div>
        <span>{labels.scale}</span>
      </div>
      <table className="hb-funnel-table" aria-label={title ?? labels.title}>
        <colgroup><col /><col className="hb-funnel-label-col" /><col className="hb-funnel-count-col" />
          <col className="hb-funnel-drop-col" /><col className="hb-funnel-rate-col" /></colgroup>
        <thead><tr>
          <td ref={plot} aria-hidden="true" /><th scope="col">{labels.stage}</th>
          <th scope="col">{labels.remaining}</th><th scope="col">{labels.loss}</th><th scope="col">{labels.rate}</th>
        </tr></thead>
        <tbody>{stages.map((stage, i) => {
          const { count, previous, node, index, adjustments } = stage;
          const drop = previous === undefined ? undefined : previous - count;
          const colour = `var(--hb-chart-${COLOURS[i] ?? 1})`;
          const current = lit === index || adjustments.some((adjustment) => adjustment.index === lit);
          const label = <>{node.icon && <Icon name={node.icon} size={14} />}<span>{node.label}</span></>;
          return (
            <tr key={index} data-current={current || undefined} data-open={open === index || undefined}>
              <td className="hb-funnel-plot"><Band width={width} start={count / first}
                end={(stages[i + 1]?.count ?? count) / first} colour={colour} /></td>
              <th scope="row">{node.note || adjustments.length ? (
                <button type="button" className="hb-funnel-label" aria-expanded={open === index}
                  aria-controls={open === index ? detailId : undefined} aria-current={current ? "step" : undefined}
                  onClick={() => setOpen(open === index ? null : index)}>{label}</button>
              ) : <span className="hb-funnel-label" aria-current={current ? "step" : undefined}>{label}</span>}</th>
              <td className={count === 0 ? "hb-funnel-loss" : undefined} aria-label={node.holds?.[0].text}>{formatNumber(count)}</td>
              <td className={drop && drop === largestDrop ? "hb-funnel-loss" : undefined}>
                {drop === undefined ? "—" : drop === 0 ? "0" : `−${formatNumber(drop)}`}
              </td>
              <td>{previous ? formatPercent(count / previous * 100) : "—"}</td>
            </tr>
          );
        })}</tbody>
      </table>
      {shown && <div id={detailId} className="hb-funnel-detail" role="region" aria-label={shown.node.label}>
        <div className="hb-funnel-detail-title">{shown.node.label}</div>
        {shown.adjustments.map(({ index, node, text }) => <p key={index}>
          <strong>{node.label} · {text}</strong>{node.note && <> · <InlineText text={node.note} /></>}
        </p>)}
        {shown.node.note && <p><InlineText text={shown.node.note} /></p>}
      </div>}
    </div>
  );
}

function Band({ width, start, end, colour }: { width: number; start: number; end: number; colour: string }) {
  const center = width / 2;
  const rows = 4;
  const startWidth = Math.sqrt(start);
  const endWidth = Math.sqrt(end);
  const dots = new Map<number, string[]>();
  if (start > 0) {
    for (let row = 0; row < rows; row++) {
      const progress = row / rows;
      const extent = Math.floor((startWidth + (endWidth - startWidth) * progress) * (center - 3) / FIELD_PITCH);
      const y = (BAND_HEIGHT + (2 * row - rows + 1) * FIELD_PITCH) / 2;
      for (let col = -extent; col <= extent; col++) {
        addFieldDot(dots, center + col * FIELD_PITCH, y, 1 - progress * 0.5);
      }
    }
  }
  return (
    <svg viewBox={`0 0 ${width} ${BAND_HEIGHT}`} width={width} height={BAND_HEIGHT} aria-hidden="true">
      {start > 0 ? <FieldDots dots={dots} colour={colour} /> :
        <circle cx={center} cy={BAND_HEIGHT / 2} r={3} fill="none" stroke="var(--hb-bad)" strokeWidth={1.25} />}
    </svg>
  );
}
