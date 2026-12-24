// The kinds of block, with the name, icon, Markdown, and keys each one has in every menu.
import { ALT, MOD } from "@/lib/keys";

import type { BlockKind } from "./blocks";
import {
  BulletListIcon,
  CodeBlockIcon,
  HeadingIcon,
  NoteIcon,
  OrderedListIcon,
  QuoteIcon,
  SmallHeadingIcon,
  SubheadingIcon,
  TaskListIcon,
  TextIcon,
  type EditorIcon,
} from "./icons";

export type Kind = {
  id: BlockKind;
  label: string;
  icon: EditorIcon;
  /** What to type for one, shown in the slash menu so people learn it. */
  hint?: string;
  keys?: string;
  /** Other words people search for. */
  words: string;
};

/**
 * The page's title is its first heading, so the ones people add start at `##`. A `#` typed or
 * already in a file still works.
 */
export const KINDS: Kind[] = [
  { id: "text", label: "Text", icon: TextIcon, keys: `${MOD}${ALT}0`, words: "paragraph plain p" },
  {
    id: "h2",
    label: "Heading",
    icon: HeadingIcon,
    hint: "##",
    keys: `${MOD}${ALT}1`,
    words: "h1 h2 section title",
  },
  {
    id: "h3",
    label: "Subheading",
    icon: SubheadingIcon,
    hint: "###",
    keys: `${MOD}${ALT}2`,
    words: "h2 h3 heading",
  },
  {
    id: "h4",
    label: "Small heading",
    icon: SmallHeadingIcon,
    hint: "####",
    keys: `${MOD}${ALT}3`,
    words: "h3 h4 heading minor",
  },
  {
    id: "ul",
    label: "Bulleted list",
    icon: BulletListIcon,
    hint: "-",
    keys: `${MOD}${ALT}8`,
    words: "ul unordered points bullets",
  },
  {
    id: "ol",
    label: "Numbered list",
    icon: OrderedListIcon,
    hint: "1.",
    keys: `${MOD}${ALT}7`,
    words: "ol ordered steps numbers",
  },
  {
    id: "todo",
    label: "To-do list",
    icon: TaskListIcon,
    hint: "[]",
    keys: `${MOD}${ALT}9`,
    words: "task check checkbox checklist",
  },
  { id: "quote", label: "Quote", icon: QuoteIcon, hint: ">", words: "blockquote citation" },
  { id: "callout", label: "Callout", icon: NoteIcon, words: "note tip warning info admonition" },
  {
    id: "code",
    label: "Code block",
    icon: CodeBlockIcon,
    hint: "```",
    keys: `${MOD}${ALT}C`,
    words: "snippet pre fence terminal",
  },
];

/** An MDX page has a callout block of its own, so it leaves out the quote kind. */
export const kindsFor = (mdx: boolean) => (mdx ? KINDS.filter((k) => k.id !== "callout") : KINDS);
