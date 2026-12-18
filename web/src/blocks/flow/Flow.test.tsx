import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Blocks } from "../../core/Blocks";
import { readBlocks } from "../../core/readBlocks";
import { fitsAcross } from "./Flow";

afterEach(cleanup);

const flow = { type: "flow", id: "tf", title: "How a transformer picks the next word", nodes: [
  { id: "tokens", label: "Tokens", icon: "note", note: "The text cut into **pieces**." },
  { id: "attn", label: "Attention", note: "Each token weighs the others." },
  { id: "ffn", label: "Feed-forward" },
], groups: [{ label: "Repeated × 12 layers", nodes: ["attn", "ffn"] }] };

const draw = (blocks: unknown[]) => render(<Blocks blocks={readBlocks(blocks)} />);

const funnel = { type: "flow", id: "funnel", title: "港股通筛选漏斗", nodes: [
  { id: "pool", label: "港股通全池", holds: ["709 只"] },
  { id: "d6", label: "D6 个人否决", holds: ["−1 只"], note: "神威药业 02877 整只出池" },
  { id: "valid", label: "有效财报", holds: ["637 只"], note: "东财 F10" },
  { id: "pre", label: "预筛", holds: ["483 只"] },
  { id: "a", label: "A 组 · 资产垫", holds: ["20 只"] },
  { id: "adj", label: "扣合约负债＋折价", holds: ["5 只"] },
  { id: "e", label: "E 组 · 衰退风险", holds: ["剩 2 只"] },
  { id: "b", label: "B 组 · 现金流", holds: ["1 只"] },
  { id: "c", label: "C 组 · 派息兑现", holds: ["0 只"] },
] };

describe("Flow", () => {
  it("shows the saved count flow as a dot funnel, with the signed removal in the next stage's details", () => {
    const { container } = draw([funnel, { type: "steps", for: "funnel", items: [
      { title: "财报", node: "valid" },
      { title: "资产垫", node: "a" },
    ] }]);
    expect(container.querySelectorAll(".hb-funnel tbody tr")).toHaveLength(8);
    expect(container.querySelector(".hb-flow-arrow")).toBeNull();
    expect(screen.getByText("−463")).toBeTruthy();
    expect(screen.getByText("4.1%")).toBeTruthy();
    expect(container.querySelector(".hb-funnel tbody tr:last-child svg circle")?.getAttribute("fill")).toBe("none");
    const valid = screen.getByRole("button", { name: "有效财报" });
    expect(valid.getAttribute("aria-current")).toBe("step");
    fireEvent.click(valid);
    const note = screen.getByRole("region", { name: "有效财报" });
    expect(note.textContent).toContain("D6 个人否决 · −1 只");
    expect(note.textContent).toContain("神威药业 02877");
    fireEvent.keyDown(valid, { key: "Escape" });
    expect(screen.queryByRole("region", { name: "有效财报" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(container.querySelector(".hb-funnel [aria-current=step]")?.textContent).toBe("A 组 · 资产垫");
  });

  it("keeps a named flow with incompatible counts or animated steps as a regular flow", () => {
    const growing = funnel.nodes.map((node) => node.id === "a" ? { ...node, holds: ["500 只"] } : node);
    expect(draw([{ ...funnel, nodes: growing }]).container.querySelector(".hb-funnel")).toBeNull();
    cleanup();
    const { container } = draw([funnel, { type: "steps", for: "funnel", items: [
      { title: "筛选", node: "pre" },
      { title: "资产垫", node: "a", send: true },
    ] }]);
    expect(container.querySelector(".hb-flow")).toBeTruthy();
    expect(container.querySelector(".hb-funnel")).toBeNull();
  });

  it("draws the title, every node in order with arrows between, and the repeat frame round its group", () => {
    const { container } = draw([flow]);
    expect(screen.getByText("How a transformer picks the next word")).toBeTruthy();
    const labels = [...container.querySelectorAll(".hb-flow-label")].map((n) => n.textContent);
    expect(labels).toEqual(["Tokens", "Attention", "Feed-forward"]);
    expect(container.querySelectorAll(".hb-flow-arrow").length).toBe(2);
    const frame = container.querySelector(".hb-flow-group")!;
    expect(frame.querySelector(".hb-flow-group-label")!.textContent).toBe("Repeated × 12 layers");
    expect([...frame.querySelectorAll(".hb-flow-label")].map((n) => n.textContent)).toEqual(["Attention", "Feed-forward"]);
    expect(container.querySelector(".hb-flow-node svg")).not.toBeNull();  // the icon
  });

  it("flows right in a wide column, and down when asked or when the column is too narrow", () => {
    const wide = draw([flow]);
    expect(wide.container.querySelector(".hb-flow-right")).not.toBeNull();
    cleanup();
    const asked = draw([{ ...flow, direction: "down" }]);
    expect(asked.container.querySelector(".hb-flow-down")).not.toBeNull();
    cleanup();
    const long = { type: "flow", nodes: Array.from({ length: 8 }, (_, i) => ({ id: `n${i}`, label: `Stage ${i}` })) };
    const narrow = draw([long]);  // 8 boxes don't fit the 560px column assumed in tests
    expect(narrow.container.querySelector(".hb-flow-down")).not.toBeNull();
  });

  it("opens one note at a time in a panel under the diagram, and closes it on a second tap or Escape", () => {
    const { container } = draw([flow]);
    const tokens = screen.getByRole("button", { name: /Tokens/ });
    const attn = screen.getByRole("button", { name: /Attention/ });
    expect(tokens.getAttribute("aria-expanded")).toBe("false");
    expect(container.querySelector(".hb-flow-panel")).toBeNull();
    fireEvent.click(tokens);
    expect(tokens.getAttribute("aria-expanded")).toBe("true");
    const panel = container.querySelector(".hb-flow-panel")!;
    expect(tokens.getAttribute("aria-controls")).toBe(panel.id);
    expect(panel.textContent).toContain("The text cut into pieces.");
    expect(panel.querySelector("strong")!.textContent).toBe("pieces");
    fireEvent.click(attn);
    expect(tokens.getAttribute("aria-expanded")).toBe("false");
    expect(attn.getAttribute("aria-expanded")).toBe("true");
    expect(container.querySelector(".hb-flow-panel")!.textContent).toContain("Each token weighs the others.");
    fireEvent.click(attn);
    expect(container.querySelector(".hb-flow-panel")).toBeNull();
    fireEvent.click(attn);
    fireEvent.keyDown(attn, { key: "Escape" });
    expect(container.querySelector(".hb-flow-panel")).toBeNull();
  });

  it("draws a node without a note as a plain box, not a button", () => {
    draw([flow]);
    expect(screen.queryByRole("button", { name: /Feed-forward/ })).toBeNull();
    expect(screen.getByText("Feed-forward")).toBeTruthy();
  });

  it("fits across only when every box has room: 5 boxes and a group fit 560px, 6 don't", () => {
    expect(fitsAcross(5, 1, 560)).toBe(true);
    expect(fitsAcross(6, 0, 560)).toBe(false);
    expect(fitsAcross(2, 0, 300)).toBe(true);
  });
});
