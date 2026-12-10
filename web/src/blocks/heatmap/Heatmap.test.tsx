import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { readBlocks } from "../../core/readBlocks";
import { Blocks } from "../../core/Blocks";

afterEach(cleanup);

const draw = (block: unknown) => render(<Blocks blocks={readBlocks([block])} />).container;

describe("Heatmap", () => {
  it("draws complete nine-dot cells, shading a loss warm", () => {
    const c = draw({ type: "heatmap", title: "Banks", rows: ["JPM"], cols: ["Q1", "Q2"], values: [[4.1, -1.2]], unit: "%" });
    expect(screen.getByText("Banks")).toBeTruthy();
    fireEvent.focus(screen.getByRole("button", { name: "JPM, Q1: 4.1%" }));
    expect(screen.getByRole("status").textContent).toBe("JPM · Q1: 4.1%");
    expect(screen.getByRole("rowheader").textContent).toBe("JPM");
    const loss = screen.getByRole("button", { name: "JPM, Q2: -1.2%" }) as HTMLElement;
    const dots = loss.querySelector("svg path");
    expect(dots?.getAttribute("d")?.match(/M/g)).toHaveLength(9);
    expect(dots?.getAttribute("fill")).toContain("var(--hb-warn)");
    expect(c.querySelectorAll('[role="columnheader"]').length).toBe(2);
  });

  it("shows a cell's number when it is tapped", () => {
    const cols = Array.from({ length: 8 }, (_, i) => `M${i + 1}`);
    draw({ type: "heatmap", rows: ["JPM"], cols, values: [cols.map((_, i) => i)] });
    expect(screen.getByRole("status").textContent).toBe("");
    fireEvent.click(screen.getByRole("button", { name: "JPM, M8: 7" }));
    expect(screen.getByRole("status").textContent).toBe("JPM · M8: 7");
    expect(screen.getByText(/JPM · M8/)).toBeTruthy();
  });

  it("steps the other cells back and outlines the one under the pointer", () => {
    draw({ type: "heatmap", rows: ["JPM", "GS"], cols: ["Q1", "Q2"], values: [[4.1, -1.2], [0.4, 2.2]], unit: "%" });
    const cell = screen.getByRole("button", { name: "JPM, Q1: 4.1%" }) as HTMLElement;
    fireEvent.pointerEnter(cell);
    expect(cell.classList.contains("hb-heat-cell-lit")).toBe(true);
    expect(cell.style.opacity).toBe("");
    const others = [...document.querySelectorAll<HTMLElement>(".hb-heat-cell")].filter((c) => c !== cell);
    expect(others.map((c) => c.style.opacity)).toEqual(["0.32", "0.32", "0.32"]);
    fireEvent.pointerLeave(cell);
    expect([...document.querySelectorAll<HTMLElement>(".hb-heat-cell")].every((c) => c.style.opacity === "")).toBe(true);
  });

  it("reads a cell with no number as no data, so it isn't heard as a zero", () => {
    draw({ type: "heatmap", title: "Banks", rows: ["JPM"], cols: ["Q1", "Q2"], values: [[4.1, null]], unit: "%" });
    const cell = screen.getByRole("button", { name: "JPM, Q2: no data" });
    expect(cell.textContent).toBe("");
    expect(cell.querySelector("svg")).toBeNull();
    expect(screen.getByRole("button", { name: "JPM, Q1: 4.1%" })).toBeTruthy();
  });
});
