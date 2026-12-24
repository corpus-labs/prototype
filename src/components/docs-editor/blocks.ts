// What a block is, and the things people do to one: turn it into another kind, move it,
// duplicate it, delete it, or add one after it. The slash menu, the selection bar, the
// gutter, dragging, and the keyboard all go through here, so they can't disagree.
import { lift, setBlockType, wrapIn } from "@milkdown/prose/commands";
import type { Node, ResolvedPos } from "@milkdown/prose/model";
import { liftListItem, wrapInList } from "@milkdown/prose/schema-list";
import {
  EditorState,
  NodeSelection,
  Selection,
  TextSelection,
  type Command,
  type Transaction,
} from "@milkdown/prose/state";
import { canJoin } from "@milkdown/prose/transform";
import type { EditorView } from "@milkdown/prose/view";

import { headingIds, type Heading } from "@core/markdown/outline";

/** A block and where it starts. An item of a list is a block of its own, as it is in Notion. */
export type BlockSpot = { pos: number; node: Node };

/** What a block can be. The numbers are the heading's level in Markdown. */
export type BlockKind =
  | "text"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "ul"
  | "ol"
  | "todo"
  | "quote"
  | "callout"
  | "code";

const LISTS = ["bullet_list", "ordered_list"];
const isList = (node: Node | null | undefined) => !!node && LISTS.includes(node.type.name);
const isWrap = (name: string) => name === "blockquote" || name === "callout";

/** How deep the nearest ancestor with one of these names is, or 0. */
export function depthOf($pos: ResolvedPos, ...names: string[]) {
  for (let d = $pos.depth; d > 0; d--) if (names.includes($pos.node(d).type.name)) return d;
  return 0;
}

/** Puts the cursor on an empty line after the block that ends at `end`, making one if it has to. */
export function lineAfter(tr: Transaction, end: number) {
  const next = tr.doc.resolve(end).nodeAfter;
  if (next?.type.name !== "paragraph" || next.content.size)
    tr.insert(end, tr.doc.type.schema.nodes.paragraph.create());
  return tr.setSelection(TextSelection.create(tr.doc, end + 1)).scrollIntoView();
}

/** The block the selection is in: the nearest list item, otherwise the whole top-level block. */
export function blockAround(state: EditorState): BlockSpot | null {
  const { selection } = state;
  if (selection instanceof NodeSelection && selection.node.isBlock)
    return { pos: selection.from, node: selection.node };
  const { $from } = selection;
  const item = depthOf($from, "list_item");
  const depth = item || 1;
  if ($from.depth < depth) return null;
  return { pos: $from.before(depth), node: $from.node(depth) };
}

/** Every block in reading order. A list counts as its items, nested ones included. */
export function allBlocks(doc: Node): BlockSpot[] {
  const out: BlockSpot[] = [];
  const walk = (list: Node, start: number) =>
    list.forEach((item, offset) => {
      const pos = start + offset;
      out.push({ pos, node: item });
      item.forEach((child, at) => {
        if (isList(child)) walk(child, pos + 1 + at + 1);
      });
    });
  doc.forEach((node, pos) => {
    if (isList(node)) walk(node, pos + 1);
    else out.push({ pos, node });
  });
  return out;
}

/** The page's headings as they are now, with the ids links to them use. */
export function headingsOf(doc: Node): (Heading & { pos: number })[] {
  const idFor = headingIds();
  const out: (Heading & { pos: number })[] = [];
  doc.forEach((node, pos) => {
    if (node.type.name !== "heading") return;
    const text = node.textContent.trim();
    out.push({ id: idFor(text), text, depth: node.attrs.level as number, pos });
  });
  return out;
}

export function kindOf(state: EditorState): BlockKind | null {
  const { $from } = state.selection;
  const { parent } = $from;
  if (parent.type.name === "heading") {
    const level = parent.attrs.level as number;
    return level <= 4 ? (`h${level}` as BlockKind) : null;
  }
  if (parent.type.name === "code_block") return "code";
  const depth = depthOf($from, "list_item", "blockquote", "callout");
  if (depth) {
    const node = $from.node(depth);
    if (node.type.name === "blockquote") return "quote";
    if (node.type.name === "callout") return "callout";
    if (node.attrs.checked != null) return "todo";
    return $from.node(depth - 1).type.name === "ordered_list" ? "ol" : "ul";
  }
  return parent.type.name === "paragraph" ? "text" : null;
}

