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
import {
  bulletListSchema,
  commonmark,
  headingSchema,
  inlineCodeAttr,
  inlineCodeInputRule,
  inlineCodeSchema,
  insertHrInputRule,
  linkSchema,
  orderedListSchema,
  paragraphSchema,
  remarkPreserveEmptyLinePlugin,
} from "@milkdown/preset-commonmark";
import {
  extendListItemSchemaForTask,
  gfm,
  tableCellSchema,
  tableHeaderSchema,
} from "@milkdown/preset-gfm";
import { markRule } from "@milkdown/prose";
import { InputRule } from "@milkdown/prose/inputrules";
import { Fragment, type Node } from "@milkdown/prose/model";
import { TextSelection } from "@milkdown/prose/state";
import type { NodeViewConstructor } from "@milkdown/prose/view";
import { $inputRule, getMarkdown } from "@milkdown/utils";

import { markdownStyle } from "@core/markdown/style";

import { callout } from "./callout";
import { codeColors } from "./code-colors";
import { mdxBlocks } from "./mdx-node";

/**
 * A line without the spaces at its ends. They mean nothing on a page, and Markdown can only
 * keep them as codes like `&#x20;`. Spaces inside code are somebody's code.
 */
function trimmed(node: Node): Node {
  const { size } = node.content;
  const isCode = (child: Node | null) => !!child?.marks.some((m) => m.type.name === "inlineCode");
  const text = node.textBetween(0, size, undefined, "\ufffc");
  const start = isCode(node.firstChild) ? 0 : size - text.trimStart().length;
  const end = isCode(node.lastChild) ? size : Math.max(start, text.trimEnd().length);
  return start || end < size ? node.cut(start, end) : node;
}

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
        const line = trimmed(node);
        if (line.content.size) base.toMarkdown.runner(state, line);
      },
    },
  };
});

const heading = headingSchema.extendSchema((prev) => (ctx) => {
  const base = prev(ctx);
  return {
    ...base,
    toMarkdown: {
      ...base.toMarkdown,
      runner: (state, node) => base.toMarkdown.runner(state, trimmed(node)),
    },
  };
});

/** Typing on after a link isn't part of the link. */
const link = linkSchema.extendSchema((prev) => (ctx) => ({ ...prev(ctx), inclusive: false }));

/** Nothing but empty lines, however deep the list they're in. */
function isBlank(node: Node): boolean {
  if (node.type.name === "paragraph") return !trimmed(node).content.size;
  const holds = ["list_item", "bullet_list", "ordered_list"].includes(node.type.name);
  return holds && node.children.every(isBlank);
}

/** New list items sit on lines of their own, without a blank line between them. */
const listItem = extendListItemSchemaForTask.extendSchema((prev) => (ctx) => {
  const base = prev(ctx);
  return { ...base, attrs: { ...base.attrs, spread: { default: false, validate: "boolean" } } };
});

/**
 * An empty item is somewhere to type, like an empty line, so it isn't written either. Handed
 * one, the Markdown writer would stop, and nothing on the page would be saved.
 */
const lists = [bulletListSchema, orderedListSchema, listItem].map((list) =>
  list.extendSchema((prev) => (ctx) => {
    const base = prev(ctx);
    return {
      ...base,
      toMarkdown: {
        ...base.toMarkdown,
        runner: (state, node) => {
          if (!isBlank(node)) base.toMarkdown.runner(state, node);
        },
      },
    };
  }),
);

/**
 * Milkdown aligns every cell to the left, so a table that was pasted or moved would come back
 * with marks in the file nobody asked for. A cell is aligned only when somebody aligned it.
 */
