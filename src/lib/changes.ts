// Everything that differs from the repositories, across every project: docs pages, and the
// component and guideline files. The Changes panel, the page's own "Edited" mark, and the
// tree all read this one list.
import * as React from "react";

import { docsProjects, workspace, type DocPage } from "@/data/workspace";
import { discardPage, usePageChanges, type PageChange, type Undo } from "@/lib/pages";
import type { ProjectId } from "@/lib/projects";
import { shared } from "@/lib/shared";
import { SAMPLE_FILES, fileMeta, setFile, work } from "@/lib/store";
import { joinFrontmatter } from "@core/markdown/frontmatter";

export type Change = {
  /** Unique across projects, and the same for as long as the page is changed. */
  key: string;
  project: ProjectId;
  repo: string;
  kind: PageChange["kind"];
  title: string;
  path: string;
  /** Where the file was, for one that moved. */
  was?: string;
  /** Where the page opens. A deleted page has nowhere. */
  route?: string;
  before: string;
  after: string;
  /** The file's id, for files the prototype can commit. */
  fileId?: string;
};

const fileText = (page?: DocPage) =>
  page ? joinFrontmatter({ lines: page.lines, body: page.body }) : "";

const repoOf = (project: ProjectId) =>
  docsProjects.find((p) => p.id === project)?.repo ?? workspace.repo;

/** The key of the change on the page a route opens, whether or not there is one. */
export function changeKey(route: string) {
  const file = route.match(/^(?:component|guide)-(.+)$/);
  if (file) return `file/${file[1]}`;
  const docs = docsProjects.find((p) => route.startsWith(`${p.id}-`));
  return docs ? `${docs.id}/${route.slice(docs.id.length + 1)}` : null;
}

export function useChanges(): Change[] {
  const pages = usePageChanges();
  const { files, saved } = work.use();
  return React.useMemo(
    () => [
      ...Object.entries(files).flatMap(([id, after]): Change[] => {
        const meta = fileMeta(id);
        if (!meta) return [];
        const before = saved[id] ?? SAMPLE_FILES[id] ?? "";
        return [
          {
            key: `file/${id}`,
            project: "charged-ui",
            repo: workspace.repo,
            kind: before ? "edited" : "new",
            title: meta.title,
            path: meta.path,
            route: `${meta.kind === "component" ? "component" : "guide"}-${id}`,
            before,
            after,
            fileId: id,
          },
        ];
      }),
      ...pages.map(({ project, id, kind, title, before, after }): Change => ({
        key: `${project}/${id}`,
        project,
        repo: repoOf(project),
        kind,
        title,
        path: (after ?? before)!.path,
        was: kind === "moved" ? before!.path : undefined,
        route: after ? `${project}-${id}` : undefined,
        before: fileText(before),
        after: fileText(after),
      })),
    ],
    [pages, files, saved],
  );
}

/** Puts a page back to its file. The step it returns takes that back. */
export function discardChange(change: Change): Undo {
  if (change.fileId) {
    const id = change.fileId;
    const { after } = change;
    setFile(id, change.before);
    return () => setFile(id, after);
  }
  const [project, id] = change.key.split("/");
  return discardPage(project as "handbook" | "help", id);
}

/** Whether the Changes panel is open, and the change to show first. */
export const changesPanel = shared<{ open: boolean; key: string | null }>({
  open: false,
  key: null,
});

export const showChanges = (key: string | null = null) => changesPanel.set({ open: true, key });
