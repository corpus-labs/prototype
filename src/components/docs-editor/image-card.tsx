// The card under a selected image: what it shows, for people who can't see it, and what you
// can do with it.
import * as React from "react";
import { createPortal } from "react-dom";
import { NodeSelection, Selection } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";

import { addAfter } from "./blocks";
import { embedImages } from "./embed-image";
import { TrashIcon } from "./icons";

const BUTTON =
  "flex h-7 shrink-0 cursor-pointer items-center justify-center rounded-md px-2 text-[13px] text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

export function ImageCard({
  view,
  host,
  pos,
  description,
  fresh,
}: {
  view: EditorView;
  host: HTMLElement;
  /** Where the selected image is in the document. */
  pos: number;
  /** What the page has for it now. */
  description: string;
  /** Just added, so the cursor goes to its description. */
  fresh?: boolean;
}) {
  const [alt, setAlt] = React.useState(description);
  // Undone, or changed some other way, since it was typed here.
  const [saved, setSaved] = React.useState(description);
  if (saved !== description) {
    setSaved(description);
    setAlt(description);
  }
  const [at, setAt] = React.useState<{ top: number; left: number; width: number } | null>(null);

  React.useLayoutEffect(() => {
    const watch = new ResizeObserver(() => place());
    let img: HTMLImageElement | null = null;
    const place = () => {
      // Replaced or described, the picture is a new element.
      const now = view.nodeDOM(pos);
      if (!(now instanceof HTMLImageElement)) return;
      if (now !== img) {
        watch.disconnect();
        watch.observe(now);
        img = now;
      }
      const from = host.getBoundingClientRect();
      const box = img.getBoundingClientRect();
      setAt({
        top: box.bottom - from.top + 8,
        left: box.left - from.left,
        width: Math.max(Math.min(box.width, 440), 280),
      });
    };
    place();
    return () => watch.disconnect();
  }, [view, host, pos]);

  if (!at) return null;
  const change = (attrs: { alt?: string; src?: string }) => {
    const { doc, tr, selection } = view.state;
    const now = doc.nodeAt(pos);
    if (now?.type.name !== "image") return;
    tr.setNodeMarkup(pos, undefined, { ...now.attrs, ...attrs });
    // It's still the picture that's selected, so its card stays open.
    if (selection instanceof NodeSelection && selection.from === pos)
      tr.setSelection(NodeSelection.create(tr.doc, pos));
    view.dispatch(tr);
  };
  const save = () => {
    if (alt.trim() !== saved) change({ alt: alt.trim() });
  };
  /** On to the line after the image. A new image gets an empty one, since more is coming. */
  const carryOn = () => {
    const { doc, tr } = view.state;
    const $pos = doc.resolve(pos);
    const after = $pos.after(1);
    const next = doc.resolve(after).nodeAfter;
    if (next && (!fresh || (next.type.name === "paragraph" && !next.content.size)))
      view.dispatch(tr.setSelection(Selection.near(doc.resolve(after))).scrollIntoView());
    else addAfter(view, { pos: $pos.before(1), node: $pos.node(1) });
  };

  return createPortal(
    <div
      contentEditable={false}
      className="absolute z-30 flex items-center gap-1 rounded-xl bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10"
      style={at}
    >
      <input
        autoFocus={fresh}
        value={alt}
        // A new image can start with its file's name, which typing replaces.
        onFocus={(e) => fresh && e.currentTarget.select()}
        onChange={(e) => setAlt(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== "Escape") return;
          e.preventDefault();
          save();
          if (e.key === "Enter") carryOn();
          view.focus();
        }}
        placeholder="Say what it shows"
        aria-label="Image description"
        className="h-7 min-w-0 flex-1 bg-transparent px-2 text-[13px] outline-none placeholder:text-muted-foreground"
      />
      <label className={BUTTON}>
        Replace
        <input
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={async (e) => {
            const input = e.target;
            const [picture] = await embedImages([...(input.files ?? [])]);
            // Choosing the same file again should still count as choosing it.
            input.value = "";
            if (picture) change({ src: picture.src });
          }}
        />
      </label>
      <button
        type="button"
        aria-label="Delete the image"
        title="Delete the image"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          view.dispatch(view.state.tr.deleteSelection());
          view.focus();
        }}
        className={BUTTON}
      >
        <TrashIcon className="size-4" />
      </button>
    </div>,
    host,
  );
}
