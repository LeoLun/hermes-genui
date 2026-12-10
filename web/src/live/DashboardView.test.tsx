import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DashboardView, type Board } from "./DashboardView";

afterEach(cleanup);

const BOARD = { title: "Operations", live: false, blocks: [
  { type: "kpis", items: [{ label: "Needs you", value: 2 }] },
  { type: "checklist", title: "Needs you", items: [{ text: "Review inventory", id: "a1" }, { text: "Check orders", id: "b2" }] },
  { type: "list", items: [{ title: "Show inventory details", run: "Show inventory details" }] },
] };

function draw(board: Board = BOARD) {
  const load = vi.fn(async (): Promise<Board | undefined> => board);
  const fill = vi.fn();
  render(<DashboardView load={load} fill={fill} />);
  return { load, fill };
}

describe("the Live badge on a kept dashboard is the host's own knowledge", () => {
  const SRC = { type: "source", text: "BLS JOLTS", url: "https://www.bls.gov/jlt" };

  it("a refreshing dashboard says Live — a fact the route answered, not the model — and echoes no shown source", async () => {
    draw({ title: "Operations", live: true, blocks: [...BOARD.blocks, SRC] });
    const badge = await screen.findByText("Live");
    expect(badge.getAttribute("data-live")).toBe("live");
    expect(badge.className).toContain("hb-provenance-badge");
    // tweak 2026-11-25 #1: the SRC block draws its own line above; the footer repeats nothing
    expect(document.querySelector(".hb-provenance-source")).toBeNull();
    expect(document.querySelectorAll(".hb-source").length).toBe(1); // shown once, in the flow
  });

  it("a scheduled page updates itself: pill, whether or not a refresh job is running right now", async () => {
    const load = vi.fn(async (): Promise<Board> => ({ title: "Executive", live: false, schedule: "07:00",
      at: "2026-11-15T09:12:00", refreshing: false, error: null, blocks: [SRC] }));
    render(<DashboardView load={load} fill={vi.fn()} />);
    expect(await screen.findByText("Live")).toBeTruthy();
    cleanup();
    const running = vi.fn(async (): Promise<Board> => ({ title: "Executive", live: false,
      at: "2026-11-15T09:12:00", refreshing: true, error: null, blocks: [SRC] }));
    render(<DashboardView load={running} fill={vi.fn()} />);
    expect(await screen.findByText("Live")).toBeTruthy(); // refreshing counts even without a schedule
  });

  it("a kept page nobody keeps fresh grows no line at all — its shown source block stands on its own", async () => {
    const load = vi.fn(async (): Promise<Board> => ({ title: "Static", live: false,
      blocks: [{ type: "heading", level: 2, text: "Notes" }, SRC] }));
    render(<DashboardView load={load} fill={vi.fn()} />);
    await screen.findByText("Notes");
    expect(document.querySelector(".hb-provenance-badge")).toBeNull();
    expect(document.querySelector(".hb-provenance")).toBeNull(); // no echo, no claim: the block says it once
  });

  it("the pill rides every answer of the kept view; the sources it shows are never echoed", async () => {
    const load = vi.fn(async (): Promise<Board> => ({ title: "Operations", live: true, blocks: [SRC,
      list()]}));
    render(<DashboardView load={load} fill={vi.fn()} />);
    const pill = await screen.findByText("Live");
    expect(pill.closest(".hb-provenance")).toBeTruthy();
    expect(document.querySelectorAll(".hb-provenance-source").length).toBe(0);
    expect(document.querySelectorAll(".hb-source").length).toBe(2); // both blocks drew themselves
    expect(document.querySelector(".hb-provenance")!.children).toHaveLength(1); // the pill, alone
  });
});

function list() {
  return { type: "source", title: "Sources",
    items: [{ label: "Yahoo Finance", url: "https://finance.yahoo.com", kind: "web", accessed: "2026-11-24" }] };
}

