// The browser tab's title. Tabs, history, and bookmarks all use it, so every screen has one.
import * as React from "react";

import { components, guidelineFiles, workspace } from "@/data/workspace";
import type { WorkingProject } from "@/lib/pages";

export function useTitle(title: string | null) {
  React.useEffect(() => {
    if (title !== null) document.title = title;
  }, [title]);
}

const SCREENS: Record<string, string> = {
  inbox: "Inbox",
  projects: "All projects",
  workspace: "Settings",
  plugins: "Settings",
  agents: "Settings",
  integrations: "Settings",
  components: "Components",
  guidelines: "Guidelines",
  tokens: "Tokens",
};

/** What a route's screen is called: a page by its title, anything else by its name in the app. */
export function titleOf(route: string, projects: WorkingProject[]): string {
  if (SCREENS[route]) return SCREENS[route];
  if (route.startsWith("inbox-")) return SCREENS.inbox;
  const docs = projects.find((p) => route === p.id || route.startsWith(`${p.id}-`));
  if (docs) {
    if (route === docs.id) return docs.name;
    const page = docs.pages.find((p) => p.id === route.slice(docs.id.length + 1));
    return page?.title || "Untitled";
  }
  const [, kind, id] = route.match(/^(component|guide)-(.+)$/) ?? [];
  if (kind === "component") return components.find((c) => c.id === id)?.name ?? "Components";
  if (kind === "guide") return guidelineFiles.find((g) => g.id === id)?.title ?? "Guidelines";
  return workspace.name;
}
