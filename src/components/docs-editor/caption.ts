// A caption is a plain text field that holds Markdown. These give it the page's keys for bold,
// italic, code, and links, and find the place in the Markdown that somebody clicked on.
import { parseMarkdown, type MdNode } from "@core/markdown/parse";

/** What's in a field, and what's selected in it. */
export type Cut = { value: string; from: number; to: number };

/** By the key pressed with ⌘. */
export const MARKS: Record<string, string> = { b: "**", i: "*", e: "`" };

export const isAddress = (text: string) => /^(?:https?:\/\/|mailto:)\S+$/.test(text);

/** Puts a mark around the selected words, or takes it off when they have it. */
export function toggleMark({ value, from, to }: Cut, mark: string): Cut {
  const char = mark[0];
  // A space inside the marks would keep them from working, and marks in the selection count too.
  while (to - from > 1 && /\s/.test(value[from])) from++;
  while (to - from > 1 && /\s/.test(value[to - 1])) to--;
  while (to - from > 2 && value[from] === char && value[to - 1] === char) {
    from++;
    to--;
  }
  let around = 0;
  while (value[from - 1 - around] === char && value[to + around] === char) around++;
  // One star is italic, two are bold, and three are both.
  const has = mark === "*" ? around % 2 === 1 : around >= mark.length;
  const n = mark.length;
  const words = value.slice(from, to);
  return has
    ? { value: value.slice(0, from - n) + words + value.slice(to + n), from: from - n, to: to - n }
    : {
        value: value.slice(0, from) + mark + words + mark + value.slice(to),
        from: from + n,
        to: to + n,
      };
}

/** Links the selected words. Without an address yet, the cursor waits where it goes. */
export function linkWords({ value, from, to }: Cut, address = ""): Cut {
  const link = `[${value.slice(from, to)}](${address})`;
  const at = from + link.length - (address ? 0 : 1);
  return { value: value.slice(0, from) + link + value.slice(to), from: at, to: at };
}

/** A place in the words as they're shown, as a place in their Markdown. */
export function sourceOffset(text: string, shown: number): number {
  let left = shown;
  let at = 0;
  const reach = (node: MdNode): boolean => {
    if (node.value === undefined) return !!node.children?.some(reach);
    const start = node.position?.start.offset ?? at;
    const end = node.position?.end.offset ?? start + node.value.length;
    const raw = text.slice(start, end);
    const here = Math.min(left, node.value.length);
    let i = raw.indexOf(node.value);
    if (i >= 0) i += here;
    // A backslash before a letter isn't shown.
    else for (let n = (i = 0); n < here; n++, i++) if (raw[i] === "\\") i++;
    at = start + i;
    left -= here;
    return !left;
  };
  reach(parseMarkdown(text));
  return at;
}

/** How far into an element's words a point on the screen is. */
export function offsetAt(el: HTMLElement, x: number, y: number): number | null {
  const place = document.caretPositionFromPoint?.(x, y);
  const range = place ? null : document.caretRangeFromPoint?.(x, y);
  const node = place?.offsetNode ?? range?.startContainer;
  if (!node || !el.contains(node)) return null;
  const before = document.createRange();
  before.setStart(el, 0);
  before.setEnd(node, place?.offset ?? range!.startOffset);
  return before.toString().length;
}
