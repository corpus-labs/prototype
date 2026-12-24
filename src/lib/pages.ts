// The docs pages people work on in this browser: the sample files, with every edit, new page,
// move, and deletion made here on top. They stay in this browser until Phase 5 can write them
// to the repository. See docs/decisions/proposed-working-copy.md.
import * as React from "react";
import { z } from "zod";

import { writeField } from "@core/markdown/frontmatter";
import { rewriteLinks } from "@core/markdown/links";
import { freeSlug, slug } from "@core/markdown/slug";
import { dirOf, folderName } from "@/data/handbook-pages";
import { docsProjects, type DocPage, type DocsProject } from "@/data/workspace";
import { ago } from "@/lib/time";

export type DocsId = DocsProject["id"];

/** A page as it reads right now, and how that differs from its file. */
export type WorkingPage = DocPage & {
  state: "same" | "edited" | "new";
  /** The page as it is in the repository, for pages that are there. */
  file?: DocPage;
};

export type WorkingProject = Omit<DocsProject, "pages"> & { pages: WorkingPage[] };

const NAME = "[a-z0-9][a-z0-9-]*";
const changeSchema = z.object({
  project: z.enum(["handbook", "help"]),
  id: z.string().regex(new RegExp(`^${NAME}$`)),
  path: z.string().regex(new RegExp(`^docs/${NAME}/${NAME}\\.md$`)),
  title: z.string(),
  description: z.string(),
  body: z.string(),
  /** When it last changed, and for a page that has no file yet, when it was made. */
  at: z.number(),
  made: z.number().optional(),
  deleted: z.boolean().optional(),
});
type Change = z.infer<typeof changeSchema>;
type Changes = Record<string, Change>;

const STORAGE = "corpus.pages";
const keyOf = (project: DocsId, id: string) => `${project}/${id}`;

/** What was kept from the last visit. Anything that doesn't read as a change is left out. */
function parse(text: string | null): Changes {
  if (!text) return {};
  try {
    const saved = z.record(z.string(), z.unknown()).parse(JSON.parse(text));
    return Object.fromEntries(
      Object.entries(saved).flatMap(([key, value]) => {
        const change = changeSchema.safeParse(value);
        return change.success ? [[key, change.data] as const] : [];
      }),
    );
  } catch {
    return {};
  }
}

function load(): Changes {
  try {
    return parse(window.localStorage.getItem(STORAGE));
  } catch {
    // Private windows can refuse storage. The pages still work until the tab closes.
    return {};
  }
}

let changes: Changes = load();
let projects = build(changes);
/** False when the browser won't keep the edits, which happens when embedded images fill it. */
let kept = true;
let timer: number | null = null;
const listeners = new Set<() => void>();

function build(all: Changes): WorkingProject[] {
  return docsProjects.map((project) => ({ ...project, pages: pagesIn(project, all) }));
}

function pagesIn(project: DocsProject, all: Changes): WorkingPage[] {
  const known = project.pages.flatMap((file): WorkingPage[] => {
    const change = all[keyOf(project.id, file.id)];
    if (!change) return [{ ...file, state: "same", file }];
    return change.deleted ? [] : [{ ...toPage(change, file), state: "edited", file }];
  });
  const added = Object.values(all)
    .filter((c) => c.project === project.id && c.made !== undefined && !c.deleted)
    .sort((a, b) => a.made! - b.made!)
    .map((c): WorkingPage => ({ ...toPage(c), state: "new" }));
  return [...known, ...added];
}

function toPage(change: Change, file?: DocPage): DocPage {
  const { id, path, title, description, body } = change;
  const lines = writeField(
    writeField(file?.lines ?? [], "title", title),
    "description",
    description,
  );
  return {
    id,
    path,
    title,
    description,
    body,
    lines,
    folder: folderName(dirOf(path)),
    updated: ago(change.at),
  };
}

function emit() {
  listeners.forEach((listener) => listener());
}

