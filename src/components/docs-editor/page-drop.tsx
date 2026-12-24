// Dropping a page from the tree into the text, which links to it there. A caret shows the
// place, always between two words.
import * as React from "react";
import { createPortal } from "react-dom";
import { Selection } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";

import { toast } from "@/components/ui/toast";
import { draggedPage, PAGE_DATA } from "@/lib/page-drag";

import { insertPageLink } from "./editor-keys";
import type { LinkTarget } from "./menus";

const WORD = /[\p{L}\p{N}]/u;

/**
 * The gap between words nearest to a place in a line, and the spaces a new word there needs
 * around it. A mark or a page link in the way counts as a word.
 */
export function gapAt(text: string, offset: number) {
  const inWord = (at: number) => WORD.test(text[at - 1] ?? "") && WORD.test(text[at] ?? "");
  let at = offset;
  for (let by = 1; inWord(at); by++) at = !inWord(offset - by) ? offset - by : offset + by;
  const before = text[at - 1];
  const after = text[at];
  return {
    at,
    before: before && !/[\s([“‘]/.test(before) ? " " : "",
    after: after && !/[\s.,;:!?)\]”’]/.test(after) ? " " : "",
  };
}

function placeFor(view: EditorView, event: DragEvent) {
  const hit = view.posAtCoords({ left: event.clientX, top: event.clientY });
  if (!hit) return null;
  const { $from } = Selection.near(view.state.doc.resolve(hit.pos));
  if (!$from.parent.isTextblock || $from.parent.type.spec.code) return null;
  const text = $from.parent.textBetween(0, $from.parent.content.size, undefined, "\ufffc");
  const gap = gapAt(text, $from.parentOffset);
  return { ...gap, pos: $from.start() + gap.at };
}

export function dropPage(
  view: EditorView,
  event: DragEvent,
  pagePath: string,
  pages: LinkTarget[],
) {
  const route = event.dataTransfer?.getData(PAGE_DATA);
  if (!route) return false;
  event.preventDefault();
  const page = pages.find((p) => p.route === route);
  if (!page) {
    toast.add({
      title: "That page is in another repository",
      description: "Pages link to each other as files, so drop one from this project.",
    });
    return true;
  }
  const place = page.path === pagePath ? null : placeFor(view, event);
  if (!place) return true;
  const { tr, doc } = view.state;
  view.dispatch(tr.setSelection(Selection.near(doc.resolve(place.pos))));
  if (place.before) view.dispatch(view.state.tr.insertText(place.before));
  insertPageLink(view, pagePath, page);
  if (place.after) view.dispatch(view.state.tr.insertText(place.after));
  view.focus();
  return true;
}

/** Where the link would go while a page is dragged over the text. */
export function DropCaret({ view, host }: { view: EditorView; host: HTMLElement }) {
  const route = draggedPage.use();
  const [at, setAt] = React.useState<React.CSSProperties | null>(null);
  React.useEffect(() => {
    if (!route) return;
    const over = (event: DragEvent) => {
      const place = placeFor(view, event);
      if (!place) return setAt(null);
      const caret = view.coordsAtPos(place.pos);
      const box = host.getBoundingClientRect();
      setAt({
        top: caret.top - box.top,
        left: caret.left - box.left - 1,
        height: caret.bottom - caret.top,
      });
    };
    const out = () => setAt(null);
    view.dom.addEventListener("dragover", over);
    view.dom.addEventListener("dragleave", out);
    view.dom.addEventListener("drop", out);
    return () => {
      out();
      view.dom.removeEventListener("dragover", over);
      view.dom.removeEventListener("dragleave", out);
      view.dom.removeEventListener("drop", out);
    };
  }, [route, view, host]);
  // The editor's own line shows where a block would land, and a link isn't one.
  React.useEffect(() => {
    host.toggleAttribute("data-page-over", !!route);
  }, [route, host]);
  if (!at) return null;
  return createPortal(
    <span
      aria-hidden
      className="pointer-events-none absolute z-30 w-0.5 rounded-full bg-foreground"
      style={at}
    />,
    host,
  );
}
