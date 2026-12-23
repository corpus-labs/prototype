import { describe, expect, it } from "vite-plus/test";

import { countWords, outline, pageSections } from "./outline";
import { freeSlug, slug } from "./slug";

describe("outline", () => {
  it("lists headings with ids, and keeps repeated ones apart", () => {
    const body = "## Before you merge\n\nText.\n\n### Don’t `skip` this\n\n## Before you merge\n";
    expect(outline(body)).toEqual([
      { id: "before-you-merge", text: "Before you merge", depth: 2 },
      { id: "dont-skip-this", text: "Don’t skip this", depth: 3 },
      { id: "before-you-merge-2", text: "Before you merge", depth: 2 },
    ]);
  });

  it("doesn't take a comment in code for a heading", () => {
    expect(outline("```sh\n# install\n```\n")).toEqual([]);
  });
});

describe("pageSections", () => {
  it("splits a page at its headings and drops the Markdown", () => {
    const body =
      "Start **here**.\n\n## Steps\n\n1. One\n2. [Two](b.md)\n\n| A | B |\n| - | - |\n| 1 | 2 |\n";
    expect(pageSections(body)).toEqual([
      { heading: null, text: "Start here." },
      { heading: { id: "steps", text: "Steps", depth: 2 }, text: "One\nTwo\nA B\n1 2" },
    ]);
  });
});

describe("countWords", () => {
  it("counts what a reader sees", () => {
    expect(countWords("## It’s here\n\nA **bold** [link](https://a.com/b/c).\n")).toBe(5);
    expect(countWords("")).toBe(0);
  });
});

describe("freeSlug", () => {
  it("numbers a name that's taken", () => {
    expect(slug("What’s new?")).toBe("whats-new");
    expect(freeSlug("notes", ["a"])).toBe("notes");
    expect(freeSlug("notes", ["notes", "notes-2"])).toBe("notes-3");
  });
});