const ALIGNMENTS = ["left", "center", "right"];
const cells = [tableCellSchema, tableHeaderSchema].map((cell) =>
  cell.extendSchema((prev) => (ctx) => {
    const base = prev(ctx);
    return {
      ...base,
      attrs: { ...base.attrs, alignment: { default: null } },
      parseDOM: base.parseDOM?.map((rule) => ({
        ...rule,
        getAttrs: (dom: HTMLElement) => {
          const { textAlign } = dom.style;
          const attrs = rule.getAttrs?.(dom as HTMLElement & string);
          return { ...attrs, alignment: ALIGNMENTS.includes(textAlign) ? textAlign : null };
        },
      })) as typeof base.parseDOM,
      toDOM: (node) => {
        const { colspan, rowspan, alignment } = node.attrs as Record<string, unknown>;
        return [
          node.type.name === "table_header" ? "th" : "td",
          {
            ...(colspan !== 1 && { colspan }),
            ...(rowspan !== 1 && { rowspan }),
            ...(!!alignment && { style: `text-align: ${alignment as string}` }),
          },
          0,
        ];
      },
    };
  }),
);

/**
 * Three dashes are a divider, with a line under it to carry on in. Milkdown leaves the cursor
 * at the start of whatever comes next, so the next letter would land in somebody's heading.
 */
const divider = $inputRule(
  () =>
    new InputRule(/^(?:---|___\s|\*\*\*\s)$/, (state, _match, start, end) => {
      const { hr, paragraph } = state.schema.nodes;
      const $at = state.doc.resolve(start);
      const at = $at.index(-1);
      const rest = $at.parent.content.cut(end - $at.start());
      const blocks = Fragment.from([hr.create(), paragraph.create(null, rest)]);
      if ($at.parent.type !== paragraph || !$at.node(-1).canReplace(at, at + 1, blocks))
        return null;
      const tr = state.tr.replaceWith($at.before(), $at.after(), blocks);
      return tr.setSelection(TextSelection.create(tr.doc, $at.before() + 2)).scrollIntoView();
    }),
);

/** What a Mac made of the quotes and dashes somebody typed, the way code needs them. */
const straight = (text: string) =>
  text
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\u2014/g, "--");

/** `code`, which was ordinary text until its second backtick, so Safari may have changed it. */
const inlineCode = $inputRule((ctx) =>
  markRule(/(?:`)([^`]+)(?:`)$/, inlineCodeSchema.type(ctx), {
    beforeDispatch: ({ match, start, tr }) => {
      const typed = match[1];
      const code = straight(typed);
      const mark = inlineCodeSchema.type(ctx).create();
      if (code !== typed)
        tr.replaceWith(start, start + typed.length, mark.type.schema.text(code, [mark]));
    },
  }),
);

const replaced: MilkdownPlugin[] = [
  ...remarkPreserveEmptyLinePlugin,
  insertHrInputRule,
  inlineCodeInputRule,
];
const plainCommonmark = commonmark.filter((plugin) => !replaced.includes(plugin));

export type DocsEditorOptions = {
  root: HTMLElement;
  /** The page body as Markdown, without frontmatter. */
  value: string;
  /** An MDX page, whose Do, Don't, Callout, and Preview blocks are blocks here too. */
  mdx?: boolean;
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
  mdx = false,
  plugins = [],
  configure,
  nodeViews = {},
  label = "Page content",
}: DocsEditorOptions) {
  return Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, root);
      ctx.set(defaultValueCtx, value);
      // Write in the house style and nothing else. Milkdown's own handlers leave text before a
      // bold word unescaped, and put `_` in the middle of a word, where it means nothing.
      ctx.set(remarkStringifyOptionsCtx, markdownStyle);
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
      ctx.set(inlineCodeAttr.key, () => ({ spellcheck: "false" }));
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
    .use(heading)
    .use(lists.flat())
    .use(cells.flat())
    .use(link)
    .use(divider)
    .use(inlineCode)
    .use(callout)
    .use(mdx ? mdxBlocks : [])
    .use(history)
    .use(clipboard)
    .use(cursor)
    .use(codeColors)
    .use(plugins)
    .create();
}

export function readMarkdown(editor: Editor): string {
  return editor.action(getMarkdown());
}
