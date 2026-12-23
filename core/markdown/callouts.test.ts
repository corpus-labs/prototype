import { describe, expect, it } from "vite-plus/test";

import { normalizeMarkdown } from "./normalize";
import { parseMarkdown, plainText } from "./parse";

const first = (body: string) => parseMarkdown(body).children![0];

describe("callouts", () => {
  it("reads a quote that starts with a marker as a callout", () => {
    const node = first("> [!WARNING]\n> Back up **first**.\n");
    expect(node.type).toBe("callout");
    expect(node.tone).toBe("warning");
    expect(plainText(node)).toBe("Back up first.");
  });

  it("leaves other quotes, and markers in the middle of one, alone", () => {
    expect(first("> Just a quote.\n").type).toBe("blockquote");
    expect(first("> See [!NOTE] here.\n").type).toBe("blockquote");
    expect(first("> [!SHOUT]\n> Hey.\n").type).toBe("blockquote");
  });

  it.each([
    "> [!NOTE]\n> One line.\n",
    "> [!TIP]\n> One.\n>\n> Two.\n",
    "> [!CAUTION]\n> Mind these:\n>\n> - one\n> - two\n",
    "> [!IMPORTANT]\n>\n> - a list first\n",
    "> [!NOTE]\n",
    "- An item\n\n  > [!NOTE]\n  > Inside a list.\n",
  ])("writes %j back exactly", (body) => {
    expect(normalizeMarkdown(body)).toBe(body);
  });
});
