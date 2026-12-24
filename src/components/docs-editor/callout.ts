// Callouts on docs pages, kept in the file the way GitHub and Obsidian read them:
// a quote that starts with [!NOTE]. See core/markdown/callouts.ts.
import { $nodeSchema, $remark } from "@milkdown/utils";

import { CALLOUT_TONES, remarkCallouts, type CalloutTone } from "@core/markdown/callouts";

export const calloutSchema = $nodeSchema("callout", () => ({
  content: "block+",
  group: "block",
  defining: true,
  attrs: { tone: { default: "note", validate: "string" } },
  parseDOM: [
    {
      tag: "div[data-callout]",
      contentElement: ".docs-callout-body",
      getAttrs: (dom) => {
        const tone = (dom as HTMLElement).dataset.callout as CalloutTone;
        return { tone: CALLOUT_TONES.includes(tone) ? tone : "note" };
      },
    },
  ],
  toDOM: (node) => [
    "div",
    { class: "docs-callout", "data-callout": node.attrs.tone as string },
    ["div", { class: "docs-callout-body" }, 0],
  ],
  parseMarkdown: {
    match: (node) => node.type === "callout",
    runner: (state, node, type) => {
      state.openNode(type, { tone: node.tone as string });
      state.next(node.children ?? []);
      state.closeNode();
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === "callout",
    runner: (state, node) => {
      state.openNode("callout", undefined, { tone: node.attrs.tone as string });
      state.next(node.content);
      state.closeNode();
    },
  },
}));

export const remarkCalloutPlugin = $remark("remark-callouts", () => remarkCallouts);

export const callout = [calloutSchema, remarkCalloutPlugin].flat();
