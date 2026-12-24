import { describe, expect, it } from "vite-plus/test";

import { gapAt } from "./page-drop";

/** The line with a link dropped at the bar. */
const drop = (line: string) => {
  const text = line.replace("|", "");
  const { at, before, after } = gapAt(text, line.indexOf("|"));
  return `${text.slice(0, at)}${before}LINK${after}${text.slice(at)}`;
};

describe("gapAt", () => {
  it("never splits a word, and goes to the nearer side of it", () => {
    expect(drop("Open the pre|view link.")).toBe("Open the LINK preview link.");
    expect(drop("Open the previ|ew link.")).toBe("Open the preview LINK link.");
  });

  it("puts one space on each side and none before a full stop", () => {
    expect(drop("Read| this.")).toBe("Read LINK this.");
    expect(drop("Read |this.")).toBe("Read LINK this.");
    expect(drop("Read this|.")).toBe("Read this LINK.");
    expect(drop("Read (|this).")).toBe("Read (LINK this).");
  });

  it("needs no spaces on an empty line", () => {
    expect(drop("|")).toBe("LINK");
  });
});
