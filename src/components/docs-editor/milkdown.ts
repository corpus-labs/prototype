// The Milkdown setup for docs pages, kept apart from React so tests can run it directly.
// Built from Milkdown's separate packages, not Crepe or the kit, which bring in Vue,
// CodeMirror, and KaTeX. See docs/decisions/proposed-docs-editor.md.
import {
  Editor,
  defaultValueCtx,
  editorViewOptionsCtx,
  remarkStringifyOptionsCtx,
  rootCtx,
} from "@milkdown/core";
import type { Ctx, MilkdownPlugin } from "@milkdown/ctx";
import { clipboard } from "@milkdown/plugin-clipboard";
import { cursor, dropIndicatorConfig } from "@milkdown/plugin-cursor";
import { history } from "@milkdown/plugin-history";
import { upload } from "@milkdown/plugin-upload";
import {
  commonmark,
  paragraphSchema,
  remarkPreserveEmptyLinePlugin,
} from "@milkdown/preset-commonmark";
import { extendListItemSchemaForTask, gfm } from "@milkdown/preset-gfm";
import type { NodeViewConstructor } from "@milkdown/prose/view";
import { getMarkdown } from "@milkdown/utils";

import { markdownStyle } from "@core/markdown/style";

import { callout } from "./callout";
import { codeColors } from "./code-colors";

/**
 * Milkdown keeps an empty line by writing `<br />` into the file. Nobody wants that in their
 * Markdown, so an empty line is only somewhere to type, and it isn't written at all.
 */
const paragraph = paragraphSchema.extendSchema((prev) => (ctx) => {
  const base = prev(ctx);
  return {
    ...base,
    toMarkdown: {
      ...base.toMarkdown,
      runner: (state, node) => {
        if (node.content.size) base.toMarkdown.runner(state, node);
      },
    },
  };
});

/** New list items sit on lines of their own, without a blank line between them. */
const listItem = extendListItemSchemaForTask.extendSchema((prev) => (ctx) => {
  const base = prev(ctx);
  return { ...base, attrs: { ...base.attrs, spread: { default: false, validate: "boolean" } } };
});

const plainCommonmark = commonmark.filter(
  (plugin) => !(remarkPreserveEmptyLinePlugin as MilkdownPlugin[]).includes(plugin),
);

export type DocsEditorOptions = {
  root: HTMLElement;
  /** The page body as Markdown, without frontmatter. */
  value: string;
  /** More plugins, like the toolbar and menus, and their setup. */
  plugins?: MilkdownPlugin[];
  configure?: (ctx: Ctx) => void;
  /** Blocks drawn by hand, like a code block with its header, by node name. */
  nodeViews?: Record<string, NodeViewConstructor>;
  label?: string;
};

export function createDocsEditor({
  root,
  value,
  plugins = [],
  configure,
  nodeViews = {},
  label = "Page content",
}: DocsEditorOptions) {
  return Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root);
      ctx.set(defaultValueCtx, value);
      // Write in the house style. New bold and italic marks take their markers from it too.
      ctx.update(remarkStringifyOptionsCtx, (prev) => ({
        ...prev,
        ...markdownStyle,
        handlers: { ...prev.handlers, ...markdownStyle.handlers },
      }));
      ctx.update(editorViewOptionsCtx, (prev) => ({
        ...prev,
        nodeViews: { ...prev.nodeViews, ...nodeViews },
        attributes: {
          class: "docs-prose",
          role: "textbox",
          "aria-multiline": "true",
          "aria-label": label,
          spellcheck: "true",
        },
      }));
      // The line shown where a dragged block would land.
      ctx.set(dropIndicatorConfig.key, {
        width: 2,
        color: "color-mix(in oklch, var(--foreground) 55%, transparent)",
        class: "docs-editor-drop-line",
      });
      configure?.(ctx);
    })
    .use(plainCommonmark)
    .use(gfm)
    .use(paragraph)
    .use(listItem)
    .use(callout)
    .use(history)
    .use(clipboard)
    .use(cursor)
    .use(codeColors)
    .use(upload)
    .use(plugins)
    .create();
}

export function readMarkdown(editor: Editor): string {
  return editor.action(getMarkdown());
}
