// Exploration: several projects in one Corpus install. See docs/decisions/proposed-projects-and-docs.md.
import {
  agentStats,
  components,
  docsProjectOf,
  guidelineFiles,
  tokens,
  workspace,
  type DocPage,
  type ProjectKind,
} from "@/data/workspace";
import { useInbox } from "@/lib/inbox";
import { useDocsProjects } from "@/lib/pages";
import { useStore } from "@/lib/store";

export type ProjectId = "charged-ui" | "handbook" | "help";

export type ProjectSummary = {
  id: ProjectId;
  name: string;
  kind: ProjectKind;
  description: string;
  site: string;
  repo: string;
  /** The route a project opens on. */
  home: string;
  requests: number;
  /** What `requests` counts, in the words the card shows. */
  requestsLabel: string;
  /** Questions with no answer in the docs. */
  open: number;
  updated: string;
  counts: [string, number][];
  /** A docs project's pages, for its preview. */
  pages?: DocPage[];
};

export const KIND_LABEL: Record<ProjectKind, string> = {
  "design-system": "Design system",
  docs: "Docs",
  "help-center": "Help center",
};

export function useProjects(): ProjectSummary[] {
  const { commits } = useStore();
  const docs = useDocsProjects();
  // Questions wait in the inbox, so the counts here fall as they're answered there.
  const inbox = useInbox();
  const openIn = (name: string) =>
    inbox.filter((i) => i.kind === "question" && i.project === name).length;
  return [
    {
      id: "charged-ui",
      name: workspace.name,
      kind: "design-system",
      description: workspace.description,
      site: workspace.site,
      repo: workspace.repo,
      home: "overview",
      requests: agentStats.week.reduce((a, b) => a + b, 0),
      requestsLabel: "Agent requests",
      open: openIn(workspace.name),
      updated: commits[0].when,
      counts: [
        ["Components", components.length],
        ["Tokens", tokens.length],
        ["Guidelines", guidelineFiles.length],
      ],
    },
    ...docs.map((d): ProjectSummary => ({
      id: d.id,
      name: d.name,
      kind: d.kind,
      description: d.description,
      site: d.site,
      repo: d.repo,
      home: d.id,
      requests: d.requests,
      requestsLabel: d.kind === "help-center" ? "Questions" : "Agent requests",
      open: openIn(d.name),
      updated: d.updated,
      counts: [
        ["Pages", d.pages.length],
        ["Folders", foldersOf(d.pages).length],
      ],
      pages: d.pages,
    })),
  ];
}

/** Which project a route belongs to. The projects dashboard belongs to none. */
export function projectOf(route: string): ProjectId | null {
  // The dashboard, the inbox, and settings belong to the whole install, not one project.
  const install = ["projects", "inbox", "plugins", "agents", "integrations", "workspace"];
  if (install.includes(route) || route.startsWith("inbox-")) return null;
  return docsProjectOf(route)?.id ?? "charged-ui";
}

export function useCurrentProject(route: string) {
  const id = projectOf(route);
  return useProjects().find((p) => p.id === id) ?? null;
}

/** Pages grouped by folder, in the order folders first appear. */
export function foldersOf<P extends DocPage>(pages: P[]): [string, P[]][] {
  const out = new Map<string, P[]>();
  for (const p of pages) out.set(p.folder, [...(out.get(p.folder) ?? []), p]);
  return [...out];
}
