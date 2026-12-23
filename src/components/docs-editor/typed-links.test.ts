// @vitest-environment jsdom
import { editorViewCtx, parserCtx, type Editor } from "@milkdown/core";
import { DOMParser, type Mark, type Node } from "@milkdown/prose/model";
import { TextSelection } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { normalizeMarkdown } from "@core/markdown/normalize";
import { linkAddress, typedLinks } from "./typed-links";
import type { LinkTarget } from "./menus";
import { createDocsEditor, readMarkdown } from "./milkdown";

const pages: LinkTarget[] = [
  {
    title: "Deploying a site",
    path: "docs/engineering/deploying.md",
    folder: "Engineering",
    sections: () => [{ id: "rolling-out", text: "Rolling out", depth: 2 }],
  },
  { title: "This one", path: "docs/engineering/on-call.md", folder: "Engineering" },
];

const editors: Editor[] = [];
async function open(value = "x\n") {
  const root = document.body.appendChild(document.createElement("div"));
  const plugins = typedLinks(() => ({ pagePath: "docs/engineering/on-call.md", pages }));
  const editor = await createDocsEditor({ root, value, plugins });
  editors.push(editor);
  const view = editor.action((ctx) => ctx.get(editorViewCtx));
  return { editor, view, markdown: () => readMarkdown(editor) };
}
afterEach(async () => {
  await Promise.all(editors.splice(0).map((e) => e.destroy()));
  document.body.replaceChildren();
});

/** Types over the whole page, one letter at a time, the way the browser reports it. */
function type(view: EditorView, text: string) {
  const { doc, tr } = view.state;
  view.dispatch(tr.setSelection(TextSelection.create(doc, 1, doc.content.size - 1)));
  for (const letter of text) {
    const { from, to } = view.state.selection;
    if (!view.someProp("handleTextInput", (f) => f(view, from, to, letter, () => view.state.tr)))
      view.dispatch(view.state.tr.insertText(letter, from, to));
  }
}

describe("links made by typing", () => {
  const cases: [typed: string, saved: string][] = [
    ["See https://example.com/a_b, then go", "See <https://example.com/a_b>, then go"],
    ["(https://example.com/b). Next", "(<https://example.com/b>). Next"],
    [
      "https://en.wikipedia.org/wiki/Git_(software) is",
      "<https://en.wikipedia.org/wiki/Git_(software)> is",
    ],
    ["Ask web@acme.example first", "Ask <web@acme.example> first"],
    ["Read [the plan](https://example.com) now", "Read [the plan](https://example.com) now"],
    ["Read [this](../team/onboarding.md) now", "Read [this](../team/onboarding.md) now"],
    ["See [[deploying a site]] now", "See [Deploying a site](deploying.md) now"],
    ["See [[Deploying a site#Rolling out]] now", "See [Rolling out](deploying.md#rolling-out) now"],
    ["See [[Deploying a site|how we ship]] now", "See [how we ship](deploying.md) now"],
  ];
  for (const [typed, saved] of cases)
    it(`${typed}`, async () => {
      const { view, markdown } = await open();
      type(view, typed);
      expect(markdown()).toBe(`${saved}\n`);
      // The words after a link aren't part of it.
      expect(view.state.doc.firstChild!.lastChild!.marks).toEqual([]);
    });

  it("leaves everything else as it was typed", async () => {
    const { view } = await open();
    for (const text of [
      "https:// is how it starts",
      "a [[page nobody wrote]] here",
      "[a](javascript:alert) no",
      "me@home and you",
    ]) {
      type(view, text);
      expect(view.state.doc.textContent).toBe(text);
      expect(
        view.state.doc.rangeHasMark(0, view.state.doc.content.size, view.state.schema.marks.link),
      ).toBe(false);
    }
  });

  it("links the address a line ends with", async () => {
    const { view, markdown } = await open();
    type(view, "Read https://example.com.");
    linkAddress(view);
    expect(view.state.doc.firstChild!.child(1).marks[0].attrs.href).toBe("https://example.com");
    expect(markdown()).toBe("Read <https://example.com>.\n");
  });
});

describe("what's typed is what's saved", () => {
  const text = [
    "# word",
    "1. word",
    "- word",
    "+ word",
    "> word",
    "a | b",
    "<div>word</div>",
    "`word`",
    "~~word~~",
    "*word* _word_ **word**",
    "[!NOTE] word",
    "[ ] word",
    "&amp; &copy;",
    "snake_case 2*3*4 ~7",
    "C:\\temp\\new",
    "---",
    "```",
    "![word](x.png)",
    "[word](x.md)",
    "[[word]]",
    "#word",
    "1) word",
    "a  b",
  ];

  async function check(build: (view: EditorView, line: string) => Node[]) {
    const { editor, view } = await open();
    for (const line of text) {
      const { schema, tr, doc } = view.state;
      const written = schema.nodes.paragraph.create(null, build(view, line));
      view.dispatch(tr.replaceWith(0, doc.content.size, written));
      const saved = readMarkdown(editor);
      const read = editor.action((ctx) => ctx.get(parserCtx)(saved));
      expect(read.toString(), saved).toBe(view.state.doc.toString());
      expect(normalizeMarkdown(saved), line).toBe(saved);
    }
  }
  const marked = (view: EditorView, name: string, words: string) =>
    view.state.schema.text(words, [view.state.schema.marks[name].create() as Mark]);

  it("on its own", () => check((view, line) => [view.state.schema.text(line)]));

  it("before and after a bold word", () =>
    check((view, line) => [
      view.state.schema.text(`${line} `),
      marked(view, "strong", "bold"),
      view.state.schema.text(` ${line}`),
    ]));

  it("around half a word in italics", () =>
    check((view, line) => [
      view.state.schema.text(`${line} un`),
      marked(view, "emphasis", "believ"),
      view.state.schema.text("able"),
    ]));

  it("around a bold word that ends in a colon", () =>
    check((view, line) => [
      marked(view, "strong", "Note:"),
      view.state.schema.text(`then ${line}`),
    ]));
});

describe("a table", () => {
  it("keeps its columns as they were when it's copied and pasted", async () => {
    const table = "| Site |  For |\n| ---- | ---: |\n| Test | Work |\n";
    const { view, markdown } = await open(table);
    expect(markdown()).toBe(table);
    const { doc, schema } = view.state;
    const { dom } = view.serializeForClipboard(doc.slice(0, doc.content.size));
    expect(DOMParser.fromSchema(schema).parse(dom).toJSON()).toEqual(doc.toJSON());
  });
});
