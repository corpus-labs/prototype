// Exploration: the support bot, simulated in the browser. It answers only from a
// help center's pages and says so when they don't cover a question, using the same
// match-coverage idea as gaps (fewer than half the question's words found).
// A real version calls the owner's AI provider with the matched section as context.
import type { DocPage } from "@/data/workspace";
import { words } from "@/lib/words";

/** Markdown to the plain sentences a customer reads in a chat reply. */
function plain(md: string) {
  return md
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/[`*_]/g, "")
    .replace(/^[-*]\s+/gm, "")
    .replace(/\s*\n\s*/g, " ")
    .trim();
}

type Section = { heading: string | null; text: string };

/** A page's paragraphs, each with the heading it sits under. */
function sectionsOf(page: DocPage): Section[] {
  const out: Section[] = [];
  let heading: string | null = null;
  for (const block of page.body.split(/\n\s*\n/)) {
    const b = block.trim();
    if (!b) continue;
    const h = b.match(/^#{2,3}\s+(.*)$/);
    if (h) {
      heading = h[1];
      continue;
    }
    out.push({ heading, text: plain(b) });
  }
  return out;
}

export type BotReply =
  | { kind: "answer"; text: string; page: DocPage; section: string | null; coverage: number }
  | { kind: "gap"; coverage: number };

export function answerFrom(question: string, pages: DocPage[]): BotReply {
  const asked = [...new Set(words(question))];
  if (!asked.length) return { kind: "gap", coverage: 0 };
  let best: { page: DocPage; section: Section; coverage: number } | null = null;
  for (const page of pages) {
    for (const section of sectionsOf(page)) {
      const found = new Set(words(`${page.title} ${section.heading ?? ""} ${section.text}`));
      const coverage = asked.filter((w) => found.has(w)).length / asked.length;
      if (!best || coverage > best.coverage) best = { page, section, coverage };
    }
  }
  if (!best || best.coverage < 0.5) return { kind: "gap", coverage: best?.coverage ?? 0 };
  return {
    kind: "answer",
    text: best.section.text,
    page: best.page,
    section: best.section.heading,
    coverage: best.coverage,
  };
}
