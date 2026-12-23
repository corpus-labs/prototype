// Exploration: the support bot, simulated in the browser. It answers only from a
// help center's pages and says so when they don't cover a question, using the same
// match-coverage idea as gaps (fewer than half the question's words found).
// A real version calls the owner's AI provider with the matched section as context.
import { headingIds } from "@core/markdown/outline";
import { parseMarkdown, plainText } from "@core/markdown/parse";
import type { DocPage } from "@/data/workspace";
import { words } from "@/lib/words";

/** One thing the bot could say, and the heading it sits under on the page. */
type Passage = { heading: { id: string; text: string } | null; text: string };

/**
 * What a page says, a paragraph, a list, or a callout at a time. Tables and code don't read
 * as an answer in a chat, so the page keeps those.
 */
function passagesOf(page: DocPage): Passage[] {
  const id = headingIds();
  const out: Passage[] = [];
  let heading: Passage["heading"] = null;
  for (const node of parseMarkdown(page.body).children ?? []) {
    const text = plainText(node)
      .replace(/\s*\n\s*/g, " ")
      .trim();
    if (!text) continue;
    if (node.type === "heading") heading = { id: id(text), text };
    else if (node.type !== "table" && node.type !== "code") out.push({ heading, text });
  }
  return out;
}

export type BotReply =
  | {
      kind: "answer";
      text: string;
      page: DocPage;
      section: Passage["heading"];
      coverage: number;
    }
  | { kind: "gap"; coverage: number };

export function answerFrom(question: string, pages: DocPage[]): BotReply {
  const asked = [...new Set(words(question))];
  if (!asked.length) return { kind: "gap", coverage: 0 };
  let best: { page: DocPage; passage: Passage; coverage: number } | null = null;
  for (const page of pages) {
    for (const passage of passagesOf(page)) {
      const { heading, text } = passage;
      const found = new Set(words(`${page.title} ${heading?.text ?? ""} ${text}`));
      const coverage = asked.filter((w) => found.has(w)).length / asked.length;
      if (!best || coverage > best.coverage) best = { page, passage, coverage };
    }
  }
  if (!best || best.coverage < 0.5) return { kind: "gap", coverage: best?.coverage ?? 0 };
  return {
    kind: "answer",
    text: best.passage.text,
    page: best.page,
    section: best.passage.heading,
    coverage: best.coverage,
  };
}
