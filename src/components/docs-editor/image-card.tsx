// The card under a selected image: what it shows, for people who can't see it.
import * as React from "react";
import { createPortal } from "react-dom";
import type { EditorView } from "@milkdown/prose/view";

import { PhotoAltIcon, TrashIcon } from "./icons";

export function ImageCard({
  view,
  host,
  pos,
}: {
  view: EditorView;
  host: HTMLElement;
  /** Where the selected image is in the document. */
  pos: number;
}) {
  const node = view.state.doc.nodeAt(pos);
  const saved = (node?.attrs.alt as string) ?? "";
  const [alt, setAlt] = React.useState(saved);
  const [at, setAt] = React.useState<{ top: number; left: number; width: number } | null>(null);

  React.useLayoutEffect(() => {
    const dom = view.nodeDOM(pos);
    const img = dom instanceof HTMLImageElement ? dom : null;
    if (!img) return;
    const place = () => {
      const from = host.getBoundingClientRect();
      const box = img.getBoundingClientRect();
      setAt({
        top: box.bottom - from.top + 8,
        left: box.left - from.left,
        width: Math.max(Math.min(box.width, 440), 280),
      });
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(img);
    return () => watch.disconnect();
  }, [view, host, pos]);

  if (!node || node.type.name !== "image" || !at) return null;
  const save = () => {
    const now = view.state.doc.nodeAt(pos);
    if (now?.type.name === "image" && now.attrs.alt !== alt.trim())
      view.dispatch(view.state.tr.setNodeMarkup(pos, undefined, { ...now.attrs, alt: alt.trim() }));
  };

  return createPortal(
    <div
      contentEditable={false}
      className="absolute z-30 flex items-center gap-1 rounded-xl bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-foreground/10"
      style={at}
    >
      <PhotoAltIcon className="ml-2 size-4 shrink-0 text-muted-foreground" />
      <input
        value={alt}
        onChange={(e) => setAlt(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== "Escape") return;
          e.preventDefault();
          save();
          view.focus();
        }}
        placeholder="Describe this image for people who can’t see it"
        aria-label="Image description"
        className="h-7 min-w-0 flex-1 bg-transparent px-1 text-[13px] outline-none placeholder:text-muted-foreground"
      />
      <button
        type="button"
        aria-label="Delete the image"
        title="Delete the image"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          view.dispatch(view.state.tr.deleteSelection());
          view.focus();
        }}
        className="flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <TrashIcon className="size-4" />
      </button>
    </div>,
    host,
  );
}
