import { describe, expect, it } from "vite-plus/test";

import { highlight, LANGUAGES, languageLabel } from "./highlight";

describe("highlighting code", () => {
  it("loses nothing, whatever the language", () => {
    const code = "const a = `x${1}`; // <b>\n\n{{ include('a') }}\n";
    for (const { id } of LANGUAGES)
      expect(
        highlight(code, id)
          .map((p) => p.text)
          .join(""),
      ).toBe(code);
  });

  it("colors every language the picker offers", () => {
    const samples: Record<string, string> = {
      diff: "- a\n+ b\n",
      markdown: "# Title\n",
      docker: "FROM node\n",
      json: '{ "a": 1 }',
      yaml: "a: 1\n",
      toml: "a = 1\n",
      css: "a { color: red }",
      scss: "$a: 1;",
      html: "<b>x</b>",
      xml: "<b>x</b>",
      twig: "{% if a %}",
      graphql: "query { a }",
      sql: "SELECT 1",
      bash: 'echo "a"',
      php: "<?php echo 'a';",
    };
    for (const { id } of LANGUAGES.filter((l) => l.id)) {
      const pieces = highlight(samples[id] ?? 'return "a" + 1;', id);
      expect(
        pieces.some((p) => p.className.includes("token")),
        id,
      ).toBe(true);
    }
  });

  it("leaves code alone when it doesn't know the language", () => {
    expect(highlight("a b", "nope")).toEqual([{ text: "a b", className: "" }]);
    expect(languageLabel("nope")).toBe("nope");
    expect(languageLabel("ts")).toBe("TypeScript");
    expect(languageLabel("")).toBe("Plain text");
  });
});