describe("DashboardView", () => {
  it("draws the assembled board with the plugin's own blocks", async () => {
    draw();
    await screen.findByText("Review inventory");
    expect(screen.getByRole("heading", { name: "Operations" })).toBeTruthy();
    expect(document.querySelector(".hb-kpi")).toBeTruthy();
    expect(document.querySelector(".hb-dash")?.classList.contains("hb-blocks")).toBe(true);
  });

  it("a dashboard page shows its Refresh bar, and Refresh asks for a new snapshot", async () => {
    const refresh = vi.fn(async () => {});
    const load = vi.fn(async (): Promise<Board | undefined> => ({ ...BOARD, title: "Executive",
      at: "2026-11-15T09:12:00", refreshing: false, error: null }));
    render(<DashboardView load={load} fill={vi.fn()} refresh={refresh} />);
    fireEvent.click(await screen.findByRole("button", { name: /Refresh/ }));
    expect(refresh).toHaveBeenCalledOnce();
    expect(document.querySelector(".hb-refresh-label")?.textContent).toBe("Snapshot");
  });

  it("a page this profile doesn't have says so instead of loading forever", async () => {
    render(<DashboardView load={async () => { throw new Error("404"); }} fill={vi.fn()} />);
    expect(await screen.findByText(/isn't in this profile/)).toBeTruthy();
    expect(screen.queryByText("Loading…")).toBeNull();
  });

  it("a tap only fills a chat, it never sends", async () => {
    const { fill } = draw();
    fireEvent.click(await screen.findByRole("button", { name: /Show inventory details/ }));
    expect(fill).toHaveBeenCalledWith("Show inventory details");
  });

  it("a block's send on a page answers honestly: a draft when the fill landed, a failure when it threw", async () => {
    const page = { ...BOARD, blocks: [{ type: "table", caption: "Spend", interactive: true,
      columns: [{ id: "shop", label: "Shop" }, { id: "spend", label: "Spend", kind: "currency", unit: "$" }],
      rows: [{ shop: "A", spend: 1200 }] }] };
    const word = (root: HTMLElement) => root.querySelector(".hb-table-status")!.textContent;

    const landed = vi.fn(async () => true);
    const first = render(<DashboardView load={async () => page} fill={landed} />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Select row A" }));
    fireEvent.click(screen.getByRole("button", { name: /to the chat/ }));
    await vi.waitFor(() => expect(word(first.container)).toBe("In the composer — press Send."));
    expect(landed).toHaveBeenCalled();
    first.unmount();

    const broken = vi.fn(async () => { throw new Error("no chat to open"); });
    const second = render(<DashboardView load={async () => page} fill={broken} />);
    fireEvent.click(await screen.findByRole("checkbox", { name: "Select row A" }));
    fireEvent.click(screen.getByRole("button", { name: /to the chat/ }));
    await vi.waitFor(() => expect(word(second.container)).toBe("Send failed — nothing was sent or kept."));
  });

  it("reports an empty dashboard", async () => {
    draw({ title: null, blocks: [], live: false });
    expect(await screen.findByText(/No dashboard blocks to show/)).toBeTruthy();
  });

  it("after a refresh drops a ticked item, no tick moves onto another item", async () => {
    const list = (ids: string[]) => ({ title: "Operations", live: false, blocks: [
      { type: "checklist", items: ids.map((id) => ({ text: `Item ${id}`, id })) }] });
    const boards = [list(["a", "b", "c", "d"]), list(["a", "c", "d"])];
    const load = vi.fn(async (): Promise<Board | undefined> => boards[0]);
      const { rerender } = render(<DashboardView load={load} fill={vi.fn()} />);
    fireEvent.click(await screen.findByRole("checkbox", { name: /Item b/ }));
    expect(screen.getByRole("checkbox", { name: /Item b/ }).getAttribute("aria-checked")).toBe("true");
    boards.shift();
    rerender(<DashboardView load={load} fill={vi.fn()} refreshNow={1} />);
    await vi.waitFor(() => expect(screen.queryByRole("checkbox", { name: /Item b/ })).toBeNull());
    expect((screen.getByRole("checkbox", { name: /Item c/ }) as HTMLInputElement).getAttribute("aria-checked"))
      .not.toBe("true");
    fireEvent.click(screen.getByRole("checkbox", { name: /Item d/ }));
    expect(screen.getByRole("checkbox", { name: /Item d/ }).getAttribute("aria-checked")).toBe("true");
  });

  it("a board with live sections refreshes every 5 seconds", async () => {
    vi.useFakeTimers();
    const load = vi.fn(async (): Promise<Board | undefined> => ({ title: "Operations", live: true, blocks: BOARD.blocks }));
    render(<DashboardView load={load} fill={vi.fn()} />);
    await vi.advanceTimersByTimeAsync(5100);
    await vi.advanceTimersByTimeAsync(5100);
    expect(load.mock.calls.length).toBeGreaterThanOrEqual(3);
    vi.useRealTimers();
  });

});

