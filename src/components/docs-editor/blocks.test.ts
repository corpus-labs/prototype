// @vitest-environment jsdom
import { editorViewCtx } from "@milkdown/core";
import { NodeSelection, TextSelection } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";
import { undoCommand } from "@milkdown/plugin-history";
import { callCommand } from "@milkdown/utils";
import { afterEach, describe, expect, it } from "vite-plus/test";

import {
  addAfter,
  allBlocks,
  blockAround,
  deleteBlock,
  dropBlock,
  duplicateBlock,
  insertBlock,
  kindOf,
  moveBlock,
  turnInto,
  type BlockKind,
} from "./blocks";
import { createDocsEditor, readMarkdown } from "./milkdown";

const editors: { destroy: () => Promise<unknown> }[] = [];

afterEach(async () => {
  await Promise.all(editors.splice(0).map((e) => e.destroy()));
  document.body.replaceChildren();
});

/** Opens a page with the cursor just after `at`, or everything from `at` to `to` selected. */
async function open(value: string, at?: string, to?: string) {
  const root = document.createElement("div");
  document.body.append(root);
  const editor = await createDocsEditor({ root, value });
  editors.push(editor);
  const view = editor.action((ctx) => ctx.get(editorViewCtx));
  // jsdom has no layout, so there's nothing to scroll to.
  view.setProps({ handleScrollToSelection: () => true });
  const find = (needle: string, end: boolean) => {
    let found = -1;
    view.state.doc.descendants((node, pos) => {
      if (found < 0 && node.isText && node.text?.includes(needle))
        found = pos + node.text.indexOf(needle) + (end ? needle.length : 0);
    });
    if (found < 0) throw new Error(`“${needle}” isn’t on the page.`);
    return found;
  };
  if (at) {
    const from = find(at, !to);
    const head = to ? find(to, true) : from;
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, from, head)));
  }
  return { editor, view, read: () => readMarkdown(editor) };
}

const block = (view: EditorView) => blockAround(view.state)!;

describe("turning a block into another kind", () => {
  const cases: [from: string, kind: BlockKind, to: string][] = [
    ["word\n", "h2", "## word\n"],
    ["## word\n", "text", "word\n"],
    ["## word\n", "h3", "### word\n"],
    ["## word\n", "ul", "- word\n"],
    ["word\n", "ol", "1. word\n"],
    ["word\n", "todo", "- [ ] word\n"],
    ["- word\n", "todo", "- [ ] word\n"],
    ["- [x] word\n", "ul", "- word\n"],
    ["1. word\n", "todo", "- [ ] word\n"],
    ["- word\n", "ol", "1. word\n"],
    ["- word\n", "h2", "## word\n"],
    ["- a\n- word\n- b\n", "h2", "- a\n\n## word\n\n- b\n"],
    ["- a\n  - word\n", "text", "- a\n\nword\n"],
    ["- a\n  - word\n", "todo", "- a\n  - [ ] word\n"],
    ["word\n", "quote", "> word\n"],
    ["> word\n", "text", "word\n"],
    ["> word\n", "callout", "> [!NOTE]\n> word\n"],
    ["> [!TIP]\n> word\n", "text", "word\n"],
    ["> [!TIP]\n> word\n", "quote", "> word\n"],
    ["- word\n", "callout", "> [!NOTE]\n> word\n"],
    ["word\n", "code", "```\nword\n```\n"],
    ["- word\n", "code", "```\nword\n```\n"],
    ["```ts\none\nword\n```\n", "text", "one\n\nword\n"],
    ["```\nword\n```\n", "h2", "## word\n"],
    ["```\none\nword\n```\n", "ul", "- one\n- word\n"],
  ];
  it.each(cases)("%j into %s", async (from, kind, to) => {
    const { view, read } = await open(from, "word");
    expect(turnInto(view, kind)).toBe(true);
    expect(read()).toBe(to);
  });

  it("gives each selected line its own item, and joins the list next to it", async () => {
    const { view, read } = await open("one\n\ntwo\n\nthree\n\n- four\n", "two", "three");
    turnInto(view, "ul");
    expect(read()).toBe("one\n\n- two\n- three\n- four\n");
  });

  it("puts several lines into one block of code", async () => {
    const { view, read } = await open("one\n\ntwo\n", "one", "two");
    turnInto(view, "code");
    expect(read()).toBe("```\none\ntwo\n```\n");
  });

  it("changes only the item it was asked to, not the one it sits in", async () => {
    const { view, read } = await open("- a\n  - word\n  - b\n", "word");
    turnInto(view, "todo");
    expect(read()).toBe("- a\n  - [ ] word\n  - b\n");
  });

  it("is one step to undo", async () => {
    const { editor, view, read } = await open("- a\n- word\n- b\n", "word");
    turnInto(view, "h2");
    editor.action(callCommand(undoCommand.key));
    expect(read()).toBe("- a\n- word\n- b\n");
  });

  it("works on a block the cursor isn't in", async () => {
    const { view, read } = await open("one\n\ntwo\n", "one");
    turnInto(view, "h3", allBlocks(view.state.doc)[1]);
    expect(read()).toBe("one\n\n### two\n");
    expect(kindOf(view.state)).toBe("h3");
  });
});

