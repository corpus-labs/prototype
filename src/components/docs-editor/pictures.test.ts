// @vitest-environment jsdom
import { editorViewCtx, type Editor } from "@milkdown/core";
import { TextSelection } from "@milkdown/prose/state";
import { afterEach, describe, expect, it } from "vite-plus/test";

import { describeFile } from "./embed-image";
import { createDocsEditor, readMarkdown } from "./milkdown";
import { addPicture, closeLine, openLine, pastedPictures } from "./pictures";

describe("a picture's name", () => {
  it("starts its description when somebody named it", () => {
    expect(describeFile("release_calendar-v2.png")).toBe("release calendar v2");
    expect(describeFile("Team photo.JPG")).toBe("Team photo");
  });
  it("doesn't when a camera or a screenshot did", () => {
    for (const name of [
      "image.png",
      "IMG_2041.HEIC",
      "Screenshot 2026-12-24 at 07.34.42.png",
      "Screen Shot 2026-01-02 at 9.41.00 AM copy.png",
      "CleanShot 2026-12-24@2x.png",
      "DSC_0001.jpg",
    ])
      expect(describeFile(name), name).toBe("");
  });
});

describe("what's being pasted", () => {
  const png = new File(["x"], "image.png", { type: "image/png" });
  const data = (html: string, files: File[]) =>
    ({
      files,
      getData: (type: string) => (type === "text/html" ? html : ""),
    }) as unknown as DataTransfer;

  it("is a picture when it's a screenshot, or an image copied from a page", () => {
    expect(pastedPictures(data("", [png]))).toEqual({ files: [png], alt: "" });
    const copied = '<meta charset="utf-8"><img src="https://acme.example/a.png" alt="The lobby">';
    expect(pastedPictures(data(copied, [png]))).toEqual({ files: [png], alt: "The lobby" });
  });
  it("is the words when a picture of them comes along, like from a spreadsheet", () => {
    expect(pastedPictures(data("<table><td>Name</td></table>", [png]))).toBeNull();
    expect(pastedPictures(data("<p>Words</p>", []))).toBeNull();
    expect(
      pastedPictures(data("", [new File(["x"], "a.pdf", { type: "application/pdf" })])),
    ).toBeNull();
  });
});

describe("where a picture goes", () => {
  const editors: Editor[] = [];
  async function open(value: string, words: string) {
    const root = document.body.appendChild(document.createElement("div"));
    const editor = await createDocsEditor({ root, value });
    editors.push(editor);
    const view = editor.action((ctx) => ctx.get(editorViewCtx));
    let at = 1;
    view.state.doc.descendants((node, pos) => {
      if (words && node.text?.includes(words)) at = pos + node.text.indexOf(words) + words.length;
    });
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, at)));
    return { view, markdown: () => readMarkdown(editor) };
  }
  afterEach(async () => {
    await Promise.all(editors.splice(0).map((e) => e.destroy()));
    document.body.replaceChildren();
  });
  const picture = { src: "a.png", alt: "A" };

  it("is a line of its own after the text with the cursor", async () => {
    const { view, markdown } = await open("One two.\n\nThree.\n", "One");
    openLine(view);
    const at = addPicture(view, picture);
    expect(view.state.doc.nodeAt(at!)?.attrs.alt).toBe("A");
    expect(markdown()).toBe("One two.\n\n![A](a.png)\n\nThree.\n");
  });

  it("is after a list or a table, never in the middle of one", async () => {
    const list = await open("- One\n- Two\n\nThree.\n", "One");
    openLine(list.view);
    addPicture(list.view, picture);
    expect(list.markdown()).toBe("- One\n- Two\n\n![A](a.png)\n\nThree.\n");
    const table = await open("| One |\n| --- |\n| Two |\n", "Two");
    openLine(table.view);
    addPicture(table.view, picture);
    expect(table.markdown()).toBe("| One |\n| --- |\n| Two |\n\n![A](a.png)\n");
  });

  it("closes its line again when the picture couldn't be read", async () => {
    const { view, markdown } = await open("One.\n\nTwo.\n", "One");
    openLine(view);
    expect(view.state.doc.childCount).toBe(3);
    closeLine(view);
    expect(view.state.doc.childCount).toBe(2);
    expect(markdown()).toBe("One.\n\nTwo.\n");
  });
});
