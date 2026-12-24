// Dragging a page out of the tree: onto a folder to move it, or into the text to link to it.
import { shared } from "@/lib/shared";

/** The kind of data a dragged page carries, so nothing else is taken for one. */
export const PAGE_DATA = "application/x-corpus-page";

/** The route of the page being dragged. A browser hides the data itself until it's dropped. */
export const draggedPage = shared<string | null>(null);

export function dragPage(event: React.DragEvent, route: string, title: string) {
  event.dataTransfer.setData(PAGE_DATA, route);
  event.dataTransfer.effectAllowed = "copyMove";
  // What follows the pointer is the page's name, not a picture of the whole row.
  const tag = document.createElement("div");
  tag.textContent = title;
  tag.className =
    "fixed -top-40 left-0 max-w-56 truncate rounded-lg bg-popover px-2.5 py-1.5 text-sm font-medium text-popover-foreground shadow-md ring-1 ring-foreground/10";
  document.body.append(tag);
  event.dataTransfer.setDragImage(tag, -10, 12);
  window.setTimeout(() => tag.remove());
  draggedPage.set(route);
}
