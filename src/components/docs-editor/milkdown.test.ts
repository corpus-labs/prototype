// @vitest-environment jsdom
import { editorViewCtx } from "@milkdown/core";
import { insertImageCommand, toggleEmphasisCommand } from "@milkdown/preset-commonmark";
import { TextSelection } from "@milkdown/prose/state";
import { callCommand } from "@milkdown/utils";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { componentFiles, drafts, guidelineFiles } from "@/data/workspace";
import { handbookFixtures, pageFixtures } from "@core/markdown/fixtures";
import { splitFrontmatter } from "@core/markdown/frontmatter";
import { normalizeMarkdown } from "@core/markdown/normalize";
import { createDocsEditor, readMarkdown } from "./milkdown";

const editors: { destroy: () => Promise<unknown> }[] = [];

async function open(value: string, mdx = false) {
  const root = document.createElement("div");
  document.body.append(root);
  const editor = await createDocsEditor({ root, value, mdx });
  editors.push(editor);
  return editor;
}

/** The text position just after `needle` in the document. */
function positionAfter(editor: Awaited<ReturnType<typeof open>>, needle: string) {
  return editor.action((ctx) => {
    let found = -1;
    ctx.get(editorViewCtx).state.doc.descendants((node, pos) => {
      if (found < 0 && node.isText && node.text?.includes(needle))
        found = pos + node.text.indexOf(needle) + needle.length;
    });
    if (found < 0) throw new Error(`“${needle}” isn’t in the document.`);
    return found;
  });
}

afterEach(async () => {
  await Promise.all(editors.splice(0).map((e) => e.destroy()));
  document.body.replaceChildren();
});

describe("docs editor round-trip", () => {
  for (const [path, source] of pageFixtures) {
    it(`reads back ${path} exactly as it loaded it`, async () => {
      const { body } = splitFrontmatter(source);
      expect(readMarkdown(await open(body))).toBe(body);
    });
  }

  it("changes only the line that was edited", async () => {
    const { body } = splitFrontmatter(
      handbookFixtures.find(([path]) => path.endsWith("deploying.md"))![1],
    );
    const editor = await open(body);
    const at = positionAfter(editor, "on a phone");
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      view.dispatch(view.state.tr.insertText(" before merging", at));
    });
    const before = body.split("\n");
    const after = readMarkdown(editor).split("\n");
    expect(after).toHaveLength(before.length);
    expect(after.filter((line, i) => line !== before[i])).toEqual([
      "- Open the preview link on a phone before merging.",
    ]);
  });

  it("leaves out the spaces typed at either end of a line", async () => {
    const editor = await open("One two.\n\n## Three\n\n- Four\n");
    const type = (needle: string, text: string) => {
      const at = positionAfter(editor, needle);
      editor.action((ctx) => {
        const view = ctx.get(editorViewCtx);
        view.dispatch(view.state.tr.insertText(text, at));
      });
    };
    type("two.", "  ");
    type("Three", " ");
    type("Four", " ");
    expect(readMarkdown(editor)).toBe("One two.\n\n## Three\n\n- Four\n");
    // Split in the middle, the second half starts with the space that was between the words.
    const at = positionAfter(editor, "One");
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      view.dispatch(view.state.tr.split(at));
    });
    expect(readMarkdown(editor)).toBe("One\n\ntwo.\n\n## Three\n\n- Four\n");
  });

  it("leaves out empty list items, and still saves everything else", async () => {
    const editor = await open("Before.\n\n- One\n  - Two\n\n1. Three\n\n- [ ] Four\n\nAfter.\n");
    const split = (needle: string) =>
      editor.action((ctx) => {
        const view = ctx.get(editorViewCtx);
        const at = positionAfter(editor, needle);
        view.dispatch(view.state.tr.split(at, 2));
      });
    for (const needle of ["One", "Two", "Three", "Four"]) split(needle);
    const at = positionAfter(editor, "After");
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      view.dispatch(view.state.tr.insertText(" all", at));
    });
    const out = readMarkdown(editor);
    expect(out).toContain("1. Three\n\n");
    expect(out).toContain("- [ ] Four\n\nAfter all.\n");
    expect(out).not.toMatch(/^\s*([-*]|\d+\.)( \[ \])?\s*$/m);
  });

  it("saves a page whose list is all empty", async () => {
    const editor = await open("## Rules\n\n-\n\nWords.\n");
    expect(readMarkdown(editor)).toBe("## Rules\n\nWords.\n");
  });

  it("keeps the spaces inside code", async () => {
    const body = "`  indented`\n";
    expect(readMarkdown(await open(body))).toBe(body);
  });

  it("writes new italics in the house style", async () => {
    const editor = await open("Read the guide first.\n");
    const end = positionAfter(editor, "guide");
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      view.dispatch(
        view.state.tr.setSelection(TextSelection.create(view.state.doc, end - "guide".length, end)),
      );
    });
    editor.action(callCommand(toggleEmphasisCommand.key));
    const out = readMarkdown(editor);
    expect(out).toBe("Read the _guide_ first.\n");
    expect(normalizeMarkdown(out)).toBe(out);
  });

  it("reads back to-dos and strikethrough exactly as written", async () => {
    const body = "- [x] Check the preview link\n- [ ] Tell the team\n\nThe ~~old~~ new way.\n";
    expect(readMarkdown(await open(body))).toBe(body);
  });

  it("keeps raw HTML as inert text", async () => {
    const editor = await open('<script>alert("hi")</script>\n');
    const root = editor.action((ctx) => ctx.get(editorViewCtx).dom);
    expect(root.querySelector("script")).toBeNull();
  });

  it("pads aligned tables into one house shape", async () => {
    const editor = await open("| A | B |\n| :- | -: |\n| 1 | 2 |\n");
    expect(readMarkdown(editor)).toBe("| A  |  B |\n| :- | -: |\n| 1  |  2 |\n");
  });

  it("reads back an image, and its link and alt text, exactly as written", async () => {
    const body = "![A ship in a bottle](https://example.com/ship.png)\n";
    expect(readMarkdown(await open(body))).toBe(body);
  });

  it("sets a code block's language, which survives the round trip", async () => {
    const editor = await open("```\nconst x = 1;\n```\n");
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      view.dispatch(view.state.tr.setNodeMarkup(0, undefined, { language: "typescript" }));
    });
    expect(readMarkdown(editor)).toBe("```typescript\nconst x = 1;\n```\n");
  });

  it("inserts an image carrying its source and alt text", async () => {
    const editor = await open("One.\n");
    editor.action((ctx) => {
      const view = ctx.get(editorViewCtx);
      view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, 5)));
    });
    editor.action(
      callCommand(insertImageCommand.key, { src: "https://x.test/a.png", alt: "A ship" }),
    );
    expect(readMarkdown(editor)).toBe("One.![A ship](https://x.test/a.png)\n");
  });
});

