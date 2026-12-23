import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

import { remarkCallouts } from "./callouts";

/** One node of a parsed page, with the fields Corpus reads. */
export type MdNode = {
  type: string;
  value?: string;
  url?: string;
  title?: string | null;
  alt?: string | null;
  depth?: number;
  ordered?: boolean | null;
  start?: number | null;
  spread?: boolean | null;
  checked?: boolean | null;
  lang?: string | null;
  align?: (string | null)[] | null;
  /** Callouts only. */
  tone?: string;
  /** Link and image references, and the definitions they point at. */
  identifier?: string;
  children?: MdNode[];
  position?: { start: { line: number; offset?: number }; end: { line: number; offset?: number } };
};

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkCallouts);

/** A page body as a tree: CommonMark, GitHub's extensions, and callouts. Nothing in it runs. */
export function parseMarkdown(body: string): MdNode {
  return processor.runSync(processor.parse(body)) as unknown as MdNode;
}

/** A block of raw HTML or MDX as the words in it: tags go, but a block's title stays. */
function htmlText(html: string) {
  return html
    .replace(/<[^>]*?\btitle="([^"]*)"[^>]*>/g, "$1 ")
    .replace(/<[^>]*>/g, " ")
    .replace(/[ \t]+/g, " ")
    .trim();
}

/** The words of a node, without any Markdown. Blocks are put on lines of their own. */
export function plainText(node: MdNode): string {
  switch (node.type) {
    case "text":
    case "inlineCode":
    case "code":
      return node.value ?? "";
    case "html":
      return htmlText(node.value ?? "");
    case "image":
      return node.alt ?? "";
    case "break":
      return "\n";
    case "definition":
    case "thematicBreak":
      return "";
  }
  const children = node.children ?? [];
  const inline = ["paragraph", "heading", "link", "emphasis", "strong", "delete", "tableCell"];
  const between = inline.includes(node.type) ? "" : node.type === "tableRow" ? " " : "\n";
  return children
    .map(plainText)
    .filter((t) => t || !between)
    .join(between);
}
