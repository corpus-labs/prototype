import { describe, expect, it } from "vite-plus/test";

import { linkedFrom } from "./link-targets";

const page = (id: string, body: string) => ({
  title: id,
  path: `docs/components/${id}.mdx`,
  folder: "Components",
  body,
});
const link = "[Writing](../guidelines/writing.mdx)";
const from = (body: string) =>
  linkedFrom("docs/guidelines/writing.mdx", [page("button", body)]).map((f) => f.context);

describe("linkedFrom", () => {
  it("finds a link in the text", () => {
    expect(from(`First. Then read ${link}. Last.\n`)).toEqual(["Then read Writing."]);
  });

  it("finds one in the caption of an example", () => {
    const pair = `<Do title="Say > what happens">\nRead ${link} for the label.\n<Preview component="button" label="Save" />\n</Do>\n`;
    expect(from(pair)).toEqual(["Read Writing for the label."]);
  });

  it("finds one in a callout, on lines of its own or not", () => {
    expect(from(`<Callout tone="info">\nRead ${link} first.\n</Callout>\n`)).toEqual([
      "Read Writing first.",
    ]);
    expect(from(`<Callout tone="info">Read ${link} first.</Callout>\n`)).toEqual([
      "Read Writing first.",
    ]);
  });

  it("leaves out the page itself and pages that link elsewhere", () => {
    expect(from("Read [Layout](../guidelines/layout.mdx).\n")).toEqual([]);
    const own = { ...page("writing", `See ${link}.\n`), path: "docs/guidelines/writing.mdx" };
    expect(linkedFrom(own.path, [own])).toEqual([]);
  });
});
