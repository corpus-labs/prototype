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
function passagesOf(body: string): Passage[] {
  const known = read.get(body);
  if (known) return known;
  const id = headingIds();
  const out: Passage[] = [];
  let heading: Passage["heading"] = null;
  for (const node of parseMarkdown(body).children ?? []) {
    const text = plainText(node)
      .replace(/\s*\n\s*/g, " ")
      .trim();
    if (!text) continue;
    if (node.type === "heading") heading = { id: id(text), text };
    else if (node.type !== "table" && node.type !== "code") out.push({ heading, text });
  }
  if (read.size > 200) read.clear();
  read.set(body, out);
  return out;
}

/** Every question reads every page, so each body is only taken apart once. */
const read = new Map<string, Passage[]>();

export type BotReply =
  | {
      kind: "answer";
      text: string;
      page: DocPage;
      section: Passage["heading"];
      coverage: number;
    }
  /** No page covers it. `nearest` has some of its words, so an answer may belong there. */
  | { kind: "gap"; coverage: number; nearest: DocPage | null };

export function answerFrom(question: string, pages: DocPage[]): BotReply {
  const asked = [...new Set(words(question))];
  if (!asked.length) return { kind: "gap", coverage: 0, nearest: null };
  let best: { page: DocPage; passage: Passage; coverage: number } | null = null;
  for (const page of pages) {
    for (const passage of passagesOf(page.body)) {
      const { heading, text } = passage;
      const found = new Set(words(`${page.title} ${heading?.text ?? ""} ${text}`));
      const coverage = asked.filter((w) => found.has(w)).length / asked.length;
      if (!best || coverage > best.coverage) best = { page, passage, coverage };
    }
  }
  if (!best || best.coverage < 0.5)
    return {
      kind: "gap",
      coverage: best?.coverage ?? 0,
      nearest: best?.coverage ? best.page : null,
    };
  return {
    kind: "answer",
    text: best.passage.text,
    page: best.page,
    section: best.passage.heading,
    coverage: best.coverage,
  };
}
