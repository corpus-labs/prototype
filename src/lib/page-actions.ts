// What the tree and the page's menu can do to a docs page. Each one says what happened and
// offers to take it back.
import { toast } from "@/components/ui/toast";
import {
  addPage,
  deletePage,
  discardPage,
  duplicatePage,
  movePage,
  pageNow,
  type DocsId,
  type Undo,
} from "@/lib/pages";
import { navigate } from "@/lib/router";
import { folderName } from "@/data/handbook-pages";

/** Says what happened, with a way to take it back. */
export function tell(title: string, description: string | undefined, undo: Undo) {
  const id = toast.add({
    title,
    description,
    actionProps: {
      children: "Undo",
      onClick: () => {
        undo();
        toast.close(id);
      },
    },
  });
}

const nameOf = (project: DocsId, id: string) => pageNow(project, id)?.title || "Untitled";

/** Opens a new page, ready for its title. */
export function createPage(project: DocsId, dir: string, title = "") {
  const { id } = addPage(project, { dir, title });
  navigate(`${project}-${id}`);
  return id;
}

export function duplicate(project: DocsId, id: string) {
  const copy = duplicatePage(project, id);
  if (copy) navigate(`${project}-${copy.id}`);
}

export function moveTo(project: DocsId, id: string, dir: string) {
  const title = nameOf(project, id);
  const undo = movePage(project, id, dir);
  tell(`Moved to ${folderName(dir)}`, `Links to ${title} still work.`, undo);
}

/** Deletes a page. If it's the one on screen, its project opens instead. */
export function remove(project: DocsId, id: string, route: string) {
  const title = nameOf(project, id);
  const here = route === `${project}-${id}`;
  const had = pageNow(project, id)?.file;
  const undo = deletePage(project, id);
  if (here) navigate(project);
  tell(
    `${title} deleted`,
    had
      ? "Its file stays in the repository until you commit."
      : "It was never committed, so this was the only copy.",
    () => {
      undo();
      if (here) navigate(`${project}-${id}`);
    },
  );
}

export function discard(project: DocsId, id: string) {
  const undo = discardPage(project, id);
  tell("Changes discarded", `${nameOf(project, id)} matches its file again.`, undo);
}

/** Brings back a page that was deleted here. */
export const restore = (project: DocsId, id: string) => void discardPage(project, id);
