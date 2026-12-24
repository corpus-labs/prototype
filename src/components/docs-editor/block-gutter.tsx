// The gutter beside the block under the pointer: a plus that adds a line below, and a grip
// that drags the block or opens its menu. It follows the pointer anywhere on the block's row,
// from the edge of the panel to the end of the text, so it never leaves on the way to it.
import * as React from "react";
import { createPortal } from "react-dom";
import type { EditorView } from "@milkdown/prose/view";

import { copyText } from "@/components/common";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { ALT, MOD, SHIFT } from "@/lib/keys";
import { cn } from "@/lib/utils";

import {
  allBlocks,
  backToText,
  canMove,
  deleteBlock,
  dropBlock,
  duplicateBlock,
  moveBlock,
  turnInto,
  type BlockSpot,
} from "./blocks";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CopyIcon,
  GripIcon,
  LinkIcon,
  PlusIcon,
  TextIcon,
  TrashIcon,
} from "./icons";
import { kindsFor } from "./kinds";
import { markBlock } from "./marked-block";

/** Kinds of block the menu can turn into another. The rest hold no text to keep. */
const TURNS = ["paragraph", "heading", "list_item", "blockquote", "callout", "code_block"];

type Place = {
  pos: number;
  /** Where the block's first line is, from the top of the editor. */
  top: number;
  left: number;
  /** The space beside the text is too narrow for two buttons in a row. */
  stacked: boolean;
};

const elementAt = (view: EditorView, pos: number) => {
  const dom = view.nodeDOM(pos);
  return dom instanceof HTMLElement ? dom : null;
};

/** The middle of a block's first line. A computed line height of "normal" isn't a number. */
function firstLine(el: HTMLElement) {
  const line = el.matches("li, .docs-callout") ? (el.querySelector("p, h2, h3, h4") ?? el) : el;
  const rect = line.getBoundingClientRect();
  const style = getComputedStyle(line);
  const parsed = parseFloat(style.lineHeight);
  const height = Number.isNaN(parsed) ? parseFloat(style.fontSize) * 1.45 : parsed;
  return rect.top + Math.min(rect.height, height) / 2;
}

/** The left edge of the space beside the text: the panel the page scrolls in, or the window. */
function edgeOf(host: HTMLElement) {
  const box = host.closest("[data-editor-area], [data-scroll-root]");
  return box?.getBoundingClientRect().left ?? 0;
}

function placeAt(view: EditorView, host: HTMLElement, x: number, y: number): Place | null {
  const text = view.dom.getBoundingClientRect();
  const edge = edgeOf(host);
  if (x < edge || x > text.right + 16 || y < text.top - 12 || y > text.bottom) return null;
  let hit: { pos: number; el: HTMLElement } | null = null;
  // Blocks go down the page in order, so the last one that starts above the pointer is it.
  for (const { pos } of allBlocks(view.state.doc)) {
    const el = elementAt(view, pos);
    if (!el) continue;
    if (hit && el.getBoundingClientRect().top > y + 6) break;
    hit = { pos, el };
  }
  // The space under the last block belongs to no block.
  if (!hit || y > hit.el.getBoundingClientRect().bottom + 16) return null;
  const from = host.getBoundingClientRect();
  const room = text.left - edge;
  const stacked = room < 76;
  return {
    pos: hit.pos,
    top: Math.round(firstLine(hit.el) - from.top),
    // Right beside the text, or in the middle of the space when there's hardly any.
    left: Math.round(text.left - from.left - (stacked ? room / 2 + 12 : 56)),
    stacked,
  };
}

/** A gap a dragged block can land in, and the line that shows it. */
type Gap = { at: number; top: number; left: number; right: number };

function gapsFor(view: EditorView, spot: BlockSpot): Gap[] {
  const { doc } = view.state;
  const text = view.dom.getBoundingClientRect();
  const out: Gap[] = [];
  const add = (parent: { at: number; el: HTMLElement; size: number }[], left: number) => {
    parent.forEach(({ at, el }, i) => {
      const { top } = el.getBoundingClientRect();
      const before = parent[i - 1]?.el.getBoundingClientRect().bottom ?? top - 10;
      out.push({ at, top: (before + top) / 2, left, right: text.right });
    });
    const last = parent[parent.length - 1];
    if (last)
      out.push({
        at: last.at + last.size,
        top: last.el.getBoundingClientRect().bottom + 4,
        left,
        right: text.right,
      });
  };
  const children = (node: typeof doc, start: number) => {
    const list: { at: number; el: HTMLElement; size: number }[] = [];
    node.forEach((child, offset) => {
      const el = elementAt(view, start + offset);
      if (el) list.push({ at: start + offset, el, size: child.nodeSize });
    });
    return list;
  };
  if (spot.node.type.name === "list_item") {
    const end = spot.pos + spot.node.nodeSize;
    doc.descendants((node, pos) => {
      // An item can't be dropped inside itself.
      if (pos === spot.pos) return false;
      if (node.type.name === "bullet_list" || node.type.name === "ordered_list") {
        const items = children(node, pos + 1);
        add(items, items[0]?.el.getBoundingClientRect().left ?? text.left);
      }
      return pos < spot.pos || pos >= end;
    });
  }
  add(children(doc, 0), text.left);
  return out;
}

