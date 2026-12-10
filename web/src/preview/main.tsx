// A local gallery of the real chart blocks, for looking at the drawings in a browser without Hermes: `node preview.mjs`
// (from web/) builds it into preview/out/ and prints the file:// address. Sample data mirrors the design doc
// (hermes-bill-plugin/docs/dot-matrix-charts-v3.html), so the two can be compared side by side.
import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import { Blocks } from "../core/Blocks";
import { readBlocks } from "../core/readBlocks";
import { STYLE_PARTS } from "../styles/index";

const months = ["MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const income = [24000, 31000, 27000, 38000, 33000, 42000, 35000, 48600];
const spend = [19000, 24000, 30000, 22000, 31000, 28000, 38000, 29000];
const invest = [12000, 15000, 10000, 18000, 14000, 20000, 16000, 23000];

const board = readBlocks([
  // Area: one series, dot-filled bands and a line along the top edge.
  { type: "chart", kind: "area", title: "Net worth", x: ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"],
    unit: "¥", series: [{ name: "Net worth", data: [1936000, 1950000, 1982000, 1970000, 2010000, 1990000, 2045000, 2025000, 2090000, 2072000, 2142000, 2184620] }] },
  // Donut and pie: dots on a common grid, fading with the distance from the ring or the centre.
  { type: "chart", kind: "donut", title: "Allocation", x: ["Stocks", "Funds", "Cash", "Other"], unit: "%", series: [{ name: "Share", data: [45, 30, 15, 10] }] },
  { type: "chart", kind: "pie", title: "Spending", x: ["Housing", "Food", "Transport", "Other"], unit: "%", series: [{ name: "Share", data: [40, 30, 18, 12] }] },
  // Grouped bars, then a line of the same numbers.
  { type: "chart", kind: "bar", title: "Income, spend and invest", unit: "¥", x: months, series: [
    { name: "Income", data: income }, { name: "Spend", data: spend }, { name: "Invest", data: invest }] },
  { type: "chart", kind: "line", title: "Income vs spend vs invest", unit: "¥", x: months, series: [
    { name: "Income", data: income }, { name: "Spend", data: spend }, { name: "Invest", data: invest }] },
  // Rows, a combo, a waterfall, a histogram, a range and a scatter.
  { type: "chart", kind: "hbar", title: "Spending by category", unit: "¥",
    x: ["Housing", "Food", "Transport", "Shopping", "Health", "Other"],
    series: [{ name: "Spend", data: [8400, 5600, 3800, 3100, 2200, 1400] }] },
  { type: "chart", kind: "combo", title: "Spend against budget", unit: "¥", x: months, series: [
    { name: "Actual", data: spend }, { name: "Budget", data: [26000, 26000, 28000, 28000, 32000, 32000, 34000, 34000] }] },
  { type: "chart", kind: "waterfall", title: "Balance", unit: "¥", series: [{ name: "Run", points: [
    { label: "Opening", value: 18000, total: true }, { label: "Salary", value: 12000 }, { label: "Rent", value: -8000 },
    { label: "Food", value: -4000 }, { label: "Cashback", value: 2000 }, { label: "Other", value: -3000 }] }] },
  { type: "chart", kind: "histogram", title: "Ticket sizes", unit: "¥",
    x: ["0–10", "10–20", "20–30", "30–40", "40–50", "50–60", "60–70", "70–80"],
    series: [{ name: "Trades", data: [3, 7, 10, 10, 9, 8, 4, 1] }] },
  { type: "chart", kind: "range", title: "Weekly low to high", unit: "¥", x: ["W1", "W2", "W3", "W4", "W5", "W6"],
    series: [{ name: "Low–high", low: [27, 35, 32, 49, 38, 42], high: [68, 104, 86, 136, 118, 149] }] },
  { type: "chart", kind: "scatter", title: "Amount against count", xLabel: "Trades", yLabel: "Amount", unit: "¥", series: [
    { name: "Food", points: [[7, 3000], [11, 7000], [15, 5000], [17, 10000], [21, 9000], [24, 13000], [28, 11000],
      [31, 17000], [34, 15000], [37, 19000], [42, 18000], [46, 22000]].map(([x, y]) => ({ x, y })) },
    { name: "Transport", points: [[5, 2000], [10, 4000], [14, 3000], [19, 5000], [24, 4000], [26, 8000], [30, 6000],
      [33, 10000], [36, 8000], [40, 11000], [44, 10000], [47, 14000]].map(([x, y]) => ({ x, y })) }] },
  // The heatmap is its own block: twelve weeks of daily trade counts.
  { type: "heatmap", title: "Trades per day",
    rows: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    cols: Array.from({ length: 12 }, (_, i) => `W${i + 1}`),
    values: [
      [3, 6, 4, 9, 2, 5, 8, 3, 5, 7, 4, 6],
      [5, 4, 8, 7, 4, 8, 6, 4, 0, 5, 7, 8],
      [4, 9, 4, 6, 5, 7, 1, 8, 5, 8, 6, 7],
      [6, 3, 7, 8, 1, 5, 9, 6, 3, 8, 2, 6],
      [8, 9, 7, 12, 6, 7, 9, 8, 6, 11, 8, 10],
      [11, 10, 9, 11, 9, 12, 10, 5, 10, 8, 11, 12],
      [6, 8, 10, 8, 7, 8, 10, 8, 10, 7, 9, 8],
    ] },
]);

/** The plugin's whole stylesheet, put on the page once. */
const sheet = document.createElement("style");
sheet.textContent = STYLE_PARTS.join("\n");
document.head.append(sheet);

const bar = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12, padding: "12px 16px" } as const;
const button = {
  font: "inherit", color: "inherit", background: "transparent", cursor: "pointer",
  border: "1px solid currentColor", borderRadius: 6, padding: "4px 10px", opacity: 0.75,
} as const;

function Preview() {
  const [dark, setDark] = useState(true);
  return (
    <div className={dark ? "dark" : ""} style={{ minHeight: "100vh", background: dark ? "#0a0a0a" : "#fafafa", color: dark ? "#ededed" : "#171717" }}>
      <div style={bar}>
        <strong style={{ font: "600 14px system-ui" }}>hermes-genui · chart preview</strong>
        <span style={{ font: "12px ui-monospace, monospace", opacity: 0.6 }}>悬停看 tooltip，方向键沿 x 轴走，Esc 收起</span>
        <span style={{ marginLeft: "auto" }} />
        <button type="button" style={button} onClick={() => setDark((on) => !on)}>{dark ? "◐ Light" : "◐ Dark"}</button>
      </div>
      <div style={{ maxWidth: 780, margin: "0 auto", padding: "8px 16px 48px" }}>
        <Blocks blocks={board} />
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><Preview /></StrictMode>);
