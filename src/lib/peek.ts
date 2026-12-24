// The closed sidebar, out over the page for as long as somebody points at it. Whatever is
// marked `data-peek` counts: the left edge of the window, the button that opens the sidebar,
// and the sidebar itself once it's out. See docs/decisions/proposed-library-and-inbox.md.
import * as React from "react";

/** A pointer on its way out of the window crosses the edge faster than this. */
const SHOW_AFTER = 80;
/** Time to cut a corner on the way to a page, or to overshoot and come back. */
const HIDE_AFTER = 300;
/** What keeps it out wherever the pointer goes: a menu or a dialog of its own, or a rename. */
const BUSY = "[data-popup-open], [data-naming], input";

/** Whether something is marked, or inside something that is. */
const marked = (target: EventTarget | null) =>
  !!(target instanceof Element ? target : (target as Node | null)?.parentElement)?.closest(
    "[data-peek]",
  );

/** `leaving` is on its way back. It still looks like it did, so it doesn't change shape. */
export type Peek = "away" | "out" | "leaving";

export function usePeek(closed: boolean, panel: React.RefObject<HTMLElement | null>) {
  const [peek, setPeek] = React.useState<Peek>("away");

  React.useEffect(() => {
    if (!closed) return;
    let timer = 0;
    let pointed = false;
    let out = false;
    const after = (ms: number, then: () => void) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(then, ms);
    };
    const busy = () => !!panel.current?.querySelector(BUSY);
    const show = () => {
      out = true;
      setPeek("out");
    };
    const hide = () => {
      if (!out) return;
      if (busy()) return after(HIDE_AFTER, hide);
      window.clearTimeout(timer);
      out = false;
      setPeek("leaving");
    };
    const point = (at: boolean) => {
      if (at === pointed) return;
      pointed = at;
      if (at) after(SHOW_AFTER, show);
      else after(HIDE_AFTER, hide);
    };
    // Moving, and not only being over something: when the sidebar closes, the page slides
    // under a pointer at rest, and that isn't pointing. Dragging a page has its own event.
    const onMove = (event: PointerEvent | DragEvent) => {
      const at = marked(event.target);
      // It never comes out for a finger, which can't point, or while a button is held to
      // select text or to drag something in from another window.
      const finger = "pointerType" in event && event.pointerType === "touch";
      const held = event.type === "dragover" || event.buttons > 0;
      if (at && !out && (finger || held)) return;
      point(at);
    };
    const onLeave = () => point(false);
    // Search was opened, or a new page is waiting for its title, and the pointer may not have
    // moved. A menu of its own takes the focus too, but gives it back.
    const onFocus = (event: FocusEvent) => {
      if (!marked(event.target) && !busy()) hide();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !out || busy()) return;
      event.stopPropagation();
      hide();
    };

    const page = document.documentElement;
    document.addEventListener("pointermove", onMove);
    document.addEventListener("dragover", onMove);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKeyDown, true);
    page.addEventListener("pointerleave", onLeave);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("dragover", onMove);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKeyDown, true);
      page.removeEventListener("pointerleave", onLeave);
      setPeek("away");
    };
  }, [closed, panel]);

  /** For when it has finished sliding back. */
  const settle = () => setPeek((now) => (now === "leaving" ? "away" : now));
  return { peek: closed ? peek : "away", settle } as const;
}
