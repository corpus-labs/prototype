import { describe, expect, it } from "vite-plus/test";

import { diffText, type DiffRow } from "./diff";

/** What each version says, put back together from the rows. */
function sides(rows: DiffRow[]) {
  const side = (skip: "add" | "del") =>
    rows
      .flatMap((r) => {
        if (r.kind === "gap" || r.kind === skip) return [];
        if (r.kind !== "change") return [r.text];
        return [
          r.parts
            .filter((p) => p.kind !== skip)
            .map((p) => p.text)
            .join(""),
        ];
      })
      .join("\n");
  return { before: side("add"), after: side("del") };
}

describe("diffText", () => {
  it("shows the words that changed inside a long line", () => {
    const { rows, added, removed } = diffText(
      "Refunds take five days.\n",
      "Refunds take two business days.\n",
    );
    expect(rows).toEqual([
      {
        kind: "change",
        parts: [
          { kind: "same", text: "Refunds take " },
          { kind: "del", text: "five" },
          { kind: "add", text: "two business" },
          { kind: "same", text: " days." },
        ],
      },
    ]);
    expect([added, removed]).toEqual([1, 1]);
  });

  it("shows two lines when they have little in common", () => {
    const { rows } = diffText("Refunds take five days.\n", "Email billing first.\n");
    expect(rows.map((r) => r.kind)).toEqual(["del", "add"]);
  });

  it("counts a new section as added lines, and leaves out the rest of the page", () => {
    const page = "# Title\n\nOne.\n\nTwo.\n\nThree.\n";
    const { rows, added, removed } = diffText(page, `${page}\n## Rolling back\n\nRun it again.\n`);
    expect([added, removed]).toEqual([4, 0]);
    expect(rows[0]).toEqual({ kind: "gap", count: 6 });
    expect(rows[1]).toEqual({ kind: "same", text: "Three." });
  });

  it("has nothing to show when nothing changed, and everything for a new or deleted file", () => {
    expect(diffText("a\nb\n", "a\nb\n").rows).toEqual([{ kind: "gap", count: 2 }]);
    expect(diffText("", "a\nb\n")).toMatchObject({ added: 2, removed: 0 });
    expect(diffText("a\nb\n", "")).toMatchObject({ added: 0, removed: 2 });
  });

  it("keeps every word of both versions", () => {
    const words = ["merge", "the", "branch", ",", "then", "deploy", "a", "site"];
    let seed = 7;
    const next = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    const text = () =>
      Array.from({ length: 2 + next(4) }, () =>
        Array.from({ length: 1 + next(7) }, () => words[next(words.length)]).join(" "),
      ).join("\n");
    for (let i = 0; i < 300; i++) {
      const [before, after] = [text(), text()];
      const { rows } = diffText(before, after);
      if (rows.some((r) => r.kind === "gap")) continue;
      expect(sides(rows)).toEqual({ before, after });
    }
  });
});
