// Some blocks have a part React draws: a code block's header, a callout's icon, an MDX card.
// Each block's node view makes an empty element for it and registers it here, and the editor
// renders into every element on the list.
import type { Node } from "@milkdown/prose/model";
import type { NodeViewConstructor } from "@milkdown/prose/view";

export type Widget = {
  id: number;
  kind: "code" | "callout" | "mdx";
  dom: HTMLElement;
  node: Node;
  getPos: () => number | undefined;
  /** Just added from a menu, so it opens ready to fill in. */
  fresh?: boolean;
};

export type Widgets = {
  add: (widget: Omit<Widget, "id">) => number;
  update: (id: number, node: Node) => void;
  remove: (id: number) => void;
};

let nextId = 0;

/** Keeps the list, and tells React when it changes. */
export function createWidgets(set: (update: (list: Widget[]) => Widget[]) => void): Widgets {
  return {
    add: (widget) => {
      const id = ++nextId;
      set((list) => [...list, { ...widget, id }]);
      return id;
    },
    update: (id, node) => set((list) => list.map((w) => (w.id === id ? { ...w, node } : w))),
    remove: (id) => set((list) => list.filter((w) => w.id !== id)),
  };
}

/**
 * A block with a part of its own above or beside its text. `build` makes the elements and says
 * which one React fills and which one holds the text.
 */
export function partView(
  widgets: Widgets,
  kind: "code" | "callout",
  build: () => { dom: HTMLElement; part: HTMLElement; text: HTMLElement },
  sync?: (dom: HTMLElement, node: Node) => void,
): NodeViewConstructor {
  return (node, _view, getPos) => {
    const { dom, part, text } = build();
    part.contentEditable = "false";
    sync?.(dom, node);
    const id = widgets.add({ kind, dom: part, node, getPos });
    return {
      dom,
      contentDOM: text,
      update: (next) => {
        if (next.type !== node.type) return false;
        node = next;
        sync?.(dom, next);
        widgets.update(id, next);
        return true;
      },
      // The part looks after itself. ProseMirror only hears about the text.
      stopEvent: (event) => event.target instanceof Node_ && part.contains(event.target),
      ignoreMutation: (change) => change.type !== "selection" && !text.contains(change.target),
      destroy: () => widgets.remove(id),
    };
  };
}

// The DOM's Node, which ProseMirror's own Node hides in this file.
const Node_ = globalThis.Node;
