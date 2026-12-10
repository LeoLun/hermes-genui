import { describe, expect, it } from "vitest";
import { cellAppearance, cellText, rangeOf } from "./heatmapColour";

const range = { low: -10, high: 10 };

describe("a heatmap cell's colour and text", () => {
  it("finds the range, skipping blanks", () => {
    expect(rangeOf([[4, -1], [null, 7]])).toEqual({ low: -1, high: 7 });
    expect(rangeOf([[null]])).toEqual({ low: 0, high: 0 });
  });
  it("shades losses warm and gains green, deeper the bigger, on a diverging scale", () => {
    expect(cellAppearance(-10, range, "diverging").colour).toContain("var(--hb-warn) 100%");
    expect(cellAppearance(10, range, "diverging").colour).toContain("var(--hb-good) 100%");
    expect(cellAppearance(5, range, "diverging").depth).toBeGreaterThan(cellAppearance(0, range, "diverging").depth);
  });
  it("grows dots and blends the low colour into blue on a sequential scale", () => {
    expect(cellAppearance(-10, range, "sequential").depth).toBe(0.45);
    expect(cellAppearance(10, range, "sequential").depth).toBe(1);
    expect(cellAppearance(3, { low: 3, high: 3 }, "sequential").colour).toContain("var(--hb-accent) 100%");
  });
  it("prints a number short, with its unit", () => {
    expect(cellText(4.125, "%")).toBe("4.1%");
    expect(cellText(7)).toBe("7");
    expect(cellText(2.5, "h")).toBe("2.5 h");
    expect(cellText(null, "%")).toBe("–");
  });
});