export function BlockGutter({
  view,
  host,
  mdx,
  onAdd,
  linkTo,
}: {
  view: EditorView;
  /** The element the editor is in. The gutter is placed inside it. */
  host: HTMLElement;
  mdx: boolean;
  onAdd: (spot: BlockSpot) => void;
  /** The address of a heading, on a page that has one. */
  linkTo?: (spot: BlockSpot) => string;
}) {
  const [place, setPlace] = React.useState<Place | null>(null);
  const [open, setOpen] = React.useState(false);
  const [line, setLine] = React.useState<(Gap & { width: number }) | null>(null);
  const gutter = React.useRef<HTMLDivElement>(null);
  // While the menu is open or a block is being dragged, the gutter stays with its block.
  const held = React.useRef(false);
  held.current = open || !!line;
  // A drag that's still going when the page changes ends with it.
  const letGo = React.useRef(() => {});
  React.useEffect(() => () => letGo.current(), []);

  React.useEffect(() => {
    let frame = 0;
    let at = { x: -1, y: -1 };
    const look = () => {
      frame = 0;
      if (held.current || view.isDestroyed) return;
      const own = gutter.current?.getBoundingClientRect();
      const { x, y } = at;
      if (own && x >= own.left - 2 && x <= own.right + 12 && y >= own.top && y <= own.bottom)
        return;
      const next = placeAt(view, host, x, y);
      setPlace((now) =>
        now && next && now.pos === next.pos && now.top === next.top && now.left === next.left
          ? now
          : next,
      );
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.buttons) return;
      at = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(look);
    };
    const hide = () => {
      if (!held.current) setPlace(null);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", hide);
    view.dom.addEventListener("keydown", hide);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerleave", hide);
      view.dom.removeEventListener("keydown", hide);
    };
  }, [view, host]);

  const spot = (): BlockSpot | null => {
    const node = place && view.state.doc.nodeAt(place.pos);
    return node ? { pos: place.pos, node } : null;
  };
  const here = open ? spot() : null;

  const openMenu = (next: boolean) => {
    setOpen(next);
    markBlock(view, next && place ? { pos: place.pos, as: "picked" } : null);
  };
  /** Runs one action on the block, then gives the text its focus back. */
  const act = (run: (spot: BlockSpot) => unknown) => () => {
    const now = spot();
    openMenu(false);
    if (now) run(now);
    setPlace(null);
    backToText(view);
  };

  const press = (event: React.PointerEvent<HTMLButtonElement>) => {
    const now = spot();
    if (event.button !== 0 || !now) return;
    const from = { x: event.clientX, y: event.clientY };
    const el = elementAt(view, now.pos);
    const root = host.closest<HTMLElement>("[data-scroll-root]");
    let ghost: HTMLElement | null = null;
    let target: Gap | null = null;
    let pointer = from;
    let frame = 0;

    const start = () => {
      if (!el) return;
      const box = el.getBoundingClientRect();
      ghost = document.createElement("div");
      ghost.className = "docs-prose docs-editor-ghost";
      ghost.style.width = `${box.width}px`;
      // An item needs its list around it to look like one.
      const shell = el.nodeName === "LI" ? el.parentElement!.cloneNode(false) : ghost;
      shell.appendChild(el.cloneNode(true));
      if (shell !== ghost) ghost.appendChild(shell);
      document.body.appendChild(ghost);
      document.body.style.cursor = "grabbing";
      markBlock(view, { pos: now.pos, as: "dragging" });
      tick();
    };
    const tick = () => {
      frame = requestAnimationFrame(tick);
      if (!ghost) return;
      ghost.style.transform = `translate(${pointer.x + 14}px, ${pointer.y - 12}px)`;
      // Near the top or bottom of the panel, the page scrolls to meet the pointer.
      const view_ = root?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
      const up = view_.top + 88 - pointer.y;
      const down = pointer.y - (view_.bottom - 72);
      const by = up > 0 ? -Math.min(16, up / 5) : down > 0 ? Math.min(16, down / 5) : 0;
      if (by) (root ?? window).scrollBy(0, by);
      let best: Gap | null = null;
      for (const gap of gapsFor(view, now)) {
        const off = Math.abs(gap.top - pointer.y);
        if (!best || off < Math.abs(best.top - pointer.y)) best = gap;
      }
      const end = now.pos + now.node.nodeSize;
      // Beside itself is where it is already, so there's nothing to show.
      target = best && (best.at < now.pos || best.at > end) ? best : null;
      const frameBox = host.getBoundingClientRect();
      setLine(
        target && {
          ...target,
          top: Math.round(target.top - frameBox.top),
          left: Math.round(target.left - frameBox.left),
          width: Math.round(target.right - target.left),
        },
      );
    };
    const move = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
      if (!ghost && Math.hypot(pointer.x - from.x, pointer.y - from.y) > 4) start();
    };
    const stop = (drop: boolean) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape, true);
      cancelAnimationFrame(frame);
      letGo.current = () => {};
      document.body.style.cursor = "";
      setLine(null);
      if (!ghost) {
        if (drop) openMenu(true);
        return;
      }
      ghost.remove();
      if (view.isDestroyed) return;
      markBlock(view, null);
      setPlace(null);
      if (drop && target) dropBlock(view, now, target.at);
      view.focus();
    };
    const release = () => stop(true);
    const cancel = () => stop(false);
    letGo.current = cancel;
    const escape = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      stop(false);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape, true);
  };

  const button =
    "flex h-6 items-center justify-center rounded-md text-muted-foreground/80 outline-none transition-colors hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";

  return createPortal(
    <>
      {line && (
        <div
          aria-hidden
          className="pointer-events-none absolute z-30 h-[3px] -translate-y-1/2 rounded-full bg-foreground/45"
          style={{ top: line.top, left: line.left, width: line.width }}
        />
      )}
      {place && (
        <div
          ref={gutter}
          contentEditable={false}
          className={cn(
            "absolute z-20 hidden items-center md:flex",
            place.stacked ? "flex-col -translate-y-3" : "-translate-y-1/2",
            line && "md:hidden",
          )}
          style={{ top: place.top, left: place.left }}
        >
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label="Add a block below"
                  // Keep the editor's selection while clicking.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const now = spot();
                    setPlace(null);
                    if (now) onAdd(now);
                  }}
                  className={cn(button, "w-6")}
                >
                  <PlusIcon className="size-[17px]" />
                </button>
              }
            />
            <TooltipContent side={place.stacked ? "left" : "bottom"}>
              Add a block below
            </TooltipContent>
          </Tooltip>
          <DropdownMenu open={open} onOpenChange={openMenu}>
            <Tooltip disabled={open}>
              <TooltipTrigger
                render={
                  <DropdownMenuTrigger
                    onPointerDown={press}
                    // A press can turn into a drag, so the menu opens when it's let go.
                    onMouseDown={(e) => {
                      e.preventDefault();
                      e.preventBaseUIHandler();
                    }}
                    onClick={(e) => {
                      // The keyboard clicks without pressing first.
                      if (e.detail === 0) openMenu(true);
                      e.preventBaseUIHandler();
                    }}
                    render={
                      <button
                        type="button"
                        aria-label="Block menu"
                        className={cn(
                          button,
                          "w-6 cursor-grab! active:cursor-grabbing! data-popup-open:bg-accent data-popup-open:text-foreground",
                        )}
                      />
                    }
                  />
                }
              >
                <GripIcon className="size-[18px]" />
              </TooltipTrigger>
              <TooltipContent side={place.stacked ? "left" : "bottom"}>
                Drag to move, click for more
              </TooltipContent>
            </Tooltip>
            <DropdownMenuContent
              align="start"
              side={place.stacked ? "right" : "bottom"}
              className="w-60"
              finalFocus={false}
            >
              {here && TURNS.includes(here.node.type.name) && (
                <>
                  <DropdownMenuSub>
                    <DropdownMenuSubTrigger>
                      <TextIcon />
                      Turn into
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-60">
                      {kindsFor(mdx).map((kind) => (
                        <DropdownMenuItem
                          key={kind.id}
                          onClick={act((now) => turnInto(view, kind.id, now))}
                        >
                          <kind.icon />
                          {kind.label}
                          {kind.keys && <DropdownMenuShortcut>{kind.keys}</DropdownMenuShortcut>}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem onClick={act((now) => duplicateBlock(view, now))}>
                <CopyIcon />
                Duplicate
                <DropdownMenuShortcut>{MOD}D</DropdownMenuShortcut>
              </DropdownMenuItem>
              {here?.node.type.name === "heading" && linkTo && (
                <DropdownMenuItem
                  onClick={act(async (now) => {
                    if (await copyText(linkTo(now))) toast.add({ title: "Link copied" });
                  })}
                >
                  <LinkIcon />
                  Copy link to this section
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                disabled={!here || !canMove(view.state.doc, here, -1)}
                onClick={act((now) => moveBlock(view, now, -1))}
              >
                <ArrowUpIcon />
                Move up
                <DropdownMenuShortcut>{ALT + SHIFT}↑</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!here || !canMove(view.state.doc, here, 1)}
                onClick={act((now) => moveBlock(view, now, 1))}
              >
                <ArrowDownIcon />
                Move down
                <DropdownMenuShortcut>{ALT + SHIFT}↓</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                onClick={act((now) => deleteBlock(view, now))}
              >
                <TrashIcon />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </>,
    host,
  );
}
