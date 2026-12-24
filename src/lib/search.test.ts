import { describe, expect, it } from "vite-plus/test";

import { docsProjects } from "@/data/workspace";
import { marked, search, snippetOf, type Searchable } from "./search";

const pages: Searchable[] = docsProjects.flatMap((p) =>
  p.pages.map((page) => ({
    route: `${p.id}-${page.id}`,
    title: page.title,
    place: `${p.name}, ${page.folder}`,
    description: page.description,
    body: page.body,
  })),
);

describe("search", () => {
  it("puts a page with the words in its title first", () => {
    expect(search("deploying", pages)[0].page.route).toBe("handbook-deploying");
    // Half a word is enough while somebody is still typing.
    expect(search("deplo", pages)[0].page.route).toBe("handbook-deploying");
  });

  it("finds words inside a page and says which section they're in", () => {
    const hit = search("rolling out", pages).find((h) => h.page.route === "handbook-deploying")!;
    expect(hit.section?.text.toLowerCase()).toContain("roll");
  });

  it("needs every word to be on the page", () => {
    expect(search("deploying xylophone", pages)).toEqual([]);
    expect(search("   ", pages)).toEqual([]);
  });

  it("finds a plural from its singular", () => {
    expect(search("refund", pages).length).toBeGreaterThan(0);
    expect(search("refunds", pages)[0].page.route).toBe(search("refund", pages)[0].page.route);
  });
});

describe("what a result shows", () => {
  it("shows the words around a match, cut at spaces", () => {
    const text = `${"before ".repeat(20)}the needle is here ${"after ".repeat(40)}`;
    const line = snippetOf(text, ["needle"])!;
    expect(line).toMatch(/^…before .*needle is here after.*after…$/);
    expect(line.length).toBeLessThan(145);
    expect(snippetOf("nothing to see", ["needle"])).toBeNull();
  });

  it("marks what matched and keeps the rest as it was", () => {
    const pieces = marked("Refunds take five days. A refund isn’t instant.", "refund");
    expect(pieces.filter((p) => p.hit).map((p) => p.text)).toEqual(["Refunds", "refund"]);
    expect(pieces.map((p) => p.text).join("")).toBe(
      "Refunds take five days. A refund isn’t instant.",
    );
  });
});
