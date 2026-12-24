// Keys, typing, and pasting that ProseMirror's own keymaps don't cover, or do differently.
// These run on the view's own props, which it asks before any plugin.
import { lift } from "@milkdown/prose/commands";
import { liftListItem } from "@milkdown/prose/schema-list";
import { NodeSelection, Selection } from "@milkdown/prose/state";
import type { EditorView } from "@milkdown/prose/view";

import { CALLOUT_TONES, type CalloutTone } from "@core/markdown/callouts";
import type { Heading } from "@core/markdown/outline";
import { isMod } from "@/lib/keys";
import { parseHash } from "@/lib/router";

import {
  addAfter,
  allBlocks,
  blockAround,
  deleteBlock,
  depthOf,
  duplicateBlock,
  lineAfter,
  moveBlock,
  turnInto,
  type BlockKind,
  type BlockSpot,
} from "./blocks";
import { enterCard } from "./mdx-node";
import type { LinkTarget } from "./menus";
import { addRow, cellAround, cellInfo, enterCell } from "./table-ops";
import { linkAddress, linkTo, pageLink } from "./typed-links";

/** By the key's place, since Option changes what a key types on a Mac. */
const KIND_KEYS: Record<string, BlockKind> = {
  Digit0: "text",
  Digit1: "h2",
  Digit2: "h3",
  Digit3: "h4",
  Digit7: "ol",
  Digit8: "ul",
  Digit9: "todo",
  KeyC: "code",
};

/** Editors where Escape selected a whole block, so ↑ and ↓ go from block to block. */
const byBlock = new WeakSet<EditorView>();

export function selectBlock(view: EditorView, { pos }: Pick<BlockSpot, "pos">) {
  const { tr, doc } = view.state;
  view.dispatch(tr.setSelection(NodeSelection.create(doc, pos)).scrollIntoView());
  byBlock.add(view);
}

/** The cursor at the end of a block's own line. */
function enterBlock(view: EditorView, { pos, node }: BlockSpot) {
  const item = node.type.name === "list_item";
  const end = item ? pos + 1 + node.firstChild!.nodeSize : pos + node.nodeSize;
  const { tr, doc } = view.state;
  view.dispatch(tr.setSelection(Selection.near(doc.resolve(end - 1), -1)).scrollIntoView());
}

/** Somewhere to carry on typing after the last block. */
export function lineAtEnd(view: EditorView) {
  const { doc, schema, tr } = view.state;
  const last = doc.lastChild;
  if (last?.type.name !== "paragraph" || last.content.size)
    tr.insert(doc.content.size, schema.nodes.paragraph.create());
  view.dispatch(tr.setSelection(Selection.atEnd(tr.doc)).scrollIntoView());
}

/**
 * Moves the cursor on from the edge of a block: to the nearest line of text, into a card's
 * field, or onto a block that can only be selected. False when there's nothing above.
 */
export function stepFrom(view: EditorView, pos: number, by: -1 | 1): boolean {
  const { doc, tr } = view.state;
  const $pos = doc.resolve(pos);
  const start = by > 0 ? pos : pos - ($pos.nodeBefore?.nodeSize ?? 0);
  if (start < doc.content.size && enterCard(view, start, by > 0 ? "first" : "last")) return true;
  const next = Selection.findFrom($pos, by);
  if (next) view.dispatch(tr.setSelection(next).scrollIntoView());
  else if (by > 0) lineAtEnd(view);
  else return false;
  view.focus();
  return true;
}

