// What people do to a table. A Markdown table is a plain grid with one header row, so each
// change reads the grid, edits it, and writes the table back in one step.
import type { Node, Schema } from "@milkdown/prose/model";
import { TextSelection } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";

export type Align = "left" | "center" | "right" | null;
/** One cell of a table: which table, and where in it. */
export type CellSpot = { table: number; row: number; col: number };

type Grid = Node[][];

const gridOf = (table: Node): Grid => table.children.map((row) => [...row.children]);

function blankCell(schema: Schema, like?: Node) {
  return schema.nodes.table_cell.create(
    { alignment: (like?.attrs.alignment as Align) ?? null },
    schema.nodes.paragraph.create(),
  );
}

function tableFrom(schema: Schema, grid: Grid) {
  const { table, table_header_row, table_header, table_row, table_cell } = schema.nodes;
  return table.create(
    null,
    grid.map((row, i) =>
      (i ? table_row : table_header_row).create(
        null,
        row.map((cell) => (i ? table_cell : table_header).create(cell.attrs, cell.content)),
      ),
    ),
  );
}

/** A new table: a header row and `rows` empty ones under it. */
export function newTable(schema: Schema, rows: number, cols: number) {
  const row = () => Array.from({ length: cols }, () => blankCell(schema));
  return tableFrom(schema, Array.from({ length: rows + 1 }, row));
}

/** Where a cell's text starts in the document. */
function startOf(table: Node, pos: number, row: number, col: number) {
  let at = pos + 1;
  for (let r = 0; r < row; r++) at += table.child(r).nodeSize;
  at += 1;
  for (let c = 0; c < col; c++) at += table.child(row).child(c).nodeSize;
  // Into the cell, then into its paragraph.
  return at + 2;
}

function clamp(n: number, max: number) {
  return Math.max(0, Math.min(n, max));
}

/** Edits a table's grid, then puts the cursor in the cell the edit names. */
function edit(
  view: EditorView,
  spot: CellSpot,
  change: (grid: Grid, schema: Schema) => { row: number; col: number } | null,
) {
  const { state } = view;
  const table = state.doc.nodeAt(spot.table);
  if (table?.type.name !== "table") return false;
  const grid = gridOf(table);
  const cursor = change(grid, state.schema);
  if (!cursor) return false;
  const next = tableFrom(state.schema, grid);
  const tr = state.tr.replaceWith(spot.table, spot.table + table.nodeSize, next);
  const row = clamp(cursor.row, grid.length - 1);
  const col = clamp(cursor.col, grid[0].length - 1);
  const at = startOf(next, spot.table, row, col);
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, at)).scrollIntoView());
  return true;
}

export const addRow = (view: EditorView, spot: CellSpot, at: number) =>
  edit(view, spot, (grid, schema) => {
    // A header stays the first row, so nothing goes above it.
    const row = Math.max(1, at);
    grid.splice(
      row,
      0,
      grid[0].map((cell) => blankCell(schema, cell)),
    );
    return { row, col: spot.col };
  });

export const addColumn = (view: EditorView, spot: CellSpot, at: number) =>
  edit(view, spot, (grid, schema) => {
    grid.forEach((row) => row.splice(at, 0, blankCell(schema)));
    return { row: spot.row, col: at };
  });

/** A table needs its header and one row under it. */
export const removeRow = (view: EditorView, spot: CellSpot) =>
  edit(view, spot, (grid) => {
    if (grid.length < 3) return null;
    grid.splice(spot.row, 1);
    return spot;
  });

export const removeColumn = (view: EditorView, spot: CellSpot) =>
  edit(view, spot, (grid) => {
    if (grid[0].length < 2) return null;
    grid.forEach((row) => row.splice(spot.col, 1));
    return spot;
  });

export const shiftRow = (view: EditorView, spot: CellSpot, by: -1 | 1) =>
  edit(view, spot, (grid) => {
    const to = spot.row + by;
    if (!grid[to]) return null;
    grid.splice(to, 0, ...grid.splice(spot.row, 1));
    return { row: to, col: spot.col };
  });

export const shiftColumn = (view: EditorView, spot: CellSpot, by: -1 | 1) =>
  edit(view, spot, (grid) => {
    const to = spot.col + by;
    if (!grid[0][to]) return null;
    grid.forEach((row) => row.splice(to, 0, ...row.splice(spot.col, 1)));
    return { row: spot.row, col: to };
  });

/** Markdown aligns whole columns, so every cell in it changes. */
export const alignColumn = (view: EditorView, spot: CellSpot, align: Align) =>
  edit(view, spot, (grid) => {
    grid.forEach((row) => {
      const cell = row[spot.col];
      row[spot.col] = cell.type.create({ ...cell.attrs, alignment: align }, cell.content);
    });
    return spot;
  });

/** The cell the cursor is in. */
export function cellAround(view: EditorView): CellSpot | null {
  const { $from } = view.state.selection;
  for (let d = $from.depth; d > 0; d--) {
    if ($from.node(d).type.name === "table")
      return { table: $from.before(d), row: $from.index(d), col: $from.index(d + 1) };
  }
  return null;
}

/** Puts the cursor at the end of a cell's text. */
export function enterCell(view: EditorView, { table: pos, row, col }: CellSpot) {
  const table = view.state.doc.nodeAt(pos);
  if (!table) return;
  const at = startOf(table, pos, row, col);
  const text = table.child(row).child(col).firstChild!;
  view.dispatch(
    view.state.tr
      .setSelection(TextSelection.create(view.state.doc, at + text.content.size))
      .scrollIntoView(),
  );
}

export function cellInfo(view: EditorView, { table: pos, row, col }: CellSpot) {
  const table = view.state.doc.nodeAt(pos);
  const cell = table?.maybeChild(row)?.maybeChild(col);
  if (!table || !cell) return null;
  return {
    rows: table.childCount,
    cols: table.firstChild!.childCount,
    align: (table.firstChild!.child(col).attrs.alignment as Align) ?? null,
  };
}
