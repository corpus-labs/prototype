// Everything that reads a project: the AI tools connected to the library, then the site and
// the support bot it publishes. From the sample data in src/data, like the rest of the prototype.
import type { ToolId } from "@/components/tool-logo";
import { agentStats, docsProjects, workspace } from "@/data/workspace";
import { plugins } from "@/data/plugins";
import type { ProjectId } from "@/lib/projects";

export type ProjectReader = { id: string; name: string; tool?: ToolId; how: string };

const TOOL: Record<string, ToolId> = { "Claude Code": "claude", Cursor: "cursor", Codex: "codex" };

export function readersOf(project: ProjectId): ProjectReader[] {
  if (project === "charged-ui")
    return [
      ...agentStats.clients.map((c) => ({
        id: c.name,
        name: c.name,
        tool: TOOL[c.name],
        how: "MCP",
      })),
      { id: "site", name: "Docs site", how: workspace.site },
    ];
  const docs = docsProjects.find((d) => d.id === project)!;
  const tools = plugins
    .filter((p) => p.installed)
    .map((p) => ({ id: p.id, name: p.name, tool: p.tile, how: "Plugin" }));
  if (docs.kind === "help-center")
    return [
      { id: "bot", name: "Support bot", how: "Answers customers" },
      { id: "site", name: "Help site", how: docs.site },
      ...tools,
    ];
  return [...tools, { id: "site", name: "Handbook site", how: docs.site }];
}

/** "Claude, Codex, and the help site", the way the readers are named in a sentence. */
export function nameReaders(readers: ProjectReader[]) {
  // A tool's name is a name. A site and a bot are things, so they take "the".
  const names = readers.map((r) => (r.tool ? r.name : `the ${r.name.toLowerCase()}`));
  if (names.length < 3) return names.join(" and ");
  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}
