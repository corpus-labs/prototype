import { describe, expect, it } from "vite-plus/test";

import { componentFiles, guidelineFiles } from "@/data/workspace";
import {
  captionText,
  codeText,
  previewLines,
  putTogether,
  takeApart,
  titleText,
} from "./mdx-source";

const files = [...Object.values(componentFiles), ...guidelineFiles.map((g) => g.body)];
const examples = files.flatMap((file) => file.match(/^<(Do|Dont)\b[\s\S]*?<\/\1>$/gm) ?? []);

describe("an example's source", () => {
  it("comes back exactly as it was written", () => {
    expect(examples.length).toBeGreaterThan(20);
    for (const source of examples) expect(putTogether(takeApart(source)!)).toBe(source);
  });

  it("changes only the part that changed", () => {
    const source = examples.find((e) => e.includes("One primary action"))!;
    const before = source.split("\n");
    const after = putTogether({ ...takeApart(source)!, title: "One clear action" }).split("\n");
    expect(after.filter((line, i) => line !== before[i])).toEqual([
      '<Do title="One clear action">',
    ]);
  });

  it("isn’t read from anything else", () => {
    expect(takeApart("<Callout>Hi</Callout>")).toBeNull();
    expect(takeApart("Plain words")).toBeNull();
  });

  it("keeps a sign inside a title", () => {
    const source = '<Do title="More > less">\nSay it once.\n</Do>';
    expect(takeApart(source)!.title).toBe("More > less");
    expect(putTogether(takeApart(source)!)).toBe(source);
  });
});

describe("what somebody types into an example", () => {
  it("gets curly quotes in a title, which sits in straight ones", () => {
    expect(titleText('Say "Save", not ("OK") ')).toBe("Say “Save”, not (“OK”)");
  });

  it("can’t end the block early", () => {
    expect(captionText("One\n\ntwo </Do> three")).toBe("One two three");
    expect(captionText("```js")).toBe("``js");
  });

  it("takes the language from a pasted fence, or from the code", () => {
    expect(codeText("```php\necho 1;\n\n```", "")).toEqual({ code: "echo 1;", lang: "php" });
    expect(codeText("{{ include('a:b') }}", "")).toEqual({
      code: "{{ include('a:b') }}",
      lang: "twig",
    });
    expect(codeText("<a>One</a>", "")).toEqual({ code: "<a>One</a>", lang: "html" });
    expect(codeText("<a>One</a>", "twig").lang).toBe("twig");
  });

  it("only keeps previews that are finished", () => {
    expect(previewLines('<Preview component="tabs" />\n<Preview comp\n\n')).toEqual({
      good: ['<Preview component="tabs" />'],
      unfinished: [2],
    });
  });
});
