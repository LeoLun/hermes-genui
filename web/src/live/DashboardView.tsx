// A saved dashboard uses the same blocks as chat. Actions open a chat with a draft.
import { useCallback, useEffect, useRef, useState } from "react";
import { Blocks } from "../core/Blocks";
import { readBlocks } from "../core/readBlocks";
import { BlockActions, type SendResult } from "../host/actions";
import { RefreshBar } from "./RefreshBar";

export type Snapshot = { at: string | null; refreshing: boolean; error: string | null; schedule?: string | null };
/** The payload from GET /pages/<slug>. */
export type Board = { title: string | null; blocks: unknown[]; live?: boolean;
  at?: string | null; refreshing?: boolean; error?: string | null; schedule?: string | null };
type Drawn = { title: string | null; blocks: ReturnType<typeof readBlocks>; live: boolean; snapshot: Snapshot | null };

function snapshotOf(board: Board): Snapshot | null {
  if (board.at === undefined && board.refreshing === undefined) return null;
  return { at: board.at ?? null, refreshing: Boolean(board.refreshing),
    error: board.error ?? null, schedule: board.schedule ?? null };
}

/** Every checklist on a board, by where it sits ("1", "3.tabs.0.children.0"), with its items in order. */
function checklistsByPath(node: unknown, found: Record<string, (string | undefined)[]> = {}) {
  if (Array.isArray(node)) node.forEach((n) => checklistsByPath(n, found));
  else if (node && typeof node === "object") {
    const block = node as { type?: string; path?: string; items?: { id?: string; text?: string }[] };
    if (block.type === "checklist" && typeof block.path === "string" && Array.isArray(block.items)) {
      found[block.path] = block.items.map((i) => i.id ?? i.text);
    }
    Object.values(node).forEach((v) => { if (v && typeof v === "object") checklistsByPath(v, found); });
  }
  return found;
}

/** A short, stable name for a set of checklists and their items: the board remounts (and its ticks start fresh) only
 *  when this changes. */
function signature(ids: Record<string, (string | undefined)[]>): string {
  const text = JSON.stringify(ids);
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export function DashboardView({ load, fill, refreshNow = 0, refresh }: {
  load: () => Promise<Board | undefined>;
  /** Opens (or finds) a chat and puts the text in its box. Answers whether the text landed, so a block's send can
   *  report what really happened instead of guessing: a page has no chat to submit into, so a tap here is always a
   *  draft, and an answer of false makes it an honest failure. */
  fill: (text: string) => boolean | void | Promise<unknown>;
  refresh?: () => Promise<void>;
  /** Changing it refreshes at once (after an action elsewhere; tests). */
  refreshNow?: number;
}) {
  const [board, setBoard] = useState<Drawn | null>(null);
  const [missing, setMissing] = useState(false);
  const live = useRef(false);
  const reload = useCallback(async () => {
    try {
      const next = await load();
      if (!next) return;
      setMissing(false);
      const snapshot = snapshotOf(next);
      live.current = Boolean(next.live) || Boolean(snapshot?.refreshing);
      setBoard({ title: next.title, blocks: readBlocks(next.blocks),
        // The badge reflects a running job or a schedule. Only a running job needs faster polling.
        live: live.current || Boolean(snapshot?.schedule), snapshot });
    } catch {
      setMissing(true); // keep what's on screen; with nothing on screen yet, say why
    }
  }, [load]);
  useEffect(() => { if (refreshNow) void reload(); }, [refreshNow, reload]);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (!(typeof document !== "undefined" && document.hidden)) await reload();
      if (!stop) timer = setTimeout(tick, live.current ? 5000 : 30000);
    };
    void tick();
    return () => { stop = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);

  // A page's `send`: there is no chat here to submit into, so the answer is a draft once the fill acknowledges it and
  // an honest failure when it did not. Never "sent": nothing on a page can claim that. A fill that throws (opening a
  // chat can fail) is a failure too, never a rejected promise the block would have no answer for.
  const send = async (text: string): Promise<SendResult> => {
    try {
      return (await fill(text)) === false ? "failed" : "drafted";
    } catch {
      return "failed";
    }
  };

  if (!board) {
    return (
      <div className="hb-blocks hb-dash">
        <p className="hb-card hb-dash-sub" role="status">{missing
          ? "This page isn't in this profile. Switch back to the profile it was made in, or ask Hermes to make it here."
          : "Loading…"}</p>
      </div>
    );
  }
  const ids = checklistsByPath(board.blocks);
  const sig = signature(ids);
  return (
    <div className="hb-blocks hb-dash">
      <header className="hb-dash-head">
        <h1>{board.title ?? "Dashboard"}</h1>
      </header>
      {!board.blocks.length && <p className="hb-card hb-dash-sub">No dashboard blocks to show.</p>}
      {refresh && board.snapshot && (
        <RefreshBar label="Snapshot" {...board.snapshot} onRefresh={async () => {
          setBoard((b) => (b ? { ...b, snapshot: { ...b.snapshot!, refreshing: true, error: null } } : b));
          try {
            await refresh();
            void reload();
          } catch {
            setBoard((b) => b?.snapshot ? { ...b, snapshot: {
              ...b.snapshot, refreshing: false, error: "Could not start the refresh. Try again.",
            } } : b);
          }
        }} />
      )}
      {/* Keyed by its checklists' items: when they change, the board remounts and ticks start from what's open now,
          so a tick never stays on a list whose items have moved. Same items, same board: tabs and scroll stay. */}
      <BlockActions.Provider value={{ send, fill }}>
        <Blocks key={sig} blocks={board.blocks} live={board.live} />
      </BlockActions.Provider>
    </div>
  );
}