describe("moving, copying, and deleting blocks", () => {
  it("counts each item of a list as a block", async () => {
    const { view } = await open("# A\n\n- b\n  - c\n- d\n\ne\n");
    expect(allBlocks(view.state.doc).map((b) => b.node.firstChild?.textContent)).toEqual([
      "A",
      "b",
      "c",
      "d",
      "e",
    ]);
  });

  it("trades places with its neighbor and keeps the cursor in it", async () => {
    const { view, read } = await open("one\n\n## two\n\nthree\n", "tw");
    expect(moveBlock(view, block(view), -1)).toBe(true);
    expect(read()).toBe("## two\n\none\n\nthree\n");
    view.dispatch(view.state.tr.insertText("!"));
    expect(read()).toBe("## tw!o\n\none\n\nthree\n");
    expect(moveBlock(view, block(view), -1)).toBe(false);
  });

  it("moves items inside their list", async () => {
    const { view, read } = await open("1. one\n2. two\n3. three\n", "one");
    moveBlock(view, block(view), 1);
    expect(read()).toBe("1. two\n2. one\n3. three\n");
  });

  it("duplicates a block with everything in it", async () => {
    const { view, read } = await open("- one\n  - two\n- three\n", "one");
    duplicateBlock(view, block(view));
    expect(read()).toBe("- one\n  - two\n- one\n  - two\n- three\n");
  });

  it("deletes a list with its last item, and never leaves the page without a line", async () => {
    const { view, read } = await open("a\n\n- one\n", "one");
    deleteBlock(view, block(view));
    expect(read()).toBe("a\n");
    deleteBlock(view, block(view));
    expect(read()).toBe("");
    expect(view.state.doc.childCount).toBe(1);
  });

  it("drops a block between two others", async () => {
    const { view, read } = await open("one\n\ntwo\n\nthree\n");
    const [first, , last] = allBlocks(view.state.doc);
    dropBlock(view, first, last.pos + last.node.nodeSize);
    expect(read()).toBe("two\n\nthree\n\none\n");
    dropBlock(view, allBlocks(view.state.doc)[2], 0);
    expect(read()).toBe("one\n\ntwo\n\nthree\n");
  });

  it("drops an item into another list, or out of lists altogether", async () => {
    const { view, read } = await open("- a\n- b\n\nmiddle\n\n1. x\n2. y\n");
    const blocks = allBlocks(view.state.doc);
    dropBlock(view, blocks[1], blocks[4].pos);
    expect(read()).toBe("- a\n\nmiddle\n\n1. x\n2. b\n3. y\n");
    dropBlock(view, allBlocks(view.state.doc)[3], 0);
    expect(read()).toBe("1. b\n\n- a\n\nmiddle\n\n1. x\n2. y\n");
  });
});

