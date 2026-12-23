import { parseMarkdown, plainText, type MdNode } from "./parse";
import { slug } from "./slug";

/** A heading on a page: its words, its level, and the id a link to it uses. */
export type Heading = { id: string; text: string; depth: number };

/**
 * Gives every heading an id. Two headings with the same words get `rules` and `rules-2`,
 * so a link always reaches the one it was copied from.
 */
export function headingIds() {
  const seen = new Map<string, number>();
  return (text: string) => {
    const base = slug(text) || "section";
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
}

/** The page's headings, in order. */
export function outline(body: string): Heading[] {
  const id = headingIds();
  return (parseMarkdown(body).children ?? []).flatMap((node) => {
    if (node.type !== "heading") return [];
    const text = plainText(node).trim();
    return [{ id: id(text), text, depth: node.depth ?? 1 }];
  });
}

/** One heading and the words under it, up to the next heading. */
export type PageSection = { heading: Heading | null; text: string };

/** A page split at its headings, as plain text. Search and link previews read this. */
export function pageSections(body: string): PageSection[] {
  const id = headingIds();
  const out: PageSection[] = [{ heading: null, text: "" }];
  for (const node of parseMarkdown(body).children ?? []) {
    if (node.type === "heading") {
      const text = plainText(node).trim();
      out.push({ heading: { id: id(text), text, depth: node.depth ?? 1 }, text: "" });
      continue;
    }
    const last = out[out.length - 1];
    const words = plainText(node).trim();
    if (words) last.text = last.text ? `${last.text}\n${words}` : words;
  }
  return out.filter((s) => s.heading || s.text);
}

/** How many words a reader sees. Code counts, since people read it too. */
export function countWords(body: string): number {
  return (
    plainText(parseMarkdown(body)).match(/[\p{L}\p{N}]+(?:[’'.-][\p{L}\p{N}]+)*/gu)?.length ?? 0
  );
}

export type { MdNode };