export function handleKeys(
  view: EditorView,
  event: KeyboardEvent,
  actions: {
    /** ↑ on the first line: the page's description is above it. */
    leaveTop?: () => void;
    link: () => void;
  },
): boolean {
  // A line can end with an address, and there's no space after it to turn it into a link.
  if (event.key === "Enter" && !event.isComposing) linkAddress(view);
  const { state } = view;
  const { selection, schema } = state;
  const { $from } = selection;
  const { parent } = $from;
  const mod = isMod(event);
  const plain = !mod && !event.altKey && !event.shiftKey && !event.ctrlKey && !event.metaKey;
  const { key } = event;
  if (!(selection instanceof NodeSelection)) byBlock.delete(view);

  // Code has no links in it, so there ⌘K searches, like it does everywhere else.
  if (mod && !event.altKey && key.toLowerCase() === "k" && !parent.type.spec.code) {
    actions.link();
    return true;
  }
  if (mod && event.altKey && KIND_KEYS[event.code]) {
    turnInto(view, KIND_KEYS[event.code]);
    return true;
  }
  const spot = blockAround(state);
  if (mod && !event.altKey && !event.shiftKey && key.toLowerCase() === "d") {
    if (spot) duplicateBlock(view, spot);
    return true;
  }
  if (event.altKey && event.shiftKey && !mod && (key === "ArrowUp" || key === "ArrowDown")) {
    if (spot) moveBlock(view, spot, key === "ArrowUp" ? -1 : 1);
    return true;
  }
  if (mod && key === "Enter") {
    const depth = depthOf($from, "list_item");
    const item = depth ? $from.node(depth) : null;
    if (!item || item.attrs.checked == null) return false;
    const checked = !item.attrs.checked;
    view.dispatch(
      state.tr.setNodeMarkup($from.before(depth), undefined, { ...item.attrs, checked }),
    );
    return true;
  }

  // An image is selected. Enter carries on after it, and typing doesn't replace it.
  if (selection instanceof NodeSelection && selection.node.type.name === "image" && spot) {
    if (key === "Enter") addAfter(view, spot);
    return key === "Enter" || (key.length === 1 && !mod && !event.ctrlKey);
  }

  // A whole block is selected, so keys move between blocks instead of letters.
  if (selection instanceof NodeSelection && selection.node.isBlock && spot) {
    if (key === "Enter" || key === "Escape") {
      if (enterCard(view, spot.pos, "first")) return true;
      if (selection.node.isAtom) addAfter(view, spot);
      else enterBlock(view, spot);
      return true;
    }
    // The cursor stopped on something that isn't text, like a line across, on its way by.
    if (plain && !byBlock.has(view) && (key === "ArrowUp" || key === "ArrowDown")) {
      const down = key === "ArrowDown";
      if (!stepFrom(view, down ? selection.to : selection.from, down ? 1 : -1))
        actions.leaveTop?.();
      return true;
    }
    if (plain && (key === "ArrowUp" || key === "ArrowDown")) {
      const blocks = allBlocks(state.doc);
      const next =
        blocks[blocks.findIndex((b) => b.pos === spot.pos) + (key === "ArrowUp" ? -1 : 1)];
      if (next) selectBlock(view, next);
      return true;
    }
    if (key === "Backspace" || key === "Delete") {
      deleteBlock(view, spot);
      return true;
    }
    // Typing over a block would replace all of it, which nobody means to do.
    return key.length === 1 && !mod && !event.ctrlKey;
  }

  if (key === "Escape" && spot) {
    selectBlock(view, spot);
    return true;
  }

  const cell = cellAround(view);
  const info = cell && cellInfo(view, cell);
  if (cell && info && !mod && !event.altKey) {
    if (key === "Tab") {
      const { cols, rows } = info;
      const next = cell.row * cols + cell.col + (event.shiftKey ? -1 : 1);
      if (next < 0) return true;
      if (next < rows * cols)
        enterCell(view, { ...cell, row: Math.floor(next / cols), col: next % cols });
      else addRow(view, { ...cell, col: 0 }, rows);
      return true;
    }
    if (key === "Enter" && !event.shiftKey) {
      if (cell.row < info.rows - 1) enterCell(view, { ...cell, row: cell.row + 1 });
      else {
        const end = cell.table + state.doc.nodeAt(cell.table)!.nodeSize;
        view.dispatch(lineAfter(state.tr, end));
      }
      return true;
    }
  }

  // Enter on a second blank line is done with the code.
  if (key === "Enter" && plain && selection.empty && parent.type.name === "code_block") {
    const at = $from.parentOffset;
    if (at === parent.content.size && parent.textContent.endsWith("\n\n")) {
      const tr = state.tr.delete($from.pos - 2, $from.pos);
      view.dispatch(lineAfter(tr, tr.mapping.map($from.after())));
      return true;
    }
  }

  // Tab indents code. Escape, then Tab, still moves on to the next control.
  if (key === "Tab" && parent.type.name === "code_block" && !mod && !event.altKey) {
    const text = parent.textContent;
    const start = $from.start();
    const first = text.lastIndexOf("\n", selection.from - start - 1) + 1;
    if (selection.empty && !event.shiftKey) {
      view.dispatch(state.tr.insertText("  "));
      return true;
    }
    const lines: number[] = [];
    for (let at = first; at <= selection.to - start && at <= text.length;) {
      lines.push(at);
      const next = text.indexOf("\n", at);
      if (next < 0) break;
      at = next + 1;
    }
    const tr = state.tr;
    // From the last line up, so the earlier positions stay true.
    for (const at of lines.reverse()) {
      if (!event.shiftKey) tr.insertText("  ", start + at);
      else {
        const spaces = text.slice(at).match(/^ {1,2}/)?.[0].length ?? 0;
        if (spaces) tr.delete(start + at, start + at + spaces);
      }
    }
    if (tr.docChanged) view.dispatch(tr);
    return true;
  }

  if (key === "Backspace" && plain && selection.empty && $from.parentOffset === 0) {
    // A heading goes back to text, not to a bigger heading.
    if (parent.type.name === "heading") return turnInto(view, "text");
    if (parent.type.name === "code_block" && !parent.content.size) return turnInto(view, "text");
    const item = depthOf($from, "list_item");
    if (item && $from.depth === item + 1 && $from.index(item) === 0)
      return liftListItem(schema.nodes.list_item)(state, view.dispatch);
    const wrap = depthOf($from, "blockquote", "callout");
    if (wrap && $from.depth === wrap + 1 && $from.index(wrap) === 0)
      return lift(state, view.dispatch);
  }

  // ``` and Enter starts a block of code, the way it does everywhere else.
  if (key === "Enter" && plain && selection.empty && parent.type.name === "paragraph") {
    const fence = parent.textContent.match(/^```([\w+#-]*)$/);
    if (fence && $from.parentOffset === parent.content.size) {
      view.dispatch(state.tr.delete($from.start(), $from.end()));
      turnInto(view, "code");
      const at = view.state.selection.$from.before();
      view.dispatch(view.state.tr.setNodeMarkup(at, undefined, { language: fence[1] }));
      return true;
    }
  }

  // The next block is a card, so the cursor goes into its nearest field.
  if (plain && selection.empty && $from.depth && (key === "ArrowUp" || key === "ArrowDown")) {
    const by = key === "ArrowDown" ? 1 : -1;
    const edge = by > 0 ? $from.after(1) : $from.before(1);
    const card = by > 0 ? state.doc.resolve(edge).nodeAfter : state.doc.resolve(edge).nodeBefore;
    const line = Selection.findFrom(
      state.doc.resolve(by > 0 ? $from.after() : $from.before()),
      by,
      true,
    );
    const last = !line || (by > 0 ? line.from > edge : line.to < edge);
    if (card?.type.name === "mdx_block" && last && view.endOfTextblock(by > 0 ? "down" : "up"))
      return stepFrom(view, edge, by);
  }

  if (plain && selection.empty && key === "ArrowUp" && actions.leaveTop) {
    const before = Selection.findFrom(state.doc.resolve($from.before()), -1, true);
    if (!before && view.endOfTextblock("up")) {
      actions.leaveTop();
      return true;
    }
  }
  if (plain && selection.empty && key === "ArrowDown") {
    const held =
      parent.type.name === "code_block" || depthOf($from, "callout", "blockquote", "table");
    const after = Selection.findFrom(state.doc.resolve($from.after()), 1, true);
    if (held && !after && view.endOfTextblock("down")) {
      lineAtEnd(view);
      return true;
    }
  }
  return false;
}

/** `[] ` starts a to-do and `[!note] ` a callout, wherever a line of text is. */
export function handleTyping(
  view: EditorView,
  from: number,
  to: number,
  text: string,
  mdx: boolean,
) {
  if (text !== " " || from !== to) return false;
  const $from = view.state.doc.resolve(from);
  if ($from.parent.type.name !== "paragraph" || depthOf($from, "table")) return false;
  const typed = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
  const clear = () => view.dispatch(view.state.tr.delete($from.start(), from));
  const todo = typed.match(/^\[([ xX]?)\]$/);
  if (todo) {
    clear();
    turnInto(view, "todo");
    if (/x/i.test(todo[1])) {
      const { $from: now } = view.state.selection;
      const depth = depthOf(now, "list_item");
      const attrs = { ...now.node(depth).attrs, checked: true };
      view.dispatch(view.state.tr.setNodeMarkup(now.before(depth), undefined, attrs));
    }
    return true;
  }
  const tone = typed.match(/^\[!([a-z]+)\]$/i)?.[1].toLowerCase() as CalloutTone | undefined;
  if (!mdx && tone && CALLOUT_TONES.includes(tone)) {
    clear();
    turnInto(view, "callout");
    const { $from: now } = view.state.selection;
    const depth = depthOf(now, "callout");
    if (depth) view.dispatch(view.state.tr.setNodeMarkup(now.before(depth), undefined, { tone }));
    return true;
  }
  return false;
}

/** Puts a page's name at the cursor, linked to it. */
export function insertPageLink(
  view: EditorView,
  pagePath: string,
  page: LinkTarget,
  section?: Heading,
) {
  const { schema, tr } = view.state;
  tr.replaceSelectionWith(pageLink(schema, pagePath, page, section), false);
  view.dispatch(tr.removeStoredMark(schema.marks.link).scrollIntoView());
}

/**
 * An address pasted over words links them. An address of a page in this library becomes a link
 * to that page by name. Everything else is Milkdown's to paste.
 */
export function handleAddress(
  view: EditorView,
  text: string,
  pagePath: string,
  pages: LinkTarget[],
): boolean {
  const address = text.trim();
  if (!/^(https?:\/\/|mailto:)\S+$/i.test(address)) return false;
  const { from, to, empty, $from, $to } = view.state.selection;
  if ($from.parent.type.name === "code_block") return false;
  const url = new URL(address);
  const { route, section } = parseHash(url.hash);
  const page =
    url.origin === window.location.origin ? pages.find((p) => p.route === route) : undefined;
  if (!empty && $from.sameParent($to)) {
    const href = page ? linkTo(pagePath, page, section) : address;
    const { link } = view.state.schema.marks;
    view.dispatch(
      view.state.tr.removeMark(from, to, link).addMark(from, to, link.create({ href })),
    );
    return true;
  }
  if (!page || !empty) return false;
  const heading = page.sections?.().find((h) => h.id === section);
  insertPageLink(view, pagePath, page, heading);
  return true;
}
