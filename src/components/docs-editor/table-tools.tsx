// The handles on a table: one above the column and one beside the row under the pointer, each
// with its own menu, and a strip along the far edges that adds another. With no pointer over
// the table, they sit on the cell the cursor is in.
import * as React from "react";
import { createPortal } from "react-dom";
import type { EditorView } from "@milkdown/prose/view";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { backToText } from "./blocks";
import {
  AlignCenterIcon,
  AlignLeftIcon,
  AlignRightIcon,
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  MoreIcon,
  MoreVerticalIcon,
  PlusIcon,
  TrashIcon,
} from "./icons";
import {
  addColumn,
  addRow,
  alignColumn,
  cellInfo,
  removeColumn,
  removeRow,
  shiftColumn,
  shiftRow,
  type Align,
  type CellSpot,
} from "./table-ops";

type Place = CellSpot & {
  top: number;
  left: number;
  width: number;
  height: number;
  /** The middle of the row and of the column, from the table's own corner. */
  rowAt: number;
  colAt: number;
};

/** The table's position in the document, from its element. */
function posOf(view: EditorView, el: HTMLElement) {
  const $pos = view.state.doc.resolve(view.posAtDOM(el.querySelector("td, th") ?? el, 0));
  for (let d = $pos.depth; d > 0; d--)
    if ($pos.node(d).type.name === "table") return $pos.before(d);
  return -1;
}

function measure(
  view: EditorView,
  host: HTMLElement,
  el: HTMLTableElement,
  row: number,
  col: number,
): Place | null {
  const line = el.rows[row];
  const cell = line?.cells[col];
  const pos = posOf(view, el);
  if (!cell || pos < 0) return null;
  const from = host.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  const r = line.getBoundingClientRect();
  const c = cell.getBoundingClientRect();
  return {
    table: pos,
    row,
    col,
    top: box.top - from.top,
    left: box.left - from.left,
    width: box.width,
    height: box.height,
    rowAt: r.top - box.top + r.height / 2,
    colAt: c.left - box.left + c.width / 2,
  };
}

/** The table near a point, with the row and column the point lines up with. */
function near(view: EditorView, x: number, y: number) {
  for (const el of view.dom.querySelectorAll("table")) {
    const box = el.getBoundingClientRect();
    if (x < box.left - 26 || x > box.right + 30) continue;
    if (y < box.top - 22 || y > box.bottom + 28) continue;
    const rows = [...el.rows];
    const row = rows.findIndex((r) => y < r.getBoundingClientRect().bottom);
    const cells = [...(rows[0]?.cells ?? [])];
    const col = cells.findIndex((c) => x < c.getBoundingClientRect().right);
    return {
      el,
      row: row < 0 ? rows.length - 1 : row,
      col: col < 0 ? cells.length - 1 : col,
    };
  }
  return null;
}

