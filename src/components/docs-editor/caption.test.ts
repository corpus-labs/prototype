import { describe, expect, it } from "vite-plus/test";

import { isAddress, linkWords, sourceOffset, toggleMark, type Cut } from "./caption";

/** A field with its selection drawn as [ and ]. */
const cut = (drawn: string): Cut => {
  const from = drawn.indexOf("[");
  const to = drawn.indexOf("]") - 1;
  return { value: drawn.replace("[", "").replace("]", ""), from, to };
};
const draw = ({ value, from, to }: Cut) =>
  `${value.slice(0, from)}[${value.slice(from, to)}]${value.slice(to)}`;

describe("marks in a caption", () => {
  it.each([
    ["Keep [the label] in place.", "**", "Keep **[the label]** in place."],
    ["Keep **[the label]** in place.", "**", "Keep [the label] in place."],
    ["Keep [**the label**] in place.", "**", "Keep [the label] in place."],
    ["Pass [loading]", "`", "Pass `[loading]`"],
    ["Pass [`loading`]", "`", "Pass [loading]"],
    ["Say it [once]", "*", "Say it *[once]*"],
    // Bold isn't italic, and taking one off leaves the other.
    ["Say it **[once]**", "*", "Say it ***[once]***"],
    ["Say it ***[once]***", "**", "Say it *[once]*"],
    ["Say it ***[once]***", "*", "Say it **[once]**"],
    // The space a double click picks up stays outside.
    ["Keep [label ]here", "**", "Keep **[label]** here"],
    // Nothing selected: the marks wait for words, and the same key takes them away.
    ["Keep []", "**", "Keep **[]**"],
    ["Keep **[]**", "**", "Keep []"],
  ])("%s with %s", (before, mark, after) => {
    expect(draw(toggleMark(cut(before), mark))).toBe(after);
  });

  it("links the selected words", () => {
    const field = { value: "Read the guide first", from: 5, to: 14 };
    expect(linkWords(field)).toEqual({ value: "Read [the guide]() first", from: 17, to: 17 });
    expect(linkWords(field, "https://acme.test").value).toBe(
      "Read [the guide](https://acme.test) first",
    );
    expect(isAddress("https://acme.test/a?b=1")).toBe(true);
    expect(isAddress("see https://acme.test")).toBe(false);
  });
});

describe("a place in the words as they're shown", () => {
  /** The Markdown with a bar where a click just before `word` lands. */
  const at = (text: string, shown: string, word: string) => {
    const i = sourceOffset(text, shown.indexOf(word));
    return `${text.slice(0, i)}|${text.slice(i)}`;
  };

  it("counts the Markdown that isn't shown", () => {
    const text = "Pass `loading` while it is **in flight**, and read [the guide](a.mdx) first.";
    const shown = "Pass loading while it is in flight, and read the guide first.";
    expect(at(text, shown, "Pass")).toBe(`|${text}`);
    expect(at(text, shown, "ading")).toContain("`lo|ading`");
    expect(at(text, shown, "flight")).toContain("**in |flight**");
    expect(at(text, shown, "guide")).toContain("[the |guide](a.mdx)");
    expect(at(text, shown, "irst")).toContain("(a.mdx) f|irst.");
  });

  it("goes to the end of the last word", () => {
    expect(sourceOffset("Keep **the label**", "Keep the label".length)).toBe(16);
    expect(sourceOffset("Keep it", 99)).toBe(7);
  });

  it("skips the backslashes", () => {
    expect(at("Not \\*bold\\* at all", "Not *bold* at all", "at all")).toBe(
      "Not \\*bold\\* |at all",
    );
  });
});
