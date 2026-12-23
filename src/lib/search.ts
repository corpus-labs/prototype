// Search over every page's own words, in the browser. It's a stand-in: Phase 2 replaces it
// with minisearch in core/, shared with the server, so people and agents get the same results.
import { pageSections } from "@core/markdown/outline";
import { askedFor, fold } from "@/lib/words";

/** A page, as search needs it. */
export type Searchable = {
  route: string;
  title: string;
  /** Where it is, like "Web team handbook, Team". */
  place: string;
  description?: string;
  body: string;
  /** Other names for it, like a component's machine name. */
  also?: string;
};

export type Hit<T extends Searchable = Searchable> = {
  page: T;
  /** The section the words are in, for a match inside the page. */
  section: { id: string; text: string } | null;
  /** The words around the match, when it isn't in the title. */
  snippet: string | null;
  score: number;
};

type Part = { heading: { id: string; text: string } | null; text: string };
const parts = new WeakMap<Searchable, Part[]>();
const byBody = new Map<string, Part[]>();

/** A page's sections. Pages are rebuilt as people type, but most bodies stay the same. */
function partsOf(page: Searchable): Part[] {
  const known = parts.get(page) ?? byBody.get(page.body);
  if (known) return known;
  const made = pageSections(page.body).map((s) => ({ heading: s.heading, text: s.text }));
  parts.set(page, made);
  if (byBody.size > 400) byBody.clear();
  byBody.set(page.body, made);
  return made;
}

/**
 * How well one word matches some text: a whole word, the start of one, or not at all. Only a
 * word of three letters or more can match inside another.
 */
function strength(word: string, text: string): number {
  let best = 0;
  for (const w of text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []) {
    if (w === word || fold(w) === fold(word)) return 1;
    if (w.startsWith(word)) best = Math.max(best, 0.75);
    else if (word.length > 2 && w.includes(word)) best = Math.max(best, 0.3);
  }
  return best;
}

const AROUND = 44;

/** The line around the first match, cut at spaces. */
export function snippetOf(text: string, asked: string[]): string | null {
  const flat = text.replace(/\s+/g, " ").trim();
  if (!flat) return null;
  const low = flat.toLowerCase();
  const found = asked.map((w) => low.search(new RegExp(`(?<![\\p{L}\\p{N}])${w}`, "u")));
  const at = Math.min(...found.filter((i) => i >= 0));
  if (!Number.isFinite(at)) return null;
  let from = Math.max(0, at - AROUND);
  if (from > 0) from = flat.indexOf(" ", from) + 1;
  let to = Math.min(flat.length, from + AROUND * 3);
  if (to < flat.length) to = Math.max(at + 1, flat.lastIndexOf(" ", to));
  return `${from > 0 ? "…" : ""}${flat.slice(from, to)}${to < flat.length ? "…" : ""}`;
}

/** The pages that say what was asked for, best first. Every word has to be somewhere on the page. */
export function search<T extends Searchable>(query: string, pages: T[], limit = 12): Hit<T>[] {
  const asked = askedFor(query);
  if (!asked.length) return [];
  const hits: Hit<T>[] = [];
  for (const page of pages) {
    const title = asked.map((w) => strength(w, page.title));
    const about = asked.map((w) =>
      Math.max(strength(w, page.description ?? ""), strength(w, page.also ?? "")),
    );
    const place = asked.map((w) => strength(w, page.place));
    let best: { part: Part; score: number; each: number[] } | null = null;
    const anywhere = asked.map(() => 0);
    for (const part of partsOf(page)) {
      const each = asked.map((w) => {
        const inHeading = part.heading ? strength(w, part.heading.text) : 0;
        const inText = strength(w, part.text);
        return Math.max(inHeading * 1.6, inText);
      });
      each.forEach((n, i) => (anywhere[i] = Math.max(anywhere[i], n)));
      const score = each.reduce((a, b) => a + b, 0);
      if (score > 0 && (!best || score > best.score)) best = { part, score, each };
    }
    if (!asked.every((_, i) => title[i] || about[i] || place[i] || anywhere[i])) continue;
    const sum = (list: number[]) => list.reduce((a, b) => a + b, 0) / asked.length;
    const starts = page.title.toLowerCase().startsWith(query.trim().toLowerCase()) ? 2 : 0;
    const score =
      sum(title) * 5 + starts + sum(about) * 2 + sum(place) + (best?.score ?? 0) / asked.length;
    // A page found by its name opens at the top. One found by its words opens where they are.
    const byName = sum(title) >= 0.75;
    const inside = !byName && best ? best : null;
    hits.push({
      page,
      section: inside?.part.heading ?? null,
      snippet: inside
        ? (snippetOf(inside.part.text, asked) ?? inside.part.text.split("\n")[0].slice(0, 130))
        : (page.description ?? null),
      score,
    });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** A line cut into plain and matched pieces, for showing what matched. */
export function marked(text: string, query: string): { text: string; hit: boolean }[] {
  const asked = askedFor(query);
  if (!asked.length || !text) return [{ text, hit: false }];
  const any = asked
    .sort((a, b) => b.length - a.length)
    .map((w) => (w.length > 2 ? fold(w) : w))
    .join("|");
  const out: { text: string; hit: boolean }[] = [];
  let last = 0;
  for (const m of text.matchAll(
    new RegExp(`(?<![\\p{L}\\p{N}])(?:${any})[\\p{L}\\p{N}]*`, "giu"),
  )) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), hit: false });
    out.push({ text: m[0], hit: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), hit: false });
  return out;
}