describe("adding blocks", () => {
  it("adds a line after a block, or an item after an item", async () => {
    const { view, read } = await open("one\n\n- [x] two\n");
    const blocks = allBlocks(view.state.doc);
    addAfter(view, blocks[1]);
    view.dispatch(view.state.tr.insertText("three"));
    addAfter(view, blocks[0]);
    view.dispatch(view.state.tr.insertText("middle"));
    expect(read()).toBe("one\n\nmiddle\n\n- [x] two\n- [ ] three\n");
  });

  it("replaces an empty line, and leaves somewhere to type after a divider", async () => {
    const { view, read } = await open("one\n", "one");
    insertBlock(view, view.state.schema.nodes.hr.create());
    view.dispatch(view.state.tr.insertText("two"));
    expect(read()).toBe("one\n\n---\n\ntwo\n");
  });

  it("leaves a line under a divider, instead of the heading that comes next", async () => {
    const { view, read } = await open("one\n\n## Next\n", "one");
    insertBlock(view, view.state.schema.nodes.hr.create());
    view.dispatch(view.state.tr.insertText("two"));
    expect(read()).toBe("one\n\n---\n\ntwo\n\n## Next\n");
  });

  it.each([
    ["three dashes", "x\n\n## Next\n", "---two", "---\n\ntwo\n\n## Next\n"],
    ["three stars and a space", "x\n", "*** two", "---\n\ntwo\n"],
    // There's no room for a divider in here, so they stay what was typed.
    ["dashes in a list", "- x\n", "---two", "- \\---two\n"],
    // A Mac makes quotes curly while they're still ordinary text.
    ["quotes in code", "x\n", "“so” `a=“b” \u2014c` “it is”", '“so” `a="b" --c` “it is”\n'],
  ])("makes what was typed into Markdown: %s", async (_what, before, typed, after) => {
    const { view, read } = await open(before);
    const at = before.startsWith("-") ? 3 : 1;
    view.dispatch(view.state.tr.delete(at, at + 1));
    for (const letter of typed) {
      const { from, to } = view.state.selection;
      if (!view.someProp("handleTextInput", (f) => f(view, from, to, letter, () => view.state.tr)))
        view.dispatch(view.state.tr.insertText(letter, from, to));
    }
    expect(read()).toBe(after);
  });

  it("ends a list when a block goes in its empty item", async () => {
    const { view, read } = await open("- one\n", "one");
    addAfter(view, block(view));
    insertBlock(view, view.state.schema.nodes.code_block.create());
    view.dispatch(view.state.tr.insertText("x"));
    expect(read()).toBe("- one\n\n```\nx\n```\n");
  });
});

describe("the Markdown the editor writes", () => {
  it("leaves empty lines out of the file", async () => {
    const { view, read } = await open("one\n\ntwo\n");
    addAfter(view, allBlocks(view.state.doc)[0]);
    expect(read()).toBe("one\n\ntwo\n");
  });

  it.each([
    "> [!WARNING]\n> Back up first.\n>\n> - the database\n> - the files\n",
    "> [!NOTE]\n",
    "- a\n  - b\n    1. c\n",
    "- [ ] a\n  - [x] b\n",
    "| A   | B |\n| --- | - |\n| one |   |\n",
    "one\\\ntwo\n",
    "Soft\nbreak\n",
  ])("reads %j back exactly", async (body) => {
    expect((await open(body)).read()).toBe(body);
  });

  it("keeps the selection on a block it selected", async () => {
    const { view } = await open("one\n\ntwo\n", "one");
    const spot = allBlocks(view.state.doc)[1];
    view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, spot.pos)));
    expect(blockAround(view.state)!.pos).toBe(spot.pos);
  });
});
