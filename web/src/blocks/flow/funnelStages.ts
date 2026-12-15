import type { Chip, FlowBlock, FlowNode } from "./read";

export type FunnelStage = {
  index: number;
  node: FlowNode;
  count: number;
  previous?: number;
  adjustments: { index: number; node: FlowNode; text: string }[];
};

// A count chip, optionally with a unit and a "remaining" prefix. Percentages, ranges and other chips stay flows.
const COUNT = /^(?:(?:剩余?|remaining)\s*)?([−-]?)(\d{1,3}(?:,\d{3})+|\d+)\s*([\p{L}]+(?:[ -][\p{L}]+)*)?$/iu;

function countChip(chips: Chip[] | undefined) {
  if (chips?.length !== 1) return null;
  const text = chips[0].text;
  const match = COUNT.exec(text.trim());
  if (!match) return null;
  const count = Number(match[2].replaceAll(",", ""));
  const unit = (match[3] ?? "").toLowerCase().replace(/([a-z]{3,})s$/, "$1");
  return Number.isSafeInteger(count) ? { count, unit, text, adjustment: match[1] !== "" } : null;
}

/** Older boards already call these flows "funnel" or "漏斗". Keep their data and derive a compact view only
 * when all chips describe one non-increasing population. Signed removals annotate the next population. */
export function funnelStages({ id, title, nodes, groups }: FlowBlock): FunnelStage[] | null {
  if (groups?.length || (!/\bfunnel\b/i.test(id ?? "") && !/\bfunnel\b|漏斗/i.test(title ?? ""))) return null;
  const stages: FunnelStage[] = [];
  let adjustments: FunnelStage["adjustments"] = [];
  let removed = 0;
  let unit: string | undefined;
  for (const [index, node] of nodes.entries()) {
    const chip = countChip(node.holds);
    if (!chip || (unit && chip.unit && unit !== chip.unit)) return null;
    if (chip.unit) unit = chip.unit;
    const previous = stages.at(-1)?.count;
    if (chip.adjustment) {
      if (previous === undefined || chip.count === 0 || chip.count > previous - removed) return null;
      removed += chip.count;
      adjustments.push({ index, node, text: chip.text });
      continue;
    }
    if (previous === undefined ? chip.count === 0 : chip.count > previous - removed) return null;
    stages.push({ index, node, count: chip.count, previous, adjustments });
    adjustments = [];
    removed = 0;
  }
  return stages.length >= 2 && !adjustments.length ? stages : null;
}