export function TableTools({
  view,
  host,
  cursor,
}: {
  view: EditorView;
  host: HTMLElement;
  /** The cell the cursor is in, if it's in a table. */
  cursor: CellSpot | null;
}) {
  const [place, setPlace] = React.useState<Place | null>(null);
  const [open, setOpen] = React.useState(false);
  const held = React.useRef(open);
  held.current = open;
  const now = React.useRef(cursor);
  now.current = cursor;

  const atCursor = React.useCallback(() => {
    const spot = now.current;
    const el = spot && view.nodeDOM(spot.table);
    const table = el instanceof HTMLElement ? el.querySelector("table") : null;
    return spot && table ? measure(view, host, table, spot.row, spot.col) : null;
  }, [view, host]);

  React.useEffect(() => {
    let frame = 0;
    let at = { x: -1, y: -1 };
    const look = () => {
      frame = 0;
      if (held.current || view.isDestroyed) return;
      const hit = near(view, at.x, at.y);
      setPlace(hit ? measure(view, host, hit.el, hit.row, hit.col) : atCursor());
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.buttons) return;
      at = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(look);
    };
    document.addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("pointermove", move);
    };
  }, [view, host, atCursor]);

  // Typing moves the cursor and grows the rows, so the handles follow both.
  const where = cursor && `${cursor.table}/${cursor.row}/${cursor.col}`;
  React.useEffect(() => {
    // An open menu belongs to the row or column it was opened on.
    if (held.current) return;
    setPlace(atCursor());
    const el = now.current && view.nodeDOM(now.current.table);
    if (!(el instanceof HTMLElement)) return;
    const watch = new ResizeObserver(() => setPlace(atCursor()));
    watch.observe(el);
    return () => watch.disconnect();
  }, [where, view, atCursor]);

  const info = place && cellInfo(view, place);
  if (!place || !info) return null;

  const act = (run: (view: EditorView, spot: CellSpot) => unknown) => () => {
    run(view, place);
    setOpen(false);
    setPlace(null);
    backToText(view);
  };
  const handle =
    "absolute z-20 flex items-center justify-center rounded-full border bg-background text-muted-foreground shadow-xs transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-popup-open:bg-foreground data-popup-open:text-background";
  const strip =
    "absolute z-10 flex items-center justify-center rounded-[5px] text-muted-foreground/60 transition-colors outline-none hover:bg-accent hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50";
  const aligns: [Align, string, typeof AlignLeftIcon][] = [
    ["left", "Align left", AlignLeftIcon],
    ["center", "Align center", AlignCenterIcon],
    ["right", "Align right", AlignRightIcon],
  ];

  return createPortal(
    <div contentEditable={false}>
      <DropdownMenu onOpenChange={setOpen}>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label="Column options"
              onMouseDown={(e) => e.preventDefault()}
              className={cn(handle, "h-3.5 w-7")}
              style={{ top: place.top - 7, left: place.left + place.colAt - 14 }}
            />
          }
        >
          <MoreIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="center" className="w-48" finalFocus={false}>
          {aligns.map(([align, label, Icon]) => (
            <DropdownMenuItem
              key={label}
              onClick={act((v, s) => alignColumn(v, s, info.align === align ? null : align))}
            >
              <Icon />
              {label}
              {info.align === align && <CheckIcon className="ml-auto" />}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={act((v, s) => addColumn(v, s, s.col))}>
            <PlusIcon />
            Add column left
          </DropdownMenuItem>
          <DropdownMenuItem onClick={act((v, s) => addColumn(v, s, s.col + 1))}>
            <PlusIcon />
            Add column right
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={place.col === 0}
            onClick={act((v, s) => shiftColumn(v, s, -1))}
          >
            <ArrowLeftIcon />
            Move left
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={place.col === info.cols - 1}
            onClick={act((v, s) => shiftColumn(v, s, 1))}
          >
            <ArrowRightIcon />
            Move right
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            variant="destructive"
            disabled={info.cols < 2}
            onClick={act(removeColumn)}
          >
            <TrashIcon />
            Delete column
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <DropdownMenu onOpenChange={setOpen}>
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label="Row options"
              onMouseDown={(e) => e.preventDefault()}
              className={cn(handle, "h-7 w-3.5")}
              style={{ top: place.top + place.rowAt - 14, left: place.left - 7 }}
            />
          }
        >
          <MoreVerticalIcon className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="right" className="w-48" finalFocus={false}>
          <DropdownMenuItem disabled={place.row === 0} onClick={act((v, s) => addRow(v, s, s.row))}>
            <PlusIcon />
            Add row above
          </DropdownMenuItem>
          <DropdownMenuItem onClick={act((v, s) => addRow(v, s, s.row + 1))}>
            <PlusIcon />
            Add row below
          </DropdownMenuItem>
          <DropdownMenuItem disabled={place.row === 0} onClick={act((v, s) => shiftRow(v, s, -1))}>
            <ArrowUpIcon />
            Move up
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={place.row === info.rows - 1}
            onClick={act((v, s) => shiftRow(v, s, 1))}
          >
            <ArrowDownIcon />
            Move down
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" disabled={info.rows < 3} onClick={act(removeRow)}>
            <TrashIcon />
            Delete row
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <button
        type="button"
        aria-label="Add a column"
        title="Add a column"
        onMouseDown={(e) => e.preventDefault()}
        onClick={act((v, s) => addColumn(v, s, info.cols))}
        className={cn(strip, "w-4 max-md:hidden")}
        style={{ top: place.top, left: place.left + place.width + 5, height: place.height }}
      >
        <PlusIcon className="size-3.5" />
      </button>
      <button
        type="button"
        aria-label="Add a row"
        title="Add a row"
        onMouseDown={(e) => e.preventDefault()}
        onClick={act((v, s) => addRow(v, s, info.rows))}
        className={cn(strip, "h-4")}
        style={{ top: place.top + place.height + 5, left: place.left, width: place.width }}
      >
        <PlusIcon className="size-3.5" />
      </button>
    </div>,
    host,
  );
}
