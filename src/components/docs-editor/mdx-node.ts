// The MDX blocks design system pages use, as blocks of their own in the editor: a Do and the
// Don't beside it, a callout, or a preview. Each keeps its exact source, which nothing runs.
// Milkdown would put them in the middle of a paragraph, as it does any other HTML.
import type { Node } from "@milkdown/prose/model";
import type { EditorView } from "@milkdown/prose/view";
import { $nodeSchema, $remark } from "@milkdown/utils";
import { z } from "zod";

import { MDX_BLOCK } from "@/components/mdx-block";

type MdNode = { type: string; value?: string; children?: MdNode[]; sources?: string[] };

const isDo = (source: string) => /^<Do\b/.test(source.trim());
const isDont = (source: string) => /^<Dont\b/.test(source.trim());

/** The source of a block written in MDX. By now Milkdown may have put it in a paragraph. */
function sourceOf(node: MdNode | undefined): string | null {
  const html = node?.type === "paragraph" && node.children?.length === 1 ? node.children[0] : node;
  return html?.type === "html" && MDX_BLOCK.test(html.value?.trim() ?? "") ? html.value! : null;
}

/** Reads the page's MDX blocks. A Do and the Don't right after it are one. */
function remarkMdxBlocks() {
  return (tree: unknown) => {
    const root = tree as MdNode;
    const out: MdNode[] = [];
    for (const node of root.children ?? []) {
      const source = sourceOf(node);
      const last = out[out.length - 1];
      if (source === null) out.push(node);
      else if (isDont(source) && last?.sources?.length === 1 && isDo(last.sources[0]))
        last.sources.push(source);
      else out.push({ type: "mdxBlock", sources: [source] });
    }
    root.children = out;
  };
}

/** From the clipboard, so it's checked. */
const sourcesSchema = z.array(z.string().regex(MDX_BLOCK)).min(1).max(2);

export const mdxSources = (node: Node) => node.attrs.sources as string[];

/** Puts the cursor in a card's first or last field. False when it has none. */
export function enterCard(view: EditorView, pos: number, at: "first" | "last"): boolean {
  const dom = view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement) || !dom.matches(".docs-mdx-card")) return false;
  const fields = dom.querySelectorAll("textarea");
  const field = fields[at === "first" ? 0 : fields.length - 1];
  if (!field) return false;
  field.focus();
  const end = at === "first" ? 0 : field.value.length;
  field.setSelectionRange(end, end);
  return true;
}

export const mdxBlockSchema = $nodeSchema("mdx_block", () => ({
  group: "block",
  atom: true,
  selectable: true,
  attrs: { sources: { default: [] } },
  parseDOM: [
    {
      tag: "div[data-mdx-block]",
      getAttrs: (dom) => {
        try {
          const read = sourcesSchema.safeParse(JSON.parse((dom as HTMLElement).dataset.mdxBlock!));
          return read.success && { sources: read.data };
        } catch {
          return false;
        }
      },
    },
  ],
  toDOM: (node) => [
    "div",
    { "data-mdx-block": JSON.stringify(mdxSources(node)) },
    mdxSources(node).join("\n\n"),
  ],
  parseMarkdown: {
    match: (node) => node.type === "mdxBlock",
    runner: (state, node, type) => {
      state.addNode(type, { sources: node.sources as string[] });
    },
  },
  toMarkdown: {
    match: (node) => node.type.name === "mdx_block",
    runner: (state, node) => {
      for (const source of mdxSources(node)) state.addNode("html", undefined, source);
    },
  },
}));

export const mdxBlocks = [
  mdxBlockSchema,
  $remark("remark-mdx-blocks", () => remarkMdxBlocks),
].flat();
