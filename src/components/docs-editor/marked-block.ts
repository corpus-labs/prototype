// Marks one block while something is happening to it: its menu is open, or it's being dragged.
// A decoration, so ProseMirror draws it and the file never hears about it.
import { Plugin, PluginKey } from "@milkdown/prose/state";
import { Decoration, DecorationSet, type EditorView } from "@milkdown/prose/view";
import { $prose } from "@milkdown/utils";

type Mark = { pos: number; as: "picked" | "dragging" } | null;

const key = new PluginKey<Mark>("CORPUS_MARKED_BLOCK");

export function markBlock(view: EditorView, mark: Mark) {
  if (view.isDestroyed) return;
  view.dispatch(view.state.tr.setMeta(key, mark ?? "none").setMeta("addToHistory", false));
}

export const markedBlock = $prose(
  () =>
    new Plugin<Mark>({
      key,
      state: {
        init: () => null,
        apply: (tr, mark) => {
          const next = tr.getMeta(key) as Mark | "none" | undefined;
          if (next) return next === "none" ? null : next;
          return mark && tr.docChanged ? { ...mark, pos: tr.mapping.map(mark.pos) } : mark;
        },
      },
      props: {
        decorations(state) {
          const mark = key.getState(state);
          const node = mark && state.doc.nodeAt(mark.pos);
          if (!mark || !node) return null;
          return DecorationSet.create(state.doc, [
            Decoration.node(mark.pos, mark.pos + node.nodeSize, { class: `is-${mark.as}` }),
          ]);
        },
      },
    }),
);
