// Colors code while it's being written, with the highlighter the published pages use.
import type { Node } from "@milkdown/prose/model";
import { Plugin, PluginKey } from "@milkdown/prose/state";
import { Decoration, DecorationSet } from "@milkdown/prose/view";
import { $prose } from "@milkdown/utils";

import { highlight } from "@/lib/highlight";

type Run = { from: number; to: number; className: string };

// Blocks don't change in place, so one that's been read once never has to be read again.
const known = new WeakMap<Node, Run[]>();

function runsOf(block: Node) {
  const before = known.get(block);
  if (before) return before;
  const runs: Run[] = [];
  let at = 0;
  for (const { text, className } of highlight(block.textContent, block.attrs.language as string)) {
    if (className) runs.push({ from: at, to: at + text.length, className });
    at += text.length;
  }
  known.set(block, runs);
  return runs;
}

function colorsFor(doc: Node) {
  const out: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "code_block")
      for (const { from, to, className } of runsOf(node))
        out.push(Decoration.inline(pos + 1 + from, pos + 1 + to, { class: className }));
    return !node.isTextblock;
  });
  return DecorationSet.create(doc, out);
}

const key = new PluginKey<DecorationSet>("code-colors");

export const codeColors = $prose(
  () =>
    new Plugin<DecorationSet>({
      key,
      state: {
        init: (_, { doc }) => colorsFor(doc),
        apply: (tr, now) => (tr.docChanged ? colorsFor(tr.doc) : now),
      },
      props: { decorations: (state) => key.getState(state) },
    }),
);