/** The list items whose own line is selected. Their parents don't count. */
function selectedItems(state: EditorState): BlockSpot[] {
  const { from, to } = state.selection;
  const items: BlockSpot[] = [];
  state.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type.name !== "list_item") return;
    const line = pos + 1 + (node.firstChild?.nodeSize ?? 0);
    if (from <= line && to >= pos + 1) items.push({ pos, node });
  });
  return items;
}

/** Makes a list bulleted or numbered. Its items carry the kind too, so they change with it. */
function setListType(tr: Transaction, pos: number, ordered: boolean) {
  const list = tr.doc.nodeAt(pos);
  if (!list) return;
  const type = tr.doc.type.schema.nodes[ordered ? "ordered_list" : "bullet_list"];
  // Only the attributes both kinds have carry over. A numbered list starts at one.
  tr.setNodeMarkup(pos, type, { spread: list.attrs.spread });
  list.forEach((item, offset, index) =>
    tr.setNodeMarkup(pos + 1 + offset, undefined, {
      ...item.attrs,
      listType: ordered ? "ordered" : "bullet",
      label: ordered ? `${index + 1}.` : "•",
      ...(ordered && { checked: null }),
    }),
  );
}

/** Two lists of one kind in a row read as one list, so a new one joins its neighbors. */
function joinLists(tr: Transaction, pos: number) {
  const same = (a: Node | null, b: Node | null) => isList(a) && a!.type === b?.type;
  const list = tr.doc.nodeAt(pos);
  if (!isList(list)) return;
  const end = pos + list!.nodeSize;
  if (same(tr.doc.resolve(end).nodeAfter, list) && canJoin(tr.doc, end)) tr.join(end);
  if (same(tr.doc.resolve(pos).nodeBefore, list) && canJoin(tr.doc, pos)) tr.join(pos);
}

/** Selects all the text in a block, so a command runs on the whole of it. */
function over(doc: Node, { pos, node }: BlockSpot): Selection {
  // An item's nested items are blocks of their own, so only its own line counts.
  const inner = node.type.name === "list_item" ? node.firstChild! : node;
  const start = node.type.name === "list_item" ? pos + 1 : pos;
  return TextSelection.between(doc.resolve(start + 1), doc.resolve(start + inner.nodeSize - 1));
}

/**
 * Turns the selected blocks, or the one at `spot`, into another kind. It's one step to undo,
 * however many moves it takes: out of a list, out of a quote, then into the new kind.
 */
