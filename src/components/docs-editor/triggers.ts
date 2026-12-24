// The two commands people type into the text, `/` for a block and `[[` for a page: what counts
// as one, and what goes with it when somebody changes their mind.
import { closeHistory } from "@milkdown/prose/history";
import { TextSelection, type EditorState, type Transaction } from "@milkdown/prose/state";

export type Trigger = {
  kind: "slash" | "page";
  /** What's been typed after it, to search with. */
  query: string;
  from: number;
  to: number;
};

/**
 * A slash command: `/` at the start of a line or after a space, then a few words. A space
 * right after the slash makes it a slash, as in "yes / no".
 */
const SLASH = /(?:^|\s)(\/(?:[\p{L}\p{N}'-][\p{L}\p{N}' -]{0,23})?)$/u;
/** A page link in progress: `[[` and whatever has been typed since. After a # it's a section. */
const PAGE = /(\[\[[^[\]\n]{0,60})$/;

/** The `/command` or `[[page` text right before the cursor. */
export function triggerAt({ selection }: EditorState): Trigger | null {
  if (!selection.empty || !(selection instanceof TextSelection)) return null;
  const { $from } = selection;
  // Menus open in lines of text only, not in headings or code.
  if ($from.parent.type.name !== "paragraph") return null;
  const start = Math.max(0, $from.parentOffset - 80);
  const text = $from.parent.textBetween(start, $from.parentOffset, undefined, "\ufffc");
  for (const [kind, pattern] of [["page", PAGE] as const, ["slash", SLASH] as const]) {
    const match = text.match(pattern);
    if (!match) continue;
    const query = match[1].slice(kind === "slash" ? 1 : 2);
    return { kind, query, from: $from.pos - match[1].length, to: $from.pos };
  }
  return null;
}

/** Takes a command out without a trace, so undo goes from what it did to what was there before. */
export const withoutCommand = ({ tr }: EditorState, { from, to }: Trigger) =>
  tr.delete(from, to).setMeta("addToHistory", false);

/**
 * Takes back a command nobody finished. Escape says never mind, so all of it goes. Moving on
 * says less, so only a mark with nothing after it does. Null for words that are more likely
 * the page's own, like the path in "Go to /help": those stay.
 */
export function takeBack(
  state: EditorState,
  trigger: Trigger,
  by: "escape" | "moving on",
  /** Whether the menu had anything to offer. */
  found = true,
): Transaction | null {
  const { kind, query, from, to } = trigger;
  const alone = state.doc.resolve(from).parent.content.size === to - from;
  if (!query)
    return alone || kind === "page" || by === "escape" ? withoutCommand(state, trigger) : null;
  // Undo brings back words somebody typed.
  return by === "escape" && (alone || found) ? closeHistory(state.tr.delete(from, to)) : null;
}
