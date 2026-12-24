// @vitest-environment jsdom
import { editorViewCtx } from "@milkdown/core";
import { undo, undoDepth } from "@milkdown/prose/history";
import { Selection } from "@milkdown/prose/state";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { addAfter, allBlocks, insertBlock } from "./blocks";
import { createDocsEditor, readMarkdown } from "./milkdown";
import { newTable } from "./table-ops";
import { takeBack, triggerAt, withoutCommand } from "./triggers";

const editors: { destroy: () => Promise<unknown> }[] = [];

afterEach(async () => {
  await Promise.all(editors.splice(0).map((e) => e.destroy()));
  document.body.replaceChildren();
});

/** Opens a page and types at the end of it, on a line of its own when the page has none. */
async function open(value: string, typed = "") {
  const root = document.createElement("div");
  document.body.append(root);
  const editor = await createDocsEditor({ root, value });
  editors.push(editor);
  const view = editor.action((ctx) => ctx.get(editorViewCtx));
  // jsdom has no layout, so there's nothing to scroll to.
  view.setProps({ handleScrollToSelection: () => true });
  view.dispatch(view.state.tr.setSelection(Selection.atEnd(view.state.doc)));
  if (typed) view.dispatch(view.state.tr.insertText(typed));
  return { view, text: () => view.state.doc.textContent, read: () => readMarkdown(editor) };
}

describe("what counts as a command", () => {
  const query = async (value: string, typed: string) => {
    const { view } = await open(value, typed);
    const found = triggerAt(view.state);
    return found && [found.kind, found.query];
  };

  it("is a slash at the start of a line or after a space", async () => {
    expect(await query("", "/")).toEqual(["slash", ""]);
    expect(await query("Words\n", " /to-do li")).toEqual(["slash", "to-do li"]);
    expect(await query("and\n", "/or")).toBeNull();
  });

  it("isn't a slash with a space after it", async () => {
    expect(await query("yes\n", " / ")).toBeNull();
    expect(await query("yes\n", " / no")).toBeNull();
  });

  it("is two brackets anywhere, until they're closed", async () => {
    expect(await query("See\n", "[[Depl")).toEqual(["page", "Depl"]);
    expect(await query("See\n", "[[Depl]]")).toBeNull();
  });

  it("isn't in a heading", async () => {
    expect(await query("## Title\n", " /")).toBeNull();
  });
});

describe("taking a command back", () => {
  /** What's left of the text once somebody backs out of what they typed. */
  const left = async (
    value: string,
    typed: string,
    by: "escape" | "moving on",
    found?: boolean,
  ) => {
    const { view, text } = await open(value, typed);
    const back = takeBack(view.state, triggerAt(view.state)!, by, found);
    if (back) view.dispatch(back);
    return text();
  };

  it("takes a bare slash off a line of its own, however they leave", async () => {
    expect(await left("", "/", "escape")).toBe("");
    expect(await left("", "/", "moving on")).toBe("");
  });

  it("takes the search with it on Escape", async () => {
    expect(await left("", "/tab", "escape")).toBe("");
    expect(await left("Words\n", " /tab", "escape")).toBe("Words ");
    expect(await left("", "/carousel", "escape", false)).toBe("");
    expect(await left("See\n", " [[Depl", "escape")).toBe("See ");
  });

  it("leaves what's more likely the page's own words", async () => {
    expect(await left("Go to\n", " /help", "escape", false)).toBe("Go to /help");
    expect(await left("Go to\n", " /help", "moving on")).toBe("Go to /help");
    expect(await left("It's served from\n", " /", "moving on")).toBe("It's served from /");
  });

  it("never leaves two bare brackets", async () => {
    expect(await left("See\n", " [[", "moving on")).toBe("See ");
  });

  it("lets undo bring back words, but not a bare slash", async () => {
    const words = await open("", "/tab");
    words.view.dispatch(takeBack(words.view.state, triggerAt(words.view.state)!, "escape")!);
    undo(words.view.state, words.view.dispatch);
    expect(words.text()).toBe("/tab");

    const { view, read } = await open("Words\n");
    addAfter(view, allBlocks(view.state.doc)[0]);
    view.dispatch(view.state.tr.insertText("/"));
    view.dispatch(takeBack(view.state, triggerAt(view.state)!, "escape")!);
    expect(view.state.doc.childCount).toBe(2);
    // The line the plus button added goes in the same step.
    undo(view.state, view.dispatch);
    expect(view.state.doc.childCount).toBe(1);
    expect(read()).toBe("Words\n");
    expect(undoDepth(view.state)).toBe(0);
  });
});

it("leaves nothing of a chosen command for undo to find", async () => {
  const { view, text } = await open("", "/tab");
  view.dispatch(withoutCommand(view.state, triggerAt(view.state)!));
  // Somebody reads the menu for a while before choosing.
  await new Promise((done) => setTimeout(done, 550));
  insertBlock(view, newTable(view.state.schema, 2, 2));
  expect(view.state.doc.firstChild!.type.name).toBe("table");
  undo(view.state, view.dispatch);
  expect(view.state.doc.firstChild!.type.name).toBe("paragraph");
  expect(text()).toBe("");
});