export function turnInto(view: EditorView, kind: BlockKind, spot?: BlockSpot): boolean {
  const { schema, doc } = view.state;
  const { nodes } = schema;
  const tr = view.state.tr;
  // Each command runs on a bare copy of the document, and its steps are replayed on the
  // real one, so plugins see one change instead of several.
  let state = EditorState.create({
    doc,
    selection: spot ? over(doc, spot) : view.state.selection,
  });
  const apply = (next: Transaction) => {
    next.steps.forEach((step) => tr.step(step));
    state = state.apply(next);
  };
  const run = (command: Command) => command(state, apply);
  const at = () => state.selection.$from;
  const wrapped = spot && isWrap(spot.node.type.name) ? spot.node.type.name : null;

  // The words of a code block become lines of text.
  if (at().parent.type.name === "code_block" && kind !== "code") {
    const $from = at();
    const lines = $from.parent.textContent.split("\n").filter((l) => l.trim());
    const text = (lines.length ? lines : [""]).map((l) =>
      nodes.paragraph.create(null, l ? schema.text(l) : null),
    );
    const start = $from.before();
    const next = state.tr.replaceWith(start, $from.after(), text);
    const end = start + text.reduce((n, p) => n + p.nodeSize, 0);
    apply(
      next.setSelection(
        TextSelection.between(next.doc.resolve(start + 1), next.doc.resolve(end - 1)),
      ),
    );
  }

  const inList = () => depthOf(at(), "list_item");
  const leaveLists = () => {
    for (let i = 0; i < 12 && inList(); i++) if (!run(liftListItem(nodes.list_item))) break;
  };
  const toParagraphs = () => {
    if (at().parent.type.name === "heading") run(setBlockType(nodes.paragraph));
  };

  if (kind === "ul" || kind === "ol" || kind === "todo") {
    if (wrapped) run(lift);
    if (inList()) {
      const next = state.tr;
      setListType(next, at().before(inList() - 1), kind === "ol");
      const items = selectedItems(state);
      for (const { pos } of items) {
        const item = next.doc.nodeAt(pos)!;
        const checked = kind === "todo" ? (item.attrs.checked ?? false) : null;
        next.setNodeMarkup(pos, undefined, { ...item.attrs, checked });
      }
      apply(next);
    } else {
      toParagraphs();
      const list = kind === "ol" ? nodes.ordered_list : nodes.bullet_list;
      if (!run(wrapInList(list))) return false;
      const next = state.tr;
      const pos = at().before(inList() - 1);
      if (kind === "todo")
        for (const item of selectedItems(state))
          next.setNodeMarkup(item.pos, undefined, { ...item.node.attrs, checked: false });
      setListTypeOnly(next, pos, kind === "ol");
      joinLists(next, pos);
      apply(next);
    }
  } else if (kind === "quote" || kind === "callout") {
    const type = nodes[kind === "quote" ? "blockquote" : "callout"];
    leaveLists();
    const inside = depthOf(at(), "blockquote", "callout");
    if (inside) apply(state.tr.setNodeMarkup(at().before(inside), type, {}));
    else {
      if (kind === "quote") toParagraphs();
      if (!run(wrapIn(type))) return false;
    }
  } else if (kind === "code") {
    leaveLists();
    if (wrapped) run(lift);
    const { $from, $to } = state.selection;
    const range = $from.blockRange($to);
    if (!range) return false;
    // Several lines become one block of code, not one each.
    const lines: string[] = [];
    state.doc.nodesBetween(range.start, range.end, (node) => {
      if (!node.isTextblock) return true;
      lines.push(node.textBetween(0, node.content.size, "\n", " "));
      return false;
    });
    const text = lines.join("\n");
    const next = state.tr.replaceWith(
      range.start,
      range.end,
      nodes.code_block.create(null, text ? schema.text(text) : null),
    );
    apply(next.setSelection(TextSelection.create(next.doc, range.start + 1 + text.length)));
  } else {
    const listed = inList();
    leaveLists();
    if (wrapped) run(lift);
    if (kind === "text") {
      if (at().parent.type.name === "heading") run(setBlockType(nodes.paragraph));
      // Text in a quote is text already, so asking for text means leaving the quote.
      else if (!listed && !wrapped && depthOf(at(), "blockquote", "callout")) run(lift);
    } else run(setBlockType(nodes.heading, { level: Number(kind[1]) }));
  }

  if (!tr.docChanged) return false;
  const selection = Selection.fromJSON(tr.doc, state.selection.toJSON() as object);
  // From the gutter nothing was selected, so leave the cursor at the end of the block.
  tr.setSelection(spot ? TextSelection.near(tr.doc.resolve(selection.to), -1) : selection);
  view.dispatch(tr.scrollIntoView());
  return true;
}

/** Labels a new list's items to match it, without touching which are to-dos. */
function setListTypeOnly(tr: Transaction, pos: number, ordered: boolean) {
  tr.doc.nodeAt(pos)?.forEach((item, offset, index) =>
    tr.setNodeMarkup(pos + 1 + offset, undefined, {
      ...item.attrs,
      listType: ordered ? "ordered" : "bullet",
      label: ordered ? `${index + 1}.` : "•",
    }),
  );
}

/** Whether there's a block before or after this one to trade places with. */
export function canMove(doc: Node, { pos }: BlockSpot, by: -1 | 1) {
  const $pos = doc.resolve(pos);
  return !!$pos.parent.maybeChild($pos.index() + by);
}

/** Puts the selection back where it was in a block that is somewhere else now. */
function follow(tr: Transaction, state: EditorState, spot: BlockSpot, now: number) {
  const { selection } = state;
  const by = now - spot.pos;
  const end = spot.pos + spot.node.nodeSize;
  if (selection instanceof NodeSelection || selection.from < spot.pos || selection.to > end)
    tr.setSelection(NodeSelection.create(tr.doc, now));
  else tr.setSelection(TextSelection.create(tr.doc, selection.anchor + by, selection.head + by));
}

/** Trades places with the block before or after. */
export function moveBlock(view: EditorView, spot: BlockSpot, by: -1 | 1): boolean {
  const { state } = view;
  const $pos = state.doc.resolve(spot.pos);
  const other = $pos.parent.maybeChild($pos.index() + by);
  if (!other) return false;
  const start = by < 0 ? spot.pos - other.nodeSize : spot.pos;
  const pair = by < 0 ? [spot.node, other] : [other, spot.node];
  const tr = state.tr.replaceWith(start, start + spot.node.nodeSize + other.nodeSize, pair);
  follow(tr, state, spot, by < 0 ? start : start + other.nodeSize);
  view.dispatch(tr.scrollIntoView());
  return true;
}

export function duplicateBlock(view: EditorView, spot: BlockSpot) {
  const { state } = view;
  const end = spot.pos + spot.node.nodeSize;
  const tr = state.tr.insert(end, spot.node.copy(spot.node.content));
  follow(tr, state, spot, end);
  view.dispatch(tr.scrollIntoView());
}