// Guidelines and components are MDX pages in the same editor. Their Do, Don't, Callout,
// and Preview blocks show as cards, and the file has to come back exactly as written.
describe("MDX pages in the docs editor", () => {
  const files = [
    ...guidelineFiles.map((g) => [g.id, g.body] as const),
    ...Object.entries(componentFiles),
  ];
  it.each(files)("keeps %s exactly as written", async (_id, file) => {
    const { body } = splitFrontmatter(file);
    const editor = await open(body, true);
    expect(readMarkdown(editor)).toBe(body);
  });

  it("reads a Do and the Don’t after it as one block", async () => {
    const [one, other] = ['<Do title="A">\nYes.\n</Do>', '<Dont title="B">\nNo.\n</Dont>'];
    const body = [one, other, other, "Then.", one, "<Callout>Hi</Callout>"].join("\n\n") + "\n";
    const editor = await open(body, true);
    const blocks = editor.action((ctx) => {
      const { doc } = ctx.get(editorViewCtx).state;
      return doc.children.map((n) => (n.attrs.sources as string[] | undefined) ?? n.textContent);
    });
    expect(blocks.slice(0, 4)).toEqual([[one, other], [other], "Then.", [one]]);
    expect(readMarkdown(editor)).toBe(body);
  });

  it("copies and pastes a block whole, and nothing that isn’t one", async () => {
    const source = '<Do title="A">\nYes.\n</Do>';
    const editor = await open(source + "\n", true);
    const paste = (html: string) =>
      editor.action((ctx) => {
        const view = ctx.get(editorViewCtx);
        view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)));
        // jsdom has no ClipboardEvent, and nothing here reads one.
        view.pasteHTML(html, new Event("paste") as ClipboardEvent);
        return readMarkdown(editor);
      });
    const dom = document.createElement("div");
    dom.dataset.mdxBlock = JSON.stringify([source]);
    expect(paste(dom.outerHTML)).toContain(source);
    dom.dataset.mdxBlock = JSON.stringify(["<script>"]);
    expect(paste(dom.outerHTML)).not.toContain("<script>");
  });

  it.each(Object.entries(drafts))("keeps the %s draft exactly as written", async (_id, d) => {
    const body = d.text.trim() + "\n";
    expect(readMarkdown(await open(body, true))).toBe(body);
  });
});
