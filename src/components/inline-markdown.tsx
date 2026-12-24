// The words inside a block: links, emphasis, code, and images, from a page's Markdown.
import * as React from "react";

import { parseMarkdown, type MdNode } from "@core/markdown/parse";

export type Reading = {
  /** Where a link in the page goes in this app, for links to other pages. */
  resolve?: (href: string) => string | undefined;
  /** The address of one of the page's sections, for a page whose sections can be linked to. */
  sectionHref?: (id: string) => string;
};

export const ReadingContext = React.createContext<Reading>({});

const SAFE_LINK = /^(?:https?:|mailto:|tel:)/i;
const SAFE_IMAGE = /^(?:https?:|data:image\/(?:png|jpe?g|gif|webp|avif);)/i;

function Anchor({ node, children }: { node: MdNode; children: React.ReactNode }) {
  const { resolve } = React.useContext(ReadingContext);
  const url = node.url ?? "";
  const route = resolve?.(url);
  if (route)
    return (
      <a href={route} title={node.title ?? undefined}>
        {children}
      </a>
    );
  if (SAFE_LINK.test(url))
    return (
      <a href={url} title={node.title ?? undefined} target="_blank" rel="noreferrer">
        {children}
      </a>
    );
  // A link to a page this app doesn't have reads as plain text, not a broken link.
  return <>{children}</>;
}

/** Text with line breaks kept the way the editor shows them. */
export function inline(nodes: MdNode[] = [], refs: Refs): React.ReactNode {
  return nodes.map((node, i) => {
    switch (node.type) {
      case "text":
        return <React.Fragment key={i}>{node.value}</React.Fragment>;
      case "strong":
        return <strong key={i}>{inline(node.children, refs)}</strong>;
      case "emphasis":
        return <em key={i}>{inline(node.children, refs)}</em>;
      case "delete":
        return <del key={i}>{inline(node.children, refs)}</del>;
      case "inlineCode":
        return <code key={i}>{node.value}</code>;
      case "break":
        return <br key={i} />;
      case "link":
      case "linkReference":
        return (
          <Anchor key={i} node={node.url ? node : (refs.get(node.identifier ?? "") ?? node)}>
            {inline(node.children, refs)}
          </Anchor>
        );
      case "image":
      case "imageReference": {
        const { url = "", title } = node.url ? node : (refs.get(node.identifier ?? "") ?? node);
        return SAFE_IMAGE.test(url) ? (
          <img key={i} src={url} alt={node.alt ?? ""} title={title ?? undefined} loading="lazy" />
        ) : (
          <React.Fragment key={i}>{node.alt}</React.Fragment>
        );
      }
      case "footnoteReference":
        return <sup key={i}>{node.identifier}</sup>;
      // Raw HTML shows as the text it is.
      default:
        return <React.Fragment key={i}>{node.value ?? inline(node.children, refs)}</React.Fragment>;
    }
  });
}

/** The addresses a page keeps at its end, for links written as `[words][name]`. */
export type Refs = Map<string, MdNode>;

export function refsOf(tree: MdNode): Refs {
  const refs: Refs = new Map();
  const walk = (node: MdNode) => {
    if (node.type === "definition" && node.identifier) refs.set(node.identifier, node);
    node.children?.forEach(walk);
  };
  walk(tree);
  return refs;
}

/** One line of Markdown, for captions and answers. */
export function InlineMarkdown({ text }: { text: string }) {
  const tree = React.useMemo(() => parseMarkdown(text), [text]);
  const refs = React.useMemo(() => refsOf(tree), [tree]);
  return tree.children?.map((node, i) => (
    <React.Fragment key={i}>
      {i > 0 && " "}
      {node.children ? inline(node.children, refs) : node.value}
    </React.Fragment>
  ));
}
