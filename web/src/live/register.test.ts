import { describe, expect, it, vi } from "vitest";
import { registerLive } from "./register";

let pagesList: unknown = { pages: [] };
let failing = false;

function fakeCtx() {
  const live = new Map<string, { area: string; data?: unknown }>();
  const ticks: Array<() => void> = [];
  const ctx = {
    rest: vi.fn(async (path: string, init?: unknown) => {
      if (failing) throw new Error("404");
      return path === "/pages" ? pagesList : { path, init };
    }),
    setInterval: vi.fn((fn: () => void) => { ticks.push(fn); return () => {}; }),
    register: vi.fn((c: { id: string; area: string; data?: unknown }) => {
      live.set(c.id, c);
      return () => live.delete(c.id);
    }),
  };
  return { ctx, live, tick: () => ticks.forEach((fn) => fn()) };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("registerLive", () => {
  it("only asks for saved dashboards and registers no route when there are none", async () => {
    const { ctx, live } = fakeCtx();
    registerLive(ctx, () => false);
    await settle();
    expect(ctx.rest.mock.calls).toEqual([["/pages"]]);
    expect(live.size).toBe(0);
    expect(ctx.setInterval).toHaveBeenCalledWith(expect.any(Function), 5000);
  });

  it("gives each designed dashboard a sidebar row and a page, and takes them away when it goes", async () => {
    pagesList = { pages: [{ slug: "executive", title: "Executive", kind: "dashboard" }] };
    const { ctx, live, tick } = fakeCtx();
    registerLive(ctx, () => false);
    await settle();
    expect(live.get("hermes-genui-page-executive")?.data).toEqual({ path: "/genui-board/executive" });
    expect(live.get("hermes-genui-page-executive-nav")?.data).toEqual(
      { codicon: "dashboard", label: "Executive", path: "/genui-board/executive" });
    pagesList = { pages: [] };
    tick();
    await settle();
    expect(live.has("hermes-genui-page-executive")).toBe(false);
    expect(live.has("hermes-genui-page-executive-nav")).toBe(false);
  });

  it("a profile that can't list pages (another profile, an older plugin) takes the rows away", async () => {
    pagesList = { pages: [{ slug: "executive", title: "Executive", kind: "dashboard" }] };
    const { ctx, live, tick } = fakeCtx();
    registerLive(ctx, () => false);
    await settle();
    expect(live.has("hermes-genui-page-executive-nav")).toBe(true);
    failing = true;
    tick();
    await settle();
    expect(live.has("hermes-genui-page-executive-nav")).toBe(false);
    failing = false;
    pagesList = { pages: [] };
  });

  it("doesn't ask while the window is hidden", async () => {
    const { ctx, tick } = fakeCtx();
    registerLive(ctx, () => false);
    await settle();
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    tick();
    await settle();
    expect(ctx.rest.mock.calls.filter(([path]) => path === "/pages")).toHaveLength(1);
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
  });

});
