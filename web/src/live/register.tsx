// Registers the saved dashboards in the sidebar of Hermes Desktop and Webapp.
import type { ReactNode } from "react";
import { DashboardView, type Board } from "./DashboardView";
import { pageRoutes, type PageEntry } from "./pages";

export const POLL_MS = 5000;

type Contribution = { id: string; area: string; order?: number; title?: string; data?: unknown;
  render?: () => ReactNode };
export type LiveCtx = {
  rest: (path: string, init?: { method?: string; body?: unknown }) => Promise<unknown>;
  setInterval: (fn: () => void, ms: number) => () => void;
  register: (c: Contribution) => () => void;
};

export function registerLive(ctx: LiveCtx, fill: (text: string) => boolean | void | Promise<unknown>): void {
  const syncPages = pageRoutes(ctx.register, (slug) => (
    <DashboardView key={slug} fill={fill} load={() => ctx.rest(`/pages/${slug}`) as Promise<Board | undefined>}
      refresh={async () => { await ctx.rest(`/pages/${slug}/refresh`, { method: "POST" }); }} />
  ));
  const checkPages = async () => {
    try {
      const listed = (await ctx.rest("/pages")) as { pages?: PageEntry[] } | undefined;
      if (Array.isArray(listed?.pages)) syncPages(listed.pages);
    } catch {
      syncPages([]); // this profile can't list pages: its rows go; the next answer brings them back
    }
  };
  void checkPages();
  ctx.setInterval(() => {
    if (typeof document !== "undefined" && document.hidden) return;
    void checkPages();
  }, POLL_MS);
}
