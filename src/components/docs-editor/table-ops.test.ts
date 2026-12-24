// @vitest-environment jsdom
import { editorViewCtx } from "@milkdown/core";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { insertBlock } from "./blocks";
import { createDocsEditor, readMarkdown } from "./milkdown";
import {
  addColumn,
  addRow,
  alignColumn,
  cellAround,
  enterCell,
  newTable,
  removeColumn,
  removeRow,
  shiftColumn,
  shiftRow,
} from "./table-ops";

const editors: { destroy: () => Promise<unknown> }[] = [];
afterEach(async () => {
  await Promise.all(editors.splice(0).map((e) => e.destroy()));
  document.body.replaceChildren();
});

async function open(value: string) {
  const root = document.createElement("div");
  document.body.append(root);
  const editor = await createDocsEditor({ root, value });
  editors.push(editor);
  const view = editor.action((ctx) => ctx.get(editorViewCtx));
  view.setProps({ handleScrollToSelection: () => true });
  return { view, read: () => readMarkdown(editor) };
}

const SAMPLE = "| A | B |\n| - | - |\n| 1 | 2 |\n| 3 | 4 |\n";
const at = (row: number, col: number) => ({ table: 0, row, col });

describe("editing a table", () => {
  it("adds a row and a column, and puts the cursor in the new cell", async () => {
    const { view, read } = await open(SAMPLE);
    addRow(view, at(1, 1), 2);
    view.dispatch(view.state.tr.insertText("x"));
    expect(cellAround(view)).toEqual(at(2, 1));
    addColumn(view, at(0, 1), 2);
    view.dispatch(view.state.tr.insertText("C"));
    expect(read()).toBe(
      "| A | B | C |\n| - | - | - |\n| 1 | 2 |   |\n|   | x |   |\n| 3 | 4 |   |\n",
    );
  });

  it("moves rows and columns, and the first row is always the header", async () => {
    const { view, read } = await open(SAMPLE);
    shiftColumn(view, at(0, 0), 1);
    shiftRow(view, at(2, 0), -1);
    expect(read()).toBe("| B | A |\n| - | - |\n| 4 | 3 |\n| 2 | 1 |\n");
    shiftRow(view, at(1, 0), -1);
    expect(read()).toBe("| 4 | 3 |\n| - | - |\n| B | A |\n| 2 | 1 |\n");
    expect(shiftRow(view, at(0, 0), -1)).toBe(false);
  });

  it("deletes rows and columns down to the smallest table Markdown allows", async () => {
    const { view, read } = await open(SAMPLE);
    expect(removeRow(view, at(1, 0))).toBe(true);
    expect(removeRow(view, at(1, 0))).toBe(false);
    expect(removeColumn(view, at(0, 0))).toBe(true);
    expect(removeColumn(view, at(0, 0))).toBe(false);
    expect(read()).toBe("| B |\n| - |\n| 4 |\n");
  });

  it("aligns a whole column", async () => {
    const { view, read } = await open(SAMPLE);
    alignColumn(view, at(1, 1), "right");
    expect(read()).toBe("| A |  B |\n| - | -: |\n| 1 |  2 |\n| 3 |  4 |\n");
  });

  it("starts a new table with plain columns", async () => {
    const { view, read } = await open("Before\n");
    insertBlock(view, newTable(view.state.schema, 1, 2));
    view.dispatch(view.state.tr.insertText("Name"));
    const { table } = cellAround(view)!;
    enterCell(view, { table, row: 1, col: 1 });
    view.dispatch(view.state.tr.insertText("Pat"));
    expect(read()).toBe("Before\n\n| Name |     |\n| ---- | --- |\n|      | Pat |\n");
  });
});