/** Where a block starts and ends for removal: the only item of a list takes the list with it. */
function extent(doc: Node, { pos, node }: BlockSpot): [number, number] {
  let from = pos;
  let to = pos + node.nodeSize;
  let $pos = doc.resolve(from);
  while ($pos.depth > 0 && $pos.parent.childCount === 1 && isList($pos.parent)) {
    from = $pos.before();
    to = $pos.after();
    $pos = doc.resolve(from);
  }
  return [from, to];
}

export function deleteBlock(view: EditorView, spot: BlockSpot) {
  const { state } = view;
  const [from, to] = extent(state.doc, spot);
  const whole = from === 0 && to === state.doc.content.size;
  const tr = whole
    ? state.tr.replaceWith(from, to, state.schema.nodes.paragraph.create())
    : state.tr.delete(from, to);
  const near = tr.doc.resolve(Math.min(from, tr.doc.content.size));
  tr.setSelection(Selection.near(near, from === 0 ? 1 : -1));
  view.dispatch(tr.scrollIntoView());
}

/** Drops a block between two others. A list item dropped among plain blocks starts a list. */
export function dropBlock(view: EditorView, spot: BlockSpot, at: number): boolean {
  const { state } = view;
  const { nodes } = state.schema;
  const [from, to] = extent(state.doc, spot);
  if (at >= from && at <= to) return false;
  const home = state.doc.resolve(spot.pos).parent;
  const into = state.doc.resolve(at).parent;
  let node = spot.node;
  if (node.type.name === "list_item") {
    if (isList(into)) {
      const ordered = into.type.name === "ordered_list";
      node = node.type.create(
        { ...node.attrs, listType: ordered ? "ordered" : "bullet", label: ordered ? "1." : "•" },
        node.content,
      );
    } else node = nodes[home.type.name].create(null, node);
  } else if (isList(into)) return false;
  const tr = state.tr.insert(at, node);
  tr.delete(tr.mapping.map(from, 1), tr.mapping.map(to, -1));
  const now = tr.mapping.slice(1).map(at, -1);
  tr.setSelection(Selection.near(tr.doc.resolve(now + 1)));
  view.dispatch(tr);
  return true;
}

/**
 * Gives the text its cursor back after something was chosen from a menu. The item that was
 * clicked holds on to the focus until the menu is gone, so this waits for that.
 */
export function backToText(view: EditorView) {
  view.focus();
  requestAnimationFrame(() => {
    if (!view.isDestroyed) view.focus();
  });
}

/** An empty line after a block, for the gutter's plus. In a list it's another item. */
export function addAfter(view: EditorView, { pos, node }: BlockSpot): number {
  const { paragraph, list_item } = view.state.schema.nodes;
  const end = pos + node.nodeSize;
  const item = node.type.name === "list_item";
  const line = item
    ? list_item.create(
        { ...node.attrs, checked: node.attrs.checked == null ? null : false },
        paragraph.create(),
      )
    : paragraph.create();
  const tr = view.state.tr.insert(end, line);
  const cursor = end + (item ? 2 : 1);
  view.dispatch(tr.setSelection(TextSelection.create(tr.doc, cursor)).scrollIntoView());
  return cursor;
}

/**
 * Puts a new block where the cursor is: in place of an empty line, or after the block the
 * cursor is in. A block that can't hold a cursor gets a line after it to carry on typing in.
 */
export function insertBlock(view: EditorView, node: Node) {
  const empty = () => {
    const { parent } = view.state.selection.$from;
    return parent.type.name === "paragraph" && parent.content.size === 0;
  };
  // An empty list item means the list is over.
  if (empty() && depthOf(view.state.selection.$from, "list_item")) turnInto(view, "text");
  const { state } = view;
  const { $from } = state.selection;
  const replace = $from.depth === 1 && empty();
  const start = replace ? $from.before() : $from.depth ? $from.after(1) : $from.pos;
  const tr = replace
    ? state.tr.replaceWith(start, $from.after(), node)
    : state.tr.insert(start, node);
  const end = start + node.nodeSize;
  // Under a divider the next thing is somebody's heading, which isn't a place to carry on.
  if (node.type.name === "hr") return view.dispatch(lineAfter(tr, end));
  const typable = node.isTextblock || node.type.name === "table" || node.type.name === "callout";
  if (!tr.doc.resolve(end).nodeAfter) tr.insert(end, state.schema.nodes.paragraph.create());
  tr.setSelection(Selection.near(tr.doc.resolve(typable ? start + 1 : end + 1)));
  view.dispatch(tr.scrollIntoView());
}