function save() {
  if (timer !== null) window.clearTimeout(timer);
  timer = null;
  try {
    if (Object.keys(changes).length) window.localStorage.setItem(STORAGE, JSON.stringify(changes));
    else window.localStorage.removeItem(STORAGE);
    if (kept) return;
    kept = true;
  } catch {
    if (!kept) return;
    kept = false;
  }
  emit();
}

function set(next: Changes) {
  changes = next;
  projects = build(next);
  // Typing changes the page on every key, so wait for a pause before writing it down.
  if (timer !== null) window.clearTimeout(timer);
  timer = window.setTimeout(save, 300);
  emit();
}

if (typeof window !== "undefined") {
  const flush = () => {
    if (timer !== null) save();
  };
  window.addEventListener("pagehide", flush);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
  // Another tab saved. Its pages are newer than what this one read, so take them.
  window.addEventListener("storage", (event) => {
    if (event.key !== STORAGE || timer !== null) return;
    changes = parse(event.newValue);
    projects = build(changes);
    emit();
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/** Every docs project, with its pages as they are now. */
export function useDocsProjects(): WorkingProject[] {
  return React.useSyncExternalStore(subscribe, () => projects);
}

export function useDocsProject(id: string): WorkingProject | undefined {
  return useDocsProjects().find((p) => p.id === id);
}

/** False when the browser refused to keep the last edit. */
export function usePagesKept(): boolean {
  return React.useSyncExternalStore(subscribe, () => kept);
}

export function docsProjectNow(id: DocsId): WorkingProject {
  return projects.find((p) => p.id === id)!;
}

export function pageNow(project: DocsId, id: string): WorkingPage | undefined {
  return docsProjectNow(project).pages.find((p) => p.id === id);
}

/** Puts back what a step changed, and nothing that happened since. */
export type Undo = () => void;

function step(update: (next: Changes) => void): Undo {
  const before = changes;
  const next = { ...changes };
  update(next);
  const touched = [...new Set([...Object.keys(before), ...Object.keys(next)])].filter(
    (key) => before[key] !== next[key],
  );
  if (touched.length) set(next);
  return () => {
    const back = { ...changes };
    for (const key of touched) {
      if (before[key]) back[key] = before[key];
      else delete back[key];
    }
    set(back);
  };
}

/** Writes a page into `next`, or drops the change when the page matches its file again. */
function write(next: Changes, project: DocsId, page: WorkingPage, patch: Partial<Change>) {
  const key = keyOf(project, page.id);
  const { id, path, title, description, body } = page;
  const now = next[key] ?? { project, id, path, title, description, body, at: 0 };
  const change: Change = { ...now, ...patch, at: Date.now() };
  const { file } = page;
  const same =
    file &&
    !change.deleted &&
    change.path === file.path &&
    change.title === file.title &&
    change.description === file.description &&
    change.body === file.body;
  if (same) delete next[key];
  else next[key] = change;
}

/** Moves a page's file, and fixes the links in it and to it. */
function relocate(next: Changes, project: DocsId, page: WorkingPage, path: string) {
  const { pages } = docsProjectNow(project);
  const body = next[keyOf(project, page.id)]?.body ?? page.body;
  write(next, project, page, { path, body: rewriteLinks(body, page.path, path) });
  const file = page.path.split("/").pop()!;
  for (const other of pages) {
    if (other.id === page.id || !other.body.includes(file)) continue;
    const fixed = rewriteLinks(other.body, other.path, other.path, { [page.path]: path });
    if (fixed !== other.body) write(next, project, other, { body: fixed });
  }
}

/** A path in a folder that no other page has. */
function freePath(project: DocsId, dir: string, name: string, except?: string) {
  const taken = docsProjectNow(project)
    .pages.filter((p) => p.id !== except && dirOf(p.path) === dir)
    .map((p) => p.path.split("/").pop()!.replace(/\.md$/, ""));
  return `docs/${dir}/${freeSlug(name, taken)}.md`;
}

export function editPage(
  project: DocsId,
  id: string,
  patch: Partial<Pick<DocPage, "title" | "description" | "body">>,
): Undo {
  const page = pageNow(project, id);
  if (!page) return () => {};
  return step((next) => {
    write(next, project, page, patch);
    // A page nobody has committed yet has no address to keep, so its file follows its title.
    if (page.state === "new" && patch.title !== undefined) {
      const path = freePath(project, dirOf(page.path), slug(patch.title) || "untitled", id);
      if (path !== page.path) relocate(next, project, page, path);
    }
  });
}

/** Adds a page and returns its id, which is also the end of its route. */
export function addPage(
  project: DocsId,
  page: { dir: string; title?: string; description?: string; body?: string },
): { id: string; undo: Undo } {
  const name = slug(page.title ?? "") || "untitled";
  const { pages } = docsProjects.find((p) => p.id === project)!;
  // Ids of deleted pages stay taken, so an old link never opens a different page.
  const id = freeSlug(name, [
    ...pages.map((p) => p.id),
    ...Object.values(changes)
      .filter((c) => c.project === project)
      .map((c) => c.id),
  ]);
  const undo = step((next) => {
    next[keyOf(project, id)] = {
      project,
      id,
      path: freePath(project, page.dir, name),
      title: page.title ?? "",
      description: page.description ?? "",
      body: page.body ?? "",
      at: Date.now(),
      made: Date.now(),
    };
  });
  return { id, undo };
}

export function duplicatePage(project: DocsId, id: string) {
  const page = pageNow(project, id);
  if (!page) return null;
  return addPage(project, {
    dir: dirOf(page.path),
    title: `${page.title || "Untitled"} (copy)`,
    description: page.description,
    body: page.body,
  });
}

/** Moves a page to another folder of its project. */
export function movePage(project: DocsId, id: string, dir: string): Undo {
  const page = pageNow(project, id);
  if (!page || dirOf(page.path) === dir) return () => {};
  const name = page.path.split("/").pop()!.replace(/\.md$/, "");
  return step((next) => relocate(next, project, page, freePath(project, dir, name, id)));
}

export function deletePage(project: DocsId, id: string): Undo {
  const page = pageNow(project, id);
  if (!page) return () => {};
  return step((next) => {
    // A page that was never a file just goes away.
    if (page.state === "new") delete next[keyOf(project, id)];
    else write(next, project, page, { deleted: true });
  });
}

/** Puts one page back to its file. */
export function discardPage(project: DocsId, id: string): Undo {
  const page = pageNow(project, id);
  return step((next) => {
    // Links that followed the page when it moved follow it back.
    if (page?.file && page.path !== page.file.path) relocate(next, project, page, page.file.path);
    delete next[keyOf(project, id)];
  });
}

/** Puts every page back to its file. */
export function discardAll(): Undo {
  return step((next) => {
    for (const key of Object.keys(next)) delete next[key];
  });
}

/** One changed page, for the list of changes. */
export type PageChange = {
  project: DocsId;
  id: string;
  kind: "edited" | "new" | "moved" | "deleted";
  title: string;
  /** What the file says, unless it is new, and what it would say, unless it is deleted. */
  before?: DocPage;
  after?: WorkingPage;
};

/** Everything that differs from the repository, newest first. */
export function usePageChanges(): PageChange[] {
  const live = useDocsProjects();
  return React.useMemo(() => {
    const at = (c: PageChange) => changes[keyOf(c.project, c.id)]?.at ?? 0;
    return live
      .flatMap((project): PageChange[] => {
        const files = docsProjects.find((p) => p.id === project.id)!.pages;
        const gone = files.filter((f) => !project.pages.some((p) => p.id === f.id));
        return [
          ...project.pages
            .filter((p) => p.state !== "same")
            .map((p): PageChange => ({
              project: project.id,
              id: p.id,
              kind: p.state === "new" ? "new" : p.path !== p.file!.path ? "moved" : "edited",
              title: p.title || "Untitled",
              before: p.file,
              after: p,
            })),
          ...gone.map((f): PageChange => ({
            project: project.id,
            id: f.id,
            kind: "deleted",
            title: f.title,
            before: f,
          })),
        ];
      })
      .sort((a, b) => at(b) - at(a));
  }, [live]);
}
